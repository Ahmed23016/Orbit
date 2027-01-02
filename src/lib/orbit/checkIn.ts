import { isNewVisit } from "@/lib/orbit/adhkarPlace";
import type { MissedSlot } from "@/lib/orbit/qada";
import { FARD_KEYS } from "@/lib/orbit/schedule";

/** From this many open prayers, yesterday is one line to answer at once instead of a list. */
export const FOLD_FROM = 3;

/** The prayers asked about: what is still open, and what was answered while the page is open. An answer changes no place. */
export function askedPrayers(open: MissedSlot[], answered: MissedSlot[]): MissedSlot[] {
  const keys = new Set(answered.map((slot) => slot.key));
  return [...open.filter((slot) => !keys.has(slot.key)), ...answered].sort(
    (a, b) => a.day.getTime() - b.day.getTime() || FARD_KEYS.indexOf(a.prayer) - FARD_KEYS.indexOf(b.prayer),
  );
}

/** What was answered stays as long as the page is open. Whoever was away from the app for a while comes back to only what is open. */
export const keepsAnswers = (leftAt: number | null, now: number) => leftAt === null || !isNewVisit(leftAt, now);
