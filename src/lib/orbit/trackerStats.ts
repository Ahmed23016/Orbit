import { FARD_KEYS, shiftDay, type FardKey } from "@/lib/orbit/schedule";

export type TrackerStats = {
  /** Days in a row with all five prayers, ending today (or yesterday while today is still open). */
  currentStreak: number;
  bestStreak: number;
  /** Days in a row with Fajr logged. */
  fajrStreak: number;
  /** Days counted in the period (shorter for a new user, so they are not judged on days before they started). */
  days: number;
  prayed: number;
  possible: number;
  /** 0–1. */
  rate: number;
  perPrayer: Record<FardKey, { done: number; rate: number }>;
  /** The prayer logged least often, when there is a clear one. */
  weakest: FardKey | null;
  fullDays: number;
  /** One entry per day, oldest first, for a heatmap. */
  heatmap: Array<{ day: Date; count: number }>;
};

const runBack = (from: Date, test: (day: Date) => boolean, limit: number) => {
  let count = 0;
  for (let index = 0; index < limit && test(shiftDay(from, -index)); index += 1) count += 1;
  return count;
};

/**
 * Summarises the prayer log over the last `periodDays` days, ending on `today` (a local-noon day).
 * `historyDays` bounds how far back streaks and the start of logging are searched.
 */
export function getTrackerStats(
  getDone: (day: Date) => FardKey[],
  today: Date,
  { periodDays = 30, historyDays = 120, heatmapDays = 84 } = {}
): TrackerStats {
  const count = (day: Date) => getDone(day).length;
  const isFull = (day: Date) => count(day) >= FARD_KEYS.length;

  // Streaks: today counts once it is complete; until then the streak runs to yesterday.
  const streakStart = isFull(today) ? today : shiftDay(today, -1);
  const currentStreak = runBack(streakStart, isFull, historyDays);
  const fajrStart = getDone(today).includes("fajr") ? today : shiftDay(today, -1);
  const fajrStreak = runBack(fajrStart, (day) => getDone(day).includes("fajr"), historyDays);

  let bestStreak = 0;
  let run = 0;
  let firstLogged = -1;
  for (let index = historyDays - 1; index >= 0; index -= 1) {
    const day = shiftDay(today, -index);
    if (firstLogged < 0 && count(day) > 0) firstLogged = index;
    run = isFull(day) ? run + 1 : 0;
    bestStreak = Math.max(bestStreak, run);
  }

  // Judge only the days since logging began.
  const days = firstLogged < 0 ? 0 : Math.min(periodDays, firstLogged + 1);
  const perPrayer = Object.fromEntries(FARD_KEYS.map((key) => [key, { done: 0, rate: 0 }])) as TrackerStats["perPrayer"];
  let prayed = 0;
  let fullDays = 0;
  for (let index = 0; index < days; index += 1) {
    const done = getDone(shiftDay(today, -index));
    prayed += done.length;
    if (done.length >= FARD_KEYS.length) fullDays += 1;
    for (const key of done) perPrayer[key].done += 1;
  }
  for (const key of FARD_KEYS) perPrayer[key].rate = days ? perPrayer[key].done / days : 0;

  const sorted = [...FARD_KEYS].sort((a, b) => perPrayer[a].done - perPrayer[b].done);
  const weakest =
    days >= 3 && perPrayer[sorted[0]].done < perPrayer[sorted[1]].done ? sorted[0] : null;

  const heatmap = Array.from({ length: heatmapDays }, (_, index) => {
    const day = shiftDay(today, index - heatmapDays + 1);
    return { day, count: count(day) };
  });

  const possible = days * FARD_KEYS.length;
  return {
    currentStreak,
    bestStreak,
    fajrStreak,
    days,
    prayed,
    possible,
    rate: possible ? prayed / possible : 0,
    perPrayer,
    weakest,
    fullDays,
    heatmap,
  };
}
