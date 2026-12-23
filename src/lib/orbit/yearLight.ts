/**
 * How long the day is, right through a year: the drawing at the top of the Calendar. Worked out from
 * the latitude alone, so it is quick, smooth, and also right where the sun doesn't rise or set.
 */
const RAD = Math.PI / 180;

/** The sun's height when its upper edge touches the horizon, and when the night is fully dark. */
const SUNSET = -0.833;
const DARK = -18;

export const daysInYear = (year: number) => Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000);

/** Days since 1 January (0 is 1 January), for a local calendar day. */
export const dayOfYear = (day: Date) =>
  Math.round((Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) - Date.UTC(day.getFullYear(), 0, 1)) / 86400000);

/** Hours from solar noon until the sun is at `altitude`: 0 when it never gets that high, 12 when it stays above. */
function hoursAbove(altitude: number, latitude: number, dayIndex: number) {
  const declination = -23.44 * Math.cos(((dayIndex + 10) / 365.25) * 2 * Math.PI) * RAD;
  const lat = Math.max(-89.9, Math.min(89.9, latitude)) * RAD;
  const cosine =
    (Math.sin(altitude * RAD) - Math.sin(lat) * Math.sin(declination)) / (Math.cos(lat) * Math.cos(declination));
  return (Math.acos(Math.max(-1, Math.min(1, cosine))) / Math.PI) * 12;
}

export type YearLight = Array<{
  /** Days since 1 January. */
  day: number;
  /** Hours between solar noon and sunset. */
  sun: number;
  /** Hours between solar noon and full darkness. */
  twilight: number;
}>;

export function getYearLight(year: number, latitude: number, step = 5): YearLight {
  const total = daysInYear(year);
  const days: number[] = [];
  for (let day = 0; day < total; day += step) days.push(day);
  days.push(total);
  return days.map((day) => ({ day, sun: hoursAbove(SUNSET, latitude, day), twilight: hoursAbove(DARK, latitude, day) }));
}
