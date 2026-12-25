/**
 * Which reminder Today shows first. What belongs to this hour comes before what can wait, and some
 * moments belong to one thing alone: a prayer about to run out, the last minutes before iftar, the
 * questions about a prayer just marked, and the hours before Fajr. Pure, so it can be tested.
 */
import type { MomentId } from "./rightNow";
import type { FardKey } from "./schedule";

export type ReminderId = MomentId | "dua" | "fasted" | "open" | "new";

/** `until` is when it stops making sense; what has none can be answered at any time. */
export type Reminder = { id: ReminderId; until?: Date; begun?: boolean };

export type Situation = {
  now: Date;
  /** A prayer runs out, iftar is minutes away, or the question about the prayer just marked is on the screen. */
  busy: boolean;
  /** After midnight, before Fajr. */
  beforeFajr: boolean;
  isha: boolean;
  /** The prayer it is time for, when it is marked. */
  prayed: FardKey | null;
};

const HOUR = 3600000;
/** The adhkār that follow a prayer. */
const AFTER: Partial<Record<FardKey, ReminderId>> = { fajr: "morning", asr: "evening" };

/**
 * Passing: gone within the hour, and tied to that hour. Closing: halfway through, or in its last hour.
 * Fitting: follows from what was just done, or prepares for the night. Record: true whenever you
 * answer, but easier while you remember. Then what has hours left, and the news last.
 */
const RANK = { passing: 0, closing: 1, fitting: 2, record: 3, open: 4, news: 5 } as const;

function rank({ id, until, begun }: Reminder, { now, beforeFajr, isha, prayed }: Situation): number {
  if (id === "dua" || id === "last-hour") return RANK.passing;
  if (id === "new") return RANK.news;
  if (id === "fasted" || id === "open") return RANK.record;
  if (begun || (until && until.getTime() - now.getTime() <= HOUR)) return RANK.closing;
  if (id === "fast" && (beforeFajr || isha)) return RANK.fitting;
  if (prayed && AFTER[prayed] === id) return RANK.fitting;
  return RANK.open;
}

/** The reminders in order, and the one for the first screen: none while something else needs that moment. */
export function orderReminders<T extends Reminder>(reminders: T[], situation: Situation): { order: T[]; first: T | null; passing: boolean } {
  const order = reminders
    .map((item, index) => ({ item, index, rank: rank(item, situation), end: item.until?.getTime() ?? Infinity }))
    .sort((a, b) => a.rank - b.rank || (a.end === b.end ? a.index - b.index : a.end - b.end));
  const top = order[0];
  // The night is for prayer, suhoor and sleep: questions about records can wait until morning.
  const shown = top && !situation.busy && !(situation.beforeFajr && top.rank >= RANK.record);
  return { order: order.map(({ item }) => item), first: shown ? top.item : null, passing: Boolean(shown) && top.rank === RANK.passing };
}
