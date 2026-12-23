import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The element's size in pixels, kept up to date. */
export function useSize(initial: { width: number; height: number }) {
  const ref = useRef<HTMLElement>(null);
  const [size, setSize] = useState(initial);
  useBrowserLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const next = { width: element.clientWidth, height: element.clientHeight };
      setSize((last) => (next.width === 0 || (last.width === next.width && last.height === next.height) ? last : next));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Reports whether the sky is behind the phone's status bar (false once scrolled past it). */
export function useSkyAtTop(ref: RefObject<HTMLElement | null>, onSkyAtTop?: (atTop: boolean) => void) {
  useEffect(() => {
    const element = ref.current;
    if (!element || !onSkyAtTop || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => onSkyAtTop(entry.isIntersecting), {
      rootMargin: "0px 0px -92% 0px",
    });
    observer.observe(element);
    // The next screen reports its own sky. Saying "no sky" in between would flash the status bar's icons.
    return () => observer.disconnect();
  }, [ref, onSkyAtTop]);
}

const WIDE = "(min-width: 64rem)";
const watchWide = (onChange: () => void) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

/** A PC-sized window: the same width at which the styles switch (Tailwind's `lg:`). */
export const useWide = () =>
  useSyncExternalStore(
    watchWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
