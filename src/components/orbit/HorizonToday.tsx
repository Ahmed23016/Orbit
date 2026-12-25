import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";

import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { HorizonScene } from "@/components/orbit/HorizonScene";
import { NoticeLine } from "@/components/orbit/noticeLine";
import { LiveCountdown } from "@/components/orbit/primitives";
import { useSize, useSkyAtTop } from "@/hooks/orbit/useScene";
import { isRtl, t } from "@/lib/i18n";
import { moonPhaseAngle, moonPosition } from "@/lib/orbit/celestial";
import { getDayCurve } from "@/lib/orbit/horizon";
import { FARD_KEYS, type FardKey, type PrayerKey } from "@/lib/orbit/schedule";
import { lineFits, pointAt, skyLayout, type Ahead, type RowState } from "@/lib/orbit/todayState";
import type { PrayerSet } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";

const rootSize = () => (typeof document === "undefined" ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);

/** Opens and closes with its content, so the sky gives way in one movement instead of a jump. */
function Reveal({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(children);
  if (children && children !== shown) setShown(children);
  return (
    <div className="orbit-reveal" data-open={children ? "" : undefined} inert={!children}>
      <div className="min-h-0 overflow-hidden">{children ?? shown}</div>
    </div>
  );
}

/**
 * The first screen of Today. Above the horizon you look at what is coming; below it you act on what is
 * now. The part below takes the room it needs and hangs from the bottom, so the times never move; the
 * sky fills the rest and gives way first.
 */
export function HorizonToday({
  look,
  now,
  times,
  day,
  latitude,
  longitude,
  clock,
  header,
  ahead,
  tomorrow,
  aside,
  marks,
  onOpenSky,
  onPoint,
  onSkyAtTop,
  current,
  notices,
  onNotice,
  onLineFits,
  line,
  row,
  foot,
}: {
  look: HorizonLook;
  now: Date;
  /** Today's times: the path always shows the day you are in. */
  times: PrayerSet;
  day: Date;
  latitude: number;
  longitude: number;
  clock: (time: Date) => string;
  header: ReactNode;
  ahead: Ahead;
  tomorrow: boolean;
  /** A quiet line under it: the congregation, the season, the time of iftar. */
  aside: string;
  marks?: Partial<Record<FardKey, RowState>>;
  onOpenSky: () => void;
  onPoint: (key: PrayerKey) => void;
  onSkyAtTop?: (atTop: boolean) => void;
  current: ReactNode;
  /** Warnings; one shows, as a line that unfolds. */
  notices?: ReactNode;
  onNotice: (change: number) => void;
  /** Told whether a suggestion fits here, or has to wait below. */
  onLineFits: (fits: boolean) => void;
  line: ReactNode;
  row: ReactNode;
  foot: ReactNode;
}) {
  const [ref, { width, height }] = useSize({ width: 375, height: 430 });
  const [words, { height: wordsEnd }] = useSize({ width: 375, height: 200 });
  const [currentRef, { height: currentHeight }] = useSize({ width: 375, height: 100 });
  const [rowRef, { height: rowHeight }] = useSize({ width: 375, height: 80 });
  const screen = useRef<HTMLDivElement>(null);
  // Decided by the screen alone: what stands on it may not change the answer, or it would flicker.
  const [tight, setTight] = useState(false);
  const wide = width >= 1024;
  const plain = look.style === "plain";
  const { roomy, path, ground, up, down, fade } = skyLayout({ height, words: wordsEnd, rem: rootSize(), wide });
  const horizon = height - ground;

  const minute = Math.floor(now.getTime() / 60000);
  const moon = useMemo(() => {
    const at = new Date(minute * 60000);
    return { ...moonPosition(at, latitude, longitude), phase: moonPhaseAngle(at) / 360, south: latitude < 0 };
  }, [minute, latitude, longitude]);
  useSkyAtTop(ref, onSkyAtTop);

  useEffect(() => {
    const room = screen.current ? parseFloat(getComputedStyle(screen.current).minHeight) : NaN;
    setTight(!wide && room < 28 * rootSize());
    onLineFits(wide || !(room > 0) || lineFits({ screen: room, words: wordsEnd, current: currentHeight, row: rowHeight, rem: rootSize() }));
  }, [wide, height, wordsEnd, currentHeight, rowHeight, onLineFits]);

  // Messages with "Undo" float over the sky: at the bottom they would cover the times of the day.
  useEffect(() => {
    const root = document.documentElement.style;
    const place = () => {
      const end = ref.current?.getBoundingClientRect().bottom ?? 0;
      if (end > window.innerHeight * 0.3) root.setProperty("--orbit-toast", `${Math.round(window.innerHeight - end + 12)}px`);
      else root.removeProperty("--orbit-toast");
    };
    place();
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      root.removeProperty("--orbit-toast");
    };
  }, [ref, height]);

  // Near a prayer's point the tap is about that prayer. It never marks: the points are too close for that.
  const tapSky = (event: MouseEvent<HTMLButtonElement>) => {
    const curve = path && event.detail > 0 ? getDayCurve(now, times, { width, horizon, up, down, rtl: isRtl() }) : null;
    const box = event.currentTarget.getBoundingClientRect();
    const key = curve
      ? pointAt(
          FARD_KEYS.map((prayer) => ({ key: prayer, x: curve.x(times[prayer].getTime()), y: curve.y(times[prayer].getTime()) })),
          event.clientX - box.left,
          event.clientY - box.top,
        )
      : null;
    if (key) onPoint(key);
    else onOpenSky();
  };

  return (
    <div ref={screen} data-tight={tight ? "" : undefined} className="orbit-first group/first flex flex-col">
      <section ref={ref} className={cn("orbit-horizon relative min-h-[11.5rem] flex-1 overflow-hidden", plain ? "text-o-text" : "text-white")}>
        <HorizonScene
          quiet={!path}
          style={look.style}
          tokens={look.tokens}
          dark={look.dark}
          now={now}
          times={times}
          day={day}
          width={width}
          height={height}
          horizon={horizon}
          up={up}
          down={down}
          fade={fade}
          scale={wide ? 1.55 : path ? 1 : 0.4}
          moon={moon}
          marks={marks ?? {}}
          names={wide}
          discs={path}
        />
        <button
          type="button"
          onClick={tapSky}
          aria-label={t("Next prayer {prayer} at {time}. Open the sky view", { prayer: ahead.name, time: clock(ahead.target) })}
          className="absolute inset-0 h-full w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-inset"
        />
        <header ref={words} className="orbit-page pointer-events-none relative pb-6">
          <div
            className={cn(
              "[&_a]:pointer-events-auto [&_button]:pointer-events-auto",
              !roomy && "[&_[data-extra]]:hidden [&_button]:text-sm [&_p]:text-sm",
              width < 20 * rootSize() && "[&_[data-long]]:hidden [&_[data-short]]:inline",
            )}
          >
            {header}
          </div>
          <div key={`${ahead.kind}${ahead.name}`} className="orbit-fade">
            <p className={cn("text-[0.9375rem] leading-snug opacity-90 lg:text-[1.0625rem]", roomy ? "mt-5" : "mt-1.5")}>{tomorrow ? t("Tomorrow") : t("Next")}</p>
            <h1
              className={cn(
                "font-medium tracking-[-0.035em] lg:text-[6.25rem] rtl:tracking-normal",
                roomy ? "text-[4rem] leading-[1.02] rtl:leading-[1.25]" : "text-[2.625rem] leading-[1.05] rtl:leading-[1.3]",
              )}
            >
              {ahead.name}
            </h1>
            <p className={cn("leading-snug tabular-nums lg:mt-4 lg:text-[1.375rem]", roomy ? "mt-2 text-[1.1875rem]" : "mt-1 text-[1.0625rem]")}>
              {ahead.before ?? t("in")} <LiveCountdown target={ahead.target} />
              {ahead.after}
            </p>
            {aside ? <p className="mt-1 text-[0.9375rem] leading-snug font-medium tabular-nums">{aside}</p> : null}
          </div>
        </header>
      </section>

      <div className="orbit-page w-full shrink-0 lg:grid lg:grid-cols-[1fr_1.1fr] lg:items-start lg:gap-x-16 lg:pt-2 lg:pb-4">
        <div>
          <section ref={currentRef}>{current}</section>
          <NoticeLine.Provider value={onNotice}>{notices}</NoticeLine.Provider>
          <Reveal>{line}</Reveal>
        </div>
        <div>
          <section ref={rowRef}>{row}</section>
          {foot}
        </div>
      </div>
    </div>
  );
}
