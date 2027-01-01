import { useMemo, type ReactNode } from "react";

import { HorizonScene } from "@/components/orbit/HorizonScene";
import { LiveCountdown } from "@/components/orbit/primitives";
import { useSize, useSkyAtTop } from "@/hooks/orbit/useScene";
import { t } from "@/lib/i18n";
import { moonPhaseAngle, moonPosition } from "@/lib/orbit/celestial";
import { skyAt, type HorizonKey } from "@/lib/orbit/horizon";
import type { PaletteTokens } from "@/lib/orbit/palettes";
import { prayerLabel, type PrayerMoment } from "@/lib/orbit/schedule";
import type { Season } from "@/lib/orbit/seasons";
import { formatClock, formatCountdown } from "@/lib/orbit/time";
import type { Ahead } from "@/lib/orbit/todayState";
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
  /** The timetable of the full app: all its sky has to say, such as iftar and the end of suhoor. Simple mode has a card for that. */
  ahead?: Ahead;
  /** The quiet line under `ahead`, in place of `jamaah` and `season`. */
  aside?: string;
  /** A preview: the countdown is that of `now` and doesn't tick. */
  still?: boolean;
  /** The place and date, above the prayer's name. */
  header: ReactNode;
  onOpenSky: () => void;
  /** Whether the sky is behind the phone's status bar (false once scrolled past it). */
  onSkyAtTop?: (atTop: boolean) => void;
};

/** The top of Today in Simple mode and in the timetable: a low sky without the sun's path; the times are in the list right below. */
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
  ahead,
  aside,
  still = false,
  header,
  onOpenSky,
  onSkyAtTop,
}: HorizonHeroProps) {
  const [ref, { width, height }] = useSize({ width: 375, height: 500 });
  const wide = width >= 1024;
  const nextName = ahead?.name ?? prayerLabel(next.key, nextDay);
  const target = ahead?.target ?? next.time;
  const quietLine = ahead ? aside : [jamaah ? `${t("Jamāʿah")} ${formatClock(jamaah, timeZone, hour12)}` : null, season?.label].filter(Boolean).join(" · ");
  const plain = look.style === "plain";
  const horizon = height - (wide ? 52 : 26);
  /** A preview with little room (App.css): the sun and the mountains stay lower, clear of the words. */
  const low = still && height < 200;

  const minute = Math.floor(now.getTime() / 60000);
  const moon = useMemo(() => {
    const at = new Date(minute * 60000);
    return { ...moonPosition(at, latitude, longitude), phase: moonPhaseAngle(at) / 360, south: latitude < 0 };
  }, [minute, latitude, longitude]);

  useSkyAtTop(ref, onSkyAtTop);

  return (
    <section ref={ref} className={cn("orbit-horizon relative overflow-hidden", plain ? "text-o-text" : "text-white")}>
      <HorizonScene
        quiet
        style={look.style}
        tokens={look.tokens}
        dark={look.dark}
        now={now}
        sky={skyAt(now, latitude, longitude)}
        times={times}
        day={day}
        width={width}
        height={height}
        horizon={horizon}
        up={wide ? 96 : low ? 24 : 36}
        down={24}
        scale={wide ? 1.2 : low ? 0.45 : 0.72}
        moon={moon}
      />

      {/* The whole drawing opens the sky view; the buttons in the header sit above it. */}
      <button
        type="button"
        onClick={onOpenSky}
        aria-label={t("Next prayer {prayer} at {time}. Open the sky view", {
          prayer: nextName,
          time: formatClock(target, timeZone, hour12),
        })}
        className="absolute inset-0 h-full w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-inset"
      />

      <div className="orbit-page pointer-events-none relative">
        <div className="[&_a]:pointer-events-auto [&_button]:pointer-events-auto">{header}</div>
        <h1 className="mt-3 text-[3.75rem] leading-[0.95] font-medium tracking-[-0.035em] lg:mt-7 lg:text-[6.25rem]">
          {nextName}
        </h1>
        <p className="mt-3 text-[1.1875rem] leading-snug tabular-nums lg:mt-5 lg:text-[1.375rem]">
          {ahead ? (ahead.before ?? t("in")) : next.key === "sunrise" ? `${t("Fajr ends")} ${t("in")}` : t("in")}{" "}
          <span>{still ? formatCountdown(target, now) : <LiveCountdown target={target} />}</span>
          {ahead ? ahead.after : t(", at {time}", { time: formatClock(next.time, timeZone, hour12) })}
          {rolledOver ? <span data-sample-extra>{t(" · tomorrow")}</span> : null}
        </p>
        {quietLine ? <p className="mt-1 text-[0.9375rem] font-medium tabular-nums">{quietLine}</p> : null}
      </div>
      <div data-ground className="h-[4.5rem] lg:h-[9rem]" />
    </section>
  );
}
