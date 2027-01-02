import type { Memory } from "@/lib/orbit/places";
import { CONTROLS, pageMoves, roomBelow, setRoomBelow } from "@/lib/orbit/standStill";

/** What a page is made of arrives in parts; after this long its place is no longer corrected. */
export const WAIT_FOR_CONTENT = 1000;
/** A page that is as long as it was, for this long, has everything. */
const STEADY = 150;

/** A control, in words that still find it after the page was left and drawn again. */
type Control = { id: string; name: string; /** Of the ones with this name. */ nth: number; /** Of all, and how many there were. */ index: number; of: number };

const nameOf = (element: Element) => (element.getAttribute("aria-label") ?? element.textContent ?? "").trim();
const controls = () => [...document.querySelectorAll<HTMLElement>("main")].flatMap((main) => [...main.querySelectorAll<HTMLElement>(CONTROLS)]);

function describe(element: Element | null): Control | null {
  const control = element?.closest<HTMLElement>(CONTROLS);
  const all = controls();
  const index = control ? all.indexOf(control) : -1;
  if (!control || index < 0) return null;
  const name = nameOf(control);
  return { id: control.id, name, nth: all.filter((other) => nameOf(other) === name).indexOf(control), index, of: all.length };
}

function find({ id, name, nth, index, of }: Control): HTMLElement | undefined {
  if (id) return document.getElementById(id) ?? undefined;
  const all = controls();
  // A row can say something else by now ("3 left"): then it is the one in the same place, if nothing else changed.
  return (name ? all.filter((other) => nameOf(other) === name)[nth] : undefined) ?? (all.length === of ? all[index] : undefined);
}

/** Notes where a page is, just before it is left. */
export function leavePage(memory: Memory, pressed: Element | null) {
  // What is folded at the next visit and stands above the screen now doesn't count.
  const folding = [...document.querySelectorAll<HTMLElement>("main [data-folds]")].map((part) => part.getBoundingClientRect());
  memory.set("y", window.scrollY - folding.reduce((sum, part) => sum + (part.bottom <= 0 ? part.height : 0), 0));
  memory.set("room", roomBelow());
  memory.set("height", document.documentElement.scrollHeight);
  memory.set("opener", describe(pressed));
}

/** Before something that draws the page anew (another language, larger text): what was touched stays in view. */
export function holdControl(memory: Memory, pressed: Element | null) {
  leavePage(memory, pressed);
  const control = pressed?.closest(CONTROLS);
  if (control && memory.get("opener")) memory.set("held", control.getBoundingClientRect());
}

/**
 * Brings a page to where it was. Parts of it can still be on their way, so this goes on until the page is as
 * long as it was, for one second at most, and stops as soon as someone touches the screen.
 */
export function settlePage(memory: Memory, focusOpener: boolean): () => void {
  const y = memory.get("y") as number | undefined;
  const height = memory.get("height") as number | undefined;
  const opener = memory.get("opener") as Control | null | undefined;
  const held = memory.get("held") as DOMRect | undefined;
  memory.delete("held");
  pageMoves();
  setRoomBelow((memory.get("room") as number | undefined) ?? 0);
  const go = (to: number) => {
    if (Math.abs(window.scrollY - to) >= 1) window.scrollTo({ top: to });
  };
  if (y === undefined) {
    go(0);
    return () => {};
  }

  const began = performance.now();
  let steadySince = began;
  let last = -1;
  let waiting = (focusOpener || held !== undefined) && Boolean(opener);
  let frame = 0;
  const touches = ["touchstart", "pointerdown", "wheel", "keydown"] as const;
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const touch of touches) window.removeEventListener(touch, stop, true);
  };
  const step = () => {
    const now = performance.now();
    const control = opener && (waiting || held !== undefined) ? find(opener) : undefined;
    if (held && control) {
      const place = control.getBoundingClientRect();
      go(window.scrollY + place.top - held.top);
      // Margins and columns grow along with the text. What has to stay doesn't move sideways with them.
      const stays = control.closest<HTMLElement>("[data-stays]");
      const aside = place.left - held.left;
      if (stays && Math.abs(aside) >= 0.5) stays.style.translate = `${(parseFloat(stays.style.translate) || 0) - aside}px`;
    } else go(y);
    if (waiting && control) {
      control.focus({ preventScroll: true });
      waiting = document.activeElement !== control;
    }
    const long = document.documentElement.scrollHeight;
    if (long !== last) {
      last = long;
      steadySince = now;
    }
    const complete = held === undefined && Math.abs(long - (height ?? 0)) <= 2 && now - steadySince >= STEADY && !waiting;
    if (complete || now - began >= WAIT_FOR_CONTENT) stop();
    else frame = requestAnimationFrame(step);
  };
  for (const touch of touches) window.addEventListener(touch, stop, { capture: true, passive: true });
  step();
  return stop;
}
