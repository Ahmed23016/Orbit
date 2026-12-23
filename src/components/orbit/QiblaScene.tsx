import { useId, useMemo } from "react";

import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { LandShapes, MoonDisc, PaintDefs } from "@/components/orbit/HorizonPaint";
import { t } from "@/lib/i18n";
import {
  altitudeHeight,
  bearingX,
  getGlitter,
  getLandRing,
  getStars,
  inkOn,
  landHeightAt,
  mix,
  scenePaint,
  skyAt,
  skyColorAt,
} from "@/lib/orbit/horizon";
import { normalizeDegrees } from "@/lib/orbit/math";
import type { PrayerSet } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";

type InSky = { altitude: number; azimuth: number };

type QiblaSceneProps = {
  look: HorizonLook;
  now: Date;
  /** Today's times, for the colour of the sky. */
  times: PrayerSet;
  width: number;
  height: number;
  horizon: number;
  /** The highest the sun and the Qibla line reach above the horizon. */
  up: number;
  scale: number;
  /** The direction in the middle of the picture, and how many degrees it shows. */
  center: number;
  span: number;
  qibla: number;
  sun: InSky;
  moon: InSky & { phase: number };
  south: boolean;
  /** The compass is on: a pointer marks where the phone points. */
  live: boolean;
  aligned: boolean;
};

const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
const LIGHT = "#ffffff";
const BEAM = "#fff3d6";

/** The view around you: the real sky at its real compass directions, with the Qibla marked on it. */
export function QiblaScene({
  look,
  now,
  times,
  width,
  height,
  horizon,
  up,
  scale,
  center,
  span,
  qibla,
  sun,
  moon,
  south,
  live,
  aligned,
}: QiblaSceneProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { style, tokens, dark } = look;
  const plain = style === "plain";
  const depth = height - horizon;
  const sky = skyAt(now, times);
  const paint = scenePaint(style, tokens, dark, sky);
  const outlook = { width, center, span };
  const x = (bearing: number) => bearingX(bearing, outlook);

  // The land goes all the way round. Where its ends meet is behind you when you face the Qibla, or
  // at the edge of the picture when everything is in view.
  const ring = Math.round((width / span) * 360);
  const land = useMemo(() => getLandRing(style, ring, horizon, scale), [style, ring, horizon, scale]);
  const seam = span === 360 ? center + 180 : qibla + 180;
  const landStart = width / 2 - (normalizeDegrees(center - seam) * width) / span;
  const landHeight = (bearing: number) => landHeightAt(land, (normalizeDegrees(bearing - seam) / 360) * ring);
  const glitter = useMemo(() => (style === "sea" ? getGlitter(depth, scale) : []), [style, depth, scale]);
  const stars = useMemo(() => getStars(width, horizon).filter((star) => star.y > horizon - up), [width, horizon, up]);

  const place = (body: InSky) => ({
    x: x(body.azimuth),
    y: horizon - altitudeHeight(body.altitude, up, landHeight(body.azimuth)),
  });
  const inView = (at: { x: number }) => at.x > -20 && at.x < width + 20;
  const sunAt = sun.altitude > -0.5 ? place(sun) : null;
  const moonAt = moon.altitude > 0.5 ? place(moon) : null;
  const bodies = [
    ...(sunAt ? [{ key: "sun", name: t("Sun"), ...sunAt }] : []),
    // At new moon it stands beside the sun, where it can't be seen anyway.
    ...(moonAt && !(sunAt && Math.abs(moonAt.x - sunAt.x) < 52) ? [{ key: "moon", name: t("Moon"), ...moonAt }] : []),
  ].filter((body) => body.x > 4 && body.x < width - 4);
  const low = 1 - Math.min(1, sun.altitude / 25);
  const sunColor = plain ? tokens.accent : mix("#fffdf4", "#ffe9c4", Math.max(0, low));
  const sunRadius = 7 * Math.min(1.35, scale);

  const beam = x(qibla);
  const beamFoot = horizon - landHeight(qibla);
  const beamTop = horizon - up;
  const beamColor = plain ? tokens.accent : BEAM;
  // The name goes on the side with nothing else in it.
  const labelY = beamTop + 16 * scale;
  const blocked = (side: 1 | -1) =>
    (side > 0 ? beam > width - 84 : beam < 84) ||
    bodies.some((body) => (body.x - beam) * side > -16 && (body.x - beam) * side < 96 && body.y < labelY + 34);
  const side = blocked(1) && !blocked(-1) ? -1 : 1;
  const inkAt = (y: number) => (plain ? tokens.text : inkOn(skyColorAt(paint.colors, y / horizon)));

  const step = span > 120 ? 15 : 5;
  const ticks = Array.from({ length: 360 / step }, (_, index) => index * step);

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
        <linearGradient id={`${id}beam`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={beamTop} y2={beamFoot}>
          <stop offset="0" stopColor={beamColor} stopOpacity="0" />
          <stop offset="0.3" stopColor={beamColor} stopOpacity="0.75" />
          <stop offset="1" stopColor={beamColor} />
        </linearGradient>
        <radialGradient id={`${id}found`}>
          <stop offset="0" stopColor={beamColor} stopOpacity="0.5" />
          <stop offset="0.45" stopColor={beamColor} stopOpacity="0.16" />
          <stop offset="1" stopColor={beamColor} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}above`}>
          <rect width={width} height={horizon} />
        </clipPath>
      </defs>

      {plain ? (
        <rect width={width} height={height} fill={paint.ground} />
      ) : (
        <>
          <rect width={width} height={horizon + 1} fill={`url(#${id}sky)`} />
          {sky.night > 0.05
            ? stars.map((star, index) => (
                <circle key={index} cx={star.x} cy={star.y} r={star.r} fill="#fff" opacity={star.opacity * sky.night} />
              ))
            : null}
        </>
      )}

      {moonAt && inView(moonAt) ? (
        plain ? (
          <circle cx={moonAt.x} cy={moonAt.y} r={6} fill="none" stroke={tokens.muted} strokeWidth="1.5" />
        ) : (
          <MoonDisc
            id={id}
            x={moonAt.x}
            y={moonAt.y}
            radius={7 * scale}
            phase={moon.phase}
            south={south}
            opacity={0.5 + sky.night * 0.5}
          />
        )
      ) : null}
      {sunAt ? (
        <g clipPath={`url(#${id}above)`}>
          {plain ? null : (
            <circle cx={sunAt.x} cy={sunAt.y} r={sunRadius * 13} fill={`url(#${id}glow)`} opacity="0.85" />
          )}
          <circle cx={sunAt.x} cy={sunAt.y} r={sunRadius} fill={sunColor} />
        </g>
      ) : null}

      {/* Facing the Qibla: light rises behind the land. */}
      <ellipse
        cx={beam}
        cy={horizon}
        rx={92 * scale}
        ry={up * 1.05}
        fill={`url(#${id}found)`}
        clipPath={`url(#${id}above)`}
        className="transition-opacity duration-500"
        opacity={aligned ? 1 : 0}
      />

      {plain ? (
        <line x2={width} y1={horizon} y2={horizon} stroke={tokens.text} strokeOpacity="0.28" />
      ) : (
        <>
          <LandShapes
            id={id}
            paint={paint}
            land={land}
            offsets={[-1, 0, 1].map((turn) => landStart + turn * ring).filter((at) => at < width && at + ring > 0)}
          />
          <rect
            y={horizon}
            width={width}
            height={depth}
            fill={land.length ? paint.ground : `url(#${id}${style === "sea" ? "sea" : "ground"})`}
          />
          {style === "sea" && (sunAt ?? moonAt)
            ? glitter.map((dash, index) => (
                <rect
                  key={index}
                  x={(sunAt ?? moonAt)!.x + dash.x}
                  y={horizon + dash.y}
                  width={dash.length}
                  height={1.1 * scale}
                  rx={0.55 * scale}
                  fill={sunAt ? sunColor : "#e9edf5"}
                  opacity={dash.opacity * (sunAt ? 0.5 : 0.4 * sky.night)}
                />
              ))
            : null}
        </>
      )}

      {/* The Qibla: a line of light standing on the horizon. */}
      {beam > -40 && beam < width + 40 ? (
        <>
          <rect x={beam - 1} y={beamTop} width="2" height={beamFoot - beamTop} fill={`url(#${id}beam)`} />
          <line x1={beam} x2={beam} y1={beamFoot} y2={horizon + 12} stroke={tokens.accent} strokeWidth="2" />
          <path
            d={`M${beam} ${beamFoot - 8}l5.5 8l-5.5 8l-5.5 -8z`}
            fill={tokens.accent}
            stroke={plain || land.length ? "none" : paint.ground}
            strokeOpacity="0.35"
          />
          <text
            x={beam + side * 11}
            y={labelY}
            textAnchor={side > 0 ? "start" : "end"}
            direction="ltr"
            fill={inkAt(labelY)}
            className="text-[0.9375rem] font-medium lg:text-base"
          >
            {t("Qibla")}
          </text>
        </>
      ) : null}

      {bodies.map((body) => (
        <text
          key={body.key}
          x={Math.min(width - 24, Math.max(24, body.x))}
          y={body.y - sunRadius - 9}
          textAnchor="middle"
          fill={inkAt(body.y - sunRadius - 13)}
          className="text-[0.8125rem] lg:text-[0.9375rem]"
        >
          {body.name}
        </text>
      ))}

      {/* The compass, unrolled along the ground. */}
      <g stroke={tokens.text}>
        {ticks.map((bearing) => {
          const at = x(bearing);
          return at < -2 || at > width + 2 ? null : (
            <line
              key={bearing}
              x1={at}
              x2={at}
              y1={horizon + 1}
              y2={horizon + (bearing % 45 === 0 ? 14 : 7)}
              strokeWidth={bearing % 45 === 0 ? 1.5 : 1}
              strokeOpacity={bearing % 45 === 0 ? 0.9 : 0.45}
            />
          );
        })}
      </g>
      {POINTS.map((point, index) => {
        const at = x(index * 45);
        return at < 14 || at > width - 14 ? null : (
          <text
            key={point}
            x={at}
            y={horizon + 32}
            textAnchor="middle"
            fill={tokens.text}
            className={cn("text-[0.8125rem] lg:text-[0.9375rem]", point === "N" && "font-semibold")}
          >
            {t(point)}
          </text>
        );
      })}
      {live ? (
        <path
          d={`M${width / 2} ${horizon + 44}l8 12h-16z`}
          fill={aligned ? tokens.accent : plain ? tokens.text : dark ? LIGHT : tokens.text}
        />
      ) : null}
    </svg>
  );
}
