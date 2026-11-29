import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

import {
  FARD_KEYS,
  isValidTime,
  prayerLabel,
  shiftDay,
  type PrayerCalculator,
} from "@/lib/orbit/schedule";
import { isRamadan } from "@/lib/orbit/events";
import { getJamaahTime } from "@/lib/orbit/jamaah";
import type { AlertSound, JamaahSettings, NotificationSettings, RamadanSettings } from "@/lib/orbit/settings";
import { formatClock, getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey } from "@/lib/orbit/types";
import { t } from "@/lib/i18n";

/** Our notification ids live in this range so we never cancel anything else. */
const ID_BASE = 7000;
const RAMADAN_ID_BASE = ID_BASE + 700;
const ADHKAR_ID_BASE = ID_BASE + 850;
const KAHF_ID_BASE = ID_BASE + 950;
const KEEP_GOING_ID = ID_BASE + 999;
const ADHKAR_DELAY_MINUTES = 20;

/**
 * How far ahead alerts are scheduled. iOS keeps at most 64 pending notifications, so a week;
 * Android has room for three, which covers stretches when the app isn't opened.
 */
export function alertDaysAhead() {
  return Capacitor.getPlatform() === "ios" ? 7 : 21;
}

const ADHKAR_CHANNEL = "orbit_adhkar";
const RAMADAN_CHANNEL = "orbit_ramadan";

export const ALERT_SOUNDS: Record<AlertSound, { label: string; file: string | null }> = {
  chime: { label: "Soft chime", file: "orbit_chime.wav" },
  bowl: { label: "Singing bowl", file: "orbit_bowl.wav" },
  bells: { label: "Bells", file: "orbit_bells.wav" },
  dawn: { label: "Dawn", file: "orbit_dawn.wav" },
  default: { label: "Phone default", file: null },
  silent: { label: "Silent", file: null },
};

/** Android 8+ ties a sound to a channel, so each sound gets its own (named) channel. */
const channelId = (sound: AlertSound) => `orbit_prayer_${sound}`;

async function ensureChannels() {
  if (Capacitor.getPlatform() !== "android") return;
  for (const [key, sound] of Object.entries(ALERT_SOUNDS) as Array<[AlertSound, (typeof ALERT_SOUNDS)[AlertSound]]>) {
    await LocalNotifications.createChannel({
      id: channelId(key),
      name: `Prayer alerts · ${sound.label}`,
      description: "Reminders at prayer times",
      // Silent still shows the alert, just without sound.
      importance: key === "silent" ? 2 : 4,
      sound: sound.file ?? undefined,
      vibration: key !== "silent",
      visibility: 1,
    }).catch(() => {});
  }
  await LocalNotifications.createChannel({
    id: ADHKAR_CHANNEL,
    name: "Adhkār reminders",
    description: "Morning and evening remembrance",
    importance: 3,
    visibility: 1,
  }).catch(() => {});
  await LocalNotifications.createChannel({
    id: RAMADAN_CHANNEL,
    name: "Ramadan · suhoor & iftar",
    description: "Suhoor reminders and iftar alerts during Ramadan",
    importance: 4,
    sound: ALERT_SOUNDS.chime.file ?? undefined,
    vibration: true,
    visibility: 1,
  }).catch(() => {});
}

export type ExactAlarmState = "granted" | "denied" | "unsupported";

/** Android 12+: whether alerts may fire on the minute. Without it Android may delay them. */
export async function getExactAlarmState(): Promise<ExactAlarmState> {
  if (Capacitor.getPlatform() !== "android") return "unsupported";
  try {
    const { exact_alarm } = await LocalNotifications.checkExactNotificationSetting();
    return exact_alarm === "granted" ? "granted" : "denied";
  } catch {
    return "unsupported";
  }
}

/** Opens Android's "Alarms & reminders" screen for Orbit. */
export async function openExactAlarmSettings(): Promise<ExactAlarmState> {
  try {
    const { exact_alarm } = await LocalNotifications.changeExactNotificationSetting();
    return exact_alarm === "granted" ? "granted" : "denied";
  } catch {
    return "unsupported";
  }
}

export type NotificationPermission = "granted" | "denied" | "prompt" | "unsupported";

export async function getNotificationPermission(): Promise<NotificationPermission> {
  try {
    const { display } = await LocalNotifications.checkPermissions();
    return display === "granted" ? "granted" : display === "denied" ? "denied" : "prompt";
  } catch {
    return "unsupported";
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  try {
    const { display } = await LocalNotifications.requestPermissions();
    return display === "granted" ? "granted" : display === "denied" ? "denied" : "prompt";
  } catch {
    return "unsupported";
  }
}

async function cancelOurs() {
  const { notifications } = await LocalNotifications.getPending();
  const ours = notifications.filter((item) => item.id >= ID_BASE && item.id < ID_BASE + 1000);

  if (ours.length > 0) {
    await LocalNotifications.cancel({ notifications: ours.map(({ id }) => ({ id })) });
  }
}

/**
 * Replaces all scheduled prayer alerts with the next week's worth.
 * Called on start, on resume and whenever the location or settings change.
 */
export async function syncPrayerNotifications({
  calc,
  today,
  settings,
  timeZone,
  hour12,
  locationLabel,
  jamaah,
  adhkarReminders = false,
  ramadan,
  hijriMethod = "ummalqura",
  hijriAdjustment = 0,
  kahfReminder = false,
}: {
  calc: PrayerCalculator;
  today: Date;
  settings: NotificationSettings;
  timeZone: string;
  hour12: boolean;
  locationLabel: string;
  jamaah?: JamaahSettings;
  adhkarReminders?: boolean;
  ramadan?: RamadanSettings;
  hijriMethod?: HijriMethodKey;
  hijriAdjustment?: number;
  /** Friday-morning reminder to read Sūrat al-Kahf. */
  kahfReminder?: boolean;
}) {
  try {
    if ((await getNotificationPermission()) !== "granted") {
      return;
    }

    await cancelOurs();
    await ensureChannels();

    const ramadanAlerts = Boolean(ramadan?.enabled && (ramadan.suhoorReminder || ramadan.iftarAlert));
    if (!settings.enabled && !adhkarReminders && !ramadanAlerts && !kahfReminder) {
      return;
    }

    // Never schedule as "exact" without the permission: the plugin would open the system
    // settings screen on every sync (every time the app comes back to the foreground).
    const exact = (await getExactAlarmState()) !== "denied";
    const daysAhead = alertDaysAhead();
    const now = Date.now();
    const notifications = [];

    for (let offset = 0; offset < daysAhead; offset += 1) {
      const day = shiftDay(today, offset);
      const times = calc(day);

      if (ramadan && ramadanAlerts && isRamadan(getHijriParts(day, hijriMethod, hijriAdjustment))) {
        const fajr = times.fajr;
        const iftar = times.maghrib;
        if (ramadan.suhoorReminder && isValidTime(fajr)) {
          const at = new Date(fajr.getTime() - ramadan.suhoorMinutes * 60000);
          if (at.getTime() > now) {
            const imsak = new Date(fajr.getTime() - ramadan.imsakMinutes * 60000);
            notifications.push({
              id: RAMADAN_ID_BASE + offset * 2,
              title: t("Suhoor time"),
              body: `${ramadan.imsakMinutes > 0 ? `${t("Imsak")} ${formatClock(imsak, timeZone, hour12)} · ` : ""}${t("Fajr")} ${formatClock(fajr, timeZone, hour12)} · ${locationLabel}`,
              schedule: { at, allowWhileIdle: true },
              channelId: RAMADAN_CHANNEL,
              isExactNotification: exact,
            });
          }
        }
        if (ramadan.iftarAlert && isValidTime(iftar) && iftar.getTime() > now) {
          notifications.push({
            id: RAMADAN_ID_BASE + offset * 2 + 1,
            title: t("Iftar time"),
            body: `${t("Maghrib")} ${formatClock(iftar, timeZone, hour12)} · ${t("Allāhumma laka ṣumtu wa ʿalā rizqika afṭartu.")}`,
            schedule: { at: iftar, allowWhileIdle: true },
            channelId: RAMADAN_CHANNEL,
            isExactNotification: exact,
          });
        }
      }

      // Friday: a gentle reminder two hours after sunrise to read al-Kahf.
      if (kahfReminder && day.getDay() === 5 && isValidTime(times.sunrise)) {
        const at = new Date(times.sunrise.getTime() + 2 * 3600000);
        if (at.getTime() > now) {
          notifications.push({
            id: KAHF_ID_BASE + offset,
            title: t("Jumuʿah Mubarak"),
            body: t("Read Sūrat al-Kahf today and send abundant ṣalawāt on the Prophet ﷺ."),
            schedule: { at, allowWhileIdle: true },
            channelId: ADHKAR_CHANNEL,
            isExactNotification: false,
          });
        }
      }

      if (adhkarReminders) {
        const reminders = [
          { session: "morning", base: times.fajr, title: t("Morning adhkār"), index: 0 },
          { session: "evening", base: times.asr, title: t("Evening adhkār"), index: 1 },
        ];
        for (const reminder of reminders) {
          if (!isValidTime(reminder.base)) continue;
          const at = new Date(reminder.base.getTime() + ADHKAR_DELAY_MINUTES * 60000);
          if (at.getTime() <= now) continue;
          notifications.push({
            id: ADHKAR_ID_BASE + offset * 2 + reminder.index,
            title: reminder.title,
            body: t("A few minutes of remembrance. Tap to open your adhkār."),
            schedule: { at, allowWhileIdle: true },
            channelId: ADHKAR_CHANNEL,
            isExactNotification: false,
            extra: { open: "adhkar", session: reminder.session },
          });
        }
      }

      if (!settings.enabled) {
        continue;
      }

      for (const [index, key] of FARD_KEYS.entries()) {
        const time = times[key];

        if (!settings[key] || !isValidTime(time)) {
          continue;
        }

        const at = new Date(time.getTime() - settings.minutesBefore * 60000);
        if (at.getTime() <= now) {
          continue;
        }

        const name = prayerLabel(key, day);
        const sound = key === "fajr" ? settings.fajrSound : settings.sound;
        const jamaahTime = jamaah ? getJamaahTime(key, day, time, jamaah, timeZone) : null;
        notifications.push({
          id: ID_BASE + offset * 10 + index,
          title:
            settings.minutesBefore > 0
              ? t("{prayer} in {n} min", { prayer: name, n: settings.minutesBefore })
              : t("It's time for {prayer}", { prayer: name }),
          body: `${name} ${formatClock(time, timeZone, hour12)}${
            jamaahTime ? ` · ${t("Jamāʿah")} ${formatClock(jamaahTime, timeZone, hour12)}` : ""
          } · ${locationLabel}`,
          schedule: { at, allowWhileIdle: true },
          channelId: channelId(sound),
          // iOS plays bundled files by name; others fall back to the default sound.
          sound: ALERT_SOUNDS[sound].file ?? undefined,
          isExactNotification: exact,
        });
      }
    }

    // Everything above runs out after `daysAhead` days unless the app is opened again.
    if (notifications.length > 0) {
      const lastDay = calc(shiftDay(today, daysAhead - 1));
      const at = isValidTime(lastDay.dhuhr) ? lastDay.dhuhr : null;
      if (at && at.getTime() > now) {
        notifications.push({
          id: KEEP_GOING_ID,
          title: t("Keep your prayer alerts going"),
          body: t("Open Orbit to schedule the next weeks of alerts."),
          schedule: { at: new Date(at.getTime() - 3600000), allowWhileIdle: true },
          channelId: ADHKAR_CHANNEL,
          isExactNotification: false,
        });
      }
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // Notifications are best-effort; never let them break the app.
  }
}
