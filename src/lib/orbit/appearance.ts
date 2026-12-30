/**
 * How Orbit looks: the theme, the colours and the horizon. They are chosen together in a draft that is
 * nobody's setting until it is applied. Pure, so the rules of applying and undoing can be tested.
 */
import { HORIZONS, horizonFor } from "./horizon";
import { paletteFor } from "./palettes";
import { DEFAULT_SETTINGS, type AppSettings, type SettingsPatch } from "./settings";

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
export type LookPatch = Partial<Appearance & Pick<AppSettings, "todayLayout">>;

/** The same fields as they are now, to go back to. */
export const valuesBefore = (patch: LookPatch, settings: AppSettings): LookPatch =>
  Object.fromEntries((Object.keys(patch) as Array<keyof LookPatch>).map((field) => [field, settings[field]]));

/** What Undo has to write: a field that was changed again since stays as it is. Null when nothing is left to put back. */
export function undoOf(before: LookPatch, applied: LookPatch, latest: AppSettings): SettingsPatch | null {
  const fields = (Object.keys(applied) as Array<keyof LookPatch>).filter((field) => latest[field] === applied[field] && before[field] !== applied[field]);
  return fields.length ? Object.fromEntries(fields.map((field) => [field, before[field]])) : null;
}
