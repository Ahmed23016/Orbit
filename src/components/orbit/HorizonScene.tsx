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
  LABEL_PLACES,
  mix,
  scenePaint,
  skyColorAt,
  sunInSight,
  type HorizonKey,
  type SkyState,
} from "@/lib/orbit/horizon";
import type { PaletteTokens } from "@/lib/orbit/palettes";
import { FARD_KEYS, prayerLabel, type FardKey } from "@/lib/orbit/schedule";
import type { RowState } from "@/lib/orbit/todayState";
import type { PrayerSet } from "@/lib/orbit/types";

export type SceneMoon = { altitude: number; azimuth: number; phase: number; south: boolean };

type HorizonSceneProps = {
  style: HorizonKey;
  /** The colours of the page below, so the ground runs into it without an edge. */
  tokens: PaletteTokens;
  dark: boolean;
  now: Date;
  /** The light of this moment and place (`skyAt`). */
  sky: SkyState;
  times: PrayerSet;
  day?: Date;
  width: number;
  height: number;
  /** y of the horizon line. */
  horizon: number;
  up: number;
  down: number;
  /** Where the sky's colours end, when that isn't the horizon. */
  fade?: number;
  /** 1 on a phone, larger on a wide screen. */
  scale?: number;
  moon?: SceneMoon | null;
  /** How each prayer's point looks: marked ones are lit, open ones are a ring. */
  marks?: Partial<Record<FardKey, RowState>>;
  /** Writes the prayers' names beside their points; a phone has them in the row below the sky. */
  names?: boolean;
  /** Off where writing fills the sky: then only the light of the sun is there, not the sun or moon. */
  discs?: boolean;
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
  sky,
  times,
  day,
  width,
  height,
  horizon,
  up,
  down,
  fade = horizon,
  scale = 1,
  moon,
  marks,
  names = true,
  discs = true,
  bare = false,
  quiet = false,
}: HorizonSceneProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const plain = style === "plain";
  const ground = tokens.bg;
  const depth = height - horizon;
  const rtl = isRtl();

  const { colors, night } = sky;
  const paint = scenePaint(style, tokens, dark, sky);
  const curve = getDayCurve(now, times, { width, horizon, up, down, rtl });
  const land = useMemo(() => getLand(style, width, horizon, scale), [style, width, horizon, scale]);
  const glitter = useMemo(() => (style === "sea" ? getGlitter(depth, scale) : []), [style, depth, scale]);
  const dotOf = (key: FardKey) => ({ x: curve!.x(times[key].getTime()), y: curve!.y(times[key].getTime()) });
  const dots = curve && !quiet
    ? { fajr: dotOf("fajr"), dhuhr: dotOf("dhuhr"), asr: dotOf("asr"), maghrib: dotOf("maghrib"), isha: dotOf("isha") }
    : null;
  const labels = dots && names
    ? FARD_KEYS.map((key) => {
        const dot = dots[key];
        const place = LABEL_PLACES[key];
        const side = rtl ? -1 : 1;
        return {
          key,
          place,
          dot,
          x: dot.x + side * place.dx,
          y: dot.y + place.dy,
          middle: dot.x + side * { start: 30, middle: 0, end: -22 }[place.anchor],
          // The middle of what is written, for the stars around it.
          center: dot.y + place.dy - 4,
        };
      }).filter((label) => Number.isFinite(label.x))
    : [];
  const scattered = useMemo(() => getStars(width, horizon), [width, horizon]);
  // Clear of the writing at the top; a star next to a word looks like a full stop.
  const stars = scattered.filter(
    (star) =>
      ((discs && star.y > horizon - up - 34) || (rtl ? star.x < width * 0.15 : star.x > width * 0.85)) &&
      !labels.some(
        (label) => Math.abs(star.x - label.middle) < 34 * scale && Math.abs(star.y - label.center) < 14 * scale,
      ),
  );

  const front = land[land.length - 1];
  const dotScale = Math.min(1.25, scale);

  const time = now.getTime();
  const sun = curve?.sunUp && (plain || sunInSight(sky)) ? { x: curve.x(time), y: curve.y(time) } : null;
  const elevation = sun ? (horizon - sun.y) / up : 0;
  const low = 1 - Math.min(1, elevation * 1.6);
  const sunColor = mix("#fffdf4", "#ffe9c4", low);
  const sunRadius = (bare ? 5 : 7) * Math.min(1.35, scale);
  // Behind the hills or far below the horizon the sun can't be seen, so a ring marks the time instead.
  const sunHidden = !sun || horizon - sun.y < landHeightAt(land, sun.x);

  const moonAt =
    discs && moon && moon.altitude > 3 && night > 0.05 && !plain
      ? (() => {
          // Facing the sky's highest side: east is on the left in the north, on the right in the south.
          const side = Math.sin((moon.azimuth * Math.PI) / 180) * (moon.south ? 1 : -1);
          return {
            x: width * (0.5 + side * 0.36),
            y: horizon - up * (0.32 + Math.min(1, moon.altitude / 70) * 0.62),
          };
        })()
      : null;
  const light = sun && !sunHidden && discs ? sun : moonAt;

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
        <PaintDefs id={id} paint={paint} horizon={horizon} fade={fade} sunColor={sunColor} land={land} />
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
              {/* Without the path the words stand here, and a light behind them makes them hard to read. */}
              {discs ? <circle cx={sun.x} cy={sun.y} r={sunRadius * 13} fill={`url(#${id}glow)`} opacity="0.85" /> : null}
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
      {sun && discs && (!plain || quiet) ? (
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
          {FARD_KEYS.map((key) => {
            const { x, y } = dots![key];
            if (!Number.isFinite(x)) return null;
            const state = marks?.[key];
            const onGround = plain || y > horizon - 2 || (front !== undefined && horizon - y < landHeightAt([front], x));
            const ink = onGround ? tokens.text : LIGHT;
            // Clears the path around a sign that would be lost on the line.
            const behind = onGround ? ground : skyColorAt(colors, y / fade);
            const gold = onGround && !dark ? GOLD_ON_LIGHT : GOLD;
            return (
              <g key={key} data-point={key} data-state={state}>
                {state === "done" ? (
                  <>
                    <circle className="orbit-lit" cx={x} cy={y} r={11 * dotScale} fill={gold} opacity="0.22" />
                    <circle cx={x} cy={y} r={4.6 * dotScale} fill={gold} />
                  </>
                ) : state === "missed" ? (
                  <>
                  <circle cx={x} cy={y} r={6 * dotScale} fill={behind} />
                  <path
                    d={`M${x - 3.2 * dotScale} ${y - 3.2 * dotScale}l${6.4 * dotScale} ${6.4 * dotScale}m0 ${-6.4 * dotScale}l${-6.4 * dotScale} ${6.4 * dotScale}`}
                    stroke={ink}
                    strokeWidth={1.8 * dotScale}
                    strokeLinecap="round"
                  />
                  </>
                ) : state === "paused" ? (
                  <>
                  <circle cx={x} cy={y} r={7 * dotScale} fill={behind} />
                  <rect x={x - 4 * dotScale} y={y - 1.1 * dotScale} width={8 * dotScale} height={2.2 * dotScale} rx={1.1 * dotScale} fill={ink} />
                  </>
                ) : state === "open" ? (
                  <circle cx={x} cy={y} r={4 * dotScale} fill={onGround ? ground : "#ffffff33"} stroke={ink} strokeWidth={1.6 * dotScale} />
                ) : (
                  <circle cx={x} cy={y} r={3.2 * dotScale} fill={ink} />
                )}
              </g>
            );
          })}
          {labels.map(({ key, place, ...label }) => {
            const onGround = plain || label.y > horizon || (front !== undefined && horizon - label.y < 20 * scale);
            const ink = onGround ? tokens.text : inkOn(skyColorAt(colors, (label.y - 4) / fade));
            return (
              <g key={key}>
                {/* `direction` keeps the anchor on the right side in Arabic. */}
                <text
                  x={label.x}
                  y={label.y}
                  textAnchor={place.anchor}
                  direction={rtl ? "rtl" : "ltr"}
                  fill={ink}
                  className="text-[0.8125rem] font-medium lg:text-[0.9375rem]"
                >
                  {prayerLabel(key, day)}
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
const GOLD = "#f0cd86";
const GOLD_ON_LIGHT = "#8a5f10";
