/**
 * The optional information on Today: what shows, and in which order. Only that: what is recorded, the way to
 * Your prayers and everything that needs attention stand apart from it. Pure, so the rules can be tested.
 */
import { orderFor, TODAY_MODULES, type AppSettings, type TodayCards, type TodayModule } from "./settings";

export type Information = Record<TodayModule, boolean> & {
  /** Null: Orbit's own composition, which differs by layout and width. */
  order: TodayModule[] | null;
};

/** The names and what they are, as they stand in the editor (English; for t()). */
export const MODULE_TEXT: Record<TodayModule, { name: string; about: string }> = {
  week: { name: "Prayer week summary", about: "How many prayers you marked, with a dot for each." },
  reminder: { name: "Daily āyah or ḥadīth", about: "With the Name of the day." },
  insights: { name: "Day insights", about: "Ḍuḥā, tahajjud, the sun and the moon." },
};

/** What is chosen now. */
export const informationOf = (cards: TodayCards): Information => ({
  week: cards.week !== false,
  reminder: cards.reminder === true,
  insights: cards.insights === true,
  order: orderFor(cards.order),
});

/** What the welcome screens give: the cards are there in the full app and not in Simple mode. */
export const defaultInformation = ({ simpleMode }: Pick<AppSettings, "simpleMode">): Information => ({
  week: true,
  reminder: !simpleMode,
  insights: !simpleMode,
  order: null,
});

const FIELDS = ["week", "reminder", "insights", "order"] as const;

/** Only what was changed in the draft, so applying it can't put anything else back. */
export const informationChanges = (base: Information, draft: Information): Partial<Information> =>
  Object.fromEntries(FIELDS.filter((field) => String(draft[field]) !== String(base[field])).map((field) => [field, draft[field]]));

/** All three in the order they have, also the hidden ones. */
export const orderOf = ({ order }: Information): TodayModule[] => order ?? TODAY_MODULES;

/** One place up or down. At the end of the list nothing happens. Back in Orbit's own order, it is Orbit's own composition again. */
export function moveModule(information: Information, module: TodayModule, by: -1 | 1): Information {
  const order = [...orderOf(information)];
  const from = order.indexOf(module);
  const to = from + by;
  if (to < 0 || to >= order.length) return information;
  [order[from], order[to]] = [order[to], order[from]];
  return { ...information, order: orderFor(order) };
}

/** What can be seen on Today, in order. Without the tracker there is no week to sum up, whatever was chosen. */
export const shownModules = (information: Information, tracked: boolean): TodayModule[] =>
  orderOf(information).filter((module) => information[module] && (module !== "week" || tracked));
