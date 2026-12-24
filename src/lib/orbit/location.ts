import { Capacitor } from "@capacitor/core";
import {
  Geolocation,
  type PermissionStatus,
  type PositionOptions,
} from "@capacitor/geolocation";
import { t } from "@/lib/i18n";

const timeZoneCache = new Map<string, string>();

const GEOCODE_TIMEOUT_MS = 3500;
const DEFAULT_GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 8000,
  maximumAge: 300000,
  minimumUpdateInterval: 5000,
  enableLocationFallback: true,
};

export type AppLocationPosition = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
};

export function getDeviceTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function hasGrantedLocationPermission(status: PermissionStatus) {
  return status.location === "granted" || status.coarseLocation === "granted";
}

async function getNativeCurrentPosition(
  options: PositionOptions = {}
): Promise<AppLocationPosition> {
  let permissionStatus = await Geolocation.checkPermissions();

  if (!hasGrantedLocationPermission(permissionStatus)) {
    permissionStatus = await Geolocation.requestPermissions();
  }

  if (!hasGrantedLocationPermission(permissionStatus)) {
    const deniedError = new Error("Location permission request was denied.");
    (deniedError as Error & { code?: string }).code = "OS-PLUG-GLOC-0003";
    throw deniedError;
  }

  const position = await Geolocation.getCurrentPosition({
    ...DEFAULT_GEOLOCATION_OPTIONS,
    ...options,
  });

  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy ?? null,
    timestamp: position.timestamp,
  };
}

async function getBrowserCurrentPosition(
  options: PositionOptions = {}
): Promise<AppLocationPosition> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error("Geolocation is not available.");
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy ?? null,
          timestamp: position.timestamp,
        });
      },
      reject,
      {
        ...DEFAULT_GEOLOCATION_OPTIONS,
        ...options,
      }
    );
  });
}

export function isNativeLocationPlatform() {
  return Capacitor.isNativePlatform();
}

export async function getCurrentPosition(
  options: PositionOptions = {}
): Promise<AppLocationPosition> {
  if (isNativeLocationPlatform()) {
    return getNativeCurrentPosition(options);
  }

  return getBrowserCurrentPosition(options);
}

/**
 * The current position only if location access was already granted; never shows a permission
 * prompt. Coarse and allowed to be a little stale, as it is only used to notice travel.
 */
export async function getPositionIfAllowed(): Promise<AppLocationPosition | null> {
  const options: PositionOptions = { enableHighAccuracy: false, maximumAge: 30 * 60000, timeout: 15000 };
  try {
    if (isNativeLocationPlatform()) {
      if (!hasGrantedLocationPermission(await Geolocation.checkPermissions())) return null;
      const position = await Geolocation.getCurrentPosition(options);
      return {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy ?? null,
        timestamp: position.timestamp,
      };
    }
    const status = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
    if (status?.state !== "granted") return null;
    return await getBrowserCurrentPosition(options);
  } catch {
    return null;
  }
}

export function getLocationErrorMessage(error: unknown) {
  const locationError = error as Error & { code?: number | string; message?: string };

  if (locationError.code === 1 || locationError.code === "OS-PLUG-GLOC-0003") {
    return t("Location permission was denied.");
  }

  if (locationError.code === 2 || locationError.code === "OS-PLUG-GLOC-0002") {
    return t("Location is unavailable right now.");
  }

  if (locationError.code === 3) {
    return t("Location request timed out. Try again in a moment.");
  }

  if (
    locationError.code === "OS-PLUG-GLOC-0007" ||
    locationError.code === "OS-PLUG-GLOC-0009"
  ) {
    return t("Location services are turned off on this device.");
  }

  return t("Could not get your current location.");
}

/**
 * The IANA time zone at a point, worked out on the phone from a bundled boundary map (no network,
 * so it works offline and the coordinates stay private). Loaded on first use.
 */
export async function resolveTimeZone(latitude: number, longitude: number) {
  const cacheKey = `${latitude.toFixed(4)}:${longitude.toFixed(4)}`;
  const cached = timeZoneCache.get(cacheKey);
  if (cached) return cached;

  const module = await import("@photostructure/tz-lookup");
  const lookup = (module as unknown as { default?: (lat: number, lng: number) => string }).default ??
    (module as unknown as (lat: number, lng: number) => string);
  const timeZone = lookup(latitude, longitude);
  if (!timeZone) throw new Error("No time zone for these coordinates");
  timeZoneCache.set(cacheKey, timeZone);
  return timeZone;
}

type ReverseGeocodePayload = {
  name?: string;
  address?: Record<string, string | undefined>;
};

/** Best-effort place name (city, town, …) for coordinates. */
const placeNameCache = new Map<string, string>();

/** Best-effort place name; cached per ~1 km cell so repeated lookups never hit the network. */
export async function reverseGeocode(latitude: number, longitude: number) {
  const cellKey = `${latitude.toFixed(2)}:${longitude.toFixed(2)}`;
  const known = placeNameCache.get(cellKey);
  if (known) return known;
  const name = await reverseGeocodeOnline(latitude, longitude);
  placeNameCache.set(cellKey, name);
  return name;
}

/** Only a position rounded to about 1 km leaves the phone; a town's name needs no more. */
async function reverseGeocodeOnline(latitude: number, longitude: number) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS);

  try {
    const params = new URLSearchParams({
      lat: latitude.toFixed(2),
      lon: longitude.toFixed(2),
      format: "jsonv2",
      zoom: "10",
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error("Reverse geocoding failed");
    }

    const payload = (await response.json()) as ReverseGeocodePayload;
    const address = payload.address ?? {};
    const name =
      address.city ??
      address.town ??
      address.village ??
      address.municipality ??
      address.county ??
      payload.name;

    if (!name) {
      throw new Error("No place name returned");
    }

    return name;
  } finally {
    window.clearTimeout(timeoutId);
  }
}


/* ---------- Offline city list ---------- */

export type KnownCity = { name: string; country: string; latitude: number; longitude: number };

/**
 * Major cities matched while typing, with no network request. OpenStreetMap's search service
 * forbids search-as-you-type, so online search only runs when the user submits.
 */
export const KNOWN_CITIES: KnownCity[] = [
  { name: "Makkah", country: "Saudi Arabia", latitude: 21.4225, longitude: 39.8262 },
  { name: "Madinah", country: "Saudi Arabia", latitude: 24.4672, longitude: 39.6111 },
  { name: "Riyadh", country: "Saudi Arabia", latitude: 24.7136, longitude: 46.6753 },
  { name: "Jeddah", country: "Saudi Arabia", latitude: 21.4858, longitude: 39.1925 },
  { name: "Dubai", country: "United Arab Emirates", latitude: 25.2048, longitude: 55.2708 },
  { name: "Abu Dhabi", country: "United Arab Emirates", latitude: 24.4539, longitude: 54.3773 },
  { name: "Doha", country: "Qatar", latitude: 25.2854, longitude: 51.531 },
  { name: "Kuwait City", country: "Kuwait", latitude: 29.3759, longitude: 47.9774 },
  { name: "Manama", country: "Bahrain", latitude: 26.2285, longitude: 50.586 },
  { name: "Muscat", country: "Oman", latitude: 23.588, longitude: 58.3829 },
  { name: "Amman", country: "Jordan", latitude: 31.9454, longitude: 35.9284 },
  { name: "Jerusalem", country: "Palestine", latitude: 31.7683, longitude: 35.2137 },
  { name: "Cairo", country: "Egypt", latitude: 30.0444, longitude: 31.2357 },
  { name: "Alexandria", country: "Egypt", latitude: 31.2001, longitude: 29.9187 },
  { name: "Casablanca", country: "Morocco", latitude: 33.5731, longitude: -7.5898 },
  { name: "Rabat", country: "Morocco", latitude: 34.0209, longitude: -6.8416 },
  { name: "Algiers", country: "Algeria", latitude: 36.7538, longitude: 3.0588 },
  { name: "Tunis", country: "Tunisia", latitude: 36.8065, longitude: 10.1815 },
  { name: "Khartoum", country: "Sudan", latitude: 15.5007, longitude: 32.5599 },
  { name: "Baghdad", country: "Iraq", latitude: 33.3152, longitude: 44.3661 },
  { name: "Damascus", country: "Syria", latitude: 33.5138, longitude: 36.2765 },
  { name: "Beirut", country: "Lebanon", latitude: 33.8938, longitude: 35.5018 },
  { name: "Istanbul", country: "Türkiye", latitude: 41.0082, longitude: 28.9784 },
  { name: "Ankara", country: "Türkiye", latitude: 39.9334, longitude: 32.8597 },
  { name: "Tehran", country: "Iran", latitude: 35.6892, longitude: 51.389 },
  { name: "Karachi", country: "Pakistan", latitude: 24.8607, longitude: 67.0011 },
  { name: "Lahore", country: "Pakistan", latitude: 31.5204, longitude: 74.3587 },
  { name: "Islamabad", country: "Pakistan", latitude: 33.6844, longitude: 73.0479 },
  { name: "Delhi", country: "India", latitude: 28.6139, longitude: 77.209 },
  { name: "Mumbai", country: "India", latitude: 19.076, longitude: 72.8777 },
  { name: "Hyderabad", country: "India", latitude: 17.385, longitude: 78.4867 },
  { name: "Dhaka", country: "Bangladesh", latitude: 23.8103, longitude: 90.4125 },
  { name: "Kabul", country: "Afghanistan", latitude: 34.5553, longitude: 69.2075 },
  { name: "Jakarta", country: "Indonesia", latitude: -6.2088, longitude: 106.8456 },
  { name: "Kuala Lumpur", country: "Malaysia", latitude: 3.139, longitude: 101.6869 },
  { name: "Singapore", country: "Singapore", latitude: 1.3521, longitude: 103.8198 },
  { name: "Lagos", country: "Nigeria", latitude: 6.5244, longitude: 3.3792 },
  { name: "Kano", country: "Nigeria", latitude: 12.0022, longitude: 8.592 },
  { name: "Dakar", country: "Senegal", latitude: 14.7167, longitude: -17.4677 },
  { name: "Nairobi", country: "Kenya", latitude: -1.2921, longitude: 36.8219 },
  { name: "Mogadishu", country: "Somalia", latitude: 2.0469, longitude: 45.3182 },
  { name: "Johannesburg", country: "South Africa", latitude: -26.2041, longitude: 28.0473 },
  { name: "Cape Town", country: "South Africa", latitude: -33.9249, longitude: 18.4241 },
  { name: "London", country: "United Kingdom", latitude: 51.5072, longitude: -0.1276 },
  { name: "Birmingham", country: "United Kingdom", latitude: 52.4862, longitude: -1.8904 },
  { name: "Manchester", country: "United Kingdom", latitude: 53.4808, longitude: -2.2426 },
  { name: "Paris", country: "France", latitude: 48.8566, longitude: 2.3522 },
  { name: "Marseille", country: "France", latitude: 43.2965, longitude: 5.3698 },
  { name: "Brussels", country: "Belgium", latitude: 50.8503, longitude: 4.3517 },
  { name: "Amsterdam", country: "Netherlands", latitude: 52.3676, longitude: 4.9041 },
  { name: "Rotterdam", country: "Netherlands", latitude: 51.9244, longitude: 4.4777 },
  { name: "The Hague", country: "Netherlands", latitude: 52.0705, longitude: 4.3007 },
  { name: "Utrecht", country: "Netherlands", latitude: 52.0907, longitude: 5.1214 },
  { name: "Berlin", country: "Germany", latitude: 52.52, longitude: 13.405 },
  { name: "Cologne", country: "Germany", latitude: 50.9375, longitude: 6.9603 },
  { name: "Frankfurt", country: "Germany", latitude: 50.1109, longitude: 8.6821 },
  { name: "Vienna", country: "Austria", latitude: 48.2082, longitude: 16.3738 },
  { name: "Stockholm", country: "Sweden", latitude: 59.3293, longitude: 18.0686 },
  { name: "Oslo", country: "Norway", latitude: 59.9139, longitude: 10.7522 },
  { name: "Copenhagen", country: "Denmark", latitude: 55.6761, longitude: 12.5683 },
  { name: "Madrid", country: "Spain", latitude: 40.4168, longitude: -3.7038 },
  { name: "Rome", country: "Italy", latitude: 41.9028, longitude: 12.4964 },
  { name: "Sarajevo", country: "Bosnia and Herzegovina", latitude: 43.8563, longitude: 18.4131 },
  { name: "Moscow", country: "Russia", latitude: 55.7558, longitude: 37.6173 },
  { name: "New York", country: "United States", latitude: 40.7128, longitude: -74.006 },
  { name: "Chicago", country: "United States", latitude: 41.8781, longitude: -87.6298 },
  { name: "Houston", country: "United States", latitude: 29.7604, longitude: -95.3698 },
  { name: "Los Angeles", country: "United States", latitude: 34.0522, longitude: -118.2437 },
  { name: "Dearborn", country: "United States", latitude: 42.3223, longitude: -83.1763 },
  { name: "Toronto", country: "Canada", latitude: 43.6532, longitude: -79.3832 },
  { name: "Montreal", country: "Canada", latitude: 45.5017, longitude: -73.5673 },
  { name: "Sydney", country: "Australia", latitude: -33.8688, longitude: 151.2093 },
  { name: "Melbourne", country: "Australia", latitude: -37.8136, longitude: 144.9631 },
  { name: "Auckland", country: "New Zealand", latitude: -36.8485, longitude: 174.7633 },
];

/** Offline matches for a query: names that start with it first, then names containing it. */
export function matchKnownCities(query: string, limit = 6): KnownCity[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const starts = KNOWN_CITIES.filter((city) => city.name.toLowerCase().startsWith(q));
  const contains = KNOWN_CITIES.filter(
    (city) => !city.name.toLowerCase().startsWith(q) && `${city.name} ${city.country}`.toLowerCase().includes(q)
  );
  return [...starts, ...contains].slice(0, limit);
}


/* ---------- Cloud cover (for "look up" moments) ---------- */

const cloudCache = new Map<string, { at: number; cover: number }>();

/**
 * Current cloud cover (0–100 %) from Open-Meteo (free, no account). The position is rounded to
 * 0.1° (about 10 km) before it leaves the phone; results are cached for an hour.
 */
export async function getCloudCover(latitude: number, longitude: number): Promise<number | null> {
  const lat = latitude.toFixed(1);
  const lng = longitude.toFixed(1);
  const key = `${lat}:${lng}`;
  const cached = cloudCache.get(key);
  if (cached && Date.now() - cached.at < 3600000) return cached.cover;
  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=cloud_cover`);
    if (!response.ok) return null;
    const payload = (await response.json()) as { current?: { cloud_cover?: number } };
    const cover = payload.current?.cloud_cover;
    if (typeof cover !== "number") return null;
    cloudCache.set(key, { at: Date.now(), cover });
    return cover;
  } catch {
    return null;
  }
}
