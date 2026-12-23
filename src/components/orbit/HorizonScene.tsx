import { useId, useMemo } from "react";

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
  SKY_STOPS,
  skyAt,
  skyColorAt,
  type HorizonKey,
} from "@/lib/orbit/horizon";
import type { PaletteTokens } from "@/lib/orbit/palettes";
import { FARD_KEYS, prayerLabel } from "@/lib/orbit/schedule";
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
  /** Writes each prayer's time after its name (wide screens). */
  clock?: (time: Date) => string;
  /** A small picture for the style picker: no path, names or stars. */
  bare?: boolean;
};

/** The lit part of the moon, on a disc of radius r around (0, 0). */
function moonPath(phase: number, r: number) {
  const k = Math.cos(2 * Math.PI * phase);
  const waxing = phase < 0.5;
  const terminator = waxing === k > 0 ? 0 : 1;
  return `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${(Math.abs(k) * r).toFixed(2)} ${r} 0 0 ${terminator} 0 ${-r}Z`;
}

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
  bare = false,
}: HorizonSceneProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const plain = style === "plain";
  const ground = tokens.bg;
  const depth = height - horizon;
  const rtl = isRtl();

  const { colors, night } = skyAt(now, times);
  const curve = getDayCurve(now, times, { width, horizon, up, down, rtl });
  const land = useMemo(() => getLand(style, width, horizon, scale), [style, width, horizon, scale]);
  const glitter = useMemo(() => (style === "sea" ? getGlitter(depth, scale) : []), [style, depth, scale]);
  const labels = curve
    ? FARD_KEYS.map((key) => {
        const place = LABEL_PLACES[key];
        const dot = { x: curve.x(times[key].getTime()), y: curve.y(times[key].getTime()) };
        const side = rtl ? -1 : 1;
        return {
          key,
          place,
          dot,
          x: dot.x + side * place.dx,
          y: dot.y + place.dy,
          middle: dot.x + side * { start: 30, middle: 0, end: -22 }[place.anchor],
        };
      }).filter((label) => Number.isFinite(label.x))
    : [];
  const scattered = useMemo(() => getStars(width, horizon), [width, horizon]);
  // Clear of the writing at the top; a star next to a word looks like a full stop.
  const stars = scattered.filter(
    (star) =>
      (star.y > horizon - up - 34 || (rtl ? star.x < width * 0.15 : star.x > width * 0.85)) &&
      !labels.some(
        (label) => Math.abs(star.x - label.middle) < 34 * scale && Math.abs(star.y - label.y + 4) < 14 * scale,
      ),
  );

  const horizonColor = colors[3];
  // Far land fades into the air: sand keeps the warmth of the light, rock turns blue with distance.
  const far =
    style === "dunes"
      ? mix(mix(colors[2], horizonColor, 0.6), SAND, 0.5 * (1 - night))
      : mix(colors[2], horizonColor, 0.34);
  const near = style === "dunes" ? ground : mix(colors[0], ground, dark ? 0.45 : 0.3);
  const landColor = (depthOf: number) => mix(far, near, dark ? 0.06 + depthOf * 0.8 : depthOf * 0.7);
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
        <linearGradient id={`${id}sky`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={horizon}>
          {SKY_STOPS.map((stop, index) => (
            <stop key={stop} offset={stop} stopColor={colors[index]} />
          ))}
        </linearGradient>
        <radialGradient id={`${id}glow`}>
          <stop offset="0" stopColor={sunColor} stopOpacity="0.62" />
          <stop offset="0.22" stopColor={sunColor} stopOpacity="0.27" />
          <stop offset="0.55" stopColor={sunColor} stopOpacity="0.08" />
          <stop offset="1" stopColor={sunColor} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}ground`} x2="0" y2="1">
          <stop offset="0" stopColor={mix(horizonColor, ground, dark ? 0.8 : 0.62)} />
          <stop offset="1" stopColor={ground} />
        </linearGradient>
        <linearGradient id={`${id}sea`} x2="0" y2="1">
          <stop offset="0" stopColor={mix(mix(colors[1], horizonColor, 0.55), ground, dark ? 0.42 : 0.12)} />
          <stop offset="0.45" stopColor={mix(colors[1], ground, dark ? 0.66 : 0.6)} />
          <stop offset="1" stopColor={ground} />
        </linearGradient>
        {land.map((layer, index) => (
          <linearGradient
            key={layer.depth}
            id={`${id}land${index}`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1={horizon - layer.top}
            y2={horizon}
          >
            <stop offset="0" stopColor={layer === front ? ground : landColor(layer.depth)} />
            {/* Mist gathers at the foot of each range. */}
            <stop offset="1" stopColor={layer === front ? ground : mix(landColor(layer.depth), horizonColor, 0.32)} />
          </linearGradient>
        ))}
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
            <g transform={`translate(${moonAt.x} ${moonAt.y})`} opacity={Math.min(1, night * 1.4)}>
              <circle r={8 * scale * 6} fill={`url(#${id}glow)`} opacity="0.3" />
              <circle r={8 * scale} fill="#fff" opacity="0.1" />
              <path
                d={moonPath(moon!.phase, 8 * scale)}
                fill="#f1f0ea"
                transform={moon!.south ? "rotate(180)" : undefined}
              />
            </g>
          ) : null}
        </>
      )}

      {/* The path in the sky; the land covers what is behind it. */}
      {bare ? null : <g clipPath={`url(#${id}above)`}>{line(skyInk)}</g>}
      {sun && !plain ? (
        <circle cx={sun.x} cy={sun.y} r={sunRadius} fill={sunColor} clipPath={`url(#${id}above)`} />
      ) : null}

      {plain ? (
        <line x2={width} y1={horizon} y2={horizon} stroke={tokens.text} strokeOpacity="0.28" />
      ) : (
        <>
          {land.map((layer, index) => (
            <g key={layer.depth}>
              <path d={layer.path} fill={`url(#${id}land${index})`} />
              {layer.shade ? (
                <path
                  d={layer.shade}
                  fill={mix(landColor(layer.depth), dark ? "#000000" : colors[1], dark ? 0.24 : 0.3)}
                  opacity="0.75"
                />
              ) : null}
            </g>
          ))}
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

      {curve && !bare ? (
        <>
          <g clipPath={`url(#${id}below)`}>{line(tokens.text)}</g>
          {labels.map(({ key, place, dot, ...label }) => {
            const onGround = plain || label.y > horizon || (front !== undefined && horizon - label.y < 20 * scale);
            const ink = onGround ? tokens.text : inkOn(skyColorAt(colors, (label.y - 4) / horizon));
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
                  {prayerLabel(key, day)}
                  {clock ? <tspan fontWeight="400">{`\u2002${clock(times[key])}`}</tspan> : null}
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
/** Dunes keep the colour of sand by day, whatever the sky does. */
const SAND = "#c4a27a";
