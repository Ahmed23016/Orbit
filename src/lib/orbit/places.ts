import type { AdhkarSession } from "@/lib/orbit/adhkar";
import { SETTINGS_GROUPS, type AlertFold, type SettingsEditor, type SettingsPage } from "@/lib/orbit/settingsSearch";
import { PART_TITLES, type WorshipPart } from "@/lib/orbit/worshipSearch";

/**
 * Where someone is in the app, and what Back leads to. Each part of the menu keeps its own pages, the
 * first page at the bottom; a page opened from another part remembers which one. It is only kept while the
 * app is open: nothing here is stored.
 */

export type PartKey = "today" | "calendar" | "practice" | "qibla" | "settings";
export const PARTS: PartKey[] = ["today", "calendar", "practice", "qibla", "settings"];

export type ToolKey = "zakat" | "eclipses" | "mosques" | "flight";
export const TOOL_TITLES: Record<ToolKey, string> = {
  zakat: "Zakāt",
  eclipses: "Eclipses",
  mosques: "Mosques nearby",
  flight: "Prayer in flight",
};

/** The adhkār someone asked for: from an alert, Today, the card or the search. */
export type AdhkarAsked = { session: AdhkarSession; /** The one that was looked for. */ place?: number };

export type Page =
  | { part: "today"; at: "home" }
  | { part: "today"; at: "prayers"; /** Opens at the pause. */ pause?: boolean }
  | { part: "calendar"; at: "home" }
  | { part: "qibla"; at: "home" }
  | { part: "practice"; at: "home" | WorshipPart; tool?: ToolKey; asked?: AdhkarAsked }
  | { part: "settings"; at: "home" | SettingsPage; /** The row that was looked for. */ fold?: AlertFold; edit?: SettingsEditor };

/** What a page remembers while it is out of sight: where it was scrolled to, what was open, what was searched. */
export type Memory = Map<string, unknown>;

export type Visit = {
  id: number;
  page: Page;
  /** The part it was opened from, if that isn't its own. After an alert, Back leads to the first page of Today. */
  from?: PartKey | "alert";
  /** When it was opened. */
  since: number;
  memory: Memory;
};

export type Places = { part: PartKey; visits: Record<PartKey, Visit[]>; nextId: number };

/** The prayer day a moment belongs to, at the place the times are for now. */
export type DayOf = (at: number) => string;

const visit = (id: number, page: Page, since: number, from?: Visit["from"], memory: Memory = new Map()): Visit => ({
  id,
  page,
  since,
  memory,
  ...(from ? { from } : {}),
});

export function startPlaces(now: number): Places {
  return {
    part: "today",
    visits: {
      today: [visit(1, { part: "today", at: "home" }, now)],
      calendar: [visit(2, { part: "calendar", at: "home" }, now)],
      practice: [visit(3, { part: "practice", at: "home" }, now)],
      qibla: [visit(4, { part: "qibla", at: "home" }, now)],
      settings: [visit(5, { part: "settings", at: "home" }, now)],
    },
    nextId: 6,
  };
}

const top = (visits: Visit[]) => visits[visits.length - 1];
export const openVisit = (places: Places) => top(places.visits[places.part]);
/** The first page of the open part: what a wide screen keeps beside the page. */
export const firstVisit = (places: Places) => places.visits[places.part][0];

/** On a wide screen Worship and Settings keep their list beside the page: it didn't open something over it. */
const isBeside = (visits: Visit[]) =>
  visits.length === 2 && !visits[1].from && (visits[1].page.part === "practice" || visits[1].page.part === "settings");

const withVisits = (places: Places, part: PartKey, visits: Visit[]): Places => ({
  ...places,
  visits: { ...places.visits, [part]: visits },
});

/** The Calendar's own choice between its views outlives a new day. */
const KEPT_VIEW = "kept:view";
const carried = (memory: Memory): Memory => new Map(memory.has(KEPT_VIEW) ? [[KEPT_VIEW, memory.get(KEPT_VIEW)]] : []);

/** The first page again as if it was never opened. */
function anew(places: Places, part: PartKey, now: number): Places {
  const [first, ...rest] = places.visits[part];
  return withVisits({ ...places, nextId: places.nextId + 1 }, part, [
    visit(places.nextId, first.page, now, undefined, carried(first.memory)),
    ...rest,
  ]);
}

/** Today and the Calendar begin anew on a new prayer day, when they are opened and never while in use. */
function onNewDay(places: Places, now: number, dayOf: DayOf): Places {
  const { part } = places;
  if (part !== "today" && part !== "calendar") return places;
  const visits = places.visits[part];
  return visits.length === 1 && dayOf(visits[0].since) !== dayOf(now) ? anew(places, part, now) : places;
}

/** The app comes back into view: a phone call, another app, the next morning. */
export const comeBack = onNewDay;

/** Back: to the page that opened this one, then to Today. Null when there is nothing left to go back to. */
export function goBack(places: Places, now: number, dayOf: DayOf, wide = false): Places | null {
  const { part } = places;
  const visits = places.visits[part];
  const { from } = top(visits);
  if (visits.length > 1 && !(wide && isBeside(visits))) {
    const left = withVisits(places, part, visits.slice(0, -1));
    if (!from) return onNewDay(left, now, dayOf);
    const to = from === "alert" ? "today" : from;
    const there = from === "alert" ? withVisits(left, "today", left.visits.today.slice(0, 1)) : left;
    return onNewDay({ ...there, part: to }, now, dayOf);
  }
  return part === "today" ? null : onNewDay({ ...places, part: "today" }, now, dayOf);
}

/** The page that opened this one; undefined on a first page. */
export function openerOf(places: Places, wide = false): Visit | undefined {
  const visits = places.visits[places.part];
  const { from } = top(visits);
  if (from === "alert") return places.visits.today[0];
  if (from) return top(places.visits[from]);
  return wide && isBeside(visits) ? undefined : visits[visits.length - 2];
}

/** Every visit that Back would still come past. */
function wayBack(places: Places): Set<number> {
  const passed = new Set<number>();
  for (let at: Places | null = places; at; at = goBack(at, 0, () => "")) passed.add(openVisit(at).id);
  return passed;
}

/** Opens a page from the one that is open, or from an alert. */
export function openPage(places: Places, page: Page, now: number, { alert = false, wide = false } = {}): Places {
  const { part } = page;
  let visits = places.visits[part];
  const next = { ...places, part, nextId: places.nextId + 1 };
  if (page.at === "home") return withVisits(next, part, visits.slice(0, 1));
  const opened = (from?: Visit["from"]) => visit(places.nextId, page, now, from);
  if (alert) {
    // The same page that is open already is opened anew, not twice.
    if (visits.length > 1 && top(visits).page.at === page.at) visits = visits.slice(0, -1);
    return withVisits(next, part, [...visits, opened("alert")]);
  }
  if (part === places.part) {
    // Chosen from the list beside it: the one page takes the place of the other.
    const deeper = page.part === "practice" && page.tool;
    return withVisits(next, part, [...(wide && !deeper ? visits.slice(0, 1) : visits), opened()]);
  }
  // What was opened from here before and left by the menu: nobody goes back to that.
  const passed = wayBack(places);
  while (visits.length > 1 && top(visits).from === places.part && !passed.has(top(visits).id)) visits = visits.slice(0, -1);
  return withVisits(next, part, [...visits, opened(places.part)]);
}

/** A tap on the menu: another part is where it was left, and the one that is open goes to its first page. */
export function choosePart(places: Places, part: PartKey, now: number, dayOf: DayOf): Places {
  if (part !== places.part) return onNewDay({ ...places, part }, now, dayOf);
  const first = withVisits(places, part, places.visits[part].slice(0, 1));
  // Today and the Qibla have nothing to start over, and the compass would have to start again.
  if (part === "today" || part === "qibla") return onNewDay(withVisits(first, part, [{ ...first.visits[part][0], memory: new Map() }]), now, dayOf);
  return anew(first, part, now);
}

/** Your prayers can't stay open once the tracker is off. */
export function withoutPrayers(places: Places): Places {
  const today = places.visits.today.slice(0, 1);
  return places.visits.today.length === 1 ? places : withVisits(places, "today", today);
}

/** What a page is called, in English: for the arrow that leads to it. */
export function titleOf(page: Page): string {
  switch (page.part) {
    case "today":
      return page.at === "prayers" ? "Your prayers" : "Today";
    case "calendar":
      return "Calendar";
    case "qibla":
      return "Qibla";
    case "practice":
      return page.tool ? TOOL_TITLES[page.tool] : page.at === "home" ? "Worship" : PART_TITLES[page.at];
    case "settings":
      return SETTINGS_GROUPS.find(({ key }) => key === page.at)?.title ?? "Settings";
  }
}
