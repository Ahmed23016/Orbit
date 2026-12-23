import { adhkarFor } from "@/lib/orbit/adhkar";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Preferences } from "@capacitor/preferences";

import {
  FARD_KEYS,
  type FardKey,
  dayKey,
  isValidTime,
  prayerLabel,
  shiftDay,
  type PrayerCalculator,
} from "@/lib/orbit/schedule";
import { isRamadan } from "@/lib/orbit/events";
import { getJamaahTime } from "@/lib/orbit/jamaah";
import { inQuietHours, type AlertSound, type JamaahSettings, type NotificationSettings, type QuietHours, type RamadanSettings } from "@/lib/orbit/settings";
import { formatClock, getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey } from "@/lib/orbit/types";
import { t } from "@/lib/i18n";
import { logError } from "@/services/errorLog";
import type { DayReminder } from "@/lib/orbit/reminders";

/** Our notification ids live in this range so we never cancel anything else. */
const ID_BASE = 7000;
const RAMADAN_ID_BASE = ID_BASE + 700;
const ADHKAR_ID_BASE = ID_BASE + 850;
const KAHF_ID_BASE = ID_BASE + 950;
/** Fasting, Hijri dates, ḥawl and eclipse reminders: 7600–7649. */
const PERSONAL_ID_BASE = ID_BASE + 600;
const KEEP_GOING_ID = ID_BASE + 999;
const SNOOZE_ID = ID_BASE + 990;
const RUNNER_ID_BASE = ID_BASE + 1000;
/** Days of alerts handed to the background runner beyond the app's own window. */
const BACKGROUND_DAYS = 60;
const RUNNER_LABEL = "com.orbit.prayertimes.background";

/**
 * Hands the precomputed alerts to the background runner (public/runners/background.js), which
 * schedules the ones due in the next days about twice a day, even if the app is never opened.
 * `coveredUntil` is where the app's own alerts end, so the runner never schedules a duplicate.
 */
async function saveBackgroundPlan(
  plan: Array<{ id: number; title: string; body: string; schedule?: { at?: Date }; channelId?: string; sound?: string; actionTypeId?: string; extra?: unknown }>,
  daysAhead: number,
  today: Date,
  calc: PrayerCalculator
) {
  if (!Capacitor.isNativePlatform()) return;
  const coveredUntil = calc(shiftDay(today, daysAhead)).fajr.getTime();
  const details = {
    coveredUntil,
    plan: plan
      .filter((alert) => alert.schedule?.at)
      .map((alert) => ({
        id: alert.id,
        title: alert.title,
        body: alert.body,
        at: alert.schedule!.at!.getTime(),
        channelId: alert.channelId,
        sound: alert.sound,
        actionTypeId: alert.actionTypeId,
        extra: alert.extra,
      })),
  };
  try {
    const { BackgroundRunner } = await import("@capacitor/background-runner");
    // The runner may not answer while the app is in the foreground; don't wait on it for long.
    await Promise.race([
      BackgroundRunner.dispatchEvent({ label: RUNNER_LABEL, event: "savePlan", details }),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch (error) {
    logError("background plan", error);
  }
}

/** Action buttons on prayer alerts. */
export const PRAYER_ACTION_TYPE = "ORBIT_PRAYER";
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

export type AlertStatus = { at: number; ok: boolean; count: number; until: number | null };
const ALERT_STATUS_KEY = "orbit:alert-status";

async function saveAlertStatus(status: AlertStatus) {
  await Preferences.set({ key: ALERT_STATUS_KEY, value: JSON.stringify(status) }).catch(() => {});
}

/** The result of the last alert sync, for Settings → Alerts. */
export async function getAlertStatus(): Promise<AlertStatus | null> {
  try {
    const { value } = await Preferences.get({ key: ALERT_STATUS_KEY });
    return value ? (JSON.parse(value) as AlertStatus) : null;
  } catch {
    return null;
  }
}

let actionsRegistered = false;

/** "Prayed ✓" and "Remind in 10 min" on each prayer alert (registered once per launch and language). */
async function registerActions() {
  if (actionsRegistered) return;
  await LocalNotifications.registerActionTypes({
    types: [
      {
        id: PRAYER_ACTION_TYPE,
        actions: [
          { id: "prayed", title: t("Prayed ✓") },
          { id: "snooze", title: t("Remind in 10 min") },
        ],
      },
    ],
  }).catch(() => {});
  actionsRegistered = true;
}

/** Re-registers the action titles after the language changes. */
export function resetAlertActions() {
  actionsRegistered = false;
}

type PrayerSlot = { prayer: FardKey; day: string };

/**
 * The "Remind in 10 min" action: one more alert for the same prayer. It keeps what the first alert
 * knew (which prayer, which day), so its own buttons work too.
 */
export async function snoozePrayerAlert(title: string, body: string, slot: PrayerSlot, sound: AlertSound) {
  try {
    await ensureChannels();
    await registerActions();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: SNOOZE_ID,
          title,
          body,
          schedule: { at: new Date(Date.now() + 10 * 60000), allowWhileIdle: true },
          channelId: channelId(sound),
          sound: ALERT_SOUNDS[sound].file ?? undefined,
          actionTypeId: PRAYER_ACTION_TYPE,
          extra: slot,
          // As for the other alerts: asking for exact without the permission opens the settings.
          isExactNotification: (await getExactAlarmState()) !== "denied",
        },
      ],
    });
    return true;
  } catch (error) {
    logError("snooze", error);
    return false;
  }
}

/** The prayer was marked before its "Remind in 10 min" came: no need to remind any more. */
export async function cancelSnooze(slot: PrayerSlot) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { notifications } = await LocalNotifications.getPending();
    const pending = notifications.find((item) => item.id === SNOOZE_ID);
    const extra = pending?.extra as Partial<PrayerSlot> | undefined;
    if (extra?.prayer === slot.prayer && extra.day === slot.day) {
      await LocalNotifications.cancel({ notifications: [{ id: SNOOZE_ID }] });
    }
  } catch (error) {
    logError("snooze cancel", error);
  }
}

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

/** `keepSnooze`: a "Remind in 10 min" someone just asked for survives a refresh of the schedule. */
async function cancelOurs(keepSnooze: boolean) {
  const { notifications } = await LocalNotifications.getPending();
  // 7000–7999: scheduled by the app; 8000–8999: topped up by the background runner.
  const ours = notifications.filter((item) => item.id >= ID_BASE && item.id < ID_BASE + 2000 && !(keepSnooze && item.id === SNOOZE_ID));

  if (ours.length > 0) {
    await LocalNotifications.cancel({ notifications: ours.map(({ id }) => ({ id })) });
  }
}

/**
 * Replaces all scheduled prayer alerts with the next week's worth.
 * Called on start, on resume and whenever the location or settings change.
 */
/** The adhkār sessions (morning, evening) fully said on `day` ("2026-11-29"), from the adhkār store. */
async function adhkarSessionsDone(day: string): Promise<Set<string>> {
  try {
    const { value } = await Preferences.get({ key: "orbit:adhkar" });
    const store = value ? (JSON.parse(value) as { day?: string; counts?: Record<string, number> }) : null;
    if (!store || store.day !== day || !store.counts) return new Set();
    const counts = store.counts;
    return new Set(
      (["morning", "evening"] as const).filter((session) =>
        adhkarFor(session).every((item) => (counts[`${session}:${item.id}`] ?? 0) >= item.repeat)
      )
    );
  } catch {
    return new Set();
  }
}

/** Once a session's adhkār are all said, today's reminder for it is no longer needed. */
export async function cancelTodaysAdhkarAlert(session: "morning" | "evening") {
  try {
    const { notifications } = await LocalNotifications.getPending();
    const today = new Date().toDateString();
    const ids = notifications
      .filter((alert) => {
        const extra = alert.extra as { open?: string; session?: string } | undefined;
        const at = alert.schedule?.at ? new Date(alert.schedule.at) : null;
        return extra?.open === "adhkar" && extra.session === session && at !== null && at.toDateString() === today;
      })
      .map((alert) => ({ id: alert.id }));
    if (ids.length) await LocalNotifications.cancel({ notifications: ids });
  } catch (error) {
    logError("adhkār alert cancel", error);
  }
}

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
  quietHours,
  dayReminders,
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
  /** Prayer alerts falling in this window are skipped (Fajr optionally kept). */
  quietHours?: QuietHours;
  /** Personal reminders for a day (sunnah fasts, Hijri dates, ḥawl, eclipses). */
  dayReminders?: (day: Date) => DayReminder[];
}) {
  try {
    if ((await getNotificationPermission()) !== "granted") {
      return;
    }

    await cancelOurs(settings.enabled);
    await ensureChannels();
    await registerActions();

    const ramadanAlerts = Boolean(ramadan?.enabled && (ramadan.suhoorReminder || ramadan.iftarAlert));
    if (!settings.enabled && !adhkarReminders && !ramadanAlerts && !kahfReminder && !dayReminders) {
      return;
    }

    // Never schedule as "exact" without the permission: the plugin would open the system
    // settings screen on every sync (every time the app comes back to the foreground).
    const exact = (await getExactAlarmState()) !== "denied";
    const adhkarDoneToday = await adhkarSessionsDone(dayKey(today));
    const daysAhead = alertDaysAhead();
    const now = Date.now();
    type Alert = Parameters<typeof LocalNotifications.schedule>[0]["notifications"][number];
    /** Every alert for the days [from, to) after `today`. */
    const build = (from: number, to: number) => {
      const notifications: Alert[] = [];
    for (let offset = from; offset < to; offset += 1) {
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

      // Personal reminders: at most two a day, in their own id range.
      for (const [index, reminder] of (dayReminders?.(day) ?? []).slice(0, 2).entries()) {
        if (reminder.at.getTime() <= now) continue;
        notifications.push({
          id: PERSONAL_ID_BASE + offset * 2 + index,
          title: reminder.title,
          body: reminder.body,
          schedule: { at: reminder.at, allowWhileIdle: true },
          channelId: ADHKAR_CHANNEL,
          isExactNotification: false,
        });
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
          // Already said today's adhkār? Then no reminder for them.
          if (offset === 0 && adhkarDoneToday.has(reminder.session)) continue;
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

        const lead = settings.perPrayer?.[key] ?? settings.minutesBefore;
        const at = new Date(time.getTime() - lead * 60000);
        const jamaahTime = jamaah ? getJamaahTime(key, day, time, jamaah, timeZone) : null;
        const name = prayerLabel(key, day);

        // Leaving for the mosque: an extra alert before the jamāʿah, in its own id slot (5–9).
        if (jamaahTime && settings.jamaahMinutes > 0) {
          const leaveAt = new Date(jamaahTime.getTime() - settings.jamaahMinutes * 60000);
          const quiet = quietHours?.enabled && !(key === "fajr" && quietHours.keepFajr) && inQuietHours(formatClock(leaveAt, timeZone, false), quietHours);
          if (leaveAt.getTime() > now && !quiet) {
            notifications.push({
              id: ID_BASE + offset * 10 + 5 + index,
              title: t("{prayer} jamāʿah in {n} min", { prayer: name, n: settings.jamaahMinutes }),
              body: `${t("Jamāʿah")} ${formatClock(jamaahTime, timeZone, hour12)}${jamaah?.mosqueName ? ` · ${jamaah.mosqueName}` : ""}`,
              schedule: { at: leaveAt, allowWhileIdle: true },
              channelId: channelId(settings.sound),
              extra: { prayer: key, day: dayKey(day) },
              sound: ALERT_SOUNDS[settings.sound].file ?? undefined,
              isExactNotification: exact,
            });
          }
        }

        if (at.getTime() <= now) {
          continue;
        }
        if (
          quietHours?.enabled &&
          !(key === "fajr" && quietHours.keepFajr) &&
          inQuietHours(formatClock(at, timeZone, false), quietHours)
        ) {
          continue;
        }

        const sound = key === "fajr" ? settings.fajrSound : settings.sound;
        notifications.push({
          id: ID_BASE + offset * 10 + index,
          title: lead > 0 ? t("{prayer} in {n} min", { prayer: name, n: lead }) : t("It's time for {prayer}", { prayer: name }),
          body: `${name} ${formatClock(time, timeZone, hour12)}${
            jamaahTime ? ` · ${t("Jamāʿah")} ${formatClock(jamaahTime, timeZone, hour12)}` : ""
          } · ${locationLabel}`,
          schedule: { at, allowWhileIdle: true },
          channelId: channelId(sound),
          actionTypeId: PRAYER_ACTION_TYPE,
          extra: { prayer: key, day: dayKey(day) },
          // iOS plays bundled files by name; others fall back to the default sound.
          sound: ALERT_SOUNDS[sound].file ?? undefined,
          isExactNotification: exact,
        });
      }
    }
      return notifications;
    };

    const built = build(0, daysAhead);
    // iOS keeps only 64 pending alerts: keep the soonest.
    const notifications =
      Capacitor.getPlatform() === "ios"
        ? [...built].sort((a, b) => (a.schedule?.at?.getTime() ?? 0) - (b.schedule?.at?.getTime() ?? 0)).slice(0, 63)
        : built;

    // Beyond the app's own window, the background runner keeps alerts coming for about two more
    // months without the app being opened (Android and iOS; it tops up from a precomputed plan).
    const plan = Capacitor.isNativePlatform()
      ? build(daysAhead, daysAhead + BACKGROUND_DAYS)
          .slice(0, 998)
          .map((alert, index) => ({ ...alert, id: RUNNER_ID_BASE + index }))
      : [];
    const coverageDays = daysAhead + (plan.length ? BACKGROUND_DAYS : 0);

    // Everything runs out after `coverageDays` unless the app is opened again: say so in time.
    const keepGoing = (() => {
      const lastDay = calc(shiftDay(today, coverageDays - 1));
      const at = isValidTime(lastDay.dhuhr) ? new Date(lastDay.dhuhr.getTime() - 3600000) : null;
      if (!at || at.getTime() <= now || (notifications.length === 0 && plan.length === 0)) return null;
      return {
        id: plan.length ? RUNNER_ID_BASE + 999 : KEEP_GOING_ID,
        title: t("Keep your prayer alerts going"),
        body: t("Open Orbit to schedule the next weeks of alerts."),
        schedule: { at, allowWhileIdle: true },
        channelId: ADHKAR_CHANNEL,
        isExactNotification: false,
      } satisfies Alert;
    })();
    if (keepGoing) (plan.length ? plan : notifications).push(keepGoing);

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
    await saveBackgroundPlan(plan, daysAhead, today, calc);

    // What Settings → Alerts shows: how far ahead alerts are covered.
    const lastAt = [...notifications, ...plan].reduce((max, alert) => {
      const at = alert.schedule?.at?.getTime() ?? 0;
      return at > max ? at : max;
    }, 0);
    await saveAlertStatus({ at: Date.now(), ok: true, count: notifications.length + plan.length, until: lastAt || null });
  } catch (error) {
    // Notifications are best-effort; never let them break the app, but keep a record.
    logError("alert sync", error);
    await saveAlertStatus({ at: Date.now(), ok: false, count: 0, until: null });
  }
}
