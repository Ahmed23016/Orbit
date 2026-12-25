import { CalculationMethod, type CalculationParameters } from "adhan";

import type { PrayerAdjustmentSettings } from "./settings";
import type { LocationPreset, MethodKey, PresetKey } from "./types";

const NOT_CHECKED = "From published tables of methods, not compared with an official timetable. Check it with your mosque.";

/** A method the adhan library doesn't have: its angles, and the minutes its timetable adds. */
function byAngles(fajrAngle: number, ishaAngle: number, minutes: Partial<CalculationParameters["methodAdjustments"]> = {}) {
  const params = CalculationMethod.Other();
  params.fajrAngle = fajrAngle;
  params.ishaAngle = ishaAngle;
  params.methodAdjustments = { ...params.methodAdjustments, ...minutes };
  return params;
}

type Method = {
  label: string;
  build: () => CalculationParameters;
  /** What to know before choosing it, and how far it was checked. */
  note?: string;
};

/**
 * Where the added ones come from is in docs/CALCULATION-METHODS.md. "Checked" means compared with the
 * times the country's own authority publishes; a test keeps those comparisons.
 */
export const calculationMethods: Record<MethodKey, Method> = {
  mwl: { label: "Muslim World League", build: () => CalculationMethod.MuslimWorldLeague() },
  egyptian: { label: "Egyptian", build: () => CalculationMethod.Egyptian() },
  karachi: { label: "Karachi", build: () => CalculationMethod.Karachi() },
  umm: {
    label: "Umm al-Qura",
    build: () => CalculationMethod.UmmAlQura(),
    note: "Isha is 90 minutes after Maghrib, and 120 minutes in Ramadan.",
  },
  dubai: { label: "Dubai", build: () => CalculationMethod.Dubai() },
  qatar: { label: "Qatar", build: () => CalculationMethod.Qatar() },
  singapore: { label: "Singapore", build: () => CalculationMethod.Singapore() },
  turkey: { label: "Turkey", build: () => CalculationMethod.Turkey() },
  tehran: { label: "Tehran", build: () => CalculationMethod.Tehran() },
  moonsighting: {
    label: "Moonsighting Committee",
    build: () => CalculationMethod.MoonsightingCommittee(),
  },
  jakim: {
    label: "Malaysia (JAKIM)",
    build: () => byAngles(18, 18, { fajr: 2, sunrise: -1, dhuhr: 2, asr: 2, maghrib: 2, isha: 1 }),
    note: "Compared with the official Malaysian times for 2026: at most 2 minutes apart, in Kelantan 5 minutes at Isha.",
  },
  kuwait: { label: "Kuwait", build: () => byAngles(18, 17.5), note: NOT_CHECKED },
  morocco: {
    label: "Morocco",
    build: () => byAngles(19, 17, { sunrise: -3, dhuhr: 5, maghrib: 5 }),
    note: "Compared with the times of the Moroccan ministry for December 2026: at most 1 minute apart.",
  },
  algeria: { label: "Algeria", build: () => byAngles(18, 17), note: NOT_CHECKED },
  tunisia: {
    label: "Tunisia",
    build: () => byAngles(18, 18, { fajr: -1, dhuhr: 7, maghrib: 3, isha: 1 }),
    note: "Compared with the official Tunisian times on 12 days in 2026: at most 2 minutes apart.",
  },
  france12: {
    label: "France (12°)",
    build: () => byAngles(12, 12),
    note: "Mosques in France use 12°, 15° or 18°, which can differ by more than half an hour at Fajr. Follow your own mosque.",
  },
  isna: {
    label: "ISNA (15°)",
    build: () => byAngles(15, 15),
    note: "Many mosques in North America use 15°; others use 18° or the Moonsighting Committee. Follow your own mosque.",
  },
};

export const isMethod = (key: unknown): key is MethodKey => typeof key === "string" && Object.hasOwn(calculationMethods, key);

export const locationPresets: Record<PresetKey, LocationPreset> = {
  amsterdam: {
    label: "Amsterdam",
    latitude: 52.3676,
    longitude: 4.9041,
    timeZone: "Europe/Amsterdam",
  },
  london: {
    label: "London",
    latitude: 51.5072,
    longitude: -0.1276,
    timeZone: "Europe/London",
  },
  makkah: {
    label: "Makkah",
    latitude: 21.3891,
    longitude: 39.8579,
    timeZone: "Asia/Riyadh",
  },
  istanbul: {
    label: "Istanbul",
    latitude: 41.0082,
    longitude: 28.9784,
    timeZone: "Europe/Istanbul",
  },
  newyork: {
    label: "New York",
    latitude: 40.7128,
    longitude: -74.006,
    timeZone: "America/New_York",
  },
  jakarta: {
    label: "Jakarta",
    latitude: -6.2088,
    longitude: 106.8456,
    timeZone: "Asia/Jakarta",
  },
};

/** Umm al-Qura's Isha in Ramadan, in minutes after Maghrib. */
export const UMM_RAMADAN_ISHA = 120;

export function buildCalculationParameters(
  method: MethodKey,
  adjustments?: PrayerAdjustmentSettings
) {
  const params = calculationMethods[method].build();

  if (adjustments?.enabled) {
    params.fajrAngle = adjustments.fajrAngle;

    if (adjustments.useIshaInterval) {
      params.ishaInterval = Math.max(0, Math.round(adjustments.ishaInterval));
      params.ishaAngle = 0;
    } else {
      params.ishaAngle = adjustments.ishaAngle;
      params.ishaInterval = 0;
    }

    if (adjustments.useMaghribAngle) {
      params.maghribAngle = adjustments.maghribAngle;
    } else {
      delete (params as { maghribAngle?: number }).maghribAngle;
    }
  }

  return params;
}

export function getMethodDefaults(method: MethodKey) {
  const params = calculationMethods[method].build();

  return {
    fajrAngle: params.fajrAngle,
    ishaAngle: params.ishaAngle,
    maghribAngle: params.maghribAngle ?? null,
    ishaInterval: params.ishaInterval,
  };
}

export function getMethodDetails(
  method: MethodKey,
  adjustments?: PrayerAdjustmentSettings
) {
  const params = buildCalculationParameters(method, adjustments);

  return {
    fajrAngle: params.fajrAngle,
    ishaAngle: params.ishaAngle,
    maghribAngle: params.maghribAngle ?? null,
    ishaInterval: params.ishaInterval,
  };
}

/**
 * A sensible default calculation method for a place, from its IANA time zone. Used to suggest a
 * method on first launch; the user can always pick another.
 */
export function recommendMethod(timeZone: string): MethodKey {
  const zone = timeZone || "";
  const city = zone.split("/").pop() ?? "";
  if (["Riyadh", "Aden", "Kuwait", "Bahrain"].includes(city)) return "umm";
  if (["Dubai", "Muscat"].includes(city)) return "dubai";
  if (city === "Qatar") return "qatar";
  if (city === "Istanbul") return "turkey";
  if (city === "Tehran") return "tehran";
  if (["Karachi", "Kolkata", "Calcutta", "Dhaka", "Kabul", "Colombo", "Kathmandu"].includes(city)) return "karachi";
  if (["Kuala_Lumpur", "Kuching"].includes(city)) return "jakim";
  if (["Casablanca", "El_Aaiun"].includes(city)) return "morocco";
  if (city === "Algiers") return "algeria";
  if (city === "Tunis") return "tunisia";
  if (["Singapore", "Jakarta", "Makassar", "Jayapura", "Pontianak", "Brunei"].includes(city)) {
    return "singapore";
  }
  if (["Cairo", "Amman", "Beirut", "Damascus", "Baghdad", "Khartoum", "Tripoli"].includes(city)) {
    return "egyptian";
  }
  if (zone.startsWith("America/") || zone.startsWith("Canada/") || zone.startsWith("US/")) return "moonsighting";
  if (["Europe/London", "Europe/Dublin"].includes(zone)) return "moonsighting";
  return "mwl";
}
