/**
 * Whether the chosen place is where the phone is. The Qibla depends on it: with Amsterdam still set
 * it is 26° off in Istanbul. Pure, so it can be tested.
 */
import { distanceKm, qiblaDirection } from "./astronomy";
import { shortestAngleDelta } from "./math";

export type Point = { latitude: number; longitude: number };

/** From here the times are noticeably for somewhere else. */
export const FAR_KM = 50;
/** A smaller difference than this can't be told from the phone's own compass error. */
const DIFFERENT_DEGREES = 2;

/** How far the phone is from the chosen place, and how much the Qibla differs between the two. */
export function comparePlaces(here: Point, place: Point) {
  const degrees = Math.abs(
    shortestAngleDelta(qiblaDirection(here.latitude, here.longitude), qiblaDirection(place.latitude, place.longitude)),
  );
  return { km: distanceKm(here.latitude, here.longitude, place.latitude, place.longitude), degrees };
}

export type QiblaPlace =
  /** The direction is right for where the phone is. */
  | { kind: "here" }
  /** The phone is somewhere the Qibla is different. */
  | { kind: "away"; km: number; degrees: number }
  /** Where the phone is isn't known, but it keeps another time than the chosen place. */
  | { kind: "zone" }
  /** Where the phone is isn't known. */
  | { kind: "unsure" };

export function qiblaPlace(here: Point | null, place: Point, otherZone: boolean): QiblaPlace {
  if (!here) return { kind: otherZone ? "zone" : "unsure" };
  const { km, degrees } = comparePlaces(here, place);
  return degrees >= DIFFERENT_DEGREES ? { kind: "away", km, degrees } : { kind: "here" };
}
