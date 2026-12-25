import { useEffect, useMemo, useRef, useState } from "react";

import { useNow } from "@/hooks/orbit/useNow";
import { t } from "@/lib/i18n";
import { paletteFor } from "@/lib/orbit/palettes";
import { PRAYER_KEYS, createPrayerCalculator, getPrayerTimeline, isValidTime, prayerLabel } from "@/lib/orbit/schedule";
import type { AppSettings } from "@/lib/orbit/settings";
import { formatClock, formatHijri, getDateInTimeZone, getHijriParts } from "@/lib/orbit/time";
import { settingsHere } from "@/lib/orbit/localTuning";
import type { LocationPreset } from "@/lib/orbit/types";
import { drawWallpaper, loadWallpaperFonts, type WallpaperScene } from "@/lib/orbit/wallpaperArt";

/** Width × height and density of the drawing: a typical 1080 × 2400 phone. */
const W = 1080;
const H = 2400;
const DP = 2.75;

/** The live wallpaper as it looks right now, with the chosen darkness. */
export function WallpaperPreview({ settings, location, className }: { settings: AppSettings; location: LocationPreset; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const now = useNow(60000);
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let active = true;
    void loadWallpaperFonts().then(() => active && setFontsReady(true));
    return () => {
      active = false;
    };
  }, []);

  const { timeOffsets } = useMemo(() => settingsHere(settings, location), [settings, location]);
  const calc = useMemo(
    () =>
      createPrayerCalculator(
        location.latitude,
        location.longitude,
        settings.prayerMethod,
        settings.madhab,
        settings.prayerAdjustments,
        settings.highLatitude,
        timeOffsets,
        { method: settings.hijriMethod, adjustment: settings.hijriAdjustment }
      ),
    [location.latitude, location.longitude, settings.prayerMethod, settings.madhab, settings.prayerAdjustments, settings.highLatitude, settings.hijriMethod, settings.hijriAdjustment, timeOffsets]
  );

  const hour12 = settings.timeFormat === "12h";
  const today = getDateInTimeZone(now, location.timeZone);
  const times = calc(today);
  const { next, day } = getPrayerTimeline(now, today, calc);
  const scene: WallpaperScene = {
    now: now.getTime(),
    entries: PRAYER_KEYS.filter((key) => isValidTime(times[key])).map((key) => ({
      key,
      name: prayerLabel(key, today),
      time: times[key].getTime(),
      clock: formatClock(times[key], location.timeZone, hour12),
    })),
    next: { name: prayerLabel(next.key, day), clock: formatClock(next.time, location.timeZone, hour12), time: next.time.getTime() },
    location: t(location.label),
    hijri: formatHijri(getHijriParts(today, settings.hijriMethod, settings.hijriAdjustment)),
    accent: paletteFor(settings.palette).dark.accent,
    dim: settings.wallpaperDim,
    labels: { hours: t("in {h} h {m} min"), minutes: t("in {m} min") },
  };
  const sceneKey = JSON.stringify(scene);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = W;
    canvas.height = H;
    drawWallpaper(ctx, W, H, DP, JSON.parse(sceneKey) as WallpaperScene);
  }, [sceneKey, fontsReady]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={t("Preview of the live sky wallpaper")}
      className={className}
      style={{ aspectRatio: `${W} / ${H}` }}
    />
  );
}
