/**
 * Prayers and fasts to make up (qaḍāʾ), and how the rest of the app feeds them: prayers the tracker
 * never saw marked, and Ramadan days that weren't marked as fasted.
 */
import { getPrayerWindows } from "./insights";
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

/**
 * Prayers in the last `days` days whose time is fully over and that were never marked. Only days on
 * which something was marked count: a day with nothing logged most likely means the tracker
 * wasn't used, not that every prayer was missed.
 */
export function unmarkedPrayers(
  getDone: (day: Date) => FardKey[],
  prayerDay: Date,
  now: Date,
  calc: PrayerCalculator,
  skip: string[],
  days = 7
): MissedSlot[] {
  const skipped = new Set(skip);
  const out: MissedSlot[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = shiftDay(prayerDay, -offset);
    const done = getDone(day);
    if (done.length === 0) continue;
    const windows = getPrayerWindows(day, calc);
    for (const prayer of FARD_KEYS) {
      if (done.includes(prayer)) continue;
      // Isha stays valid until Fajr; the others until the next prayer (Fajr: sunrise).
      const end = prayer === "isha" ? calc(shiftDay(day, 1)).fajr : windows[prayer];
      if (end.getTime() > now.getTime()) continue;
      const key = `${dayKey(day)}:${prayer}`;
      if (!skipped.has(key)) out.push({ day, prayer, key });
    }
  }
  return out;
}

export function addMissedPrayers(store: QadaStore, slots: MissedSlot[]): QadaStore {
  const owed = { ...store.owed };
  for (const slot of slots) owed[slot.prayer] = (owed[slot.prayer] ?? 0) + 1;
  return { ...store, owed, fromTracker: [...store.fromTracker, ...slots.map((slot) => slot.key)].slice(-500) };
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
  hijriAdjustment: number
): { year: number; days: number; kept: number } | null {
  const hijri = getHijriParts(today, hijriMethod, hijriAdjustment);
  // The Ramadan that ended most recently: this year's once it is over, else last year's.
  const year = hijri.month > 9 ? hijri.year : hijri.year - 1;
  if (checked.includes(year)) return null;
  const keptThatYear = kept.filter((entry) => entry.startsWith(`${year}:`));
  if (keptThatYear.length === 0) return null;
  const days = ramadanDaysOf(year, today, hijriMethod, hijriAdjustment);
  if (days.length === 0) return null;
  const keptDays = new Set(keptThatYear.map((entry) => entry.slice(entry.indexOf(":") + 1)));
  const missed = days.filter((key) => !keptDays.has(key)).length;
  return missed > 0 ? { year, days: missed, kept: keptDays.size } : null;
}
