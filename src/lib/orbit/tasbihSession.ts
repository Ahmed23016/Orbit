/**
 * Where someone is in a count: in the steps after the prayer and in a count of their own. Each keeps its
 * own place, so opening one never costs the other. Pure, so it can be tested.
 */
export type TasbihMode = "after" | "free";

export type TasbihSession = {
  day: string;
  mode: TasbihMode;
  step: number;
  count: number;
  freePhrase: string;
  freeTarget: number;
  /** The place in the one that isn't open. */
  other?: { step: number; count: number };
  /** When the steps after the prayer were last touched, to know which prayer they followed. */
  afterAt?: number;
};

/** How many steps there are after the prayer. */
export const AFTER_STEPS = 7;

export const freshTasbih = (day: string): TasbihSession => ({ day, mode: "after", step: 0, count: 0, freePhrase: "tahlil", freeTarget: 100 });

/** The same session with the other one open. */
export function inMode(session: TasbihSession, mode: TasbihMode): TasbihSession {
  if (session.mode === mode) return session;
  const { step, count } = session.other ?? { step: 0, count: 0 };
  return { ...session, mode, step: mode === "after" ? step : 0, count, other: { step: session.step, count: session.count } };
}

export type AfterState = { step: number; begun: boolean; done: boolean; at: number };

/** The steps after the prayer, as far as they were said since `since`: those of an earlier prayer don't count. */
export function afterState(session: TasbihSession, day: string, since: number): AfterState {
  const { step, count, afterAt = 0 } = inMode(session, "after");
  if (session.day !== day || afterAt < since) return { step: 0, begun: false, done: false, at: 0 };
  return { step, begun: step > 0 || count > 0, done: step >= AFTER_STEPS, at: afterAt };
}
