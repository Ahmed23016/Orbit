import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { t } from "@/lib/i18n";

import { getJamaahTime } from "@/lib/orbit/jamaah";
import {
  FARD_KEYS,
  PRAYER_KEYS,
  dayKey,
  isValidTime,
  prayerLabel,
  shiftDay,
  type PrayerCalculator,
} from "@/lib/orbit/schedule";
import type { MagneticState } from "@/lib/orbit/compass";
import { silentWindow } from "@/lib/orbit/alertPlan";
import type { AutoSilentSettings, JamaahSettings } from "@/lib/orbit/settings";
import { logError } from "@/services/errorLog";
import { formatDay, getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey } from "@/lib/orbit/types";

/**
 * Orbit's page in the phone's settings (its battery use is on it too), its notifications there, or the
 * phone's own pages for sound, Do Not Disturb and battery.
 */
export type SettingsScreen = "app" | "notifications" | "sound" | "dnd" | "battery";

/** The home-screen widgets, by their provider class. */
export type WidgetName = "PrayerWidgetProvider" | "SkyWidgetProvider" | "RingWidgetProvider" | "HijriWidgetProvider";

/** Implemented natively in android/app/src/main/java/com/orbit/prayertimes/OrbitNativePlugin.java */
type OrbitNativePlugin = {
  updateWidget(options: { data: string }): Promise<void>;
  getSilentAccess(): Promise<{ granted: boolean }>;
  openSilentAccessSettings(): Promise<void>;
  scheduleSilent(options: { windows: Array<{ start: number; end: number }>; mode: string }): Promise<void>;
  cancelSilent(): Promise<void>;
  showCountdown(options: { title: string; body: string; at: number; channelName?: string }): Promise<void>;
  hideCountdown(): Promise<void>;
  setBarColors(options: { top: string; bottom: string }): Promise<void>;
  setVolumeKeys(options: { enabled: boolean }): Promise<void>;
  openWallpaperPicker(): Promise<void>;
  pinWidget(options: { name: WidgetName }): Promise<{ asked: boolean }>;
  openAppSettings(options: { screen: SettingsScreen }): Promise<void>;
  watchMagneticField(options: { enabled: boolean }): Promise<void>;
  addListener(event: "magneticState", handler: (data: MagneticState) => void): Promise<PluginListenerHandle>;
  addListener(event: "volumeKey", handler: (data: { direction: "up" | "down" }) => void): Promise<PluginListenerHandle>;
};

const OrbitNative = registerPlugin<OrbitNativePlugin>("OrbitNative");

/** Two months, as far as the alerts: the widgets and auto-silent go on while the app isn't opened. */
const DAYS_AHEAD = 60;

export function supportsNativeExtras() {
  return Capacitor.getPlatform() === "android";
}

type SyncInput = {
  calc: PrayerCalculator;
  today: Date;
  timeZone: string;
  hour12: boolean;
  locationLabel: string;
  jamaah: JamaahSettings;
  hijriMethod?: HijriMethodKey;
  hijriAdjustment?: number;
  /** The palette's accent, for the widgets' highlights. */
  accent?: string;
  /** Live wallpaper darkness, 0–0.75. */
  wallpaperDim?: number;
};

/** Hands the coming times to the home-screen widget, which picks the next one itself. */
export async function syncWidget({
  calc,
  today,
  timeZone,
  hour12,
  locationLabel,
  jamaah,
  hijriMethod = "ummalqura",
  hijriAdjustment = 0,
  accent = "#e3bd72",
  wallpaperDim = 0,
}: SyncInput) {
  if (!supportsNativeExtras()) return;

  // For the Hijri-date widget: each day's date, already formatted in the app's language.
  // One day more than the times: from Maghrib the widget shows the next day's.
  const hijri: Record<string, { date: string; month: string; year: string; weekday: string }> = {};
  for (let offset = 0; offset <= DAYS_AHEAD; offset += 1) {
    const day = shiftDay(today, offset);
    const parts = getHijriParts(day, hijriMethod, hijriAdjustment);
    hijri[dayKey(day)] = {
      date: String(parts.day),
      month: parts.monthName,
      year: `${parts.year} ${t("AH")}`,
      weekday: formatDay(day, { weekday: "long", day: "numeric", month: "long" }),
    };
  }

  const prayers = [];
  for (let offset = 0; offset < DAYS_AHEAD; offset += 1) {
    const day = shiftDay(today, offset);
    const times = calc(day);
    for (const key of PRAYER_KEYS) {
      if (!isValidTime(times[key])) continue;
      const congregation = key === "sunrise" ? null : getJamaahTime(key, day, times[key], jamaah, timeZone);
      prayers.push({
        key,
        name: prayerLabel(key, day),
        day: dayKey(day),
        time: times[key].getTime(),
        jamaah: congregation ? congregation.getTime() : 0,
      });
    }
  }

  try {
    await OrbitNative.updateWidget({
      data: JSON.stringify({
        location: locationLabel,
        timeZone,
        hour12,
        prayers,
        hijri,
        accent,
        dim: wallpaperDim,
        // Wording for the live wallpaper's countdown, in the app's language.
        labels: {
          hours: t("in {h} h {m} min"),
          minutes: t("in {m} min"),
          next: t("Next prayer"),
          fajrEnds: t("Fajr ends"),
          jamaah: t("Jamāʿah"),
          // Android's live countdown fills %s with the time left.
          countdown: t("in {time}", { time: "%s" }),
        },
      }),
    });
  } catch (error) {
    // The widget is optional.
    logError("widget sync", error);
  }
}

/** Schedules phone-silencing windows for the coming weeks (from the jamāʿah time when set). */
export async function syncAutoSilent({
  calc,
  today,
  timeZone,
  jamaah,
  settings,
}: Omit<SyncInput, "hour12" | "locationLabel"> & { settings: AutoSilentSettings }) {
  if (!supportsNativeExtras()) return;

  try {
    if (!settings.enabled) {
      await OrbitNative.cancelSilent();
      return;
    }

    const windows = [];
    for (let offset = 0; offset < DAYS_AHEAD; offset += 1) {
      const day = shiftDay(today, offset);
      const times = calc(day);
      for (const key of FARD_KEYS) {
        if (!isValidTime(times[key])) continue;
        windows.push(silentWindow(times[key], getJamaahTime(key, day, times[key], jamaah, timeZone), settings.minutes));
      }
    }

    await OrbitNative.scheduleSilent({ windows, mode: settings.mode });
  } catch (error) {
    // Without permission the native side simply does nothing.
    logError("auto-silent sync", error);
  }
}

export async function getSilentAccess() {
  if (!supportsNativeExtras()) return false;
  try {
    return (await OrbitNative.getSilentAccess()).granted;
  } catch {
    return false;
  }
}

export async function openSilentAccessSettings() {
  if (!supportsNativeExtras()) return;
  try {
    await OrbitNative.openSilentAccessSettings();
  } catch {
    // Settings screen unavailable.
  }
}

/**
 * Android's ongoing "next prayer" countdown. Shown when enabled, refreshed on every sync and at each
 * prayer; Android draws the timer, and the notification removes itself at the prayer time.
 */
export async function syncCountdown(next: { title: string; body: string; at: Date } | null) {
  if (Capacitor.getPlatform() !== "android") return;
  try {
    if (next && next.at.getTime() > Date.now()) {
      await OrbitNative.showCountdown({
        title: next.title,
        body: next.body,
        at: next.at.getTime(),
        channelName: t("Next prayer countdown"),
      });
    } else {
      await OrbitNative.hideCountdown();
    }
  } catch (error) {
    logError("countdown", error);
  }
}

/**
 * Android: let the volume keys count (up) and take one back (down) while `onKey` is set. Returns a
 * cleanup that hands the keys back to the volume.
 */
export function countWithVolumeKeys(onKey: (direction: "up" | "down") => void) {
  if (Capacitor.getPlatform() !== "android") return () => {};
  let handle: PluginListenerHandle | null = null;
  let stopped = false;
  void OrbitNative.setVolumeKeys({ enabled: true }).catch(() => {});
  void OrbitNative.addListener("volumeKey", (data) => {
    if (!stopped) onKey(data.direction);
  })
    .then((h) => {
      // Closed before it was there: left behind, it would count every press twice.
      if (stopped) return void h.remove();
      handle = h;
    })
    .catch(() => {});
  return () => {
    stopped = true;
    void OrbitNative.setVolumeKeys({ enabled: false }).catch(() => {});
    void handle?.remove();
  };
}

/** Qibla and its camera view can both be following: the sensor stops with the last one. */
let magneticFollowers = 0;

/**
 * Android: follows how far the magnetic sensor can be trusted, which a web view doesn't tell. Returns a
 * cleanup that stops the sensor.
 */
export function onMagneticState(onChange: (state: MagneticState | null) => void): () => void {
  if (Capacitor.getPlatform() !== "android") return () => {};
  let handle: PluginListenerHandle | null = null;
  let stopped = false;
  void OrbitNative.addListener("magneticState", onChange)
    .then((h) => {
      if (stopped) return void h.remove();
      handle = h;
      magneticFollowers += 1;
      return OrbitNative.watchMagneticField({ enabled: true });
    })
    .catch(() => {});
  return () => {
    stopped = true;
    onChange(null);
    if (!handle) return;
    void handle.remove();
    magneticFollowers -= 1;
    if (magneticFollowers === 0) void OrbitNative.watchMagneticField({ enabled: false }).catch(() => {});
  };
}

/** Android: open the system picker with Orbit's live sky wallpaper. */
export async function openSkyWallpaper() {
  try {
    await OrbitNative.openWallpaperPicker();
  } catch (error) {
    logError("wallpaper", error);
  }
}

/** Android: asks the home screen to add a widget. False when this home screen can't be asked. */
export async function pinWidget(name: WidgetName) {
  try {
    return (await OrbitNative.pinWidget({ name })).asked;
  } catch (error) {
    logError("widget", error);
    return false;
  }
}

/** Android: colours the strips behind the status and navigation bars, where the page doesn't reach them. */
export function setBarColors(top: string, bottom: string) {
  void OrbitNative.setBarColors({ top, bottom }).catch(() => {});
}

/** Phones only: a browser has no settings page of its own for Orbit. */
export function canOpenAppSettings() {
  return Capacitor.isNativePlatform();
}

/** Opens Orbit in the phone's settings, to allow what was refused before. */
export function openAppSettings(screen: SettingsScreen = "app") {
  if (Capacitor.getPlatform() === "ios") {
    // Capacitor hands addresses outside the app to iOS, which opens Settings → Orbit for this one.
    window.location.href = "app-settings:";
    return;
  }
  void OrbitNative.openAppSettings({ screen }).catch((error) => logError("app settings", error));
}
