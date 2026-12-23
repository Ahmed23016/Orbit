import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const C = 120;
const R = 104;

/** A point on the dial for a true bearing. */
function at(bearing: number, radius: number) {
  const angle = (bearing * Math.PI) / 180;
  return { x: C + radius * Math.sin(angle), y: C - radius * Math.cos(angle) };
}

/** Seen from above: a compass ring that turns with the phone, and the line to the Qibla. */
export function QiblaDial({
  qibla,
  heading,
  aligned,
  sun,
  moon,
  className,
}: {
  qibla: number;
  /** Where the phone points, from true north; null leaves north at the top. */
  heading: number | null;
  aligned: boolean;
  /** Bearings of the sun and moon while they are up, to check the dial against the sky. */
  sun: number | null;
  moon: number | null;
  className?: string;
}) {
  const turn = heading ?? 0;
  const tip = at(qibla - turn, R);
  const sunAt = sun === null ? null : at(sun - turn, R);
  const moonAt = moon === null ? null : at(moon - turn, R);

  return (
    <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
      <circle
        cx={C}
        cy={C}
        r={R}
        fill="none"
        className={cn("transition-colors duration-500", aligned ? "stroke-o-accent" : "stroke-o-faint")}
        strokeWidth={aligned ? 2.5 : 1.25}
      />
      {Array.from({ length: 36 }, (_, index) => {
        const main = index % 9 === 0;
        const outer = at(index * 10 - turn, R);
        const inner = at(index * 10 - turn, R - (main ? 14 : 7));
        return (
          <line
            key={index}
            x1={outer.x}
            y1={outer.y}
            x2={inner.x}
            y2={inner.y}
            className={main ? "stroke-o-text" : "stroke-o-faint"}
            strokeWidth={main ? 1.75 : 1}
          />
        );
      })}
      {(["N", "E", "S", "W"] as const).map((label, index) => {
        const point = at(index * 90 - turn, R - 29);
        return (
          <text
            key={label}
            x={point.x}
            y={point.y}
            textAnchor="middle"
            dominantBaseline="central"
            className={cn("fill-o-text text-[15px]", label === "N" ? "font-semibold" : "font-normal")}
          >
            {t(label)}
          </text>
        );
      })}
      {moonAt ? (
        <circle cx={moonAt.x} cy={moonAt.y} r="5" className="fill-o-bg stroke-o-muted" strokeWidth="1.5" />
      ) : null}
      {sunAt ? <circle cx={sunAt.x} cy={sunAt.y} r="6" fill="#f3c566" className="stroke-o-bg" strokeWidth="2" /> : null}
      <line x1={C} y1={C} x2={tip.x} y2={tip.y} className="stroke-o-accent" strokeWidth="2.25" strokeLinecap="round" />
      <circle cx={tip.x} cy={tip.y} r="7" className="fill-o-accent stroke-o-bg" strokeWidth="2" />
      <circle cx={C} cy={C} r="4" className="fill-o-accent" />
    </svg>
  );
}
