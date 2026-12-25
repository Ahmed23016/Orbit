/** Counting adhkār, and putting a slip right. Pure, so it can be tested. */
import type { AdhkarSession } from "./adhkar";

export type AdhkarStore = { day: string; counts: Record<string, number> };
/** Days each session was completed. */
export type AdhkarLog = Record<AdhkarSession, string[]>;

type Session = { session: AdhkarSession; items: Array<{ id: string; repeat: number }>; day: string };

/** What was counted on `day`; another day's counts are over. */
export const countsOn = (store: AdhkarStore, day: string) => (store.day === day ? store.counts : {});

const isComplete = (counts: Record<string, number>, { session, items }: Session) =>
  items.every((item) => (counts[`${session}:${item.id}`] ?? 0) >= item.repeat);

/** One more (`by` 1) or one back (`by` -1), never past the number to say or below none. */
export function countDhikr(store: AdhkarStore, log: AdhkarLog, at: Session, id: string, by: 1 | -1) {
  const repeat = at.items.find((item) => item.id === id)?.repeat ?? 0;
  const counts = countsOn(store, at.day);
  const key = `${at.session}:${id}`;
  const next = Math.min(repeat, Math.max(0, (counts[key] ?? 0) + by));
  const after = { ...counts, [key]: next };
  const completed = isComplete(after, at);
  const days = log[at.session] ?? [];
  let logged = days;
  if (completed && by === 1) logged = [...days.filter((day) => day !== at.day), at.day].slice(-400);
  // Taking one back from a finished session means it wasn't finished.
  else if (by === -1 && isComplete(counts, at)) logged = days.filter((day) => day !== at.day);
  return {
    store: { day: at.day, counts: after },
    log: logged === days ? log : { ...log, [at.session]: logged },
    completed,
  };
}

/** Starts a session's count again. That it was completed today stays: it was said. */
export function resetCounts(store: AdhkarStore, { session, day }: Pick<Session, "session" | "day">): AdhkarStore {
  return { day, counts: Object.fromEntries(Object.entries(countsOn(store, day)).filter(([key]) => !key.startsWith(`${session}:`))) };
}
