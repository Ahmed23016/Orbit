/**
 * What someone taps stays under the finger. A tap can make the page longer or shorter above the control, or so
 * short that the browser has to scroll; the page then scrolls along, before it is painted, until the control is
 * where it was. At the end of a page there is room for that, which goes away as soon as it is out of sight.
 */

export const CONTROLS = "button, a[href], summary, input, select, textarea, [tabindex]";
const TYPED = "input:not([type=checkbox], [type=radio], [type=range], [type=file]), textarea";
/** What a tap changes is there by then, also when it was stored first. */
const HOLD_FOR = 500;

let release: (() => void) | null = null;
let room = 0;

/** Call this before the page scrolls on purpose, or goes to another place: nothing is held then. */
export const pageMoves = () => release?.();

export const roomBelow = () => room;
export function setRoomBelow(height: number) {
  room = Math.max(0, Math.ceil(height));
  const root = document.getElementById("root");
  if (root) root.style.paddingBottom = room ? `${room}px` : "";
}

/** Where something stands in the window, whatever it is doing (a pressed button is drawn smaller). Null if it isn't there or never scrolls. */
function placeOf(element: HTMLElement): number | null {
  if (!element.isConnected || element.getClientRects().length === 0) return null;
  let top = -window.scrollY;
  let part: HTMLElement | null = element;
  while (part && part !== document.body) {
    top += part.offsetTop;
    if (!part.offsetParent) return null;
    part = part.offsetParent as HTMLElement;
  }
  return top;
}

function scrollAlong(by: number) {
  const page = document.documentElement;
  const to = window.scrollY + by;
  const short = to + window.innerHeight - page.scrollHeight;
  if (short > 0) setRoomBelow(room + short);
  window.scrollTo({ top: to, behavior: "instant" });
}

/** These have a place of their own for everything: a dialog, and the counters. */
const OWN_PLACE = "[role=dialog], [data-own-place], [data-reader]";

function hold(control: HTMLElement) {
  release?.();
  if (control.closest(OWN_PLACE) || !control.closest("main") || control.matches(TYPED)) return;
  // A control can be gone after it was used. Then what it was in stays, except on the first screen of Today,
  // which divides its height anew.
  const alone = control.closest(".orbit-first") !== null;
  const held: Array<{ element: HTMLElement; top: number }> = [];
  for (let element: HTMLElement | null = control; element && element.tagName !== "MAIN"; element = element.parentElement) {
    const top = placeOf(element);
    if (top !== null) held.push({ element, top });
    if (alone) break;
  }
  const began = performance.now();
  const focused = document.activeElement;
  const page = document.documentElement;
  const touches = ["touchstart", "pointerdown", "wheel", "keydown"] as const;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const touch of touches) window.removeEventListener(touch, stop, true);
    // The browser corrects the place by itself too: not both at once.
    page.style.overflowAnchor = "";
    release = null;
  };
  const step = () => {
    const now = document.activeElement;
    // A field that opens brings itself above the keyboard.
    if (now !== focused && now?.matches(TYPED)) return stop();
    for (const { element, top } of held) {
      const place = placeOf(element);
      if (place === null) continue;
      if (Math.abs(place - top) > 1) scrollAlong(place - top);
      break;
    }
    if (performance.now() - began >= HOLD_FOR) stop();
    else frame = requestAnimationFrame(step);
  };
  for (const touch of touches) window.addEventListener(touch, stop, { capture: true, passive: true });
  page.style.overflowAnchor = "none";
  release = stop;
  frame = requestAnimationFrame(step);
}

/** For the whole app, once. */
export function standStill(): () => void {
  const onUse = (event: Event) => {
    const control = event.target instanceof Element ? event.target.closest<HTMLElement>(CONTROLS) : null;
    if (control && (event.type === "click" || control.tagName === "SELECT")) hold(control);
  };
  const onScroll = () => {
    if (!room) return;
    const needed = window.scrollY > 0 ? window.scrollY + window.innerHeight - (document.documentElement.scrollHeight - room) : 0;
    if (needed < room) setRoomBelow(needed);
  };
  window.addEventListener("click", onUse, true);
  window.addEventListener("change", onUse, true);
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    release?.();
    window.removeEventListener("click", onUse, true);
    window.removeEventListener("change", onUse, true);
    window.removeEventListener("scroll", onScroll);
  };
}
