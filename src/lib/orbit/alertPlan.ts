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
import { COMBINES } from "./record";
import type { DayReminder } from "./reminders";
import { FARD_KEYS, dayKey, isValidTime, prayerLabel, shiftDay, type FardKey, type PrayerCalculator } from "./schedule";
import { inQuietHours, type AlertSound, type JamaahSettings, type NotificationSettings, type QuietHours, type RamadanSettings } from "./settings";
import { formatClock, getHijriParts } from "./time";
import type { HijriMethodKey } from "./types";

/** Our notification ids live in 7000–7999, so we never cancel anything else. */
export const ID_BASE = 7000;
const LAST_CALL_ID_BASE = ID_BASE + 300;
/** Fasting, Hijri dates, ḥawl and eclipse reminders. */
const PERSONAL_ID_BASE = ID_BASE + 600;
const RAMADAN_ID_BASE = ID_BASE + 700;
const ADHKAR_ID_BASE = ID_BASE + 850;
const KAHF_ID_BASE = ID_BASE + 950;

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
    // Yesterday has a place of its own among the ids.
    const slot = offset + 1;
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
    const iftarDua = t("Allāhumma laka ṣumtu wa ʿalā rizqika afṭartu.");

    if (isFasting && ramadan!.suhoorReminder && isValidTime(times.fajr)) {
      const imsak = new Date(times.fajr.getTime() - ramadan!.imsakMinutes * MINUTE);
      add({
        id: RAMADAN_ID_BASE + slot * 2,
        kind: "suhoor",
        title: t("Suhoor time"),
        body: `${ramadan!.imsakMinutes > 0 ? `${t("Imsak")} ${clock(imsak)} · ` : ""}${t("Fajr")} ${clock(times.fajr)} · ${locationLabel}`,
        at: new Date(times.fajr.getTime() - ramadan!.suhoorMinutes * MINUTE),
        exact: true,
      });
    }
    if (iftar && !iftarWithMaghrib) {
      add({
        id: RAMADAN_ID_BASE + slot * 2 + 1,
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
        id: PERSONAL_ID_BASE + slot * 2 + index,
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
        id: KAHF_ID_BASE + slot,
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
          id: ADHKAR_ID_BASE + slot * 2 + index,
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
          id: ID_BASE + slot * 10 + 5 + index,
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
        id: ID_BASE + slot * 10 + index,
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
        id: LAST_CALL_ID_BASE + slot * 5 + index,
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
