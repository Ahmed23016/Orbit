/**
 * What stands between Orbit's alerts and the person: what the phone reports, in order of how serious
 * it is, and what is known from trying an alert. Pure, so the rules can be tested; the phone is asked
 * in services/alertCheck.ts.
 */
import type { AppSettings, NotificationSettings } from "./settings";

/** One kind of alert in Android's settings: whether it is on there, whether it sounds, and with what. */
export type ChannelReport = {
  on: boolean;
  sound: boolean;
  /** The name of a sound chosen in Android; null while it is still the phone's own. */
  name: string | null;
};

export type PhoneReport = {
  /** Notifications as a whole. */
  allowed: boolean;
  /** Android 12 and later: on the minute. Null where nothing has to be allowed for that. */
  exact: boolean | null;
  /** Android's own battery limit for Orbit. Null when the phone doesn't tell. */
  restricted: boolean | null;
  /** The volume of notifications is off, or the phone is on silent, right now. Null when unknown. */
  muted: boolean | null;
  /** Do Not Disturb is on right now. Null when unknown. */
  dnd: boolean | null;
  /** By channel; empty before Android 8 and elsewhere. */
  channels: Record<string, ChannelReport>;
  /** The last time the alerts were handed over it went wrong. */
  failed: boolean;
};

/** Android ties a sound to a channel, so each sound has one. Fajr's own sound is chosen apart. */
export const prayerChannel = (sound: NotificationSettings["sound"], fajr = false) =>
  `orbit_prayer_${sound}${sound === "own" && fajr ? "_fajr" : ""}`;

/** The channels the prayer alerts really use now. */
export function channelsInUse(alerts: NotificationSettings) {
  const others = (["dhuhr", "asr", "maghrib", "isha"] as const).some((key) => alerts[key]);
  return [
    ...(others ? [{ id: prayerChannel(alerts.sound), silent: alerts.sound === "silent" }] : []),
    ...(alerts.fajr ? [{ id: prayerChannel(alerts.fajrSound, true), silent: alerts.fajrSound === "silent" }] : []),
  ].filter((channel, index, all) => all.findIndex(({ id }) => id === channel.id) === index);
}

/** `channel` says which one, for the way to it. */
export type AlertProblem =
  | { kind: "blocked" | "failed" | "battery" | "late" }
  | { kind: "off" | "mute"; channel: string };

/**
 * Everything that stops, silences or delays the alerts for good, the most serious first. A phone that is
 * on silent just now isn't one of them: that is usually meant, and passes. `others`: something else than
 * the prayer alerts is on that has to come through too (adhkār, fasts, suhoor).
 */
export function findProblems(phone: PhoneReport, alerts: NotificationSettings, others = false): AlertProblem[] {
  if (!alerts.enabled && !others) return [];
  if (!phone.allowed) return [{ kind: "blocked" }];
  const problems: AlertProblem[] = [];
  const used = (alerts.enabled ? channelsInUse(alerts) : []).flatMap(({ id, silent }) => (phone.channels[id] ? [{ id, silent, ...phone.channels[id] }] : []));
  const off = used.find((channel) => !channel.on);
  const mute = used.find((channel) => channel.on && !channel.sound && !channel.silent);
  if (phone.failed) problems.push({ kind: "failed" });
  if (off) problems.push({ kind: "off", channel: off.id });
  if (phone.restricted) problems.push({ kind: "battery" });
  if (mute) problems.push({ kind: "mute", channel: mute.id });
  if (phone.exact === false) problems.push({ kind: "late" });
  return problems;
}

/** How many of the reminders besides the prayer alerts are on. */
export function otherRemindersOn(settings: AppSettings) {
  const { ramadan } = settings;
  return [
    settings.adhkarReminders.enabled,
    settings.fastingReminders,
    settings.jumuah.kahfReminder,
    settings.qiblaSunReminder,
    ramadan.enabled && ramadan.suhoorReminder,
    ramadan.enabled && ramadan.iftarAlert,
  ].filter(Boolean).length;
}

// ---------- Trying an alert ----------

export type TestAnswer = "yes" | "silent" | "nothing";
/** Kept on the device, so that whoever comes back after an hour is still asked. */
export type AlertTest = {
  /** When the test alert comes or came; null when none was asked for. */
  at: number | null;
  /** The one after an hour, with the phone left alone. */
  later: boolean;
  answer: TestAnswer | null;
};
export const NO_TEST: AlertTest = { at: null, later: false, answer: null };
export const TEST_SECONDS = 10;
export const LATER_MINUTES = 60;

const DAY = 86400000;
export type TestStep = "idle" | "coming" | "waiting" | "ask" | TestAnswer;

/** Where someone is with trying: a test and its answer count for a day, then it starts again. */
export function testStep(test: AlertTest, now: number): TestStep {
  if (test.at === null || now - test.at > DAY) return "idle";
  if (now < test.at) {
    // A clock that was set back, or a test from another phone: nothing is coming.
    if (test.at - now > (LATER_MINUTES + 1) * 60000) return "idle";
    return test.later ? "waiting" : "coming";
  }
  return test.answer ?? "ask";
}
