/**
 * The live wallpaper's artwork, drawn on a canvas: the in-app preview uses it, and
 * android/.../SkyWallpaperService.java draws the same design step for step (keep them in sync).
 *
 * In the manner of an old astronomical plate: quiet ink tones that follow the time of day, a fine
 * frame, a double-ring arc for the sun's path with the hours and prayers marked on it, and the
 * next prayer set in Cormorant Garamond.
 */

export type WallpaperScene = {
  now: number;
  /** Today's times (fajr, sunrise, dhuhr, asr, maghrib, isha) with the names to show. */
  entries: Array<{ key: string; name: string; time: number; clock: string }>;
  next: { name: string; clock: string; time: number } | null;
  location: string;
  hijri: string;
  /** The palette's accent (#rrggbb). */
  accent: string;
  /** 0 (as designed) to 0.75 (very dark). */
  dim: number;
  labels: { hours: string; minutes: string };
};

export const WALLPAPER_FONT = "Orbit Cormorant";

type Rgb = [number, number, number];
const IVORY: Rgb = [242, 236, 222];
const rgba = ([r, g, b]: Rgb, a = 1) => `rgba(${r},${g},${b},${a})`;
const hex = (value: string): Rgb => [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)];

/** A faint paper grain, made once. */
let grain: HTMLCanvasElement | null = null;
function grainTile(): HTMLCanvasElement {
  if (grain) return grain;
  grain = document.createElement("canvas");
  grain.width = grain.height = 128;
  const ctx = grain.getContext("2d")!;
  const image = ctx.createImageData(128, 128);
  let seed = 3;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = (seed / 2147483647) * 255;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return grain;
}

/** The eight-pointed star (two squares, one turned 45°), outlined. */
function star8(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  for (const turn of [0, Math.PI / 4]) {
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const a = turn + (i * Math.PI) / 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
}

export function drawWallpaper(ctx: CanvasRenderingContext2D, width: number, height: number, dp: number, scene: WallpaperScene) {
  const { now, entries, next, accent } = scene;
  const A = hex(accent);
  const timeOf = (key: string) => entries.find((entry) => entry.key === key)?.time ?? -1;
  const sunrise = timeOf("sunrise");
  const maghrib = timeOf("maghrib");
  const fajr = timeOf("fajr");
  const day = sunrise > 0 && maghrib > 0 && now >= sunrise && now < maghrib;
  const progress = day ? (now - sunrise) / (maghrib - sunrise) : 0;
  const golden = day && (progress < 0.1 || progress > 0.88);
  const dawn = !day && fajr > 0 && now >= fajr && (sunrise < 0 || now < sunrise);
  const serif = `"${WALLPAPER_FONT}", "Cormorant Garamond", Georgia, serif`;

  // Ink tones: night navy, dawn plum, daytime slate, golden-hour sepia.
  const [top, bottom]: [Rgb, Rgb] = golden
    ? [[28, 30, 44], [92, 72, 58]]
    : day
      ? [[26, 36, 54], [64, 80, 98]]
      : dawn
        ? [[16, 19, 34], [56, 46, 66]]
        : [[9, 12, 22], [22, 27, 44]];
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, rgba(top));
  sky.addColorStop(1, rgba(bottom));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Paper grain.
  ctx.save();
  ctx.globalAlpha = 0.045;
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = ctx.createPattern(grainTile(), "repeat")!;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  if (!day) {
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i += 1) {
      const x = random();
      const y = 0.05 + random() * 0.4;
      const b = random();
      ctx.fillStyle = rgba(IVORY, ((dawn ? 30 : 70) + b * (dawn ? 40 : 110)) / 255);
      ctx.beginPath();
      ctx.arc(x * width, y * height, (0.45 + b * 0.85) * dp, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The sun's path: two fine rings, hour marks, the prayers ticked and named.
  const cx = width / 2;
  const horizon = height * 0.5;
  const radius = width * 0.36;
  const hair = Math.max(1, 0.7 * dp);
  ctx.lineWidth = hair;
  ctx.strokeStyle = rgba(A, day ? 0.5 : 0.3);
  ctx.beginPath();
  ctx.arc(cx, horizon, radius, Math.PI, 2 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = rgba(A, day ? 0.22 : 0.14);
  ctx.beginPath();
  ctx.arc(cx, horizon, radius - 7 * dp, Math.PI, 2 * Math.PI);
  ctx.stroke();

  // The horizon fades out at both ends.
  const line = ctx.createLinearGradient(cx - radius * 1.3, 0, cx + radius * 1.3, 0);
  line.addColorStop(0, rgba(IVORY, 0));
  line.addColorStop(0.5, rgba(IVORY, 0.22));
  line.addColorStop(1, rgba(IVORY, 0));
  ctx.strokeStyle = line;
  ctx.beginPath();
  ctx.moveTo(cx - radius * 1.3, horizon);
  ctx.lineTo(cx + radius * 1.3, horizon);
  ctx.stroke();

  const along = (time: number) => Math.PI * (1 - (time - sunrise) / (maghrib - sunrise));
  if (sunrise > 0 && maghrib > sunrise) {
    // Each whole hour of daylight, a small mark between the rings.
    const firstHour = Math.ceil(sunrise / 3600000) * 3600000;
    ctx.strokeStyle = rgba(A, 0.35);
    for (let hour = firstHour; hour < maghrib; hour += 3600000) {
      const a = along(hour);
      const nx = Math.cos(a);
      const ny = -Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cx + nx * (radius - 7 * dp), horizon + ny * (radius - 7 * dp));
      ctx.lineTo(cx + nx * (radius - 3.5 * dp), horizon + ny * (radius - 3.5 * dp));
      ctx.stroke();
    }
    // Prayers inside the day: a longer tick, and the name in small italics outside the ring.
    ctx.textAlign = "center";
    for (const entry of entries) {
      if (entry.time <= sunrise || entry.time >= maghrib) continue;
      const a = along(entry.time);
      const nx = Math.cos(a);
      const ny = -Math.sin(a);
      ctx.strokeStyle = rgba(A, 0.75);
      ctx.beginPath();
      ctx.moveTo(cx + nx * (radius - 9 * dp), horizon + ny * (radius - 9 * dp));
      ctx.lineTo(cx + nx * (radius + 5 * dp), horizon + ny * (radius + 5 * dp));
      ctx.stroke();
      ctx.font = `italic 400 ${12 * dp}px ${serif}`;
      ctx.letterSpacing = "0px";
      ctx.fillStyle = rgba(IVORY, 0.55);
      ctx.fillText(entry.name, cx + nx * (radius + 17 * dp), horizon + ny * (radius + 17 * dp) + 4 * dp);
    }
    // Sunrise and Maghrib, written under the ends of the horizon.
    ctx.font = `italic 400 ${12 * dp}px ${serif}`;
    ctx.fillStyle = rgba(IVORY, 0.45);
    const rise = entries.find((entry) => entry.key === "sunrise");
    const set = entries.find((entry) => entry.key === "maghrib");
    if (rise) ctx.fillText(rise.clock, cx - radius, horizon + 18 * dp);
    if (set) ctx.fillText(set.clock, cx + radius, horizon + 18 * dp);
  }

  if (day) {
    const a = along(now);
    const sx = cx + Math.cos(a) * radius;
    const sy = horizon - Math.sin(a) * radius;
    const glow: Rgb = golden ? [240, 190, 140] : [250, 236, 205];
    const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, 28 * dp);
    halo.addColorStop(0, rgba(glow, 0.36));
    halo.addColorStop(1, rgba(glow, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sx, sy, 28 * dp, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(glow.map((v) => Math.round(v + (255 - v) * 0.4)) as Rgb);
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5 * dp, 0, Math.PI * 2);
    ctx.fill();
  }

  // Edges fall into shadow, like a print; then the chosen darkness.
  const vignette = ctx.createRadialGradient(cx, height * 0.45, 0, cx, height * 0.45, Math.max(width, height) * 0.75);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.47)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  if (scene.dim > 0) {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.75, scene.dim)})`;
    ctx.fillRect(0, 0, width, height);
  }

  // A fine frame with small diamonds at the corners.
  const m = 18 * dp;
  ctx.lineWidth = hair;
  ctx.strokeStyle = rgba(A, 0.22);
  ctx.strokeRect(m, m, width - 2 * m, height - 2 * m);
  ctx.fillStyle = rgba(A, 0.45);
  for (const [x, y] of [[m, m], [width - m, m], [m, height - m], [width - m, height - m]]) {
    ctx.beginPath();
    ctx.moveTo(x, y - 3 * dp);
    ctx.lineTo(x + 3 * dp, y);
    ctx.lineTo(x, y + 3 * dp);
    ctx.lineTo(x - 3 * dp, y);
    ctx.closePath();
    ctx.fill();
  }

  // The next prayer.
  ctx.textAlign = "center";
  const base = horizon + radius * 0.78;
  const text = (value: string, font: string, color: string, y: number, spacing: number, maxWidth = width * 0.8) => {
    ctx.font = font;
    ctx.letterSpacing = `${spacing}px`;
    const measured = ctx.measureText(value).width;
    if (measured > maxWidth) {
      const size = parseFloat(font.match(/([\d.]+)px/)?.[1] ?? "12");
      ctx.font = font.replace(/[\d.]+px/, `${(size * maxWidth) / measured}px`);
    }
    ctx.fillStyle = color;
    ctx.fillText(value, cx, y);
  };
  if (next) {
    text(next.name.toUpperCase(), `600 ${14 * dp}px ${serif}`, rgba(IVORY, 0.62), base, 0.4 * 14 * dp);
    text(next.clock, `300 ${78 * dp}px ${serif}`, rgba(A), base + 76 * dp, 0.01 * 78 * dp);
    const minutes = Math.max(0, Math.floor((next.time - now) / 60000));
    const until =
      minutes >= 60
        ? scene.labels.hours.replace("{h}", String(Math.floor(minutes / 60))).replace("{m}", String(minutes % 60))
        : scene.labels.minutes.replace("{m}", String(minutes));
    text(until, `italic 400 ${18 * dp}px ${serif}`, rgba(IVORY, 0.7), base + 108 * dp, 0.02 * 18 * dp);
  }

  // An ornament between two rules, then the place and the Hijri date.
  const ornamentY = height - 116 * dp;
  ctx.lineWidth = hair;
  ctx.strokeStyle = rgba(A, 0.5);
  star8(ctx, cx, ornamentY, 8 * dp);
  ctx.strokeStyle = rgba(A, 0.3);
  ctx.beginPath();
  ctx.moveTo(cx - 44 * dp, ornamentY);
  ctx.lineTo(cx - 16 * dp, ornamentY);
  ctx.moveTo(cx + 16 * dp, ornamentY);
  ctx.lineTo(cx + 44 * dp, ornamentY);
  ctx.stroke();
  text(scene.location.toUpperCase(), `500 ${12 * dp}px ${serif}`, rgba(IVORY, 0.6), height - 86 * dp, 0.34 * 12 * dp);
  if (scene.hijri) text(scene.hijri, `italic 400 ${15 * dp}px ${serif}`, rgba(IVORY, 0.55), height - 64 * dp, 0.02 * 15 * dp);
  ctx.letterSpacing = "0px";
}

/** Loads the bundled Cormorant Garamond for canvas drawing (resolves when ready, or on failure). */
export async function loadWallpaperFonts(): Promise<void> {
  if (typeof FontFace === "undefined" || [...document.fonts].some((face) => face.family === WALLPAPER_FONT)) return;
  try {
    const faces = [
      new FontFace(WALLPAPER_FONT, "url(/fonts/CormorantGaramond.ttf)", { weight: "300 700", style: "normal" }),
      new FontFace(WALLPAPER_FONT, "url(/fonts/CormorantGaramond-Italic.ttf)", { weight: "300 700", style: "italic" }),
    ];
    for (const face of await Promise.all(faces.map((face) => face.load()))) document.fonts.add(face);
  } catch {
    // Falls back to Georgia; the preview still shows the layout.
  }
}
