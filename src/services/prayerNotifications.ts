import { adhkarFor } from "@/lib/orbit/adhkar";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Preferences } from "@capacitor/preferences";

import {
  KEEP_GOING_ID,
  SNOOZE_ID,
  SOUND_FILES,
  alertRoom,
  alertSoundFile,
  fitAlerts,
  isLeftover,
  isOrbitAlert,
  keepGoingAt,
  planAlerts,
  type AlertExtra,
  type AlertPlanInput,
  type PlannedAlert,
} from "@/lib/orbit/alertPlan";
import { prayerChannel } from "@/lib/orbit/alertHealth";
import { dayKey, shiftDay, type FardKey } from "@/lib/orbit/schedule";
import type { AlertSound } from "@/lib/orbit/settings";
import { t } from "@/lib/i18n";
import { logError } from "@/services/errorLog";

const RUNNER_LABEL = "com.orbit.prayertimes.background";

type Alert = Parameters<typeof LocalNotifications.schedule>[0]["notifications"][number];

/**
 * iOS only: what doesn't fit in the phone's own list of 64 goes to the background runner
 * (public/runners/background.js), which adds the ones due in the next days whenever iOS lets it run.
 * That is never certain, so `keepGoingAt` asks to open Orbit before the phone's own list ends.
 * Android has room for two months of alerts and restores them itself after a restart, so it needs no
 * helper. (Until 2.7.0 it had one, and that one read the times in the wrong time zone.)
 */
async function saveBackgroundPlan(plan: Alert[], coveredUntil: number) {
  if (Capacitor.getPlatform() !== "ios") return;
  const details = {
    coveredUntil,
    plan: plan.map((alert) => ({
      id: alert.id,
      title: alert.title,
      body: alert.body,
      at: alert.schedule!.at!.getTime(),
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

const ADHKAR_CHANNEL = "orbit_adhkar";
const RAMADAN_CHANNEL = "orbit_ramadan";

export const ALERT_SOUNDS: Record<AlertSound, { label: string; file: string | null }> = {
  chime: { label: "Soft chime", file: SOUND_FILES.chime },
  bowl: { label: "Singing bowl", file: SOUND_FILES.bowl },
  bells: { label: "Bells", file: SOUND_FILES.bells },
  dawn: { label: "Dawn", file: SOUND_FILES.dawn },
  default: { label: "Phone default", file: SOUND_FILES.default },
  silent: { label: "Silent", file: SOUND_FILES.silent },
  /** Android only: chosen in its settings, for Fajr apart. */
  own: { label: "Your own sound", file: SOUND_FILES.own },
};

export type AlertStatus = { at: number; ok: boolean; count: number; until: number | null };
const ALERT_STATUS_KEY = "orbit:alert-status";

/** Told to whoever shows the status, on `window`. */
export const ALERT_STATUS_EVENT = "orbit:alert-status";

async function saveAlertStatus(status: AlertStatus) {
  await Preferences.set({ key: ALERT_STATUS_KEY, value: JSON.stringify(status) }).catch(() => {});
  window.dispatchEvent(new Event(ALERT_STATUS_EVENT));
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
export async function snoozePrayerAlert(title: string, body: string, slot: PrayerSlot, sound: AlertSound, at: Date) {
  try {
    await ensureChannels();
    await registerActions();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: SNOOZE_ID,
          title,
          body,
          schedule: { at, allowWhileIdle: true },
          channelId: prayerChannel(sound, slot.prayer === "fajr"),
          sound: alertSoundFile({ kind: "prayer", sound }, Capacitor.getPlatform()),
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
          if (!isOrbitAlert(id) || slot?.day !== day || !slot.prayer) return false;
          return [slot.prayer, ...(slot.also ? [slot.also] : [])].every((prayer) => prayers.includes(prayer));
        })
        .map(({ id }) => ({ id }));
      if (ids.length) await LocalNotifications.cancel({ notifications: ids });
    } catch (error) {
      logError("prayer alert cancel", error);
    }
  });
}

/** Android's list of sounds and importance per kind of alert; a name follows the app's language. */
export async function ensureChannels() {
  if (Capacitor.getPlatform() !== "android") return;
  for (const [key, sound] of Object.entries(ALERT_SOUNDS) as Array<[AlertSound, (typeof ALERT_SOUNDS)[AlertSound]]>) {
    await LocalNotifications.createChannel({
      id: prayerChannel(key),
      name: `${t("Prayer alerts")} · ${t(sound.label)}`,
      description: t("Reminders at prayer times"),
      // Silent still shows the alert, just without sound.
      importance: key === "silent" ? 2 : 4,
      sound: sound.file ?? undefined,
      vibration: key !== "silent",
      visibility: 1,
    }).catch(() => {});
  }
  await LocalNotifications.createChannel({
    id: prayerChannel("own", true),
    name: `${t("Fajr sound")} · ${t(ALERT_SOUNDS.own.label)}`,
    description: t("Reminders at prayer times"),
    importance: 4,
    vibration: true,
    visibility: 1,
  }).catch(() => {});
  await LocalNotifications.createChannel({
    id: ADHKAR_CHANNEL,
    name: t("Adhkār and other reminders"),
    description: t("Morning and evening adhkār, fasting days and other reminders"),
    importance: 3,
    visibility: 1,
  }).catch(() => {});
  await LocalNotifications.createChannel({
    id: RAMADAN_CHANNEL,
    name: t("Suhoor and iftar"),
    description: t("Suhoor reminders and iftar alerts during Ramadan"),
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
async function cancelOurs(keepSnooze: boolean, keep?: Set<number>) {
  const { notifications } = await LocalNotifications.getPending();
  const ours = notifications.filter(({ id }) => isOrbitAlert(id) && !(keepSnooze && id === SNOOZE_ID) && !keep?.has(id));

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
function toNotification(alert: PlannedAlert, exactAllowed: boolean): Alert {
  const prayer = alert.sound !== undefined;
  return {
    id: alert.id,
    title: alert.title,
    body: alert.body,
    schedule: { at: alert.at, allowWhileIdle: true },
    channelId: prayer ? prayerChannel(alert.sound!, alert.kind === "prayer" && alert.extra?.prayer === "fajr") : alert.kind === "suhoor" || alert.kind === "iftar" ? RAMADAN_CHANNEL : ADHKAR_CHANNEL,
    sound: alertSoundFile(alert, Capacitor.getPlatform()),
    actionTypeId: alert.actions ? PRAYER_ACTION_TYPE : undefined,
    extra: alert.extra,
    isExactNotification: alert.exact && exactAllowed,
  };
}

/** The alerts of the coming two weeks are always planned afresh; those after it only when they changed. */
const NEAR_DAYS = 14;
const FAR_PLAN_KEY = "orbit:alert-far-plan";

/** What identifies a set of planned alerts: when it is the same, they don't have to be planned again. */
function fingerprint(alerts: Alert[]) {
  let hash = 5381;
  for (const char of JSON.stringify(alerts.map((alert) => [alert.id, alert.schedule?.at?.getTime(), alert.title, alert.body, alert.channelId, alert.isExactNotification]))) {
    hash = ((hash * 33) ^ char.charCodeAt(0)) >>> 0;
  }
  return `${alerts.length}:${hash}`;
}

/** Alerts from before yesterday that were never tapped away. */
async function clearLeftovers(today: Date) {
  try {
    const { notifications } = await LocalNotifications.getDeliveredNotifications();
    const old = notifications.filter(({ id }) => isLeftover(id, today));
    if (old.length) await LocalNotifications.removeDeliveredNotifications({ notifications: old });
  } catch {
    // Only tidying up.
  }
}

/**
 * Plans the alerts again for as far ahead as the phone allows.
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

    const ramadanAlerts = Boolean(ramadan?.enabled && (ramadan.suhoorReminder || ramadan.iftarAlert));
    if (!settings.enabled && !input.adhkarReminders && !ramadanAlerts && !input.kahfReminder && !input.dayReminders) {
      await cancelOurs(false);
      await saveBackgroundPlan([], 0);
      await saveAlertStatus({ at: Date.now(), ok: true, count: 0, until: null });
      return;
    }

    await ensureChannels();
    await registerActions();

    // Never schedule as "exact" without the permission: the plugin would open the system
    // settings screen on every sync (every time the app comes back to the foreground).
    const exact = (await getExactAlarmState()) !== "denied";
    const adhkarDone = await adhkarSessionsDone(dayKey(today));
    const platform = Capacitor.getPlatform();
    const room = alertRoom(platform);
    const now = new Date();
    // From yesterday: its Isha, or a reminder for it, can still come after midnight.
    const { planned, rest } = fitAlerts(planAlerts({ ...input, now, adhkarDone }, -1, room.days), room);
    const last = planned.at(-1)?.at;
    const notifications = planned.map((alert) => toNotification(alert, exact));

    const reminder = keepGoingAt(last, today, now, calc);
    if (reminder) {
      notifications.push({
        id: KEEP_GOING_ID,
        title: t("Keep your prayer alerts going"),
        body: t("Open Orbit once and the next alerts are planned."),
        schedule: { at: reminder, allowWhileIdle: true },
        channelId: ADHKAR_CHANNEL,
        sound: alertSoundFile({ kind: "personal" }, platform),
        isExactNotification: false,
      });
    }

    // Planning hundreds of alerts takes a moment and other work has to wait for it. So the far ones
    // stay when they are the same, which they are unless a day has passed or a setting changed.
    const farFrom = calc(shiftDay(today, NEAR_DAYS)).fajr.getTime();
    const far = notifications.filter((alert) => alert.id !== KEEP_GOING_ID && alert.schedule!.at!.getTime() >= farFrom);
    const farIds = new Set(far.map(({ id }) => id));
    const print = fingerprint(far);
    const { value: before } = await Preferences.get({ key: FAR_PLAN_KEY });
    const pending = new Set((await LocalNotifications.getPending()).notifications.map(({ id }) => id));
    const keepFar = before === print && far.every(({ id }) => pending.has(id));

    if (!keepFar) await Preferences.remove({ key: FAR_PLAN_KEY });
    await cancelOurs(settings.enabled, keepFar ? farIds : undefined);
    const fresh = keepFar ? notifications.filter(({ id }) => !farIds.has(id)) : notifications;
    if (fresh.length > 0) {
      await LocalNotifications.schedule({ notifications: fresh });
    }
    if (!keepFar) await Preferences.set({ key: FAR_PLAN_KEY, value: print });
    await clearLeftovers(today);
    await saveBackgroundPlan(rest.map((alert) => toNotification(alert, exact)), last?.getTime() ?? 0);

    // What Settings → Alerts shows: only what the phone itself holds, not what the iOS helper may add.
    await saveAlertStatus({ at: Date.now(), ok: true, count: planned.length, until: last?.getTime() ?? null });
  } catch (error) {
    // Notifications are best-effort; never let them break the app, but keep a record.
    logError("alert sync", error);
    await saveAlertStatus({ at: Date.now(), ok: false, count: 0, until: null });
  }
}
