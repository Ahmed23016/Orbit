import { isRamadan } from "./events";
import { isValidTime, shiftDay, type PrayerCalculator } from "./schedule";
import { getHijriParts, type HijriParts } from "./time";
import type { HijriMethodKey } from "./types";

/**
 * Fasts, as "1448:2027-2-15" entries: the Hijri year (or "sunnah", or "qada" for one made up) and the day. `kept` were fasted,
 * `missed` were answered with "no" (added in 2.4, so it can be absent).
 */
export type FastStore = { kept: string[]; missed?: string[] };

/** Writes down the answer for one day; null takes it back. */
export function recordFast(store: FastStore, entry: string, fasted: boolean | null): FastStore {
  const others = (list: string[] = []) => list.filter((item) => item !== entry);
  return {
    ...store,
    kept: fasted === true ? [...others(store.kept), entry].slice(-400) : others(store.kept),
    missed: fasted === false ? [...others(store.missed), entry].slice(-400) : others(store.missed),
  };
}

/** What a fast on `day` was marked as ("1448", "sunnah" or "qada"), or null. */
export function fastKindOn(store: FastStore, day: string): string | null {
  const entry = store.kept.find((item) => item.slice(item.indexOf(":") + 1) === day);
  return entry ? entry.slice(0, entry.indexOf(":")) : null;
}

/** Marks a fast (replacing what the day was marked as), or takes it away with null. */
export function markFast(store: FastStore, day: string, kind: string | null): FastStore {
  const others = { ...store, kept: store.kept.filter((item) => item.slice(item.indexOf(":") + 1) !== day) };
  return kind === null ? others : recordFast(others, `${kind}:${day}`, true);
}

export type RamadanDay = {
  /** Local-noon day object of the fast. */
  day: Date;
  /** 1–30. */
  number: number;
  imsak: Date;
  fajr: Date;
  iftar: Date;
  /** The night that begins at this day's Maghrib is an odd night of the last ten. */
  oddNightAfter: boolean;
};

export type RamadanCalendar = {
  year: number;
  start: Date;
  days: RamadanDay[];
};

/** The night after Hijri day `d` is night `d + 1`; Laylat al-Qadr is sought on the odd ones (21–29). */
export function isOddLastTenNight(hijriDay: number) {
  const night = hijriDay + 1;
  return night >= 21 && night <= 29 && night % 2 === 1;
}

/**
 * The current Ramadan if `from` is inside it, otherwise the next one.
 * Returns null only if none is found within `maxDays`.
 */
export function getRamadanCalendar(
  from: Date,
  calc: PrayerCalculator,
  hijriMethod: HijriMethodKey,
  hijriAdjustment: number,
  imsakMinutes: number,
  maxDays = 400
): RamadanCalendar | null {
  let offset = 0;
  let hijri: HijriParts = getHijriParts(from, hijriMethod, hijriAdjustment);

  if (isRamadan(hijri)) {
    offset = -(hijri.day - 1);
  } else {
    while (offset <= maxDays && !isRamadan(hijri)) {
      offset += 1;
      hijri = getHijriParts(shiftDay(from, offset), hijriMethod, hijriAdjustment);
    }
    if (!isRamadan(hijri)) return null;
  }

  const start = shiftDay(from, offset);
  const year = getHijriParts(start, hijriMethod, hijriAdjustment).year;
  const days: RamadanDay[] = [];

  for (let index = 0; index < 30; index += 1) {
    const day = shiftDay(start, index);
    const parts = getHijriParts(day, hijriMethod, hijriAdjustment);
    if (!isRamadan(parts)) break;
    const times = calc(day);
    days.push({
      day,
      number: parts.day,
      imsak: new Date(times.fajr.getTime() - imsakMinutes * 60000),
      fajr: times.fajr,
      iftar: times.maghrib,
      oddNightAfter: isOddLastTenNight(parts.day),
    });
  }

  return { year, start, days };
}

export type FastState = {
  /** The fast the card is about: today's, or tomorrow's once today's iftar has passed. */
  fastDay: Date;
  imsak: Date;
  suhoorEnds: Date;
  iftar: Date;
  fasting: boolean;
  /** 0–1 through today's fast (Fajr → Maghrib); 0 when not fasting. */
  progress: number;
  /** Minutes of fasting, Fajr → Maghrib. */
  lengthMinutes: number;
};

export function getFastState(
  now: Date,
  today: Date,
  calc: PrayerCalculator,
  imsakMinutes: number,
  startsTomorrow = false
): FastState | null {
  const nowMs = now.getTime();
  const todayTimes = calc(today);
  const afterIftar = !startsTomorrow && nowMs >= todayTimes.maghrib.getTime();
  const fastDay = startsTomorrow || afterIftar ? shiftDay(today, 1) : today;
  const times = calc(fastDay);

  if (!isValidTime(times.fajr) || !isValidTime(times.maghrib)) return null;

  const start = times.fajr.getTime();
  const end = times.maghrib.getTime();
  const fasting = nowMs >= start && nowMs < end;

  return {
    fastDay,
    imsak: new Date(start - imsakMinutes * 60000),
    suhoorEnds: times.fajr,
    iftar: times.maghrib,
    fasting,
    progress: fasting ? (nowMs - start) / (end - start) : 0,
    lengthMinutes: Math.round((end - start) / 60000),
  };
}
