import { useLayoutEffect, useRef } from "react";

/** For a part that changes with what is tapped below it: it can grow, but while the page is open it doesn't get shorter. */
export function useSteady<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    let width = -1;
    const observer = new ResizeObserver(() => {
      // Turned, or another window: everything has another height.
      if (element.offsetWidth !== width) {
        width = element.offsetWidth;
        element.style.minHeight = "";
      }
      element.style.minHeight = `${element.offsetHeight}px`;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return ref;
}
