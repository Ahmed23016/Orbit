/**
 * Which alerts come when. Pure (no phone, no storage), so the rules can be tested; the service in
 * services/prayerNotifications.ts only hands the result to the phone.
 *
 * The rules that keep alerts calm:
 * - one moment, one alert: iftar and Maghrib are the same moment and share one;
 * - what is already prayed (also when joined on a journey) needs no alert any more;
 * - a prayer still unmarked near the end of its time can be mentioned once (`lastCall`);
 * - quiet hours count for everything except suhoor, which is there to wake someone. A reminder that
 *   makes sense at another moment moves out of them instead of disappearing.
 */
import { t } from "@/lib/i18n";
import { isRamadan } from "./events";
import { getPrayerWindows } from "./insights";
import { getJamaahTime } from "./jamaah";
import { IFTAR_DUA } from "./pronunciation";
import { COMBINES } from "./record";
import type { DayReminder } from "./reminders";
import { FARD_KEYS, dayKey, isValidTime, prayerLabel, shiftDay, type FardKey, type PrayerCalculator } from "./schedule";
import { inQuietHours, type AlertSound, type JamaahSettings, type NotificationSettings, type QuietHours, type RamadanSettings } from "./settings";
import { formatClock, getHijriParts } from "./time";
import type { HijriMethodKey } from "./types";

/**
 * An alert's id belongs to its calendar day, not to "how many days from today": the same alert keeps
 * its id tomorrow, so what is already planned can stay, and nothing is planned twice. 64 days of 32
 * alerts each; the days planned at one time (yesterday to `MAX_ALERT_DAYS`) must stay below 64.
 */
export const ALERT_ID_BASE = 10000;
const ID_DAYS = 64;
const IDS_A_DAY = 32;
export const MAX_ALERT_DAYS = 60;
/** Places within a day; each takes as many as it has kinds of alert. */
const SLOT = { prayer: 0, jamaah: 5, lastCall: 10, personal: 15, suhoor: 17, iftar: 18, adhkar: 19, kahf: 21 } as const;

/** Before 2.7.1: 7000–7999 planned by the app, 8000–8999 by the background helper. */
const OLD_IDS = { from: 7000, to: 9000 };
export const SNOOZE_ID = 7990;
export const KEEP_GOING_ID = 7999;

const dayIndex = (day: Date) => Math.round(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86400000) % ID_DAYS;
const alertId = (day: Date, slot: number) => ALERT_ID_BASE + dayIndex(day) * IDS_A_DAY + slot;
const isDayAlert = (id: number) => id >= ALERT_ID_BASE && id < ALERT_ID_BASE + ID_DAYS * IDS_A_DAY;

/** One of Orbit's alerts, also from a version before this one; nothing else is ever cancelled. */
export const isOrbitAlert = (id: number) => isDayAlert(id) || (id >= OLD_IDS.from && id < OLD_IDS.to);

/** An alert still standing in the phone's list from before yesterday. */
export function isLeftover(id: number, today: Date) {
  const day = Math.floor((id - ALERT_ID_BASE) / IDS_A_DAY);
  return isDayAlert(id) && day !== dayIndex(today) && day !== dayIndex(shiftDay(today, -1));
}

const MINUTE = 60000;
const ADHKAR_DELAY_MINUTES = 20;
/**
 * "Not marked yet" is only planned for today and tomorrow and renewed whenever Orbit is opened.
 * Someone who hasn't opened it for days isn't using the tracker, and shouldn't be asked five times a day.
 */
const LAST_CALL_DAYS = 1;

export type AlertExtra = {
  prayer?: FardKey;
  /** Joined with `prayer` on a journey: marked together. */
  also?: FardKey;
  day?: string;
  open?: "adhkar";
  session?: "morning" | "evening";
  /** Minutes before the prayer this alert came; its title counts down to it. */
  lead?: number;
};

export type PlannedAlert = {
  id: number;
  kind: "prayer" | "jamaah" | "last-call" | "suhoor" | "iftar" | "adhkar" | "kahf" | "personal";
  title: string;
  body: string;
  at: Date;
  /** The prayer alert sound; others use their own channel. */
  sound?: AlertSound;
  /** Must come on the minute. */
  exact: boolean;
  /** Has the "Prayed" and "Remind in 10 min" buttons. */
  actions?: boolean;
  extra?: AlertExtra;
};

/** What is known about a day's prayers. Days without a record (the future) are simply empty. */
export type PrayerRecord = (day: Date) => { done: FardKey[]; paused: FardKey[] };

export type AlertPlanInput = {
  calc: PrayerCalculator;
  today: Date;
  now: Date;
  settings: NotificationSettings;
  timeZone: string;
  hour12: boolean;
  locationLabel: string;
  jamaah?: JamaahSettings;
  adhkarReminders?: boolean;
  /** Today's adhkār that are already said. */
  adhkarDone?: Set<string>;
  ramadan?: RamadanSettings;
  hijriMethod?: HijriMethodKey;
  hijriAdjustment?: number;
  /** Friday-morning reminder to read Sūrat al-Kahf. */
  kahfReminder?: boolean;
  quietHours?: QuietHours;
  /** Personal reminders for a day (sunnah fasts, ḥawl, eclipses, the sun and the Qibla). */
  dayReminders?: (day: Date) => DayReminder[];
  /** The tracker; without it nothing is known about what was prayed. */
  record?: PrayerRecord;
  /** A traveller may join Dhuhr with Asr and Maghrib with Isha. */
  combining?: boolean;
};

const minutesOf = (hhmm: string) => {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return hours * 60 + minutes;
};

/**
 * The moment itself when it isn't in quiet hours. Inside them: when they end ("after"), five
 * minutes before they begin ("before"), or null ("skip").
 */
export function outsideQuiet(at: Date, quiet: QuietHours | undefined, timeZone: string, move: "after" | "before" | "skip"): Date | null {
  const clock = formatClock(at, timeZone, false);
  if (!quiet?.enabled || !inQuietHours(clock, quiet)) return at;
  if (move === "skip") return null;
  const minutes = minutesOf(clock);
  const between = (from: number, to: number) => (((to - from) % 1440) + 1440) % 1440;
  const whole = Math.floor(at.getTime() / MINUTE) * MINUTE;
  return new Date(
    move === "after"
      ? whole + between(minutes, minutesOf(quiet.end)) * MINUTE
      : whole - (between(minutesOf(quiet.start), minutes) + 5) * MINUTE
  );
}

/** Which way a personal reminder moves: the evening before a fast, a morning for the zakāt year. */
const moveOf = (key: string) => (key === "hawl" ? "after" : key === "fast" || key === "eclipse" ? "before" : "skip");

/** Every alert for the days [from, to) counted from today; -1 is yesterday, whose night may still run. */
export function planAlerts(input: AlertPlanInput, from: number, to: number): PlannedAlert[] {
  const { calc, today, settings, timeZone, hour12, locationLabel, jamaah, ramadan, quietHours, record, combining = false } = input;
  const now = input.now.getTime();
  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  const alerts: PlannedAlert[] = [];
  const add = (alert: Omit<PlannedAlert, "at"> & { at: Date | null }) => {
    if (alert.at && alert.at.getTime() > now) alerts.push(alert as PlannedAlert);
  };

  for (let offset = from; offset < to; offset += 1) {
    const day = shiftDay(today, offset);
    const times = calc(day);
    const { done, paused } = record?.(day) ?? { done: [], paused: [] };
    const leadOf = (key: FardKey) => settings.perPrayer?.[key] ?? settings.minutesBefore;
    const quietFor = (key: FardKey) => (key === "fajr" && quietHours?.keepFajr ? undefined : quietHours);

    const isFasting = Boolean(
      ramadan?.enabled &&
        (ramadan.suhoorReminder || ramadan.iftarAlert) &&
        isRamadan(getHijriParts(day, input.hijriMethod ?? "ummalqura", input.hijriAdjustment ?? 0))
    );
    const iftar = isFasting && ramadan!.iftarAlert && isValidTime(times.maghrib);
    // The same moment as the Maghrib alert, so that one says both.
    const iftarWithMaghrib = iftar && settings.enabled && settings.maghrib && leadOf("maghrib") === 0 && !done.includes("maghrib");
    const iftarDua = t(IFTAR_DUA.latin);

    if (isFasting && ramadan!.suhoorReminder && isValidTime(times.fajr)) {
      const imsak = new Date(times.fajr.getTime() - ramadan!.imsakMinutes * MINUTE);
      add({
        id: alertId(day, SLOT.suhoor),
        kind: "suhoor",
        title: t("Suhoor time"),
        body: `${ramadan!.imsakMinutes > 0 ? `${t("Imsak")} ${clock(imsak)} · ` : ""}${t("Fajr")} ${clock(times.fajr)} · ${locationLabel}`,
        at: new Date(times.fajr.getTime() - ramadan!.suhoorMinutes * MINUTE),
        exact: true,
      });
    }
    if (iftar && !iftarWithMaghrib) {
      add({
        id: alertId(day, SLOT.iftar),
        kind: "iftar",
        title: t("Iftar time"),
        body: `${t("Maghrib")} ${clock(times.maghrib)} · ${iftarDua}`,
        at: outsideQuiet(times.maghrib, quietHours, timeZone, "skip"),
        exact: true,
      });
    }

    // Personal reminders: at most two a day.
    for (const [index, reminder] of (input.dayReminders?.(day) ?? []).slice(0, 2).entries()) {
      if (!isValidTime(reminder.at)) continue;
      add({
        id: alertId(day, SLOT.personal + index),
        kind: "personal",
        title: reminder.title,
        body: reminder.body,
        at: outsideQuiet(reminder.at, quietHours, timeZone, moveOf(reminder.key)),
        exact: false,
      });
    }

    // Friday: a gentle reminder two hours after sunrise to read al-Kahf.
    if (input.kahfReminder && day.getDay() === 5 && isValidTime(times.sunrise)) {
      add({
        id: alertId(day, SLOT.kahf),
        kind: "kahf",
        title: t("Jumuʿah Mubarak"),
        body: t("Read Sūrat al-Kahf today and send abundant ṣalawāt on the Prophet ﷺ."),
        at: outsideQuiet(new Date(times.sunrise.getTime() + 120 * MINUTE), quietHours, timeZone, "after"),
        exact: false,
      });
    }

    if (input.adhkarReminders) {
      const sessions = [
        { session: "morning", base: times.fajr, before: times.dhuhr, title: t("Morning adhkār") },
        { session: "evening", base: times.asr, before: times.isha, title: t("Evening adhkār") },
      ] as const;
      for (const [index, { session, base, before, title }] of sessions.entries()) {
        // Already said today's adhkār? Then no reminder for them.
        if (!isValidTime(base) || (offset === 0 && input.adhkarDone?.has(session))) continue;
        const at = outsideQuiet(new Date(base.getTime() + ADHKAR_DELAY_MINUTES * MINUTE), quietHours, timeZone, "after");
        if (!at || at.getTime() >= before.getTime()) continue;
        add({
          id: alertId(day, SLOT.adhkar + index),
          kind: "adhkar",
          title,
          body: t("A few minutes of remembrance. Tap to open your adhkār."),
          at,
          exact: false,
          extra: { open: "adhkar", session },
        });
      }
    }

    if (!settings.enabled) continue;

    for (const [index, key] of FARD_KEYS.entries()) {
      const time = times[key];
      if (!settings[key] || !isValidTime(time) || done.includes(key)) continue;

      const name = prayerLabel(key, day);
      const extra = { prayer: key, day: dayKey(day) };
      const jamaahTime = jamaah ? getJamaahTime(key, day, time, jamaah, timeZone) : null;

      // Leaving for the mosque.
      if (jamaahTime && settings.jamaahMinutes > 0 && !paused.includes(key)) {
        add({
          id: alertId(day, SLOT.jamaah + index),
          kind: "jamaah",
          title: t("{prayer} jamāʿah in {n} min", { prayer: name, n: settings.jamaahMinutes }),
          body: `${t("Jamāʿah")} ${clock(jamaahTime)}${jamaah?.mosqueName ? ` · ${jamaah.mosqueName}` : ""}`,
          at: outsideQuiet(new Date(jamaahTime.getTime() - settings.jamaahMinutes * MINUTE), quietFor(key), timeZone, "skip"),
          sound: settings.sound,
          exact: true,
          extra,
        });
      }

      const lead = leadOf(key);
      const sound = key === "fajr" ? settings.fajrSound : settings.sound;
      const both = key === "maghrib" && iftarWithMaghrib;
      add({
        id: alertId(day, SLOT.prayer + index),
        kind: "prayer",
        title: both ? t("Iftar and Maghrib") : lead > 0 ? t("{prayer} in {n} min", { prayer: name, n: lead }) : t("It's time for {prayer}", { prayer: name }),
        body: `${name} ${clock(time)}${jamaahTime ? ` · ${t("Jamāʿah")} ${clock(jamaahTime)}` : ""} · ${both ? iftarDua : locationLabel}`,
        at: outsideQuiet(new Date(time.getTime() - lead * MINUTE), quietFor(key), timeZone, "skip"),
        // Iftar was asked for with a sound, also by someone whose prayer alerts are silent.
        sound: both && sound === "silent" ? "chime" : sound,
        exact: true,
        actions: true,
        extra: lead > 0 ? { ...extra, lead } : extra,
      });
    }

    if (!record || !(settings.lastCall > 0) || offset > LAST_CALL_DAYS) continue;
    const windows = getPrayerWindows(day, calc);
    const open = FARD_KEYS.filter((key) => settings[key] && !done.includes(key) && !paused.includes(key));
    for (const [index, key] of FARD_KEYS.entries()) {
      const later = combining ? COMBINES[key] : undefined;
      // Joined on a journey: one reminder for both, at the end of the later one.
      if (!open.includes(key) || (later && open.includes(later))) continue;
      const also = combining ? open.find((other) => COMBINES[other] === key) : undefined;
      // Isha's window ends in the middle of the night, the end of its best time.
      const end = windows[later ?? key];
      const length = end.getTime() - times[key].getTime();
      if (!(length > 0)) continue;
      const at = outsideQuiet(
        new Date(end.getTime() - Math.min(settings.lastCall * MINUTE, length / 3)),
        quietFor(key),
        timeZone,
        key === "isha" ? "before" : "skip"
      );
      if (!at || at.getTime() <= times[key].getTime()) continue;
      const name = prayerLabel(key, day);
      add({
        id: alertId(day, SLOT.lastCall + index),
        kind: "last-call",
        title: also
          ? t("{first} and {second} aren't marked yet", { first: prayerLabel(also, day), second: name })
          : t("{prayer} isn't marked yet", { prayer: name }),
        body:
          key === "isha" || later === "isha"
            ? t("Its best time ends at {time}, the middle of the night.", { time: clock(end) })
            : t("The time ends at {time}.", { time: clock(end) }),
        at,
        sound: settings.sound,
        exact: true,
        actions: true,
        extra: { prayer: key, day: dayKey(day), ...(also ? { also } : {}) },
      });
    }
  }

  // "Asr in 30 min" and "Dhuhr isn't marked yet" would ring together: the second comes first.
  const others = alerts.filter((alert) => alert.kind !== "last-call").map((alert) => alert.at.getTime());
  return alerts.flatMap((alert) => {
    if (alert.kind !== "last-call") return [alert];
    let at = alert.at.getTime();
    while (others.some((other) => Math.abs(other - at) < 3 * MINUTE)) at -= 5 * MINUTE;
    return at > now ? [{ ...alert, at: new Date(at) }] : [];
  });
}

/** How many alerts Orbit plans itself, and how many days ahead at most. */
export type AlertRoom = { days: number; alerts: number };

/**
 * Android allows 500 alarms for one app; the widgets and the silence need a few of their own. iOS
 * keeps the 64 soonest: 62 here, one for "open Orbit" and one for "Remind in 10 min".
 */
export const alertRoom = (platform: string): AlertRoom => ({ days: MAX_ALERT_DAYS, alerts: platform === "ios" ? 62 : 440 });

/**
 * The soonest alerts that fit, and the rest. Alerts of one moment stay together, so whoever continues
 * after the last planned moment misses none and repeats none.
 */
export function fitAlerts(alerts: PlannedAlert[], room: AlertRoom) {
  const sorted = [...alerts].sort((a, b) => a.at.getTime() - b.at.getTime());
  let count = Math.min(sorted.length, room.alerts);
  while (count > 0 && count < sorted.length && sorted[count - 1].at.getTime() === sorted[count].at.getTime()) count -= 1;
  return { planned: sorted.slice(0, count), rest: sorted.slice(count) };
}

/**
 * When to ask to open Orbit: late in the morning, at least most of a day before the last planned
 * alert. Null when nothing is planned that far ahead.
 */
export function keepGoingAt(last: Date | undefined, today: Date, now: Date, calc: PrayerCalculator): Date | null {
  if (!last) return null;
  for (let offset = MAX_ALERT_DAYS; offset >= 0; offset -= 1) {
    const { dhuhr } = calc(shiftDay(today, offset));
    const at = dhuhr.getTime() - 60 * MINUTE;
    if (isValidTime(dhuhr) && at > now.getTime() && at <= last.getTime() - 20 * 60 * MINUTE) return new Date(at);
  }
  return null;
}

export const SOUND_FILES: Record<AlertSound, string | null> = {
  chime: "orbit_chime.wav",
  bowl: "orbit_bowl.wav",
  bells: "orbit_bells.wav",
  dawn: "orbit_dawn.wav",
  default: null,
  silent: null,
  own: null,
};

/** The prayer alert that comes first; null when none does in the coming days. */
export function nextPrayerAlert(input: AlertPlanInput): PlannedAlert | null {
  const prayers = planAlerts(input, -1, 3).filter((alert) => alert.kind === "prayer");
  return prayers.sort((a, b) => a.at.getTime() - b.at.getTime())[0] ?? null;
}

/**
 * The sound to hand to the phone. On Android the channel decides. On iOS an alert without a sound is
 * silent, so "Phone default" has to be asked for: a name without a file gives the system's own sound.
 */
export function alertSoundFile({ kind, sound }: Pick<PlannedAlert, "kind" | "sound">, platform: string): string | undefined {
  if (sound === "silent") return undefined;
  const own = sound ?? (kind === "suhoor" || kind === "iftar" ? "chime" : "default");
  if (platform !== "ios") return sound ? (SOUND_FILES[sound] ?? undefined) : undefined;
  return SOUND_FILES[own] ?? "default";
}

/**
 * The title for "Remind in 10 min". "Asr in 15 min" isn't true any more ten minutes later, so an
 * early alert counts again from the moment it comes back; the other titles stay as they were.
 */
export function snoozedTitle(title: string, name: string, lead: number | undefined, start: Date, at: Date) {
  if (!lead) return title;
  const minutes = Math.round((start.getTime() - at.getTime()) / MINUTE);
  return minutes > 0 ? t("{prayer} in {n} min", { prayer: name, n: minutes }) : t("It's time for {prayer}", { prayer: name });
}

/**
 * When the phone is silenced for a prayer: from the jamāʿah, or the adhan. Never in the same minute
 * as the adhan, or the phone could be silent before the alert has sounded.
 */
export function silentWindow(adhan: Date, jamaah: Date | null, minutes: number) {
  const start = (jamaah ?? adhan).getTime();
  return { start: Math.max(start, adhan.getTime() + MINUTE), end: start + minutes * MINUTE };
}
