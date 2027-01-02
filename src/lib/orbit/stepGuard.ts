/**
 * Keeps the taps after a finished dhikr out of the next one. Whoever counts fast taps once or twice too
 * often. Those taps are held: shown, but not counted for anything, and never thrown away without a word.
 * Time only decides whether a tap is counted or held. Pure, so it can be tested.
 */
export type StepGuard = {
  /** When the next dhikr came on the screen. */
  changed: number;
  /** The last tap, counted or held. */
  last: number;
  /** The taps haven't paused since the dhikr before was finished. */
  running: boolean;
  held: number;
};

/** A pause this long ends the run: the next tap is meant for what is on the screen. */
export const RUN_GAP = 350;
/** Nobody has read a longer text before this. */
export const READING = 1300;

/** Nothing was just finished. */
export const OPEN_GUARD: StepGuard = { changed: -Infinity, last: -Infinity, running: false, held: 0 };

/** A dhikr was finished `at`. `changed` is later when it stays on the screen for a moment; `held` is what was left over. */
export const finishedAt = (at: number, changed = at, held = 0): StepGuard => ({ changed, last: at, running: true, held });

/** Said once, or too long to be said between two quick taps. Counted without the vowel signs. */
export const readsSlowly = (repeat: number, arabic: string) => repeat === 1 || arabic.replace(/[^\u0621-\u064A]/g, "").length > 25;

/**
 * One tap. `began` is when the finger went down: a press that began on the finished dhikr isn't for the
 * next one. `slow` is whether the dhikr on the screen takes a while to read.
 */
export function press(guard: StepGuard, { at, began = at, slow }: { at: number; began?: number; slow: boolean }): { guard: StepGuard; counts: boolean } {
  const early = began < guard.changed;
  const runsOn = guard.running && (at - guard.last < RUN_GAP || (slow && at - guard.changed < READING));
  if (early || runsOn) return { guard: { ...guard, last: at, held: guard.held + 1 }, counts: false };
  return { guard: { ...guard, last: at, running: false }, counts: true };
}

/** Someone says the held taps were meant: as many as this dhikr still takes. The rest stays held. */
export function takeHeld(guard: StepGuard, room: number): { taken: number; guard: StepGuard } {
  const taken = Math.max(0, Math.min(guard.held, room));
  return { taken, guard: { ...guard, held: guard.held - taken } };
}
