/**
 * Counting the steps after the prayer: what a tap does, which step held taps belong to, and what an Undo
 * may still take back. Pure, so it can be tested. The place is what is saved; the rest lasts as long as
 * the counter is open, and only while the place is where these taps left it.
 */
import { finishedAt, OPEN_GUARD, press, takeHeld, type StepGuard } from "./stepGuard";
import { AFTER_STEPS, AFTER_TARGETS, countBack, countOn, type Place } from "./tasbihSession";

/** Held taps that were counted in one go: `left` of them still stand, with `above` counted after them. */
export type Batch = { day: string; step: number; left: number; above: number };

export type AfterRun = {
  day: string;
  place: Place;
  guard: StepGuard;
  /** The step the held taps ran on into. They are shown and offered only there. */
  heldFor: number;
  /** Null when there is nothing its Undo could take back without touching other counts. */
  batch: Batch | null;
};

/** What to save, and by how much the day's total changes. */
export type AfterChange = { run: AfterRun; by: number };

export const openRun = (day: string, place: Place): AfterRun => ({ day, place: { step: place.step, count: place.count }, guard: OPEN_GUARD, heldFor: place.step, batch: null });

/** The run, unless the count was changed from elsewhere: started over, another step, a new day, a backup. */
export const runAt = (run: AfterRun | null, day: string, place: Place): AfterRun =>
  run && run.day === day && run.place.step === place.step && run.place.count === place.count ? run : openRun(day, place);

/** The held taps of the step on the screen. */
export const heldHere = ({ place, guard, heldFor }: AfterRun) => (heldFor === place.step && place.step < AFTER_STEPS ? guard.held : 0);

/** `n` more. `left` is what stays held when they finish the step. */
function forward(run: AfterRun, n: number, at: number, batch: Batch | null, left = 0): AfterRun {
  const place = countOn(run.place, n);
  if (place.step === run.place.step) return { ...run, place, batch };
  if (place.step >= AFTER_STEPS) return { ...run, place, guard: OPEN_GUARD, heldFor: place.step, batch };
  // Gone back and finished again: what was held for the next step is still there.
  const kept = run.heldFor === place.step ? run.guard.held : 0;
  return { ...run, place, guard: finishedAt(at, at, kept + left), heldFor: place.step, batch };
}

/** One tap: counted, or held for the step on the screen. Nothing counts once all of them are marked. */
export function tapAfter(run: AfterRun, tap: { at: number; began?: number; slow: boolean }): AfterChange {
  if (run.place.step >= AFTER_STEPS) return { run, by: 0 };
  const { guard, counts } = press(run.guard, tap);
  if (!counts) return { run: { ...run, guard }, by: 0 };
  // Counted in a later step: going back now would take that away as well.
  const batch = run.batch && run.batch.step === run.place.step ? { ...run.batch, above: run.batch.above + 1 } : null;
  return { run: forward({ ...run, guard }, 1, tap.at, batch), by: 1 };
}

/** Someone says the held taps were meant: as many as this step still takes. */
export function countHeldTaps(run: AfterRun, at: number): AfterChange {
  const { taken, guard } = takeHeld({ ...run.guard, held: heldHere(run) }, (AFTER_TARGETS[run.place.step] ?? 0) - run.place.count);
  if (taken === 0) return { run, by: 0 };
  return { run: forward({ ...run, guard }, taken, at, { day: run.day, step: run.place.step, left: taken, above: 0 }, guard.held), by: taken };
}

/** One back, also over the end of a step: the last one counted. Of a batch that leaves one less to undo. */
export function oneBack(run: AfterRun): AfterChange {
  const place = countBack(run.place);
  if (place.step === run.place.step && place.count === run.place.count) return { run, by: 0 };
  let batch = run.batch;
  if (batch) batch = batch.above > 0 ? { ...batch, above: batch.above - 1 } : batch.left > 1 ? { ...batch, left: batch.left - 1 } : null;
  // What ran on into the next step stays held for that step.
  const guard = place.step === run.place.step ? run.guard : { ...OPEN_GUARD, held: run.guard.held };
  return { run: { ...run, place, guard, batch }, by: -1 };
}

/** Undo of counting the held taps: only what is left of them, which is held again. */
export function undoBatch(run: AfterRun): AfterChange & { day: string } {
  const { batch } = run;
  if (!batch) return { run, by: 0, day: run.day };
  const place = countBack(run.place, batch.left);
  return { run: { ...run, place, guard: { ...OPEN_GUARD, held: run.guard.held + batch.left }, heldFor: batch.step, batch: null }, by: -batch.left, day: batch.day };
}
