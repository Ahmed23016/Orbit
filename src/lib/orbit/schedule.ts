import { buildPrayerTimes, type HijriRule } from "./prayer";
import type { HighLatitudeSetting, PrayerAdjustmentSettings, TimeOffsets } from "./settings";
import type { MadhabKey, MethodKey, PrayerSet } from "./types";
import { t } from "@/lib/i18n";

export const PRAYER_KEYS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const;
export type PrayerKey = (typeof PRAYER_KEYS)[number];

export const PRAYER_LABELS: Record<PrayerKey, string> = {
  fajr: "Fajr",
  sunrise: "Sunrise",
  dhuhr: "Dhuhr",
  asr: "Asr",
  maghrib: "Maghrib",
  isha: "Isha",
};

export const FARD_KEYS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type FardKey = (typeof FARD_KEYS)[number];

/** Dhuhr is Jumuʿah on Fridays. */
let attendsJumuah = true;

/** Whether Friday's midday prayer is Jumuʿah for this person; App sets it (at home or travelling it is Dhuhr). */
export function setAttendsJumuah(attends: boolean) {
  attendsJumuah = attends;
}

export function isJumuah(key: PrayerKey, day?: Date) {
  return attendsJumuah && key === "dhuhr" && day?.getDay() === 5;
}

export function prayerLabel(key: PrayerKey, day?: Date) {
  return t(isJumuah(key, day) ? "Jumuʿah" : PRAYER_LABELS[key]);
}

export function isValidTime(date: Date) {
  return !Number.isNaN(date.getTime());
}

export type PrayerCalculator = (day: Date) => PrayerSet;

export type PrayerMoment = {
  key: PrayerKey;
  time: Date;
};

export type PrayerTimeline = {
  /** Calendar day whose times are listed (tomorrow once Isha has started). */
  day: Date;
  times: PrayerSet;
  rolledOver: boolean;
  current: PrayerMoment;
  next: PrayerMoment;
};

/** Day objects are local-noon dates whose Y/M/D components are the calendar date at the location. */
export function dayKey(day: Date) {
  return `${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}`;
}

export function shiftDay(day: Date, days: number) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days, 12, 0, 0);
}

export function isSameDay(a: Date, b: Date) {
  return dayKey(a) === dayKey(b);
}

export function createPrayerCalculator(
  latitude: number,
  longitude: number,
  method: MethodKey,
  madhab: MadhabKey,
  adjustments?: PrayerAdjustmentSettings,
  highLatitude: HighLatitudeSetting = "auto",
  offsets?: TimeOffsets,
  hijri?: HijriRule
): PrayerCalculator {
  const cache = new Map<string, PrayerSet>();

  return (day) => {
    const key = dayKey(day);
    const cached = cache.get(key);

    if (cached) {
      return cached;
    }

    const times = buildPrayerTimes(
      shiftDay(day, 0),
      latitude,
      longitude,
      method,
      madhab,
      adjustments,
      highLatitude,
      offsets,
      hijri
    );
    cache.set(key, times);
    return times;
  };
}

export function getPrayerTimeline(
  now: Date,
  today: Date,
  calc: PrayerCalculator
): PrayerTimeline {
  const nowMs = now.getTime();
  const yesterday = shiftDay(today, -1);
  const tomorrow = shiftDay(today, 1);
  const todayTimes = calc(today);
  const tomorrowTimes = calc(tomorrow);
  const yesterdayTimes = calc(yesterday);

  // Every moment around now, in time order. Yesterday is included because far north in summer
  // its Maghrib and Isha can fall after midnight.
  const moments = [
    ...PRAYER_KEYS.map((key) => ({ day: yesterday, key, time: yesterdayTimes[key] })),
    ...PRAYER_KEYS.map((key) => ({ day: today, key, time: todayTimes[key] })),
    ...PRAYER_KEYS.map((key) => ({ day: tomorrow, key, time: tomorrowTimes[key] })),
  ]
    .filter((moment) => isValidTime(moment.time))
    .sort((a, b) => a.time.getTime() - b.time.getTime());

  const nextIndex = moments.findIndex((moment) => moment.time.getTime() > nowMs);
  const next = moments[nextIndex] ?? { day: tomorrow, key: "fajr" as PrayerKey, time: tomorrowTimes.fajr };
  const current = moments[nextIndex - 1] ?? moments[0];

  // Once Isha starts, the day is effectively over: show tomorrow so the next Fajr is visible.
  const rolledOver =
    next.day === tomorrow || (isValidTime(todayTimes.isha) && nowMs >= todayTimes.isha.getTime());

  return {
    day: rolledOver ? tomorrow : today,
    times: rolledOver ? tomorrowTimes : todayTimes,
    rolledOver,
    current: { key: current.key, time: current.time },
    next: { key: next.key, time: next.time },
  };
}

/** The day a prayer "belongs" to: before today's Fajr, it is still last night's Isha. */
export function getPrayerDay(now: Date, today: Date, calc: PrayerCalculator) {
  return now.getTime() < calc(today).fajr.getTime() ? shiftDay(today, -1) : today;
}

/** Islamic midnight and last third, measured from Maghrib to the following Fajr. */
export function getNightTimes(day: Date, calc: PrayerCalculator) {
  const maghrib = calc(day).maghrib.getTime();
  const nextFajr = calc(shiftDay(day, 1)).fajr.getTime();
  const night = nextFajr - maghrib;

  return {
    midnight: new Date(maghrib + night / 2),
    lastThird: new Date(maghrib + (night * 2) / 3),
  };
}

export function getMonthDays(monthStart: Date) {
  const year = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const count = new Date(year, month + 1, 0).getDate();

  return Array.from({ length: count }, (_, index) => new Date(year, month, index + 1, 12, 0, 0));
}
