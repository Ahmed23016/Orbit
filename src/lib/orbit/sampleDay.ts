/**
 * The day in the samples of Settings: an ordinary Tuesday at no place in particular, with the times of late
 * September. Nothing of the person's own is in it.
 */
import { shiftDay, type FardKey } from "./schedule";
import type { PrayerSet } from "./types";

export type PreviewScene = "day" | "night";

export const SAMPLE_ZONE = "UTC";
export const SAMPLE_TODAY = new Date(2026, 8, 29, 12);
export const SAMPLE_PLACE = { latitude: 50, longitude: 0 };

const at = (day: Date, hour: number, minute: number) => new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute));
export const sampleCalc = (day: Date) =>
  ({
    fajr: at(day, 5, 40),
    sunrise: at(day, 7, 15),
    dhuhr: at(day, 13, 25),
    asr: at(day, 16, 35),
    maghrib: at(day, 19, 20),
    isha: at(day, 20, 50),
  }) as PrayerSet;
/** The same day with the later Asr. */
export const sampleLaterAsr = (day: Date) => ({ ...sampleCalc(day), asr: at(day, 17, 25) }) as PrayerSet;

export const SAMPLE_MOMENT: Record<PreviewScene, { now: Date; done: FardKey[] }> = {
  day: { now: at(SAMPLE_TODAY, 13, 50), done: ["fajr"] },
  night: { now: at(SAMPLE_TODAY, 21, 10), done: ["fajr", "dhuhr", "asr", "maghrib"] },
};

/** A week someone might have: made up, and the same for everyone. */
export function sampleWeek(done: FardKey[]): { days: Date[]; marks: FardKey[][] } {
  const all: FardKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  return {
    days: Array.from({ length: 7 }, (_, index) => shiftDay(SAMPLE_TODAY, index - 6)),
    marks: [all, all.slice(1), all, all.slice(0, 3), all, all, done],
  };
}
