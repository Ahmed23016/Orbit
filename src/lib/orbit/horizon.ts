/**
 * The Horizon: the sky, land and sun path at the top of Today. This file is the drawing's logic
 * (colours, curve, land shapes) without any React, so it can be tested on its own.
 */
import { shortestAngleDelta } from "./math";
import { contrastRatio, type PaletteTokens } from "./palettes";
import { isValidTime, type PrayerKey } from "./schedule";
import type { PrayerSet } from "./types";

export type HorizonKey = "clear" | "sea" | "dunes" | "mountains" | "plain";

export const HORIZONS: Array<{ key: HorizonKey; name: string }> = [
  { key: "clear", name: "Clear sky" },
  { key: "sea", name: "Sea" },
  { key: "dunes", name: "Dunes" },
  { key: "mountains", name: "Mountains" },
  { key: "plain", name: "Plain" },
];

/** A saved value that no longer exists falls back to the first style. */
export const horizonFor = (key: string | undefined): HorizonKey =>
  HORIZONS.find((style) => style.key === key)?.key ?? "clear";

const MINUTE = 60000;
const HOUR = 60 * MINUTE;

/* ---------- Colour ---------- */

const channels = (hex: string) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));

/** Blends two #rrggbb colours: 0 gives `a`, 1 gives `b`. */
export function mix(a: string, b: string, amount: number): string {
  const [from, to] = [channels(a), channels(b)];
  return `#${from
    .map((value, index) =>
      Math.round(value + (to[index] - value) * amount)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** Sky colours from the top of the screen down to the horizon, at SKY_STOPS. */
export type SkyColors = [string, string, string, string];
export const SKY_STOPS = [0, 0.44, 0.78, 1] as const;

const NIGHT: SkyColors = ["#060a15", "#0b1222", "#141d31", "#25324a"];
const DAWN: SkyColors = ["#171e33", "#3a3f58", "#7a6576", "#cba48d"];
const MORNING: SkyColors = ["#2f5269", "#466980", "#5f8191", "#dcd4bd"];
const NOON: SkyColors = ["#2a5470", "#40697f", "#567f94", "#cbd8d6"];
const GOLDEN: SkyColors = ["#1f2f43", "#455364", "#7f6c6c", "#dab68e"];
const DUSK: SkyColors = ["#161a2f", "#383350", "#76505b", "#bd8769"];

export type SkyState = {
  colors: SkyColors;
  /** 0 by day, 1 at night: how visible the stars are. */
  night: number;
};

/** The sky at a moment, blended between the hours so it changes slowly rather than in jumps. */
export function skyAt(now: Date, times: PrayerSet): SkyState {
  const at = (time: Date, minutes: number) => time.getTime() + minutes * MINUTE;
  const twilight = times.sunrise.getTime() - times.fajr.getTime();
  const planned: Array<[number, SkyColors, number]> = [
    [at(times.fajr, -30), NIGHT, 1],
    [times.fajr.getTime() + twilight * 0.55, DAWN, 0.35],
    [at(times.sunrise, 5), GOLDEN, 0],
    [at(times.sunrise, 80), MORNING, 0],
    [times.dhuhr.getTime(), NOON, 0],
    [at(times.maghrib, -110), NOON, 0],
    [at(times.maghrib, -30), GOLDEN, 0],
    [at(times.maghrib, 14), DUSK, 0.1],
    [at(times.isha, 5), NIGHT, 1],
  ];
  // Very short days squeeze the hours together: a moment that falls out of order is skipped.
  const frames = planned.reduce<typeof planned>((kept, frame) => {
    const last = kept[kept.length - 1];
    return Number.isFinite(frame[0]) && (!last || frame[0] > last[0]) ? [...kept, frame] : kept;
  }, []);
  const time = now.getTime();
  if (frames.length === 0 || time <= frames[0][0] || time >= frames[frames.length - 1][0]) {
    return { colors: NIGHT, night: 1 };
  }
  const next = frames.findIndex((frame) => frame[0] > time);
  const [from, to] = [frames[next - 1], frames[next]];
  const amount = (time - from[0]) / (to[0] - from[0]);
  return {
    colors: from[1].map((color, index) => mix(color, to[1][index], amount)) as SkyColors,
    night: from[2] + (to[2] - from[2]) * amount,
  };
}

/** The sky's colour at a height: 0 is the top, 1 the horizon. */
export function skyColorAt(colors: SkyColors, height: number): string {
  const y = Math.min(1, Math.max(0, height));
  const index = Math.max(
    1,
    SKY_STOPS.findIndex((stop) => stop >= y),
  );
  const [from, to] = [SKY_STOPS[index - 1], SKY_STOPS[index]];
  return mix(colors[index - 1], colors[index], (y - from) / (to - from));
}

const LIGHT_INK = "#ffffff";
const DARK_INK = "#05070b";

/** White or near-black, whichever reads better on all of these backgrounds (white when both do). */
export function inkOn(...backgrounds: string[]): string {
  const worst = (ink: string) => Math.min(...backgrounds.map((background) => contrastRatio(ink, background)));
  const white = worst(LIGHT_INK);
  return white >= 4.5 || white >= worst(DARK_INK) ? LIGHT_INK : DARK_INK;
}

/** Dunes keep the colour of sand by day, whatever the sky does. */
const SAND = "#c4a27a";

export type ScenePaint = {
  colors: SkyColors;
  dark: boolean;
  /** The page's own background: the ground runs into it without an edge. */
  ground: string;
  /** The sky's colour at the horizon. */
  haze: string;
  /** Land at a depth (0 far, 1 near), and the side of it turned away from the light. */
  land: (depth: number) => string;
  shade: (depth: number) => string;
};

/** The colours of a horizon drawing. Far land fades into the air: sand keeps its warmth, rock turns blue. */
export function scenePaint(style: HorizonKey, tokens: PaletteTokens, dark: boolean, sky: SkyState): ScenePaint {
  const { colors, night } = sky;
  const ground = tokens.bg;
  const haze = colors[3];
  const far =
    style === "dunes" ? mix(mix(colors[2], haze, 0.6), SAND, 0.5 * (1 - night)) : mix(colors[2], haze, 0.34);
  const near = style === "dunes" ? ground : mix(colors[0], ground, dark ? 0.45 : 0.3);
  const land = (depth: number) => mix(far, near, dark ? 0.06 + depth * 0.8 : depth * 0.7);
  const shade = (depth: number) => mix(land(depth), dark ? "#000000" : colors[1], dark ? 0.24 : 0.3);
  return { colors, dark, ground, haze, land, shade };
}

/** The lit part of the moon, on a disc of radius r around (0, 0). */
export function moonPath(phase: number, r: number) {
  const k = Math.cos(2 * Math.PI * phase);
  const waxing = phase < 0.5;
  const terminator = waxing === k > 0 ? 0 : 1;
  return `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${(Math.abs(k) * r).toFixed(2)} ${r} 0 0 ${terminator} 0 ${-r}Z`;
}

/* ---------- The sun's path ---------- */

export type CurveBox = {
  width: number;
  /** y of the horizon line. */
  horizon: number;
  /** How far the path rises above the horizon and sinks below it. */
  up: number;
  down: number;
  /** Arabic reads right to left, so the day does too. */
  rtl?: boolean;
};

export type DayCurve = {
  x: (time: number) => number;
  y: (time: number) => number;
  /** SVG path between two moments. */
  path: (from: number, to: number) => string;
  start: number;
  end: number;
  sunUp: boolean;
};

/**
 * The day as one line: it crosses the horizon exactly at sunrise and Maghrib, peaks midway, and
 * levels out through the night. Null when the sun doesn't rise or set that day.
 */
export function getDayCurve(now: Date, times: PrayerSet, box: CurveBox): DayCurve | null {
  const { sunrise, maghrib } = times;
  if (![times.fajr, sunrise, maghrib, times.isha].every(isValidTime) || maghrib <= sunrise) return null;
  const [rise, set, time] = [sunrise.getTime(), maghrib.getTime(), now.getTime()];
  // Late at night the line stretches so that now is always on it.
  const start = Math.min(times.fajr.getTime() - 1.5 * HOUR, time - 0.5 * HOUR);
  // Maghrib always leaves room beside it for its name, also when the night is short.
  const end = Math.max(times.isha.getTime() + 1.5 * HOUR, time + 0.5 * HOUR, set + (set - start) * 0.32);
  const day = set - rise;
  // The same slope on both sides of the horizon, so the line doesn't kink where it crosses.
  const sink = (box.up * Math.PI) / (day * box.down);

  const x = (at: number) => {
    const along = ((at - start) / (end - start)) * box.width;
    return box.rtl ? box.width - along : along;
  };
  const y = (at: number) => {
    if (at >= rise && at <= set) return box.horizon - box.up * Math.sin((Math.PI * (at - rise)) / day);
    const away = at < rise ? rise - at : at - set;
    return box.horizon + box.down * (1 - Math.exp(-away * sink));
  };
  const path = (from: number, to: number) => {
    if (to <= from) return "";
    const steps = Math.max(2, Math.ceil(((to - from) / (end - start)) * 160));
    const moments = Array.from({ length: steps + 1 }, (_, index) => from + ((to - from) * index) / steps);
    for (const edge of [rise, set]) if (edge > from && edge < to) moments.push(edge);
    return moments
      .sort((a, b) => a - b)
      .map((at, index) => `${index ? "L" : "M"}${x(at).toFixed(1)} ${y(at).toFixed(1)}`)
      .join("");
  };
  return { x, y, path, start, end, sunUp: time >= rise && time <= set };
}

/**
 * Where each prayer's name goes around its dot, in reading direction. Fajr and Isha lean towards the
 * day, where the line is above them, so a short summer night's steep line never runs through a name.
 */
export const LABEL_PLACES: Record<
  Exclude<PrayerKey, "sunrise">,
  { dx: number; dy: number; anchor: "middle" | "start" | "end" }
> = {
  fajr: { dx: -4, dy: 21, anchor: "start" },
  dhuhr: { dx: 0, dy: -15, anchor: "middle" },
  asr: { dx: 13, dy: -4, anchor: "start" },
  maghrib: { dx: 13, dy: -8, anchor: "start" },
  isha: { dx: 4, dy: 21, anchor: "end" },
};

/** From one line of a label to the next, in parts of the text size. */
export const LABEL_LINE = 1.2;

/**
 * Where a name goes when its time stands under it (phones): away from the dot, so the line nearest to
 * it stays where the name alone would be. `lift` is how many lines the name moves up. With land on
 * the horizon there is no even background beside Maghrib, so there it goes on the ground, on one line.
 * `dots` are where the prayers are on the line: on the shortest days and nights some are close.
 */
export function stackedPlace(
  key: Exclude<PrayerKey, "sunrise">,
  dots: Record<Exclude<PrayerKey, "sunrise">, { x: number; y: number }>,
  horizon: number,
  hasLand: boolean,
) {
  const place = { ...LABEL_PLACES[key], lift: LABEL_PLACES[key].dy < 0 ? 1 : 0, oneLine: false };
  // Makes room for Asr's name.
  if (key === "dhuhr") place.dx = Math.min(0, Math.abs(dots.asr.x - dots.dhuhr.x) - 29);
  if (hasLand && key === "maghrib") return { dx: -10, dy: 0, anchor: "end" as const, lift: -1, oneLine: true };
  // Stays below Maghrib's line on the ground.
  if (hasLand && key === "isha") place.dy = Math.max(place.dy, horizon + 36 - dots.isha.y);
  return place;
}

/* ---------- Land ---------- */

/** Repeatable random numbers, so the land and stars never change between renders. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise from -1 to 1. */
function noise(x: number, seed: number) {
  const at = (index: number) => seeded(seed * 7919 + index * 104729)() * 2 - 1;
  const index = Math.floor(x);
  const part = x - index;
  const ease = part * part * (3 - 2 * part);
  return at(index) + (at(index + 1) - at(index)) * ease;
}

export type LandLayer = {
  /** Closed outline, down to the horizon line. */
  path: string;
  /** 0 is the farthest (closest to the sky's colour), 1 the ground you stand on. */
  depth: number;
  /** Highest point above the horizon. */
  top: number;
  /** The side of a dune turned away from the light. */
  shade?: string;
  /** Points along the top edge: x, and height above the horizon. */
  edge: Array<[number, number]>;
};

// One ridge: sharp peaks (folded noise) with smaller ones on their sides.
function ridgeHeight(x: number, seed: number) {
  let height = 0;
  let size = 0.62;
  let frequency = 1;
  for (let octave = 0; octave < 5; octave += 1) {
    height += size * (1 - Math.abs(noise(x * frequency, seed + octave * 13)));
    size *= 0.4;
    frequency *= 2.15;
  }
  return height;
}

function landFrom(depth: number, edge: Array<[number, number]>, horizon: number): LandLayer {
  return {
    depth,
    edge,
    top: Math.max(...edge.map(([, height]) => height)),
    path: `M${edge[0][0]} ${horizon + 1}${edge
      .map(([x, height]) => `L${x.toFixed(1)} ${(horizon - height).toFixed(1)}`)
      .join("")}L${edge[edge.length - 1][0]} ${horizon + 1}Z`,
  };
}

function mountains(width: number, horizon: number, scale: number): LandLayer[] {
  const layers = [
    { depth: 0.1, base: 26, rise: 40, spread: 190, seed: 21 },
    { depth: 0.36, base: 21, rise: 28, spread: 140, seed: 35 },
    { depth: 0.64, base: 18, rise: 19, spread: 105, seed: 52 },
    { depth: 1, base: 19, rise: 7, spread: 80, seed: 68 },
  ];
  return layers.map(({ depth, base, rise, spread, seed }) => {
    const step = 2.5;
    const points: number[] = [];
    for (let x = 0; x <= width + step; x += step) {
      // Ridges rarely reach their lowest or highest value; stretch the useful middle.
      const height = Math.min(1.15, Math.max(0, (ridgeHeight(x / (spread * scale), seed) - 0.42) / 0.5));
      points.push((base + rise * height ** 1.35) * scale);
    }
    return landFrom(
      depth,
      points.map((height, index): [number, number] => [index * step, height]),
      horizon,
    );
  });
}

type Point = [number, number];
/** A smooth curve: two control points and where it ends, in parts of the width and heights in px. */
type Bend = [Point, Point, Point];

function bendAt([start, [a, b, end]]: [Point, Bend], part: number): Point {
  const rest = 1 - part;
  const along = (axis: 0 | 1) =>
    rest ** 3 * start[axis] + 3 * rest ** 2 * part * a[axis] + 3 * rest * part ** 2 * b[axis] + part ** 3 * end[axis];
  return [along(0), along(1)];
}

function dunes(width: number, horizon: number, scale: number): LandLayer[] {
  const at = ([x, height]: Point) => `${(x * width).toFixed(1)} ${(horizon - height * scale).toFixed(1)}`;
  const foot = (x: number) => `${(x * width).toFixed(1)} ${(horizon + 1).toFixed(1)}`;
  const draw = (bends: Bend[]) => bends.map((bend) => `C${bend.map(at).join(" ")}`).join("");
  const dune = (
    depth: number,
    start: Point,
    bends: Bend[],
    face?: { from: number; footFar: number; footNear: number; back: Bend },
  ): LandLayer => {
    const edge = bends.flatMap((bend, index) => {
      const from = index ? bends[index - 1][2] : start;
      return Array.from({ length: 24 }, (_, step): Point => {
        const [x, height] = bendAt([from, bend], step / 23);
        return [x * width, height * scale];
      });
    });
    return {
      depth,
      edge,
      top: Math.max(...edge.map(([, height]) => height)),
      path: `M${foot(0)}L${at(start)}${draw(bends)}L${foot(1)}Z`,
      shade: face
        ? `M${at(bends[face.from - 1][2])}${draw([bends[face.from]])}L${foot(face.footFar)}L${foot(face.footNear)}${draw([face.back])}Z`
        : undefined,
    };
  };
  // Each dune is a long windward slope up to a crest, then a face in shade behind it.
  return [
    dune(
      0.16,
      [0, 29],
      [
        [
          [0.2, 29],
          [0.44, 45],
          [0.6, 48],
        ],
        [
          [0.7, 44],
          [0.86, 30],
          [1, 29],
        ],
      ],
      {
        from: 1,
        footFar: 1,
        footNear: 0.66,
        back: [
          [0.74, 18],
          [0.55, 30],
          [0.6, 48],
        ],
      },
    ),
    dune(
      0.5,
      [0, 30],
      [
        [
          [0.1, 33],
          [0.2, 37],
          [0.28, 38],
        ],
        [
          [0.38, 35],
          [0.52, 21],
          [0.72, 19],
        ],
        [
          [0.84, 18],
          [0.92, 28],
          [1, 30],
        ],
      ],
      {
        from: 1,
        footFar: 0.72,
        footNear: 0.34,
        back: [
          [0.4, 16],
          [0.24, 25],
          [0.28, 38],
        ],
      },
    ),
    dune(
      1,
      [0, 18],
      [
        [
          [0.25, 17],
          [0.45, 17],
          [0.62, 20],
        ],
        [
          [0.76, 22],
          [0.9, 20],
          [1, 18],
        ],
      ],
    ),
  ];
}

/** How high the land reaches at `x`: the sun is out of sight below this. */
export function landHeightAt(land: LandLayer[], x: number): number {
  return Math.max(
    0,
    ...land.map(({ edge }) => {
      const next = edge.findIndex(([along]) => along >= x);
      if (next <= 0) return edge[next === 0 ? 0 : edge.length - 1][1];
      const [[x0, h0], [x1, h1]] = [edge[next - 1], edge[next]];
      return x1 === x0 ? h1 : h0 + ((h1 - h0) * (x - x0)) / (x1 - x0);
    }),
  );
}

/** The land standing on the horizon, farthest first. Clear, Sea and Plain have none. */
export function getLand(style: HorizonKey, width: number, horizon: number, scale = 1): LandLayer[] {
  if (style === "mountains") return mountains(width, horizon, scale);
  if (style === "dunes") return dunes(width, horizon, scale);
  return [];
}

/**
 * The land all the way around you, `width` px for the full circle: its right edge continues at its
 * left edge, so it can turn with the compass without a seam. Each copy reaches 1px over the next, or
 * a hairline of sky would show between them.
 */
export function getLandRing(style: HorizonKey, width: number, horizon: number, scale = 1): LandLayer[] {
  // The dunes already start and end at the same height.
  if (style !== "mountains") return getLand(style, width + 1, horizon, scale);
  const overlap = width * 0.12;
  return getLand(style, width + overlap, horizon, scale).map((layer) => {
    const inside = layer.edge.filter(([x]) => x < width);
    const edge = inside.map(([x, height]): [number, number] => {
      if (x >= overlap) return [x, height];
      const part = x / overlap;
      const ease = part * part * (3 - 2 * part);
      return [x, height * ease + landHeightAt([layer], x + width) * (1 - ease)];
    });
    return landFrom(layer.depth, [...edge, [width + 1, edge[0][1]]], horizon);
  });
}

/* ---------- Looking around (Qibla) ---------- */

export type Outlook = {
  width: number;
  /** The compass direction in the middle of the drawing, and how many degrees fit across it. */
  center: number;
  span: number;
};

/** Where a compass direction falls across the drawing (outside it when it is out of view). */
export const bearingX = (bearing: number, { width, center, span }: Outlook) =>
  width / 2 + (shortestAngleDelta(center, bearing) * width) / span;

/**
 * How high above the horizon line to draw something `altitude` degrees up. Low altitudes get more
 * room, and it always stands clear of the land in front of it.
 */
export function altitudeHeight(altitude: number, up: number, landHeight: number) {
  const part = Math.max(0, Math.min(90, altitude)) / 90;
  return landHeight + Math.max(0, up - landHeight) * part ** 0.65;
}

/* ---------- Details ---------- */

/** Light on the water below the sun or moon: small dashes that spread out and fade towards you. */
export function getGlitter(depth: number, scale = 1) {
  const random = seeded(9);
  return Array.from({ length: 46 }, (_, index) => {
    const along = ((index + random()) / 46) ** 1.5;
    const spread = (4 + along * 26) * scale;
    const length = (4 + random() * 12 * (0.5 + along)) * scale;
    return {
      x: (random() + random() - 1) * spread - length / 2,
      y: 2 + along * depth * 0.86,
      length,
      opacity: (1 - along) ** 0.8 * (0.45 + random() * 0.55),
    };
  });
}

/** Stars scattered over the sky, more of them the wider it is. */
export function getStars(width: number, horizon: number) {
  const random = seeded(4);
  return Array.from({ length: Math.round(width / 12) }, () => ({
    x: random() * width,
    y: 70 + random() * (horizon - 110),
    r: 0.4 + random() ** 3 * 0.9,
    opacity: 0.25 + random() * 0.6,
  }));
}

/* ---------- Beads across the sky (tasbīḥ) ---------- */

/** Beads from one horizon to the other, in reading direction. A single bead stands at the top. */
export function beadArc(
  count: number,
  box: { x: number; base: number; top: number; radius: number; rtl?: boolean },
): Array<{ x: number; y: number }> {
  const side = box.rtl ? 1 : -1;
  return Array.from({ length: Math.max(1, count) }, (_, index) => {
    const turn = count <= 1 ? Math.PI / 2 : (Math.PI * index) / (count - 1);
    return {
      x: box.x + side * Math.cos(turn) * box.radius,
      y: box.base - Math.sin(turn) * (box.base - box.top),
    };
  });
}

/** The row of beads for a target: one bead per count up to 33, then 33 beads that fill in proportion. */
export function beadsFor(count: number, target: number): { beads: number; counted: number } {
  if (target === 0) return { beads: 33, counted: count === 0 ? 0 : ((count - 1) % 33) + 1 };
  if (target <= 33) return { beads: target, counted: Math.min(count, target) };
  return { beads: 33, counted: Math.min(33, Math.floor((count / target) * 33)) };
}
