/**
 * A mosque's printed timetable, imported from CSV/TSV. On days it covers, its times replace the
 * calculated ones everywhere (list, alerts, widgets, silencing); other days fall back to the
 * calculation.
 *
 * Accepted rows: `date, fajr, sunrise, dhuhr, asr, maghrib, isha` with the date as YYYY-MM-DD,
 * DD/MM/YYYY or DD-MM-YYYY and times as H:MM or HH:MM (24-hour). A header row and blank lines are
 * skipped. Separators: comma, semicolon or tab. If the header names its columns (e.g. "Fajr",
 * "Shuruq"), they may come in any order.
 */
import { zonedTime } from "./jamaah";
import { PRAYER_KEYS, dayKey, type PrayerCalculator, type PrayerKey } from "./schedule";

export type TimetableRow = Partial<Record<PrayerKey, string>>;
export type Timetable = { name: string; enabled: boolean; rows: Record<string, TimetableRow> };

const COLUMN_NAMES: Record<string, PrayerKey> = {
  fajr: "fajr",
  subh: "fajr",
  sunrise: "sunrise",
  shuruq: "sunrise",
  shurooq: "sunrise",
  dhuhr: "dhuhr",
  zuhr: "dhuhr",
  zohr: "dhuhr",
  asr: "asr",
  maghrib: "maghrib",
  isha: "isha",
  ishaa: "isha",
};

function parseDate(value: string): Date | null {
  const text = value.trim();
  let year: number, month: number, day: number;
  let match = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (match) {
    [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) {
    [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    return null;
  }
  const date = new Date(year, month - 1, day, 12);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

function parseTime(value: string): string | null {
  const match = value.trim().match(/^(\d{1,2})[:.h](\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export type ParsedTimetable = { rows: Record<string, TimetableRow>; days: number; first: Date | null; last: Date | null; errors: string[] };

export function parseTimetable(text: string): ParsedTimetable {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim() !== "");
  const rows: Record<string, TimetableRow> = {};
  const errors: string[] = [];
  let columns: PrayerKey[] = [...PRAYER_KEYS];
  let first: Date | null = null;
  let last: Date | null = null;

  lines.forEach((line, index) => {
    const cells = line.split(/[,;\t]/).map((cell) => cell.trim().replace(/^"|"$/g, ""));
    const date = parseDate(cells[0] ?? "");
    if (!date) {
      // A header: learn the column order from it if it names prayers.
      const named = cells.slice(1).map((cell) => COLUMN_NAMES[cell.toLowerCase().replace(/[^a-z]/g, "")]);
      if (index === 0) {
        if (named.every(Boolean) && named.length >= 5) columns = named as PrayerKey[];
      } else {
        errors.push(`Line ${index + 1}: no date`);
      }
      return;
    }
    const row: TimetableRow = {};
    columns.forEach((key, column) => {
      const time = parseTime(cells[column + 1] ?? "");
      if (time) row[key] = time;
    });
    if (Object.keys(row).length < 5) {
      errors.push(`Line ${index + 1}: missing times`);
      return;
    }
    rows[dayKey(date)] = row;
    if (!first || date < first) first = date;
    if (!last || date > last) last = date;
  });

  return { rows, days: Object.keys(rows).length, first, last, errors };
}

/** Uses the timetable's times on the days it covers, the calculation everywhere else. */
export function withTimetable(calc: PrayerCalculator, timetable: Timetable | null, timeZone: string): PrayerCalculator {
  if (!timetable?.enabled || Object.keys(timetable.rows).length === 0) return calc;
  const cache = new Map<string, ReturnType<PrayerCalculator>>();
  return (day) => {
    const key = dayKey(day);
    const row = timetable.rows[key];
    if (!row) return calc(day);
    const cached = cache.get(key);
    if (cached) return cached;
    const base = calc(day);
    const set = { ...base };
    for (const prayer of PRAYER_KEYS) {
      const value = row[prayer];
      const time = value ? zonedTime(day, value, timeZone) : null;
      if (time) set[prayer] = time;
    }
    cache.set(key, set);
    return set;
  };
}
