/**
 * What Worship shows first: what fits this moment. One thing, and nothing when nothing fits: what was
 * missed isn't mentioned. The times of the adhkār are those of Today (rightNow.ts). Pure, so it can be tested.
 */
import type { AdhkarSession } from "./adhkar";
import { momentsNow } from "./rightNow";
import type { FardKey, PrayerCalculator } from "./schedule";
import type { AfterState } from "./tasbihSession";
import type { HijriMethodKey } from "./types";

type Progress = { begun: boolean; done: boolean };

export type WorshipNow =
  | { kind: "after"; prayer: FardKey }
  | { kind: "adhkar"; session: AdhkarSession }
  /** Nothing to do now: what is complete, and when the evening's come. */
  | { kind: "quiet"; complete: AdhkarSession | null; evening: Date | null };

/** So long after marking a prayer, or after the last step, the tasbīḥ after it comes first. */
export const AFTER_FOR = 30 * 60000;

export function worshipNow({
  now,
  today,
  calc,
  hijriMethod,
  hijriAdjustment,
  marked,
  after,
  adhkar,
}: {
  now: Date;
  today: Date;
  calc: PrayerCalculator;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  /** The prayer that was just marked in its own time. */
  marked: { prayer: FardKey; at: number } | null;
  after: Pick<AfterState, "begun" | "done" | "at">;
  adhkar: Record<AdhkarSession, Progress>;
}): WorshipNow {
  const at = now.getTime();
  if (marked && !after.done && at - Math.max(marked.at, after.begun ? after.at : 0) < AFTER_FOR) return { kind: "after", prayer: marked.prayer };

  const moments = momentsNow({ now, today, calc, hijriMethod, hijriAdjustment, jumuah: false, weeklyFasts: false, done: [], hidden: [] });
  const session = (["morning", "evening"] as const).find((id) => moments.some((moment) => moment.id === id));
  if (session && !adhkar[session].done) return { kind: "adhkar", session };

  const { fajr, asr } = calc(today);
  const beforeAsr = at >= fajr.getTime() && at < asr.getTime();
  const last = beforeAsr ? "morning" : "evening";
  return { kind: "quiet", complete: adhkar[last].done ? last : null, evening: beforeAsr ? asr : null };
}
