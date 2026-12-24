/**
 * What someone sets to match their own mosque or home (jamāʿah times, an imported timetable, minute
 * corrections, elevation) is only right there. Each remembers the place it was made for; elsewhere
 * Orbit calculates, and brings it back on return. Pure, so it can be tested.
 */
import { distanceKm } from "./astronomy";
import { DEFAULT_SETTINGS, mergeSettings, type AppSettings, type SettingsPatch } from "./settings";
import { timetableFits } from "./timetable";
import type { PrayerCalculator } from "./schedule";
import type { LocationPreset } from "./types";

/** The same distance at which Orbit asks whether you moved. */
const SAME_PLACE_KM = 50;

export const TUNINGS = ["timetable", "jamaah", "timeOffsets", "elevation"] as const;
export type TuningKey = (typeof TUNINGS)[number];

type Point = Pick<LocationPreset, "latitude" | "longitude">;
const near = (a: Point, b: Point) => distanceKm(a.latitude, a.longitude, b.latitude, b.longitude) <= SAME_PLACE_KM;

export function isTuned(settings: AppSettings, key: TuningKey) {
  if (key === "timetable") return settings.timetable !== null;
  if (key === "jamaah") return settings.jamaah.enabled || settings.jamaah.mosqueName !== "";
  if (key === "timeOffsets") return Object.values(settings.timeOffsets).some((minutes) => minutes !== 0);
  return settings.elevation > 0;
}

/** Set, but for another place. (`null`: for a place Orbit doesn't know, only that it isn't here.) */
export function isElsewhere(settings: AppSettings, key: TuningKey, here: Point) {
  const place = settings.madeFor[key];
  return isTuned(settings, key) && place !== undefined && (place === null || !near(place, here));
}

export const elsewhere = (settings: AppSettings, here: Point) => TUNINGS.filter((key) => isElsewhere(settings, key, here));

export const untuned = (key: TuningKey): SettingsPatch =>
  key === "timetable" ? { timetable: null } : { [key]: DEFAULT_SETTINGS[key] };

/** The settings as they count at this place. */
export function settingsHere(settings: AppSettings, here: Point): AppSettings {
  return elsewhere(settings, here).reduce((result, key) => mergeSettings(result, untuned(key)), settings);
}

/** Adds to a change the place it is made for. Something set for elsewhere starts afresh here. */
export function madeHere(settings: AppSettings, patch: SettingsPatch, here: LocationPreset): SettingsPatch {
  let result = patch;
  for (const key of TUNINGS) {
    if (patch[key] === undefined || (patch.madeFor && key in patch.madeFor)) continue;
    const away = isElsewhere(settings, key, here);
    if (isTuned(settings, key) && settings.madeFor[key] && !away) continue;
    // Switching the timetable on or off isn't making it for another place.
    if (key === "timetable" && patch.timetable && patch.timetable.rows === settings.timetable?.rows) continue;
    if (away && key !== "timetable") {
      result = { ...result, [key]: mergeSettings(mergeSettings(settings, untuned(key)), { [key]: patch[key] })[key] };
    }
    result = { ...result, madeFor: { ...result.madeFor, [key]: here } };
  }
  return result;
}

/**
 * Settings from before places were remembered. A timetable tells by its sunrise and Maghrib whether
 * it can be for here; the rest belongs to home, or to the place in use when none is set.
 */
export function adoptPlaces(
  settings: AppSettings,
  here: LocationPreset,
  calcFor: (place: LocationPreset) => PrayerCalculator
): SettingsPatch | null {
  const madeFor: AppSettings["madeFor"] = {};
  const known = [here, settings.travel.home, ...settings.savedPlaces.map((place) => place.location), ...settings.recentLocations];
  for (const key of TUNINGS) {
    if (!isTuned(settings, key) || settings.madeFor[key] !== undefined) continue;
    madeFor[key] =
      key === "timetable"
        ? (known.find((place) => place && timetableFits(settings.timetable!.rows, calcFor(place), place.timeZone)) ?? null)
        : (settings.travel.home ?? here);
  }
  return Object.keys(madeFor).length ? { madeFor } : null;
}
