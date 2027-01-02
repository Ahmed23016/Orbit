import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { Screen } from "@/hooks/orbit/useScreen";
import { holdControl, leavePage, settlePage } from "@/lib/orbit/keepPlace";
import {
  choosePart,
  comeBack,
  firstVisit,
  goBack,
  openerOf,
  openPage,
  openVisit,
  PARTS,
  startPlaces,
  withoutPrayers,
  type DayOf,
  type Page,
  type PartKey,
  type Places,
} from "@/lib/orbit/places";
import { standStill } from "@/lib/orbit/standStill";

const now = () => Date.now();

type Shown = {
  places: Places;
  /** Pages slide in from the side you're moving towards (mirrored in Arabic). */
  slide: "next" | "prev" | null;
  /** Back also gives the focus to what opened the page. */
  back: boolean;
  /** Changes with every move, also to a page that is open already. */
  turn: number;
};

/**
 * Where someone is, and the ways to go elsewhere. Every page comes back where it was left. `drawn` changes
 * when the whole page is drawn anew, and is null while it can't be drawn yet.
 */
export function usePlaces({ wide, dayOf, drawn }: { wide: boolean; dayOf: DayOf; drawn: string | null }) {
  const [shown, setShown] = useState<Shown>(() => ({ places: startPlaces(now()), slide: null, back: false, turn: 0 }));
  // Two quick taps each go on from where the one before it led.
  const latest = useRef(shown.places);
  const rules = useRef({ wide, dayOf });
  useLayoutEffect(() => {
    rules.current = { wide, dayOf };
  });

  // What was pressed last. Not every browser gives a button the focus when it is tapped.
  const pressed = useRef<Element | null>(null);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      pressed.current = event.target instanceof Element ? event.target : null;
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => standStill(), []);

  const move = useCallback((change: (places: Places) => Places | null, back = false) => {
    const before = latest.current;
    const places = change(before);
    if (!places) return false;
    if (places === before) return true;
    const [was, is] = [openVisit(before), openVisit(places)];
    // A page that starts over forgets where it was: it has another memory by then.
    leavePage(was.memory, pressed.current?.isConnected ? pressed.current : document.activeElement);
    latest.current = places;
    const deeper = places.visits[places.part].length > before.visits[places.part].length;
    const slide =
      before.part !== places.part
        ? PARTS.indexOf(places.part) > PARTS.indexOf(before.part)
          ? "next"
          : "prev"
        : was.id !== is.id && places.part === "today"
          ? deeper
            ? "next"
            : "prev"
          : null;
    setShown((last) => ({ places, slide: slide ?? last.slide, back, turn: last.turn + 1 }));
    return true;
  }, []);

  const open = useCallback(
    (page: Page, alert = false) => void move((places) => openPage(places, page, now(), { alert, wide: rules.current.wide })),
    [move],
  );
  const choose = useCallback((part: PartKey) => void move((places) => choosePart(places, part, now(), rules.current.dayOf)), [move]);
  /** False when there is nothing to go back to. `opened` only goes back to what opened this page, not to Today. */
  const back = useCallback(
    (opened = false) => {
      if (opened && !openerOf(latest.current, rules.current.wide)) return false;
      return move((places) => goBack(places, now(), rules.current.dayOf, rules.current.wide), true);
    },
    [move],
  );
  const closePrayers = useCallback(() => void move(withoutPrayers), [move]);
  const startOver = useCallback(() => void move(() => startPlaces(now())), [move]);
  const hold = useCallback(() => holdControl(openVisit(latest.current).memory, pressed.current), []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") move((places) => comeBack(places, now(), rules.current.dayOf));
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [move]);

  const { places, turn } = shown;
  const visit = openVisit(places);
  const first = firstVisit(places);
  // Before the screen is painted: the page that is left never moves, and the next one appears in its place.
  useLayoutEffect(() => {
    if (drawn === null) return;
    return settlePage(visit.memory, shown.back);
    // Only when a page is opened or drawn anew, not when its memory changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, drawn]);

  const screen = useMemo<Screen>(
    () => ({ id: visit.id, memory: visit.memory, first: first.memory, returning: visit.memory.has("y") }),
    // Whether someone comes back to it is settled when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visit.id, visit.memory, first.memory, turn, drawn],
  );

  return {
    part: places.part,
    visit,
    /** The same for every page that shares its screen with a list beside it. */
    screenId: places.part === "practice" || places.part === "settings" ? first.id : visit.id,
    opener: openerOf(places, wide),
    slide: shown.slide,
    screen,
    open,
    choose,
    back,
    closePrayers,
    startOver,
    hold,
  };
}
