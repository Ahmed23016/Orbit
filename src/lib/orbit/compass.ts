/**
 * When a phone's compass can't be trusted. iPhones give their own error in degrees, negative while the
 * compass isn't calibrated. The Android app reports the state of the magnetic sensor and the strength of
 * the field around it. A website on Android gets neither, so nothing can be said there.
 */

/** Android's SensorManager.SENSOR_STATUS_*: 0 unreliable, 1 low, 2 medium, 3 high. */
export type MagneticState = { status: number; field: number };

export type CompassProblem = { kind: "calibrate"; degrees: number | null } | { kind: "metal" };

/** Off by more than this and the Qibla line no longer helps. */
const MAX_ERROR = 15;
/** The Earth's own field is between about 22 and 67 µT everywhere; far outside it, a magnet or metal is near. */
const FIELD = { min: 18, max: 80 };

export function compassProblem(degrees: number | null, magnetic: MagneticState | null): CompassProblem | null {
  if (magnetic) {
    if (magnetic.field < FIELD.min || magnetic.field > FIELD.max) return { kind: "metal" };
    return magnetic.status <= 1 ? { kind: "calibrate", degrees: null } : null;
  }
  if (degrees === null) return null;
  if (degrees < 0) return { kind: "calibrate", degrees: null };
  return degrees > MAX_ERROR ? { kind: "calibrate", degrees: Math.round(degrees) } : null;
}
