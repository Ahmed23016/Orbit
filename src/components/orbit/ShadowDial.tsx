import { useEffect, useMemo, useRef, useState } from "react";
import { Sun } from "lucide-react";

import { Panel } from "@/components/orbit/primitives";
import { vibrate } from "@/hooks/orbit/useStoredState";
import { t } from "@/lib/i18n";
import { sunPosition } from "@/lib/orbit/celestial";
import { normalizeDegrees, shortestAngleDelta } from "@/lib/orbit/math";
import { formatClock, formatDay, getDateInTimeZone } from "@/lib/orbit/time";
import { nextKaabaTransits, qiblaSunMoments } from "@/lib/orbit/tools";
import { cn } from "@/lib/utils";

type ShadowDialProps = {
  latitude: number;
  longitude: number;
  timeZone: string;
  hour12: boolean;
  qibla: number;
  now: Date;
  /** True heading of the phone, when the compass is on: the dial then lies like the real ground. */
  heading: number | null;
};

const SIZE = 240;
const C = SIZE / 2;
const R = 100;
/** Pole height in dial units: a 45° sun casts a shadow this long. */
const POLE = 30;
/** Within this many degrees the shadow counts as lying on the Qibla line. */
const ON_LINE = 1.5;

type Point = { x: number; y: number };

/** A point `distance` along `bearing` (clockwise from north) from `from`. */
function along(bearing: number, distance: number, from: Point = { x: C, y: C }): Point {
  const a = (bearing * Math.PI) / 180;
  return { x: from.x + distance * Math.sin(a), y: from.y - distance * Math.cos(a) };
}

const minuteOfDay = (date: Date) => date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;

/**
 * Rasd al-Qibla, seen from above: an upright pole, its shadow turning with the sun, and the Qibla
 * line. Slide through the day, or tap today's moment and watch the shadow swing onto the line.
 */
export function ShadowDial({ latitude, longitude, timeZone, hour12, qibla, now, heading }: ShadowDialProps) {
  const dayKey = new Date(now).setHours(0, 0, 0, 0);
  const moments = useMemo(() => qiblaSunMoments(new Date(dayKey), latitude, longitude), [dayKey, latitude, longitude]);
  // No moment here today (e.g. a northern winter): point to the next day the sun is over the Kaʿbah.
  const transit = useMemo(() => (moments.length ? undefined : nextKaabaTransits(new Date(dayKey), 1)[0]), [moments, dayKey]);

  // null = follow the live time; otherwise a minute of today picked on the slider.
  const [minute, setMinute] = useState<number | null>(null);
  const animation = useRef(0);
  useEffect(() => () => cancelAnimationFrame(animation.current), []);

  const shownAt = minute === null ? now : new Date(dayKey + minute * 60000);
  const sun = sunPosition(shownAt, latitude, longitude);
  const hasShadow = sun.altitude > 0.5;
  const shadowBearing = normalizeDegrees(sun.azimuth + 180);
  const offFacing = shortestAngleDelta(sun.azimuth, qibla);
  const offBehind = shortestAngleDelta(shadowBearing, qibla);
  const onLine = hasShadow && (Math.abs(offFacing) < ON_LINE || Math.abs(offBehind) < ON_LINE);
  const kind = Math.abs(offFacing) < Math.abs(offBehind) ? "facing" : "behind";

  const wasOnLine = useRef(false);
  useEffect(() => {
    if (onLine && !wasOnLine.current) vibrate(25);
    wasOnLine.current = onLine;
  }, [onLine]);

  const stopSweep = () => cancelAnimationFrame(animation.current);

  /** Sweep the time to `target` so the shadow visibly turns onto the line. */
  const sweepTo = (target: number) => {
    stopSweep();
    const from = minute ?? minuteOfDay(now);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || Math.abs(target - from) < 1) {
      setMinute(target);
      return;
    }
    const duration = Math.min(1600, 500 + Math.abs(target - from) * 3);
    let started: number | null = null;
    const step = (time: number) => {
      started ??= time;
      const progress = Math.min(1, (time - started) / duration);
      setMinute(from + (target - from) * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) animation.current = requestAnimationFrame(step);
    };
    animation.current = requestAnimationFrame(step);
  };

  // The shadow: a tapering wedge from the pole's foot.
  const length = hasShadow ? Math.min(R - 8, POLE / Math.tan((sun.altitude * Math.PI) / 180)) : 0;
  const tip = along(shadowBearing, length);
  const tipHalf = Math.max(0.8, 3.5 - length / 40);
  const shadow = [
    along(shadowBearing + 90, 4),
    along(shadowBearing + 90, tipHalf, tip),
    along(shadowBearing, 2, tip),
    along(shadowBearing - 90, tipHalf, tip),
    along(shadowBearing - 90, 4),
  ]
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const kaaba = along(qibla, R - 2);
  const away = along(qibla + 180, R - 2);
  const sunPoint = along(sun.azimuth, R + 6);
  const rotation = heading === null ? 0 : -heading;

  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  const nextMoment = moments.find((moment) => moment.time.getTime() > now.getTime() - 2 * 60000) ?? moments[0];

  let caption: string;
  if (!hasShadow) {
    caption = t("No shadow now: the sun is down. Slide to a daytime hour.");
  } else if (onLine) {
    caption =
      kind === "facing"
        ? t("The shadow lies on the Qibla line, pointing away from Makkah. Face the sun: you face the Qibla.")
        : t("The shadow lies on the Qibla line, pointing to Makkah. Face along it: you face the Qibla.");
  } else if (nextMoment) {
    caption = t("The shadow is {deg}° off the Qibla line. At {time} it lies right on it.", {
      deg: Math.round(Math.min(Math.abs(offFacing), Math.abs(offBehind))),
      time: clock(nextMoment.time),
    });
  } else if (transit) {
    caption = t("In this season the sun doesn't cross the Qibla line here. On {date} at {time} it stands over the Kaʿbah and lines up everywhere.", {
      date: formatDay(getDateInTimeZone(transit.time, timeZone), { day: "numeric", month: "long" }),
      time: clock(transit.time),
    });
  } else {
    caption = t("The sun doesn't cross the Qibla line here today.");
  }

  return (
    <div>
      <div className="px-1 pb-2 text-xs font-medium tracking-[0.12em] text-o-faint uppercase">{t("Rasd al-Qibla")}</div>
      <Panel className={cn("p-4", onLine && "ring-2 ring-o-accent")}>
        <div className="flex flex-col items-center">
          <svg viewBox={`-14 -14 ${SIZE + 28} ${SIZE + 28}`} className="h-auto w-full max-w-[260px]" role="img" aria-label={caption}>
            <g transform={`rotate(${rotation} ${C} ${C})`}>
              <circle cx={C} cy={C} r={R} className="fill-o-surface-2 stroke-o-line" strokeWidth="1" />
              {Array.from({ length: 24 }, (_, index) => {
                const bearing = index * 15;
                const outer = along(bearing, R);
                const inner = along(bearing, R - (bearing % 90 === 0 ? 9 : 5));
                return <line key={bearing} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} className="stroke-o-faint" strokeWidth="1" opacity="0.6" />;
              })}
              {(["N", "E", "S", "W"] as const).map((label, index) => {
                const at = along(index * 90, R - 19);
                return (
                  <text
                    key={label}
                    x={at.x}
                    y={at.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(${-rotation} ${at.x} ${at.y})`}
                    className={cn("text-[11px] font-bold", label === "N" ? "fill-o-danger" : "fill-o-muted")}
                  >
                    {label}
                  </text>
                );
              })}

              {/* The Qibla line through the pole: toward Makkah (solid) and away from it (dashed). */}
              <line x1={away.x} y1={away.y} x2={C} y2={C} className="stroke-o-accent" strokeWidth="1.5" strokeDasharray="3 4" opacity="0.6" />
              <line x1={C} y1={C} x2={kaaba.x} y2={kaaba.y} className="stroke-o-accent" strokeWidth={onLine ? 3 : 2} strokeLinecap="round" />
              <rect
                x={kaaba.x - 6}
                y={kaaba.y - 6}
                width="12"
                height="12"
                rx="1.5"
                fill="#07080c"
                stroke="#e3bd72"
                strokeWidth="1.2"
                transform={`rotate(${qibla} ${kaaba.x} ${kaaba.y})`}
              />

              {hasShadow ? (
                <>
                  <polygon points={shadow} className={onLine ? "fill-o-accent" : "fill-o-text"} opacity={onLine ? 0.95 : 0.5} />
                  <circle cx={sunPoint.x} cy={sunPoint.y} r="12" fill="#ffd88a" opacity="0.25" />
                  <circle cx={sunPoint.x} cy={sunPoint.y} r="7" fill="#ffd88a" />
                </>
              ) : null}
              <circle cx={C} cy={C} r="4.5" className="fill-o-text" />
              <circle cx={C} cy={C} r="2" className="fill-o-surface" />
            </g>
          </svg>

          <p
            className={cn("mt-2 min-h-[2.5rem] text-center text-sm leading-relaxed", onLine ? "font-medium text-o-text" : "text-o-muted")}
            aria-live="polite"
          >
            {caption}
          </p>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={1439}
            step={1}
            value={Math.round(minute ?? minuteOfDay(now))}
            onChange={(event) => {
              stopSweep();
              setMinute(Number(event.target.value));
            }}
            aria-label={t("Time of day")}
            className="h-8 min-w-0 flex-1 cursor-pointer accent-[var(--o-accent)]"
          />
          <span className="w-16 shrink-0 text-end text-xs font-semibold tabular-nums">{clock(shownAt)}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              stopSweep();
              setMinute(null);
            }}
            className={cn(
              "h-8 rounded-full px-3 text-xs font-semibold transition active:scale-95",
              minute === null ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-muted"
            )}
          >
            {t("Now")}
          </button>
          {moments.map((moment) => (
            <button
              key={moment.time.getTime()}
              type="button"
              onClick={() => sweepTo(minuteOfDay(moment.time))}
              className="flex h-8 items-center gap-1.5 rounded-full bg-o-accent-soft px-3 text-xs font-semibold text-o-accent transition active:scale-95"
            >
              <Sun className="h-3.5 w-3.5" />
              {clock(moment.time)}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-o-faint">
          {heading === null
            ? t("North is up. Any upright stick works: when its shadow lies on the gold line, it shows the Qibla.")
            : t("The dial turns with your phone: lay it flat and it matches the ground around you.")}
        </p>
      </Panel>
    </div>
  );
}
