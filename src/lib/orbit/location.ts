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
export async function reverseGeocode(latitude: number, longitude: number) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS);

  try {
    const params = new URLSearchParams({
      lat: String(latitude),
      lon: String(longitude),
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
