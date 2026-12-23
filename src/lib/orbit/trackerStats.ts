import { FARD_KEYS, shiftDay, type FardKey } from "@/lib/orbit/schedule";

/** How a prayer was prayed. "ontime" is the default and is not stored. */
export type PrayerQuality = "ontime" | "late" | "jamaah";

export const SUNNAH_KEYS = ["fajr2", "dhuhr4", "dhuhr2", "maghrib2", "isha2", "witr", "duha"] as const;
export type SunnahKey = (typeof SUNNAH_KEYS)[number];

/** Labels for the sunnah prayers (English; translated where shown). */
export const SUNNAH_LABELS: Record<SunnahKey, string> = {
  fajr2: "2 before Fajr",
  dhuhr4: "4 before Dhuhr",
  dhuhr2: "2 after Dhuhr",
  maghrib2: "2 after Maghrib",
  isha2: "2 after Isha",
  witr: "Witr",
  duha: "Ḍuḥā",
};

/** Per-day extras: `q` holds non-default qualities, `s` the sunnah prayers prayed, `n` those answered "not prayed". */
export type TrackerDetail = Record<string, { q?: Partial<Record<FardKey, PrayerQuality>>; s?: SunnahKey[]; n?: FardKey[] }>;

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
  /** Share of logged prayers that were on time (not marked late), 0–1. */
  onTimeRate: number;
  jamaah: number;
  /** Sunnah prayers logged over the last 7 days. */
  sunnahWeek: number;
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
  {
    periodDays = 30,
    historyDays = 1100,
    heatmapDays = 84,
    getQuality = () => "ontime",
    getSunnah = () => [],
  }: {
    periodDays?: number;
    historyDays?: number;
    heatmapDays?: number;
    getQuality?: (day: Date, prayer: FardKey) => PrayerQuality;
    getSunnah?: (day: Date) => readonly string[];
  } = {}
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
  let late = 0;
  let jamaah = 0;
  for (let index = 0; index < days; index += 1) {
    const day = shiftDay(today, -index);
    const done = getDone(day);
    prayed += done.length;
    if (done.length >= FARD_KEYS.length) fullDays += 1;
    for (const key of done) {
      perPrayer[key].done += 1;
      const quality = getQuality(day, key);
      if (quality === "late") late += 1;
      if (quality === "jamaah") jamaah += 1;
    }
  }
  let sunnahWeek = 0;
  for (let index = 0; index < 7; index += 1) sunnahWeek += getSunnah(shiftDay(today, -index)).length;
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
    onTimeRate: prayed ? (prayed - late) / prayed : 0,
    jamaah,
    sunnahWeek,
  };
}

/** `weeks` weeks of days, Monday first, ending with `today`'s week, or `back` such blocks earlier. */
export function heatWeeks(today: Date, weeks: number, back = 0): Date[][] {
  const monday = shiftDay(today, -((today.getDay() + 6) % 7) - 7 * (weeks - 1 + weeks * back));
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => shiftDay(monday, week * 7 + day))
  );
}

/** Qaḍāʾ plan: at `pace` make-ups a day, how many days `owed` takes and the finish date. */
export function qadaPlan(owed: number, pace: number, from: Date) {
  if (owed <= 0 || pace <= 0) return { days: 0, finish: from };
  const days = Math.ceil(owed / pace);
  return { days, finish: shiftDay(from, days - 1) };
}

export type PeriodSummary = {
  /** Days in the period up to today, and those with anything logged. */
  days: number;
  loggedDays: number;
  prayed: number;
  fullDays: number;
  jamaah: number;
  late: number;
  sunnah: number;
};

/** Totals over a set of days (a Hijri year so far, a Ramadan), for the year and Ramadan reviews. */
export function summarizePeriod(
  days: Date[],
  getDone: (day: Date) => FardKey[],
  getQuality: (day: Date, prayer: FardKey) => PrayerQuality,
  getSunnah: (day: Date) => SunnahKey[]
): PeriodSummary {
  const summary: PeriodSummary = { days: days.length, loggedDays: 0, prayed: 0, fullDays: 0, jamaah: 0, late: 0, sunnah: 0 };
  for (const day of days) {
    const done = getDone(day);
    const sunnah = getSunnah(day).length;
    if (done.length || sunnah) summary.loggedDays += 1;
    summary.prayed += done.length;
    if (done.length === FARD_KEYS.length) summary.fullDays += 1;
    for (const prayer of done) {
      const quality = getQuality(day, prayer);
      if (quality === "jamaah") summary.jamaah += 1;
      if (quality === "late") summary.late += 1;
    }
    summary.sunnah += sunnah;
  }
  return summary;
}
