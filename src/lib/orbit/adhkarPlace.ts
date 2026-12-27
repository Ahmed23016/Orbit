/**
 * Where someone is in the adhkār when they read them one at a time. Nothing about the place is stored:
 * it follows from what was counted, so it can't disagree with it. Pure, so it can be tested.
 */
type Item = { id: string; repeat: number };
/** How often each one was said, in the order of the items. */
export type Said = number[];

export const saidOf = (counts: Record<string, number>, session: string, items: Item[]): Said =>
  items.map(({ id }) => counts[`${session}:${id}`] ?? 0);

/** The ones that aren't finished. */
export const leftOf = (items: Item[], said: Said) => items.flatMap(({ repeat }, index) => (said[index] >= repeat ? [] : [index]));

/**
 * Where to open: the one that was begun last, or the first unfinished one after it. When only skipped
 * ones before it are left, the end (`items.length`), which names them.
 */
export function placeToOpen(items: Item[], said: Said) {
  const last = said.findLastIndex((count) => count > 0);
  return leftOf(items, said).find((index) => index >= last) ?? items.length;
}

/** After finishing one: the next that isn't finished, passing over what was said already. */
export const placeAfter = (items: Item[], said: Said, at: number) => leftOf(items, said).find((index) => index > at) ?? items.length;

/** So long after the last tap it is a new visit: then the time of day decides between morning and evening. */
export const NEW_VISIT = 10 * 60000;
export const isNewVisit = (lastTouch: number, now: number) => now - lastTouch >= NEW_VISIT;

/** How the text looks. What applies elsewhere too (pronunciation, meanings in Arabic) is in the settings. */
export type Reading = {
  /** A step in ARABIC_SIZES. */
  size: number;
  /** The meaning under the text, when the app is in English. */
  meaning: boolean;
  /** Everything on one page instead of one at a time. */
  list: boolean;
};
export const DEFAULT_READING: Reading = { size: 1, meaning: true, list: false };
/** In rem, so it also follows the text size of the app. The first is the size on the page with everything. */
export const ARABIC_SIZES = [1.5, 1.875, 2.25, 2.75];
export const arabicSize = (size: number) => ARABIC_SIZES[Math.min(ARABIC_SIZES.length - 1, Math.max(0, Math.round(Number(size)) || 0))];
