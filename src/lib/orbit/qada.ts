/**
 * Prayers and fasts to make up (qaḍāʾ), and how the rest of the app feeds them: prayers the tracker
 * never saw marked, and Ramadan days that weren't marked as fasted.
 */
import { isPrayerOver } from "./record";
import { FARD_KEYS, dayKey, shiftDay, type FardKey, type PrayerCalculator } from "./schedule";
import { getHijriParts } from "./time";
import type { HijriMethodKey } from "./types";

export type QadaStore = {
  owed: Record<FardKey, number>;
  madeUp: number;
  /** Ramadan fasts (or other obligatory fasts) still to make up, and how many were made up. */
  fastsOwed: number;
  fastsMadeUp: number;
  /** Tracker slots ("2026-11-29:fajr") already added, so they are never offered twice. */
  fromTracker: string[];
  /** Hijri years whose Ramadan was already checked for unmarked fasts. */
  ramadanChecked: number[];
};

export const EMPTY_QADA: QadaStore = {
  owed: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  madeUp: 0,
  fastsOwed: 0,
  fastsMadeUp: 0,
  fromTracker: [],
  ramadanChecked: [],
};

export type MissedSlot = { day: Date; prayer: FardKey; key: string };

/** A day with nothing marked still counts when the tracker was used this many days before it. */
const IN_USE_DAYS = 3;

/** Whether the tracker was in use on `day`: something was `recorded` on it or just before it. */
export const inUse = (day: Date, recorded: (day: Date) => boolean) =>
  Array.from({ length: IN_USE_DAYS + 1 }, (_, back) => shiftDay(day, -back)).some(recorded);

/**
 * Prayers in the last `days` days whose time is fully over and that were never marked. A day with
 * nothing marked counts too if the tracker was in use just before it (a whole day was forgotten);
 * after a longer silence it most likely means the tracker wasn't used, so nothing is asked.
 * Prayers in a pause are never missed, and a traveller's combined prayers wait for the later one.
 */
export function unmarkedPrayers(
  getDone: (day: Date) => FardKey[],
  prayerDay: Date,
  now: Date,
  calc: PrayerCalculator,
  skip: string[],
  days = 7,
  { getPaused = () => [], combining = false }: { getPaused?: (day: Date) => FardKey[]; combining?: boolean } = {}
): MissedSlot[] {
  const skipped = new Set(skip);
  const out: MissedSlot[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = shiftDay(prayerDay, -offset);
    const done = getDone(day);
    if (!inUse(day, (near) => getDone(near).length > 0 || getPaused(near).length > 0)) continue;
    const paused = getPaused(day);
    for (const prayer of FARD_KEYS) {
      if (done.includes(prayer) || paused.includes(prayer)) continue;
      if (!isPrayerOver(day, prayer, now, calc, combining)) continue;
      const key = `${dayKey(day)}:${prayer}`;
      if (!skipped.has(key)) out.push({ day, prayer, key });
    }
  }
  return out;
}

/** Today's and yesterday's prayers that still wait for an answer. */
export function openPrayers(
  tracker: {
    getDone: (day: Date) => FardKey[];
    getPaused: (day: Date) => FardKey[];
    saidNo: (day: Date, prayer: FardKey) => boolean;
    combining: boolean;
  },
  prayerDay: Date,
  now: Date,
  calc: PrayerCalculator,
  qada: QadaStore,
): MissedSlot[] {
  return unmarkedPrayers(tracker.getDone, prayerDay, now, calc, qada.fromTracker, 2, tracker).filter((slot) => !tracker.saidNo(slot.day, slot.prayer));
}

export function addMissedPrayers(store: QadaStore, slots: MissedSlot[]): QadaStore {
  const owed = { ...store.owed };
  for (const slot of slots) owed[slot.prayer] = (owed[slot.prayer] ?? 0) + 1;
  return { ...store, owed, fromTracker: [...store.fromTracker, ...slots.map((slot) => slot.key)].slice(-500) };
}

/** A fast made up (`count` 1), or taken back again (-1). */
export function makeUpFast(store: QadaStore, count: 1 | -1): QadaStore {
  return {
    ...store,
    fastsOwed: Math.max(0, store.fastsOwed - count),
    fastsMadeUp: Math.max(0, store.fastsMadeUp + count),
  };
}

/** The Gregorian days of Ramadan in Hijri `year`, looking back from `today` (at most 400 days). */
export function ramadanDaysOf(year: number, today: Date, hijriMethod: HijriMethodKey, hijriAdjustment: number): string[] {
  const keys: string[] = [];
  for (let offset = 0; offset <= 400; offset += 1) {
    const day = shiftDay(today, -offset);
    const hijri = getHijriParts(day, hijriMethod, hijriAdjustment);
    if (hijri.year === year && hijri.month === 9) keys.push(dayKey(day));
    if (hijri.year < year || (hijri.year === year && hijri.month < 9)) break;
  }
  return keys.reverse();
}

/**
 * After Ramadan: the days not marked as fasted, if the fast tracker was used that Ramadan and the
 * year hasn't been checked yet. `kept` holds "1447:2026-2-18" entries (the Ramadan card's store).
 */
export function unmarkedRamadanFasts(
  today: Date,
  kept: string[],
  checked: number[],
  hijriMethod: HijriMethodKey,
  hijriAdjustment: number,
  /** Days answered "not fasted": the tracker was used, also if no fast was kept. */
  answeredNo: string[] = []
): { year: number; days: number; kept: number } | null {
  const hijri = getHijriParts(today, hijriMethod, hijriAdjustment);
  // The Ramadan that ended most recently: this year's once it is over, else last year's.
  const year = hijri.month > 9 ? hijri.year : hijri.year - 1;
  if (checked.includes(year)) return null;
  const keptThatYear = kept.filter((entry) => entry.startsWith(`${year}:`));
  if (keptThatYear.length === 0 && !answeredNo.some((entry) => entry.startsWith(`${year}:`))) return null;
  const days = ramadanDaysOf(year, today, hijriMethod, hijriAdjustment);
  if (days.length === 0) return null;
  const keptDays = new Set(keptThatYear.map((entry) => entry.slice(entry.indexOf(":") + 1)));
  const missed = days.filter((key) => !keptDays.has(key)).length;
  return missed > 0 ? { year, days: missed, kept: keptDays.size } : null;
}
