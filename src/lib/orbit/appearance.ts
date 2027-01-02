/**
 * How Orbit looks: the theme, the colours and the horizon. They are chosen together in a draft that is
 * nobody's setting until it is applied. Pure, so the rules of applying and undoing can be tested.
 */
import { HORIZONS, horizonFor } from "./horizon";
import { paletteFor } from "./palettes";
import { DEFAULT_SETTINGS, type AppSettings, type SettingsPatch, type TodayCards } from "./settings";

export type Appearance = Pick<AppSettings, "theme" | "palette" | "horizon">;

export const THEMES: Array<{ key: Appearance["theme"]; name: string }> = [
  { key: "system", name: "Auto" },
  { key: "light", name: "Light" },
  { key: "dark", name: "Dark" },
];

const FIELDS = ["theme", "palette", "horizon"] as const;

/** What is showing now. A saved value this version doesn't know counts as what is shown in its place. */
export const appearanceOf = (settings: Appearance): Appearance => ({
  theme: THEMES.find(({ key }) => key === settings.theme)?.key ?? "system",
  palette: paletteFor(settings.palette).key,
  horizon: horizonFor(settings.horizon),
});

export const DEFAULT_APPEARANCE = appearanceOf(DEFAULT_SETTINGS);

/** The names of the three, as they stand on the buttons (English; for t()). */
export const appearanceNames = ({ theme, palette, horizon }: Appearance): [string, string, string] => [
  THEMES.find(({ key }) => key === theme)!.name,
  paletteFor(palette).name,
  HORIZONS.find(({ key }) => key === horizon)!.name,
];

/** Only what was changed in the draft, so applying it can't put anything else back. */
export function changesIn(base: Appearance, draft: Appearance): Partial<Appearance> {
  return Object.fromEntries(FIELDS.filter((field) => draft[field] !== base[field]).map((field) => [field, draft[field]]));
}

/** Settings that are chosen by their looks and saved with a confirmation. */
export type LookPatch = Partial<Appearance & Pick<AppSettings, "todayLayout">> & { todayCards?: Partial<TodayCards> };

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
type Fields = Record<string, unknown>;
// The cards of Today are settings of their own, kept together: each counts by itself, so the others stay out of it.
const split = (patch: LookPatch): [flat: Fields, cards: Fields | undefined] => {
  const { todayCards, ...flat } = patch;
  return [flat, todayCards];
};
const pick = (fields: Fields, from: object) => Object.fromEntries(Object.keys(fields).map((field) => [field, (from as Fields)[field]]));

/** Whether applying this would change anything. */
export function changesAnything(patch: LookPatch, settings: AppSettings): boolean {
  const [flat, cards = {}] = split(patch);
  const differs = (fields: Fields, now: object) => Object.keys(fields).some((field) => !same((now as Fields)[field], fields[field]));
  return differs(flat, settings) || differs(cards, settings.todayCards);
}

/** The same fields as they are now, to go back to. */
export function valuesBefore(patch: LookPatch, settings: AppSettings): LookPatch {
  const [flat, cards] = split(patch);
  return { ...pick(flat, settings), ...(cards ? { todayCards: pick(cards, settings.todayCards) } : {}) };
}

/** What Undo has to write: a field that was changed again since stays as it is. Null when nothing is left to put back. */
export function undoOf(before: LookPatch, applied: LookPatch, latest: AppSettings): SettingsPatch | null {
  const back = (from: Fields, to: Fields, now: object) =>
    Object.fromEntries(Object.keys(to).filter((field) => same((now as Fields)[field], to[field]) && !same(from[field], to[field])).map((field) => [field, from[field]]));
  const [flatBefore, cardsBefore = {}] = split(before);
  const [flat, cards = {}] = split(applied);
  const fields = back(flatBefore, flat, latest);
  const todayCards = back(cardsBefore, cards, latest.todayCards);
  const patch = { ...fields, ...(Object.keys(todayCards).length ? { todayCards } : {}) };
  return Object.keys(patch).length ? patch : null;
}

/** Colours and a horizon that go well together. Choosing one only fills in those two; which one it was isn't kept. */
export const COMBINATIONS: Array<Pick<Appearance, "palette" | "horizon">> = [
  { palette: "sand", horizon: "clear" },
  { palette: "sage", horizon: "plain" },
  { palette: "clay", horizon: "dunes" },
  { palette: "dusk", horizon: "mountains" },
];
