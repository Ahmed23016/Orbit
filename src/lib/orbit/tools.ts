/**
 * Calculations behind Worship → More: zakāt, eclipses visible from a place, and prayer times
 * during a flight. All pure and on-device.
 */
import { Observer, SearchLocalSolarEclipse, NextLocalSolarEclipse, SearchLunarEclipse, NextLunarEclipse } from "astronomy-engine";

import { distanceKm, qiblaDirection } from "./astronomy";
import { moonPosition, sunPosition } from "./celestial";

/* ---------- Zakāt ---------- */

export const NISAB_GOLD_GRAMS = 85;
export const NISAB_SILVER_GRAMS = 595;

/**
 * Zakāt on wealth: 2.5 % of net zakatable wealth held for a lunar year, if it reaches the niṣāb
 * (85 g of gold or 595 g of silver; many scholars advise the lower, silver, threshold so more of
 * the poor benefit).
 */
export function zakatDue({
  cash,
  gold,
  investments,
  owedToYou,
  debts,
  pricePerGram,
  basis,
}: {
  cash: number;
  gold: number;
  investments: number;
  owedToYou: number;
  debts: number;
  /** Price of one gram of the chosen metal, in the same currency. */
  pricePerGram: number;
  basis: "gold" | "silver";
}) {
  const clean = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);
  const net = Math.max(0, clean(cash) + clean(gold) + clean(investments) + clean(owedToYou) - clean(debts));
  const nisab = clean(pricePerGram) * (basis === "gold" ? NISAB_GOLD_GRAMS : NISAB_SILVER_GRAMS);
  const reaches = nisab > 0 && net >= nisab;
  return { net, nisab, reaches, due: reaches ? Math.round(net * 0.025 * 100) / 100 : 0 };
}

/* ---------- Eclipses ---------- */

export type VisibleEclipse = {
  kind: "solar" | "lunar";
  /** total, annular, partial (solar) / total, partial, penumbral (lunar). */
  type: string;
  begin: Date;
  peak: Date;
  end: Date;
  /** 0–1: how much of the sun (solar) or moon (lunar) is covered at the peak. */
  obscuration: number;
  /** Altitude of the sun or moon at the peak, in degrees. */
  altitude: number;
};

/** Solar and lunar eclipses in the next `years`, keeping only those visible from the place. */
const eclipseCache = new Map<string, VisibleEclipse[]>();

/** Cached per place and day: the search takes ~40 ms on a desktop and far more on a phone. */
export function upcomingEclipses(latitude: number, longitude: number, from = new Date(), years = 3): VisibleEclipse[] {
  const key = `${latitude.toFixed(2)},${longitude.toFixed(2)},${from.toISOString().slice(0, 10)},${years}`;
  const cached = eclipseCache.get(key);
  if (cached) return cached;
  const found = searchEclipses(latitude, longitude, from, years);
  if (eclipseCache.size > 20) eclipseCache.clear();
  eclipseCache.set(key, found);
  return found;
}

function searchEclipses(latitude: number, longitude: number, from: Date, years: number): VisibleEclipse[] {
  const until = from.getTime() + years * 365.25 * 86400000;
  const observer = new Observer(latitude, longitude, 0);
  const found: VisibleEclipse[] = [];

  let solar = SearchLocalSolarEclipse(from, observer);
  for (let i = 0; i < 40 && solar.peak.time.date.getTime() < until; i += 1) {
    if (solar.peak.altitude > 0) {
      found.push({
        kind: "solar",
        type: solar.kind,
        begin: solar.partial_begin.time.date,
        peak: solar.peak.time.date,
        end: solar.partial_end.time.date,
        obscuration: solar.obscuration,
        altitude: solar.peak.altitude,
      });
    }
    solar = NextLocalSolarEclipse(solar.peak.time, observer);
  }

  let lunar = SearchLunarEclipse(from);
  for (let i = 0; i < 20 && lunar.peak.date.getTime() < until; i += 1) {
    const peak = lunar.peak.date;
    const altitude = moonPosition(peak, latitude, longitude).altitude;
    // Penumbral eclipses are barely noticeable and have no prayer: only partial and total ones.
    if (altitude > 0 && lunar.kind !== "penumbral") {
      const half = (lunar.kind === "total" ? lunar.sd_partial : lunar.sd_partial) * 60000;
      found.push({
        kind: "lunar",
        type: lunar.kind,
        begin: new Date(peak.getTime() - half),
        peak,
        end: new Date(peak.getTime() + half),
        obscuration: lunar.obscuration,
        altitude,
      });
    }
    lunar = NextLunarEclipse(lunar.peak);
  }

  return found.sort((a, b) => a.peak.getTime() - b.peak.getTime());
}

/* ---------- Prayer times in flight ---------- */

export type FlightEvent = {
  key: "fajr" | "sunrise" | "dhuhr" | "asr" | "maghrib" | "isha";
  time: Date;
  latitude: number;
  longitude: number;
  /** Bearing to Makkah from that point of the flight, degrees from true north. */
  qibla: number;
};

const rad = Math.PI / 180;

/** A point along the great circle from A to B, `fraction` 0–1 of the way. */
export function greatCirclePoint(lat1: number, lng1: number, lat2: number, lng2: number, fraction: number) {
  const φ1 = lat1 * rad;
  const λ1 = lng1 * rad;
  const φ2 = lat2 * rad;
  const λ2 = lng2 * rad;
  const d =
    2 *
    Math.asin(
      Math.sqrt(Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2)
    );
  if (d === 0) return { latitude: lat1, longitude: lng1 };
  const a = Math.sin((1 - fraction) * d) / Math.sin(d);
  const b = Math.sin(fraction * d) / Math.sin(d);
  const x = a * Math.cos(φ1) * Math.cos(λ1) + b * Math.cos(φ2) * Math.cos(λ2);
  const y = a * Math.cos(φ1) * Math.sin(λ1) + b * Math.cos(φ2) * Math.sin(λ2);
  const z = a * Math.sin(φ1) + b * Math.sin(φ2);
  return { latitude: Math.atan2(z, Math.sqrt(x * x + y * y)) / rad, longitude: Math.atan2(y, x) / rad };
}

/** Sun declination (degrees), accurate to a fraction of a degree. */
function sunDeclination(date: Date) {
  const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000;
  return -23.44 * Math.cos(((360 / 365) * (day + 10)) * rad);
}

/**
 * Prayer moments during a flight, found by following the sun as seen from the plane minute by
 * minute along a great-circle route: Fajr and Isha at the method's twilight angles, sunrise and
 * Maghrib at −0.833°, Dhuhr when the sun peaks, Asr when a shadow reaches its object's length
 * (twice for Ḥanafī) plus the noon shadow.
 */
export function flightPrayers({
  from,
  to,
  depart,
  minutes,
  fajrAngle = 18,
  ishaAngle = 17,
  hanafi = false,
}: {
  from: { latitude: number; longitude: number };
  to: { latitude: number; longitude: number };
  depart: Date;
  minutes: number;
  fajrAngle?: number;
  ishaAngle?: number;
  hanafi?: boolean;
}): { events: FlightEvent[]; distanceKm: number } {
  const steps = Math.max(1, Math.round(minutes));
  const samples = Array.from({ length: steps + 1 }, (_, i) => {
    const point = greatCirclePoint(from.latitude, from.longitude, to.latitude, to.longitude, i / steps);
    const time = new Date(depart.getTime() + i * 60000);
    const altitude = sunPosition(time, point.latitude, point.longitude).altitude;
    const noon = 90 - Math.abs(point.latitude - sunDeclination(time));
    const asrAltitude = Math.atan(1 / ((hanafi ? 2 : 1) + Math.tan((90 - noon) * rad))) / rad;
    return { ...point, time, altitude, asrAltitude };
  });

  const events: FlightEvent[] = [];
  const push = (key: FlightEvent["key"], sample: (typeof samples)[number]) =>
    events.push({ key, time: sample.time, latitude: sample.latitude, longitude: sample.longitude, qibla: qiblaDirection(sample.latitude, sample.longitude) });

  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1];
    const cur = samples[i];
    const rising = cur.altitude > prev.altitude;
    const crossed = (level: number) => (prev.altitude - level) * (cur.altitude - level) <= 0 && prev.altitude !== cur.altitude;
    if (rising && crossed(-fajrAngle)) push("fajr", cur);
    if (rising && crossed(-0.833)) push("sunrise", cur);
    if (!rising && crossed(-0.833)) push("maghrib", cur);
    if (!rising && crossed(-ishaAngle)) push("isha", cur);
    if (!rising && (prev.altitude - prev.asrAltitude) * (cur.altitude - cur.asrAltitude) <= 0 && cur.altitude > 0) push("asr", cur);
    const next = samples[i + 1];
    if (next && cur.altitude > 0 && cur.altitude >= prev.altitude && cur.altitude > next.altitude) push("dhuhr", cur);
  }

  return { events, distanceKm: Math.round(distanceKm(from.latitude, from.longitude, to.latitude, to.longitude)) };
}

/* ---------- Look-up moments ---------- */

export type SkyMoment = { kind: "full" | "crescent" | "moon"; altitude: number; azimuth: number; illumination: number };

/**
 * What's worth stepping outside for right now, if anything: a full moon, a young crescent, or a
 * bright moon well above the horizon. Only after sunset (the sun below −6°).
 */
export function skyMomentNow(now: Date, latitude: number, longitude: number, phaseAngle: number): SkyMoment | null {
  if (sunPosition(now, latitude, longitude).altitude > -6) return null;
  const moon = moonPosition(now, latitude, longitude);
  if (moon.altitude < 3) return null;
  const illumination = (1 - Math.cos(phaseAngle * (Math.PI / 180))) / 2;
  const base = { altitude: moon.altitude, azimuth: moon.azimuth, illumination };
  if (illumination > 0.97) return { kind: "full", ...base };
  if (phaseAngle > 5 && phaseAngle < 40) return { kind: "crescent", ...base };
  if (illumination > 0.4 && moon.altitude > 10) return { kind: "moon", ...base };
  return null;
}

/* ---------- Rasd al-Qibla: the sun in the Qibla direction ---------- */

export const KAABA = { latitude: 21.4225, longitude: 39.8262 };

export type QiblaSunMoment = {
  time: Date;
  /** "facing": the sun stands in the Qibla direction (face the sun; shadows point away from Makkah).
   *  "behind": the sun is opposite the Qibla (shadows point toward Makkah). */
  kind: "facing" | "behind";
  altitude: number;
};

const angleDiff = (a: number, b: number) => ((a - b + 540) % 360) - 180;

/**
 * The moments on `day` when the sun's azimuth lines up with the Qibla bearing, or its opposite,
 * while the sun is high enough to cast a clear shadow (5°–80°). At those minutes any upright
 * object's shadow lies exactly on the Qibla line.
 */
export function qiblaSunMoments(day: Date, latitude: number, longitude: number): QiblaSunMoment[] {
  const qibla = qiblaDirection(latitude, longitude);
  const start = new Date(day);
  start.setHours(0, 0, 0, 0);
  const moments: QiblaSunMoment[] = [];
  let prev: { facing: number; behind: number; altitude: number } | null = null;
  for (let minute = 0; minute <= 24 * 60; minute += 2) {
    const time = new Date(start.getTime() + minute * 60000);
    const sun = sunPosition(time, latitude, longitude);
    const cur = { facing: angleDiff(sun.azimuth, qibla), behind: angleDiff(sun.azimuth, qibla + 180), altitude: sun.altitude };
    if (prev && cur.altitude > 5 && cur.altitude < 80) {
      for (const kind of ["facing", "behind"] as const) {
        // A sign change near zero (not the ±180° wrap) is a crossing.
        if (prev[kind] * cur[kind] <= 0 && Math.abs(prev[kind] - cur[kind]) < 20) {
          const fraction = prev[kind] === cur[kind] ? 0 : prev[kind] / (prev[kind] - cur[kind]);
          moments.push({ time: new Date(time.getTime() - (1 - fraction) * 120000), kind, altitude: cur.altitude });
        }
      }
    }
    prev = cur;
  }
  return moments;
}

/**
 * The next times the sun passes (almost) straight over the Kaʿbah, around 27–28 May and 15–16 July.
 * For a few minutes, every sunlit place's shadows point directly away from Makkah.
 */
export function nextKaabaTransits(from = new Date(), count = 2): Array<{ time: Date; altitude: number }> {
  const found: Array<{ time: Date; altitude: number }> = [];
  const startDay = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  for (let dayIndex = 0; dayIndex < 800 && found.length < count + 1; dayIndex += 1) {
    const dayStart = startDay + dayIndex * 86400000;
    const month = new Date(dayStart).getUTCMonth();
    if (month < 4 || month > 6) continue; // only May–July can put the sun overhead at Makkah
    // Makkah's solar noon is around 09:10–09:30 UTC.
    let best = { time: new Date(dayStart), altitude: -90 };
    for (let minute = 8 * 60 + 50; minute <= 9 * 60 + 50; minute += 1) {
      const time = new Date(dayStart + minute * 60000);
      const altitude = sunPosition(time, KAABA.latitude, KAABA.longitude).altitude;
      if (altitude > best.altitude) best = { time, altitude };
    }
    if (best.altitude < 89.4) continue;
    const last = found[found.length - 1];
    if (last && best.time.getTime() - last.time.getTime() < 5 * 86400000) {
      if (best.altitude > last.altitude) found[found.length - 1] = best; // keep the closest day
    } else {
      found.push(best);
    }
  }
  return found.filter((transit) => transit.time.getTime() > from.getTime() - 15 * 60000).slice(0, count);
}
