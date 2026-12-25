import { useEffect, useState } from "react";

/**
 * The time, kept up to date. It ticks on whole intervals of the clock, so a prayer begins on the screen
 * when it begins, and at once when the app comes back into view: a phone stops the ticking in between.
 */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer = 0;
    const tick = () => {
      window.clearTimeout(timer);
      const at = Date.now();
      setNow(new Date(at));
      timer = window.setTimeout(tick, intervalMs - (at % intervalMs) + 5);
    };
    const back = () => {
      if (document.visibilityState !== "hidden") tick();
    };
    tick();
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", back);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pageshow", back);
    };
  }, [intervalMs]);

  return now;
}
