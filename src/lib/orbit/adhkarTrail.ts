/** What was counted while reading the adhkār one at a time, newest last, for Undo. Pure, so it can be tested. */
export type Said = { id: string; index: number; n: number; /** These were held first, and counted in one go. */ held: boolean };

/**
 * What Undo takes back: the last thing counted, or `here` when nothing was counted on this visit. `one` takes
 * a single one, also of several that were counted in one go. `hold` is how many are held again.
 */
export function backFrom(trail: Said[], here: Said | null, one = false): { id: string; index: number; n: number; hold: number; trail: Said[] } | null {
  const last = trail.at(-1) ?? here;
  if (!last) return null;
  const n = one ? 1 : last.n;
  const rest = trail.slice(0, -1);
  return { id: last.id, index: last.index, n, hold: last.held && !one ? n : 0, trail: last.n > n ? [...rest, { ...last, n: last.n - n }] : rest };
}
