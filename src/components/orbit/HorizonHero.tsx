import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { HorizonScene } from "@/components/orbit/HorizonScene";
import { LiveCountdown } from "@/components/orbit/primitives";
import { t } from "@/lib/i18n";
import { moonPhaseAngle, moonPosition } from "@/lib/orbit/celestial";
import type { HorizonKey } from "@/lib/orbit/horizon";
import type { PaletteTokens } from "@/lib/orbit/palettes";
import { prayerLabel, type PrayerMoment } from "@/lib/orbit/schedule";
import type { Season } from "@/lib/orbit/seasons";
import { formatClock } from "@/lib/orbit/time";
import type { PrayerSet } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";

/** How the top of Today is drawn: the chosen horizon in the current palette and theme. */
export type HorizonLook = { style: HorizonKey; tokens: PaletteTokens; dark: boolean };

type HorizonHeroProps = {
  look: HorizonLook;
  now: Date;
  /** Today's times: the line always shows the day you are in. */
  times: PrayerSet;
  day: Date;
  next: PrayerMoment;
  nextDay: Date;
  rolledOver: boolean;
  latitude: number;
  longitude: number;
  timeZone: string;
  hour12: boolean;
  jamaah?: Date | null;
  season?: Season | null;
  /** The place and date, above the prayer's name. */
  header: ReactNode;
  onOpenSky: () => void;
  /** Whether the sky is behind the phone's status bar (false once scrolled past it). */
  onSkyAtTop?: (atTop: boolean) => void;
};

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The element's size in pixels, kept up to date. */
function useSize(initial: { width: number; height: number }) {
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

export function HorizonHero({
  look,
  now,
  times,
  day,
  next,
  nextDay,
  rolledOver,
  latitude,
  longitude,
  timeZone,
  hour12,
  jamaah,
  season,
  header,
  onOpenSky,
  onSkyAtTop,
}: HorizonHeroProps) {
  const [ref, { width, height }] = useSize({ width: 375, height: 500 });
  const wide = width >= 1024;
  const nextName = prayerLabel(next.key, nextDay);
  const plain = look.style === "plain";
  // The ground below the horizon: room for the night part of the line and its names.
  const ground = wide ? 124 : 82;
  const horizon = height - ground;

  const minute = Math.floor(now.getTime() / 60000);
  const moon = useMemo(() => {
    const at = new Date(minute * 60000);
    return { ...moonPosition(at, latitude, longitude), phase: moonPhaseAngle(at) / 360, south: latitude < 0 };
  }, [minute, latitude, longitude]);

  useEffect(() => {
    const element = ref.current;
    if (!element || !onSkyAtTop || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => onSkyAtTop(entry.isIntersecting), {
      rootMargin: "0px 0px -92% 0px",
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      onSkyAtTop(false);
    };
  }, [ref, onSkyAtTop]);

  return (
    <section ref={ref} className={cn("orbit-horizon relative overflow-hidden", plain ? "text-o-text" : "text-white")}>
      <HorizonScene
        style={look.style}
        tokens={look.tokens}
        dark={look.dark}
        now={now}
        times={times}
        day={day}
        width={width}
        height={height}
        horizon={horizon}
        up={wide ? 262 : 142}
        down={wide ? 62 : 36}
        scale={wide ? 1.55 : 1}
        moon={moon}
        clock={wide ? (time) => formatClock(time, timeZone, hour12) : undefined}
      />

      {/* The whole drawing opens the sky view; the buttons in the header sit above it. */}
      <button
        type="button"
        onClick={onOpenSky}
        aria-label={t("Next prayer {prayer} at {time}. Open the sky view", {
          prayer: nextName,
          time: formatClock(next.time, timeZone, hour12),
        })}
        className="absolute inset-0 h-full w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-inset"
      />

      <div className="orbit-page pointer-events-none relative">
        <div className="[&_a]:pointer-events-auto [&_button]:pointer-events-auto">{header}</div>
        <h1 className="mt-6 text-[3.75rem] leading-[0.95] font-medium tracking-[-0.035em] lg:mt-7 lg:text-[6.25rem]">
          {nextName}
        </h1>
        <p className="mt-3 text-[1.1875rem] leading-snug tabular-nums lg:mt-5 lg:text-[1.375rem]">
          {next.key === "sunrise" ? <>{t("Fajr ends")} </> : null}
          {t("in")}{" "}
          <span>
            <LiveCountdown target={next.time} />
          </span>
          {t(", at {time}", { time: formatClock(next.time, timeZone, hour12) })}
          {rolledOver ? t(" · tomorrow") : ""}
        </p>
        {jamaah || season ? (
          <p className="mt-1 text-[0.9375rem] font-medium tabular-nums">
            {jamaah ? `${t("Jamāʿah")} ${formatClock(jamaah, timeZone, hour12)}` : null}
            {jamaah && season ? " · " : null}
            {season?.label}
          </p>
        ) : null}
      </div>
      {/* Room for the sun's path; on a wide screen it rises beside the writing instead of below it. */}
      <div className="h-[17.5rem] lg:h-[24rem]" />
    </section>
  );
}
