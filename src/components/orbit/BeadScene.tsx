import { useId, useMemo } from "react";

import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { LandShapes, PaintDefs } from "@/components/orbit/HorizonPaint";
import { isRtl } from "@/lib/i18n";
import { beadArc, getGlitter, getLand, getStars, mix, scenePaint, skyAt, type SkyColors } from "@/lib/orbit/horizon";
import type { PrayerSet } from "@/lib/orbit/types";

/** Counting as a day: every bead is a step of the sun's way from one horizon to the other. */
export function BeadScene({
  look,
  now,
  times,
  width,
  height,
  horizon,
  top,
  radius,
  beads,
  counted,
  scale,
}: {
  look: HorizonLook;
  now: Date;
  times: PrayerSet;
  width: number;
  height: number;
  horizon: number;
  /** y of the highest bead. */
  top: number;
  /** Half the arc's width. */
  radius: number;
  beads: number;
  counted: number;
  scale: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { style, tokens, dark } = look;
  const plain = style === "plain";
  const sky = skyAt(now, times);
  // The palest strip of sky is toned down, so white beads stay clear all the way to the horizon.
  const colors: SkyColors = [sky.colors[0], sky.colors[1], sky.colors[2], mix(sky.colors[2], sky.colors[3], 0.62)];
  const paint = scenePaint(style, tokens, dark, { ...sky, colors });
  const land = useMemo(() => getLand(style, width, horizon, scale), [style, width, horizon, scale]);
  const front = land[land.length - 1];
  const depth = height - horizon;
  const glitter = useMemo(() => (style === "sea" ? getGlitter(depth, scale) : []), [style, depth, scale]);
  const stars = useMemo(() => getStars(width, horizon), [width, horizon]);
  const points = beadArc(beads, {
    x: width / 2,
    base: horizon - (front ? front.top : 0) - 5,
    top,
    radius,
    rtl: isRtl(),
  });
  const sun = points[Math.min(beads, Math.max(1, counted)) - 1];
  const night = sky.night > 0.5;
  const sunColor = plain ? tokens.accent : night ? "#f1f0ea" : "#fff6de";
  const ink = plain ? tokens.text : "#ffffff";
  const move = { transform: `translate(${sun.x}px, ${sun.y}px)` };

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 block"
      aria-hidden="true"
    >
      <defs>
        <PaintDefs id={id} paint={paint} horizon={horizon} sunColor={sunColor} land={land} />
        <clipPath id={`${id}above`}>
          <rect width={width} height={horizon} />
        </clipPath>
      </defs>
      {plain ? (
        <>
          <rect width={width} height={height} fill={tokens.bg} />
          <line x2={width} y1={horizon} y2={horizon} stroke={tokens.text} strokeOpacity="0.28" />
        </>
      ) : (
        <>
          <rect width={width} height={horizon + 1} fill={`url(#${id}sky)`} />
          {sky.night > 0.05
            ? stars
                .filter((star) => star.x < width * 0.1 || star.x > width * 0.9 || star.y < top - 24)
                .map((star, index) => (
                  <circle
                    key={index}
                    cx={star.x}
                    cy={star.y}
                    r={star.r}
                    fill="#fff"
                    opacity={star.opacity * sky.night}
                  />
                ))
            : null}
          <g clipPath={`url(#${id}above)`}>
            <circle
              r={86 * scale}
              fill={`url(#${id}glow)`}
              style={move}
              className="transition-transform duration-200"
            />
          </g>
          <LandShapes id={id} paint={paint} land={land} />
          <rect
            y={horizon}
            width={width}
            height={depth}
            fill={front ? tokens.bg : `url(#${id}${style === "sea" ? "sea" : "ground"})`}
          />
          {glitter.map((dash, index) => (
            <rect
              key={index}
              x={sun.x + dash.x}
              y={horizon + dash.y}
              width={dash.length}
              height={1.1 * scale}
              rx={0.55 * scale}
              fill={sunColor}
              opacity={dash.opacity * 0.6}
            />
          ))}
        </>
      )}
      {points.map((point, index) => (
        <circle
          key={index}
          cx={point.x}
          cy={point.y}
          r={(beads > 12 ? 3.6 : 4.6) * scale}
          fill={ink}
          opacity={index < counted ? 1 : 0.34}
          className="transition-opacity duration-200"
        />
      ))}
      <circle r={10 * scale} fill={sunColor} style={move} className="transition-transform duration-200" />
    </svg>
  );
}
