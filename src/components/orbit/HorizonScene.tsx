import { useId, useMemo } from "react";

import { LandShapes, MoonDisc, PaintDefs } from "@/components/orbit/HorizonPaint";
import { isRtl, t } from "@/lib/i18n";
import {
  getDayCurve,
  getGlitter,
  getLand,
  getStars,
  inkOn,
  landHeightAt,
  LABEL_LINE,
  LABEL_PLACES,
  mix,
  scenePaint,
  skyAt,
  skyColorAt,
  stackedPlace,
  type HorizonKey,
} from "@/lib/orbit/horizon";
import type { PaletteTokens } from "@/lib/orbit/palettes";
import { FARD_KEYS, prayerLabel, type FardKey } from "@/lib/orbit/schedule";
import type { PrayerSet } from "@/lib/orbit/types";

export type SceneMoon = { altitude: number; azimuth: number; phase: number; south: boolean };

type HorizonSceneProps = {
  style: HorizonKey;
  /** The colours of the page below, so the ground runs into it without an edge. */
  tokens: PaletteTokens;
  dark: boolean;
  now: Date;
  times: PrayerSet;
  day?: Date;
  width: number;
  height: number;
  /** y of the horizon line. */
  horizon: number;
  up: number;
  down: number;
  /** 1 on a phone, larger on a wide screen. */
  scale?: number;
  moon?: SceneMoon | null;
  /** Writes each prayer's time after its name. */
  clock?: (time: Date) => string;
  /** The time under the name instead: a phone has no room beside it. */
  stacked?: boolean;
  /** A small picture for the style picker: no path, names or stars. */
  bare?: boolean;
  /** Only the view, for screens that aren't about the day's prayers: no path or names. */
  quiet?: boolean;
};

export function HorizonScene({
  style,
  tokens,
  dark,
  now,
  times,
  day,
  width,
  height,
  horizon,
  up,
  down,
  scale = 1,
  moon,
  clock,
  stacked = false,
  bare = false,
  quiet = false,
}: HorizonSceneProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const plain = style === "plain";
  const ground = tokens.bg;
  const depth = height - horizon;
  const rtl = isRtl();

  const sky = skyAt(now, times);
  const { colors, night } = sky;
  const paint = scenePaint(style, tokens, dark, sky);
  const curve = getDayCurve(now, times, { width, horizon, up, down, rtl });
  const land = useMemo(() => getLand(style, width, horizon, scale), [style, width, horizon, scale]);
  const glitter = useMemo(() => (style === "sea" ? getGlitter(depth, scale) : []), [style, depth, scale]);
  const dotOf = (key: FardKey) => ({ x: curve!.x(times[key].getTime()), y: curve!.y(times[key].getTime()) });
  const dots = curve && !quiet
    ? { fajr: dotOf("fajr"), dhuhr: dotOf("dhuhr"), asr: dotOf("asr"), maghrib: dotOf("maghrib"), isha: dotOf("isha") }
    : null;
  const labels = dots
    ? FARD_KEYS.map((key) => {
        const dot = dots[key];
        const place = stacked
          ? stackedPlace(key, dots, horizon, land.length > 0)
          : { ...LABEL_PLACES[key], lift: 0, oneLine: true };
        const side = rtl ? -1 : 1;
        return {
          key,
          place,
          dot,
          x: dot.x + side * place.dx,
          y: dot.y + place.dy,
          middle: dot.x + side * { start: 30, middle: 0, end: -22 }[place.anchor],
          // The middle of what is written, for the stars around it.
          center: dot.y + place.dy - 4 + (place.oneLine ? 0 : place.lift ? -8 : 8),
        };
      }).filter((label) => Number.isFinite(label.x))
    : [];
  const scattered = useMemo(() => getStars(width, horizon), [width, horizon]);
  // Clear of the writing at the top; a star next to a word looks like a full stop.
  const stars = scattered.filter(
    (star) =>
      (star.y > horizon - up - 34 || (rtl ? star.x < width * 0.15 : star.x > width * 0.85)) &&
      !labels.some(
        (label) => Math.abs(star.x - label.middle) < 34 * scale && Math.abs(star.y - label.center) < (stacked ? 22 : 14 * scale),
      ),
  );

  const front = land[land.length - 1];

  const time = now.getTime();
  const sun = curve?.sunUp ? { x: curve.x(time), y: curve.y(time) } : null;
  const elevation = sun ? (horizon - sun.y) / up : 0;
  const low = 1 - Math.min(1, elevation * 1.6);
  const sunColor = mix("#fffdf4", "#ffe9c4", low);
  const sunRadius = (bare ? 5 : 7) * Math.min(1.35, scale);
  // Behind the hills the sun can't be seen, so a ring marks the time instead.
  const sunHidden = !sun || horizon - sun.y < landHeightAt(land, sun.x);

  const moonAt =
    moon && moon.altitude > 3 && night > 0.05 && !plain
      ? (() => {
          // Facing the sky's highest side: east is on the left in the north, on the right in the south.
          const side = Math.sin((moon.azimuth * Math.PI) / 180) * (moon.south ? 1 : -1);
          return {
            x: width * (0.5 + side * 0.36),
            y: horizon - up * (0.32 + Math.min(1, moon.altitude / 70) * 0.62),
          };
        })()
      : null;
  const light = sun && !sunHidden ? sun : moonAt;

  const skyInk = plain ? tokens.text : LIGHT;
  const passed = curve ? curve.path(curve.start, Math.min(time, curve.end)) : "";
  const coming = curve ? curve.path(Math.max(time, curve.start), curve.end) : "";
  const line = (color: string) => (
    <g fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
      <path d={coming} strokeWidth="1.5" opacity="0.42" />
      <path d={passed} strokeWidth="2" opacity="0.95" />
    </g>
  );

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 block"
      aria-hidden="true"
    >
      <defs>
        <PaintDefs id={id} paint={paint} horizon={horizon} sunColor={sunColor} land={land} />
        <clipPath id={`${id}below`}>
          {front ? <path d={front.path} /> : null}
          <rect y={horizon} width={width} height={depth} />
        </clipPath>
        <clipPath id={`${id}above`}>
          <rect width={width} height={horizon} />
        </clipPath>
      </defs>

      {plain ? (
        <rect width={width} height={height} fill={ground} />
      ) : (
        <>
          <rect width={width} height={horizon + 1} fill={`url(#${id}sky)`} />
          {bare
            ? null
            : stars.map((star, index) =>
                night > 0.05 ? (
                  <circle key={index} cx={star.x} cy={star.y} r={star.r} fill="#fff" opacity={star.opacity * night} />
                ) : null,
              )}
          {sun ? (
            <g clipPath={`url(#${id}above)`}>
              {/* Near the horizon the light spreads sideways. */}
              <ellipse
                cx={sun.x}
                cy={horizon}
                rx={width * 0.55}
                ry={up * 0.5}
                fill={`url(#${id}glow)`}
                opacity={low * 0.6}
              />
              <circle cx={sun.x} cy={sun.y} r={sunRadius * 13} fill={`url(#${id}glow)`} opacity="0.85" />
            </g>
          ) : null}
          {moonAt ? (
            <MoonDisc
              id={id}
              x={moonAt.x}
              y={moonAt.y}
              radius={8 * scale}
              phase={moon!.phase}
              south={moon!.south}
              opacity={Math.min(1, night * 1.4)}
            />
          ) : null}
        </>
      )}

      {/* The path in the sky; the land covers what is behind it. */}
      {bare || quiet ? null : <g clipPath={`url(#${id}above)`}>{line(skyInk)}</g>}
      {sun && (!plain || quiet) ? (
        <circle cx={sun.x} cy={sun.y} r={sunRadius} fill={plain ? tokens.accent : sunColor} clipPath={`url(#${id}above)`} />
      ) : null}

      {plain ? (
        <line x2={width} y1={horizon} y2={horizon} stroke={tokens.text} strokeOpacity="0.28" />
      ) : (
        <>
          <LandShapes id={id} paint={paint} land={land} />
          <rect
            y={horizon}
            width={width}
            height={depth}
            fill={front ? ground : `url(#${id}${style === "sea" ? "sea" : "ground"})`}
          />
          {style === "sea" && light
            ? glitter.map((dash, index) => (
                <rect
                  key={index}
                  x={light.x + dash.x}
                  y={horizon + dash.y}
                  width={dash.length}
                  height={1.1 * scale}
                  rx={0.55 * scale}
                  fill={sun ? sunColor : "#e9edf5"}
                  opacity={dash.opacity * (sun ? 0.45 + low * 0.55 : 0.4 * night)}
                />
              ))
            : null}
        </>
      )}

      {curve && !bare && !quiet ? (
        <>
          <g clipPath={`url(#${id}below)`}>{line(tokens.text)}</g>
          {labels.map(({ key, place, dot, ...label }) => {
            const onGround = plain || label.y > horizon || place.lift < 0 || (front !== undefined && horizon - label.y < 20 * scale);
            const ink = onGround ? tokens.text : inkOn(...[4, ...(place.lift > 0 ? [20] : [])].map((above) => skyColorAt(colors, (label.y - above) / horizon)));
            return (
              <g key={key}>
                <circle cx={dot.x} cy={dot.y} r={3.2} fill={plain || dot.y > horizon - 2 ? tokens.text : LIGHT} />
                {/* `direction` keeps the anchor on the right side in Arabic. */}
                <text
                  x={label.x}
                  y={label.y}
                  textAnchor={place.anchor}
                  direction={rtl ? "rtl" : "ltr"}
                  fill={ink}
                  className="text-[0.8125rem] font-medium lg:text-[0.9375rem]"
                >
                  <tspan dy={place.lift ? `${-place.lift * LABEL_LINE}em` : undefined}>{prayerLabel(key, day)}</tspan>
                  {!clock ? null : place.oneLine ? (
                    <tspan fontWeight="400">{`\u2002${clock(times[key])}`}</tspan>
                  ) : (
                    <tspan x={label.x} dy={`${LABEL_LINE}em`} fontWeight="400">
                      {clock(times[key])}
                    </tspan>
                  )}
                </text>
              </g>
            );
          })}
          {plain && sun ? (
            <circle cx={sun.x} cy={sun.y} r={sunRadius} fill={tokens.accent} />
          ) : sunHidden ? (
            <circle
              cx={curve.x(time)}
              cy={curve.y(time)}
              r={5.5}
              fill={ground}
              stroke={tokens.accent}
              strokeWidth="2.5"
            >
              <title>{t("Now")}</title>
            </circle>
          ) : null}
        </>
      ) : null}
    </svg>
  );
}

const LIGHT = "#ffffff";
