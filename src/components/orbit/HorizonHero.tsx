import { useMemo, type ReactNode } from "react";

import { HorizonScene } from "@/components/orbit/HorizonScene";
import { LiveCountdown } from "@/components/orbit/primitives";
import { useSize, useSkyAtTop } from "@/hooks/orbit/useScene";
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
  /** Simple mode: a low sky without the sun's path; the times are in the list right below. */
  low?: boolean;
};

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
  low = false,
}: HorizonHeroProps) {
  const [ref, { width, height }] = useSize({ width: 375, height: 500 });
  const wide = width >= 1024;
  const nextName = prayerLabel(next.key, nextDay);
  const plain = look.style === "plain";
  // The ground below the horizon: room for the night part of the line and its names.
  const ground = low ? (wide ? 52 : 26) : wide ? 124 : 82;
  const horizon = height - ground;

  const minute = Math.floor(now.getTime() / 60000);
  const moon = useMemo(() => {
    const at = new Date(minute * 60000);
    return { ...moonPosition(at, latitude, longitude), phase: moonPhaseAngle(at) / 360, south: latitude < 0 };
  }, [minute, latitude, longitude]);

  useSkyAtTop(ref, onSkyAtTop);

  return (
    <section ref={ref} className={cn("orbit-horizon relative overflow-hidden", plain ? "text-o-text" : "text-white")}>
      <HorizonScene
        quiet={low}
        style={look.style}
        tokens={look.tokens}
        dark={look.dark}
        now={now}
        times={times}
        day={day}
        width={width}
        height={height}
        horizon={horizon}
        up={low ? (wide ? 96 : 36) : wide ? 262 : 142}
        down={low ? 24 : wide ? 62 : 36}
        scale={low ? (wide ? 1.2 : 0.72) : wide ? 1.55 : 1}
        moon={moon}
        clock={(time) => formatClock(time, timeZone, hour12)}
        stacked={!wide}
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
        <h1 className={cn(low ? "mt-3" : "mt-6", "text-[3.75rem] leading-[0.95] font-medium tracking-[-0.035em] lg:mt-7 lg:text-[6.25rem]")}>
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
      {/* Room for the sun's path; on a wide screen it rises beside the writing instead of below it.
          On a phone the path keeps its size: with larger text only its labels need more. */}
      <div className={low ? "h-[4.5rem] lg:h-[9rem]" : "h-[calc(236px+2.75rem)] lg:h-[24rem]"} />
    </section>
  );
}
