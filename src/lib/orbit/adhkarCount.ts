/** Counting adhkār, and putting a slip right. Pure, so it can be tested. */
import { adhkarFor, type AdhkarSession } from "./adhkar";
import { leftOf, saidOf } from "./adhkarPlace";

export type AdhkarStore = { day: string; counts: Record<string, number> };
/** Days each session was completed. */
export type AdhkarLog = Record<AdhkarSession, string[]>;

type Session = { session: AdhkarSession; items: Array<{ id: string; repeat: number }>; day: string };

/** What was counted on `day`; another day's counts are over. */
export const countsOn = (store: AdhkarStore, day: string) => (store.day === day ? store.counts : {});

/** Whether a whole session is finished. Every sign of it follows from `leftOf`, so they can't disagree. */
export const isComplete = (counts: Record<string, number>, { session, items }: Pick<Session, "session" | "items">) => leftOf(items, saidOf(counts, session, items)).length === 0;

/** More (`by` above 0) or back (below 0), never past the number to say or below none. */
export function countDhikr(store: AdhkarStore, log: AdhkarLog, at: Session, id: string, by: number) {
  const repeat = at.items.find((item) => item.id === id)?.repeat ?? 0;
  const counts = countsOn(store, at.day);
  const key = `${at.session}:${id}`;
  const next = Math.min(repeat, Math.max(0, (counts[key] ?? 0) + by));
  const after = { ...counts, [key]: next };
  const completed = isComplete(after, at);
  const days = log[at.session] ?? [];
  let logged = days;
  if (completed && by > 0) logged = [...days.filter((day) => day !== at.day), at.day].slice(-400);
  // Taking one back from a finished session means it wasn't finished.
  else if (by < 0 && isComplete(counts, at)) logged = days.filter((day) => day !== at.day);
  return {
    store: { day: at.day, counts: after },
    log: logged === days ? log : { ...log, [at.session]: logged },
    completed,
  };
}

/** Starts a session's count again. That it was completed today stays in the log. */
export function resetCounts(store: AdhkarStore, { session, day }: Pick<Session, "session" | "day">): AdhkarStore {
  return { day, counts: Object.fromEntries(Object.entries(countsOn(store, day)).filter(([key]) => !key.startsWith(`${session}:`))) };
}

/**
 * Undo of starting again: `before` is the store at that moment. What was counted since is added to it, and
 * the other session and a new day stay as they are.
 */
export function undoReset(store: AdhkarStore, log: AdhkarLog, at: Session, before: AdhkarStore): { store: AdhkarStore; log: AdhkarLog } {
  if (store.day !== at.day) return { store, log };
  const own = (counts: Record<string, number>, mine: boolean) => Object.fromEntries(Object.entries(counts).filter(([key]) => key.startsWith(`${at.session}:`) === mine));
  const restored = { store: { day: at.day, counts: { ...own(store.counts, false), ...own(countsOn(before, at.day), true) } }, log };
  return at.items.reduce((now, { id }) => {
    const since = store.counts[`${at.session}:${id}`] ?? 0;
    return since > 0 ? countDhikr(now.store, now.log, at, id, since) : now;
  }, restored);
}

/**
 * The sessions whose alert isn't needed on `day`. Starting a finished one again leaves it finished for that
 * day, as on Today. Takes what is stored as it is, so a damaged record only means the alert comes.
 */
export function sessionsDone(store: Partial<AdhkarStore> | null, log: Partial<AdhkarLog> | null, day: string): AdhkarSession[] {
  const counts = store?.day === day ? (store.counts ?? {}) : {};
  return (["morning", "evening"] as const).filter(
    (session) => (Array.isArray(log?.[session]) && log[session].includes(day)) || isComplete(counts, { session, items: adhkarFor(session) })
  );
}
