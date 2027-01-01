/**
 * What can be said about each prayer, from what was recorded and nothing else. Every prayer is in
 * exactly one group, so the groups of a full week always add up to 35. The week, the offer of qaḍāʾ
 * and the last 30 days all count with this. Pure functions, tested.
 */
import { dayFromKey, pointOrder, type Pause, type PausePoint } from "./pause";
import { inUse } from "./qada";
import { isPrayerOver } from "./record";
import { dayKey, FARD_KEYS, type FardKey, type PrayerCalculator } from "./schedule";
import type { TrackerDetail } from "./trackerStats";

/**
 * "marked": in the record, also inside a pause. "paused": in a pause and not marked. "notPrayed": the
 * person answered that. "coming": its time isn't over, which includes the prayer it is time for now.
 * "noRecord": before the first record, or in a gap. "notMarked": everything else.
 */
export type PrayerGroup = "marked" | "paused" | "notPrayed" | "coming" | "noRecord" | "notMarked";

export type PrayerRecords = {
  getDone: (day: Date) => FardKey[];
  getPaused: (day: Date) => FardKey[];
  saidNo: (day: Date, prayer: FardKey) => boolean;
  /** The first prayer ever recorded (`firstRecord`); null when nothing was. */
  first: PausePoint | null;
  /** Travelling: Dhuhr lasts as long as Asr, and Maghrib as long as Isha. */
  combining: boolean;
};

export type SortedPrayer = { day: Date; prayer: FardKey; key: string; group: PrayerGroup };

/** The earliest prayer that was marked, paused or answered "not prayed". */
export function firstRecord(log: Record<string, FardKey[]>, detail: TrackerDetail, pauses: Pause[]): PausePoint | null {
  const points: PausePoint[] = [
    ...Object.entries(log).flatMap(([day, done]) => done.map((prayer) => ({ day, prayer }))),
    ...Object.entries(detail).flatMap(([day, { n = [] }]) => n.map((prayer) => ({ day, prayer }))),
    ...pauses.map((pause) => pause.from),
  ].filter((point) => Number.isFinite(pointOrder(point)));
  return points.reduce<PausePoint | null>((first, point) => (!first || pointOrder(point) < pointOrder(first) ? point : first), null);
}

/** Sorts the five prayers of each day, in the order of the days given. */
export function sortPrayers(days: Date[], records: PrayerRecords, now: Date, calc: PrayerCalculator): SortedPrayer[] {
  const { getDone, getPaused, saidNo, first, combining } = records;
  const recorded = (day: Date) =>
    getDone(day).length > 0 || getPaused(day).length > 0 || FARD_KEYS.some((prayer) => saidNo(day, prayer));
  return days.flatMap((day) => {
    const done = getDone(day);
    const paused = getPaused(day);
    const used = inUse(day, recorded);
    const date = dayKey(day);
    return FARD_KEYS.map((prayer): SortedPrayer => {
      const group = (): PrayerGroup => {
        if (done.includes(prayer)) return "marked";
        if (paused.includes(prayer)) return "paused";
        if (saidNo(day, prayer)) return "notPrayed";
        if (!isPrayerOver(day, prayer, now, calc, combining)) return "coming";
        if (!used || !first || pointOrder({ day: date, prayer }) < pointOrder(first)) return "noRecord";
        return "notMarked";
      };
      return { day, prayer, key: `${date}:${prayer}`, group: group() };
    });
  });
}

/** How many prayers are in each group. */
export function countGroups(prayers: SortedPrayer[]): Record<PrayerGroup, number> {
  const counts = { marked: 0, paused: 0, notPrayed: 0, coming: 0, noRecord: 0, notMarked: 0 };
  for (const { group } of prayers) counts[group] += 1;
  return counts;
}

/** Whether anything was recorded: marked, paused or answered "not prayed". Otherwise there is no number to show. */
export const anyRecorded = ({ marked, paused, notPrayed }: Record<PrayerGroup, number>) => marked + paused + notPrayed > 0;

/** Days on which nothing was recorded while Orbit wasn't in use. The day someone began isn't one. */
export function daysWithoutRecords(prayers: SortedPrayer[]): number {
  const days = new Map<string, PrayerGroup[]>();
  for (const { day, group } of prayers) days.set(dayKey(day), [...(days.get(dayKey(day)) ?? []), group]);
  return [...days.values()].filter(
    (groups) => groups.includes("noRecord") && !groups.some((group) => group === "marked" || group === "paused" || group === "notPrayed")
  ).length;
}

/** Of the prayers that can be judged, how many were marked. The others say nothing either way. */
export function markedOf(prayers: SortedPrayer[], prayer: FardKey): { marked: number; total: number } {
  const { marked, notMarked, notPrayed } = countGroups(prayers.filter((item) => item.prayer === prayer));
  return { marked, total: marked + notMarked + notPrayed };
}

/** How many more times a prayer has to be missing than every other one: a forgotten tap is no pattern. */
const CLEARLY_MORE = 3;

/** The prayer that is logged least, only when that is clear. */
export function leastLogged(prayers: SortedPrayer[]): FardKey | null {
  const missing = FARD_KEYS.map((prayer) => {
    const { marked, total } = markedOf(prayers, prayer);
    return { prayer, times: total - marked };
  }).sort((a, b) => b.times - a.times);
  return missing[0].times - missing[1].times >= CLEARLY_MORE ? missing[0].prayer : null;
}

/** Days from the first record up to and including `today`. */
export function daysSince(first: PausePoint | null, today: Date): number {
  if (!first) return 0;
  return Math.max(0, Math.round((today.getTime() - dayFromKey(first.day).getTime()) / 86400000) + 1);
}
