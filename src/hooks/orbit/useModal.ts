import { useEffect, type RefObject } from "react";

/** The open dialogs, newest last. Two can open together (two quick taps), and close in any order. */
const dialogs: HTMLElement[] = [];
/** What we made unreachable, and nothing else, so it can be given back. */
let behind: Element[] = [];
let overflow = "";

/** Only the newest dialog can be reached; without one the page is as it was. */
function update() {
  for (const element of behind) element.removeAttribute("inert");
  behind = [];
  const top = dialogs[dialogs.length - 1];
  if (!top) return;
  // Everything beside it, at every level up to the page. Messages stay: they can hold an Undo.
  for (let node: Element = top; node.parentElement && node !== document.body; node = node.parentElement) {
    for (const other of node.parentElement.children) {
      if (other === node || other.hasAttribute("inert") || other.matches("[role=status], script, style")) continue;
      other.setAttribute("inert", "");
      behind.push(other);
    }
  }
}

/**
 * While a dialog is open: the page behind can't be scrolled, tapped or reached with a keyboard or
 * screen reader, and closing gives the focus back to what opened it. `focus` is what gets it first.
 */
export function useModal(dialog: RefObject<HTMLElement | null>, focus?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement as HTMLElement | null;
    if (dialogs.length === 0) {
      overflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    dialogs.push(element);
    update();
    focus?.current?.focus();

    return () => {
      dialogs.splice(dialogs.indexOf(element), 1);
      update();
      if (dialogs.length === 0) document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [dialog, focus]);
}
