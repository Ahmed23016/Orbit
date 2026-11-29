import type { KeyboardEvent, ReactNode } from "react";
import { Check, ChevronRight } from "lucide-react";

import { prayerLabel, type PrayerMoment } from "@/lib/orbit/schedule";
import type { Season } from "@/lib/orbit/seasons";
import { SKY_GRADIENTS, type SkyArc, type SkyPhase } from "@/lib/orbit/sky";
import { formatClock } from "@/lib/orbit/time";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { LiveCountdown } from "@/components/orbit/primitives";

type SkyHeroProps = {
  now: Date;
  phase: SkyPhase;
  arc: SkyArc | null;
  next: PrayerMoment;
  nextDay: Date;
  current: PrayerMoment;
  currentDay: Date;
  rolledOver: boolean;
  timeZone: string;
  hour12: boolean;
  /** Present when the current prayer can be marked as prayed. */
  prayed?: { done: boolean; onToggle: () => void };
  /** Congregation time for the next prayer, if the user set one. */
  jamaah?: Date | null;
  season?: Season | null;
  onOpenSky?: () => void;
  /** When the current prayer's time ends (and its preferred part), or that it is now late. */
  currentEnd?: { until: string; note?: string; late?: boolean } | null;
};

// Arc geometry inside a 320×120 viewBox: half-ellipse centred at (160, 96).
const CX = 160;
const BASE = 96;
const RX = 136;
const RY = 78;

function arcPoint(t: number) {
  return {
    x: CX - RX * Math.cos(Math.PI * t),
    y: BASE - RY * Math.sin(Math.PI * t),
  };
}

function arcPath(from: number, to: number) {
  const steps = Math.max(2, Math.round((to - from) * 48));
  return Array.from({ length: steps + 1 }, (_, index) => {
    const { x, y } = arcPoint(from + ((to - from) * index) / steps);
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");
}

const STARS = [
  [34, 22, 0.9],
  [62, 50, 0.6],
  [98, 14, 0.7],
  [212, 18, 0.8],
  [252, 44, 0.5],
  [288, 16, 0.7],
  [140, 8, 0.5],
  [184, 40, 0.4],
] as const;

/** Seasonal decorations drawn inside the arc's 320×118 viewBox. */
function SeasonArt({ kind }: { kind: Season["kind"] }): ReactNode {
  if (kind === "ramadan" || kind === "qadr") {
    return (
      <g className="orbit-sway" style={{ transformOrigin: "296px 0px" }}>
        {[
          [22, 26, 0],
          [298, 34, 1],
        ].map(([x, length, delay]) => (
          <g key={x} style={{ animationDelay: `${delay}s` }}>
            <line x1={x} x2={x} y1="0" y2={length} stroke="#f3d79a" strokeOpacity="0.7" />
            <path
              d={`M${x - 6} ${length + 4} h12 l-2 14 h-8 z`}
              fill="#e3bd72"
              fillOpacity="0.9"
            />
            <rect x={x - 3} y={length} width="6" height="4" rx="1" fill="#f3d79a" />
            <circle cx={x} cy={length + 11} r="2.5" fill="#fff4cf" />
            <circle cx={x} cy={length + 11} r="8" fill="#fff4cf" fillOpacity="0.18" />
          </g>
        ))}
      </g>
    );
  }

  if (kind === "eid") {
    return (
      <g>
        {[
          [30, 26, 7],
          [52, 50, 4],
          [286, 24, 8],
          [266, 52, 5],
          [118, 16, 3.5],
          [206, 12, 4],
        ].map(([x, y, r], index) => (
          <path
            key={index}
            className="orbit-twinkle"
            style={{ animationDelay: `${index * 0.4}s`, transformOrigin: `${x}px ${y}px` }}
            d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`}
            fill={index % 2 ? "#fff4cf" : "#e3bd72"}
          />
        ))}
      </g>
    );
  }

  // Dhuʻl-Hijjah and Arafah: the Kaaba resting on the horizon beneath the sky.
  return (
    <g opacity="0.95">
      <rect x="151" y="78" width="18" height="18" rx="1.5" fill="#0b0d12" stroke="#e3bd72" strokeWidth="1" />
      <rect x="151" y="82" width="18" height="2.5" fill="#e3bd72" />
    </g>
  );
}

export function SkyHero({
  now,
  phase,
  arc,
  next,
  nextDay,
  current,
  currentDay,
  rolledOver,
  timeZone,
  hour12,
  prayed,
  jamaah,
  season,
  onOpenSky,
  currentEnd,
}: SkyHeroProps) {
  const isNight = phase === "night" || phase === "dusk" || phase === "dawn";
  const body = arc ? arcPoint(arc.t) : null;
  const nextName = prayerLabel(next.key, nextDay);
  const windowSpan = next.time.getTime() - current.time.getTime();
  const windowProgress =
    windowSpan > 0 ? Math.min(1, Math.max(0, (now.getTime() - current.time.getTime()) / windowSpan)) : 0;

  return (
    <section
      role={onOpenSky ? "button" : undefined}
      tabIndex={onOpenSky ? 0 : undefined}
      onClick={onOpenSky}
      onKeyDown={(event: KeyboardEvent) => {
        if (onOpenSky && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onOpenSky();
        }
      }}
      className={cn(
        "relative overflow-hidden rounded-[28px] p-5 text-white shadow-[0_18px_40px_-18px_rgba(10,20,50,0.55)] transition-[background,transform] duration-1000 outline-none focus-visible:ring-2 focus-visible:ring-white/70",
        onOpenSky && "cursor-pointer active:scale-[0.99] active:duration-100"
      )}
      style={{ background: SKY_GRADIENTS[phase].background }}
      aria-label={t(onOpenSky ? "Next prayer {prayer} at {time}. Open the sky view" : "Next prayer {prayer} at {time}", { prayer: nextName, time: formatClock(next.time, timeZone, hour12) })}
    >
      <div className="flex items-center justify-between text-[0.6875rem] font-medium tracking-[0.14em] text-white/70 uppercase">
        <span>
          {next.key === "sunrise" ? t("Fajr ends") : t("Next prayer")}
          {rolledOver ? t(" · tomorrow") : ""}
        </span>
        <span className="flex items-center gap-0.5 tracking-normal tabular-nums normal-case">
          {formatClock(now, timeZone, hour12)}
          {onOpenSky ? <ChevronRight className="h-3.5 w-3.5 text-white/60" /> : null}
        </span>
      </div>

      <div className="mt-1 flex items-baseline justify-between gap-3">
        <h2 className="text-[2.5rem] leading-none font-semibold tracking-tight">{nextName}</h2>
        <div className="text-[2.5rem] leading-none font-semibold tracking-tight tabular-nums">
          {formatClock(next.time, timeZone, hour12)}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex h-7 items-center rounded-full bg-white/15 px-3 text-sm font-medium tabular-nums backdrop-blur-sm">
          {t("in")}{" "}
          {/* Re-keyed each minute so the number eases in when it changes. */}
          <span key={Math.floor((next.time.getTime() - now.getTime()) / 60000)} className="orbit-tick ms-1">
            <LiveCountdown target={next.time} />
          </span>
        </div>
        {jamaah ? (
          <div className="inline-flex h-7 items-center rounded-full bg-white/10 px-3 text-xs font-medium tabular-nums text-white/85">
            {t("Jamāʿah")}{" "}{formatClock(jamaah, timeZone, hour12)}
          </div>
        ) : null}
        {season ? (
          <div className="inline-flex h-7 items-center rounded-full bg-[#e3bd72]/25 px-3 text-xs font-semibold text-[#fff4cf]">
            {season.label}
          </div>
        ) : null}
      </div>

      {arc ? (
        <svg viewBox="0 0 320 118" className="-mx-1 mt-1 w-[calc(100%+0.5rem)]" aria-hidden="true">
          <defs>
            <radialGradient id="sky-glow">
              <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
          </defs>

          {season ? <SeasonArt kind={season.kind} /> : null}

          {isNight || season?.kind === "qadr"
            ? STARS.map(([x, y, opacity]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r="1" fill="#fff" opacity={opacity * 0.7} />
              ))
            : null}

          <line x1="8" x2="312" y1={BASE} y2={BASE} stroke="#fff" strokeOpacity="0.22" />
          <path
            d={arcPath(0, 1)}
            fill="none"
            stroke="#fff"
            strokeOpacity="0.25"
            strokeWidth="1.5"
            strokeDasharray="2 5"
            strokeLinecap="round"
          />
          {arc.t > 0 ? (
            <path
              d={arcPath(0, arc.t)}
              fill="none"
              stroke="#fff"
              strokeOpacity="0.75"
              strokeWidth="2"
              strokeLinecap="round"
            />
          ) : null}

          {arc.markers.map((marker) => {
            const point = arcPoint(marker.t);
            // Hide a label the sun/moon is sitting on.
            const covered = Math.abs(marker.t - arc.t) < 0.07;
            return (
              <g key={marker.label} opacity={marker.t <= arc.t ? 0.55 : 0.85}>
                <circle cx={point.x} cy={point.y} r="2.5" fill="#fff" />
                <text
                  opacity={covered ? 0 : 1}
                  x={point.x}
                  y={point.y + 14}
                  textAnchor="middle"
                  fill="#fff"
                  fontSize="9"
                  fontWeight="500"
                >
                  {marker.label}
                </text>
              </g>
            );
          })}

          {body ? (
            <g>
              <circle cx={body.x} cy={body.y} r="18" fill="url(#sky-glow)" />
              {arc.kind === "sun" ? (
                <circle cx={body.x} cy={body.y} r="7" fill="#fff4cf" />
              ) : (
                <>
                  <circle cx={body.x} cy={body.y} r="6.5" fill="#eef2ff" />
                  <circle cx={body.x + 3} cy={body.y - 2} r="5.5" fill="#000" fillOpacity="0.28" />
                </>
              )}
            </g>
          ) : null}

          <text x="10" y="112" fill="#fff" fillOpacity="0.6" fontSize="9.5">
            {arc.startLabel} {formatClock(arc.start, timeZone, hour12)}
          </text>
          <text x="310" y="112" fill="#fff" fillOpacity="0.6" fontSize="9.5" textAnchor="end">
            {arc.endLabel} {formatClock(arc.end, timeZone, hour12)}
          </text>
        </svg>
      ) : (
        <div className="h-4" />
      )}

      {/* How much of the current window has passed. */}
      <div
        className="mt-1 h-1 overflow-hidden rounded-full bg-white/15"
        role="progressbar"
        aria-label={t("Time until {prayer}", { prayer: nextName })}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(windowProgress * 100)}
      >
        <div
          className="h-full rounded-full bg-white/70 transition-[width] duration-1000"
          style={{ width: `${windowProgress * 100}%` }}
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-3 border-t border-white/15 pt-3">
        <div className="min-w-0 text-sm text-white/80">
          {current.key === "sunrise" ? (
            // Sunrise isn't a prayer: say what the time is for instead.
            now.getTime() < current.time.getTime() + 15 * 60000 ? (
              <>
                <span className="font-medium text-white">{t("Sunrise")}</span>{" "}
                {t("· no prayer until {time}", { time: formatClock(new Date(current.time.getTime() + 15 * 60000), timeZone, hour12) })}
              </>
            ) : now.getTime() < next.time.getTime() - 10 * 60000 ? (
              <>
                <span className="font-medium text-white">{t("Ḍuḥā time")}</span>{" "}
                {t("· until {time}", { time: formatClock(new Date(next.time.getTime() - 10 * 60000), timeZone, hour12) })}
              </>
            ) : (
              // The few minutes at the zenith, just before Dhuhr.
              <>
                <span className="font-medium text-white">{t("Zenith")}</span>{" "}
                {t("· no prayer until {time}", { time: formatClock(next.time, timeZone, hour12) })}
              </>
            )
          ) : (
            <>
              <span className="font-medium text-white">{prayerLabel(current.key, currentDay)}</span>{" "}
              {currentEnd ? (
                <span className={cn(currentEnd.late && "font-medium text-[#ffd59a]")}>{currentEnd.until}</span>
              ) : (
                <>
                  {t("since")}{" "}{formatClock(current.time, timeZone, hour12)}
                </>
              )}
              {currentEnd?.note ? <span className="block text-xs text-white/65">{currentEnd.note}</span> : null}
            </>
          )}
        </div>

        {prayed ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              prayed.onToggle();
            }}
            onKeyDown={(event) => event.stopPropagation()}
            aria-pressed={prayed.done}
            className={cn(
              "flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition active:scale-95",
              prayed.done ? "bg-white text-slate-900" : "bg-white/15 text-white hover:bg-white/25"
            )}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
            {prayed.done ? t("Prayed") : t("Mark prayed")}
          </button>
        ) : null}
      </div>
    </section>
  );
}
