import { adhkarFor } from "@/lib/orbit/adhkar";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Preferences } from "@capacitor/preferences";

import { ID_BASE, planAlerts, type AlertExtra, type AlertPlanInput, type PlannedAlert } from "@/lib/orbit/alertPlan";
import { dayKey, isValidTime, shiftDay, type FardKey, type PrayerCalculator } from "@/lib/orbit/schedule";
import type { AlertSound } from "@/lib/orbit/settings";
import { t } from "@/lib/i18n";
import { logError } from "@/services/errorLog";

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

type PrayerSlot = AlertExtra & { prayer: FardKey; day: string };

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

/**
 * One change to the schedule at a time: a prayer marked while the alerts are being renewed must not
 * get its alert back.
 */
let queue: Promise<unknown> = Promise.resolve();
function inTurn(task: () => Promise<void>) {
  queue = queue.then(task, task);
  return queue;
}

/** These prayers are marked: whatever still comes for them (also a "Remind in 10 min") is dropped. */
export function cancelPrayerAlerts(day: string, prayers: FardKey[]) {
  return inTurn(async () => {
    try {
      const { notifications } = await LocalNotifications.getPending();
      const ids = notifications
        .filter(({ id, extra }) => {
          const slot = extra as AlertExtra | undefined;
          if (id < ID_BASE || id >= ID_BASE + 2000 || slot?.day !== day || !slot.prayer) return false;
          return [slot.prayer, ...(slot.also ? [slot.also] : [])].every((prayer) => prayers.includes(prayer));
        })
        .map(({ id }) => ({ id }));
      if (ids.length) await LocalNotifications.cancel({ notifications: ids });
    } catch (error) {
      logError("prayer alert cancel", error);
    }
  });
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

/** A planned alert the way the phone wants it. */
function toNotification(alert: PlannedAlert, exactAllowed: boolean) {
  const prayer = alert.sound !== undefined;
  return {
    id: alert.id,
    title: alert.title,
    body: alert.body,
    schedule: { at: alert.at, allowWhileIdle: true },
    channelId: prayer ? channelId(alert.sound!) : alert.kind === "suhoor" || alert.kind === "iftar" ? RAMADAN_CHANNEL : ADHKAR_CHANNEL,
    // iOS plays bundled files by name; others fall back to the default sound.
    sound: prayer ? (ALERT_SOUNDS[alert.sound!].file ?? undefined) : undefined,
    actionTypeId: alert.actions ? PRAYER_ACTION_TYPE : undefined,
    extra: alert.extra,
    isExactNotification: alert.exact && exactAllowed,
  };
}

/**
 * Replaces all scheduled prayer alerts with the next week's worth.
 * Called on start, on resume and whenever the location or settings change.
 */
export function syncPrayerNotifications(input: Omit<AlertPlanInput, "now" | "adhkarDone">) {
  return inTurn(() => renewAlerts(input));
}

async function renewAlerts(input: Omit<AlertPlanInput, "now" | "adhkarDone">) {
  const { calc, today, settings, ramadan } = input;
  try {
    if ((await getNotificationPermission()) !== "granted") {
      return;
    }

    await cancelOurs(settings.enabled);
    await ensureChannels();
    await registerActions();

    const ramadanAlerts = Boolean(ramadan?.enabled && (ramadan.suhoorReminder || ramadan.iftarAlert));
    if (!settings.enabled && !input.adhkarReminders && !ramadanAlerts && !input.kahfReminder && !input.dayReminders) {
      return;
    }

    // Never schedule as "exact" without the permission: the plugin would open the system
    // settings screen on every sync (every time the app comes back to the foreground).
    const exact = (await getExactAlarmState()) !== "denied";
    const adhkarDone = await adhkarSessionsDone(dayKey(today));
    const daysAhead = alertDaysAhead();
    const now = Date.now();
    type Alert = Parameters<typeof LocalNotifications.schedule>[0]["notifications"][number];
    const build = (from: number, to: number): Alert[] =>
      planAlerts({ ...input, now: new Date(now), adhkarDone }, from, to).map((alert) => toNotification(alert, exact));

    // From yesterday: its Isha, or a reminder for it, can still come after midnight.
    const built = build(-1, daysAhead);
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
