/**
 * A mosque's printed timetable, imported from CSV/TSV. On days it covers, its times replace the
 * calculated ones everywhere (list, alerts, widgets, silencing); other days fall back to the
 * calculation.
 *
 * Accepted rows: `date, fajr, sunrise, dhuhr, asr, maghrib, isha` with the date as YYYY-MM-DD,
 * DD/MM/YYYY or DD-MM-YYYY and times as H:MM or HH:MM, 24-hour or 12-hour. Many mosques print
 * "2:20" for Asr without saying "pm", so afternoon times are told by their order in the day, and a
 * row whose times can't be in order is refused rather than guessed. A header row and blank lines are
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

const text = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

function parseTime(value: string): string | null {
  const match = value.trim().toLowerCase().match(/^(\d{1,2})[:.h](\d{2})\s*([ap])?\.?(?:m\.?)?$/);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59 || (match[3] && (hours > 12 || hours === 0))) return null;
  if (match[3]) hours = (hours % 12) + (match[3] === "p" ? 12 : 0);
  return text(hours * 60 + minutes);
}

/** No time from 13:00 on anywhere: the timetable is written in 12-hour time without "pm". */
const isTwelveHour = (rows: TimetableRow[]) => rows.every((row) => Object.values(row).every((time) => minutesOf(time) < 13 * 60));

/** Isha may be after midnight in summer; it is kept as "24:15", still part of this day. */
const LAST_ISHA = 28 * 60;

/** Puts a row's times in order through the day; null when they can't be. */
function inOrder(row: TimetableRow, twelveHour: boolean): TimetableRow | null {
  const result: TimetableRow = {};
  let previous = -1;
  for (const key of PRAYER_KEYS) {
    const written = row[key];
    if (!written) continue;
    const end = key === "isha" ? LAST_ISHA : 24 * 60;
    const step = twelveHour ? 12 * 60 : 24 * 60;
    let minutes = minutesOf(written);
    while (minutes <= previous && minutes < end) minutes += step;
    if (minutes >= end) return null;
    result[key] = text(minutes);
    previous = minutes;
  }
  return result;
}

/** The covered days, first to last. */
export function timetableDays(rows: Timetable["rows"]): Date[] {
  return Object.keys(rows)
    .map((key) => {
      const [year, month, day] = key.split("-").map(Number);
      return new Date(year, month - 1, day, 12);
    })
    .sort((a, b) => a.getTime() - b.getTime());
}

/** The last day of a timetable that has run out before `today`. */
export function timetableEnded(timetable: Timetable | null, today: Date): Date | null {
  const last = timetable?.enabled ? timetableDays(timetable.rows).at(-1) : undefined;
  return last && last.getTime() < new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() ? last : null;
}

/**
 * Whether a timetable can be for a place: sunrise and Maghrib depend on the place alone, not on the
 * mosque's method, so on most days they must be close to the calculated ones.
 */
export function timetableFits(rows: Timetable["rows"], calc: PrayerCalculator, timeZone: string): boolean {
  const days = timetableDays(rows);
  const step = Math.max(1, Math.floor(days.length / 12));
  const twelveHour = isTwelveHour(Object.values(rows));
  const differences: number[] = [];
  for (let index = 0; index < days.length; index += step) {
    const row = inOrder(rows[dayKey(days[index])], twelveHour);
    for (const key of ["sunrise", "maghrib"] as const) {
      const time = row?.[key] ? zonedTime(days[index], row[key], timeZone) : null;
      const expected = calc(days[index])[key];
      if (time && !Number.isNaN(expected.getTime())) differences.push(Math.abs(time.getTime() - expected.getTime()) / 60000);
    }
  }
  differences.sort((a, b) => a - b);
  // Nothing to compare (the sun doesn't rise or set here): no reason to doubt it.
  return differences.length === 0 || differences[Math.floor(differences.length / 2)] <= 25;
}

export type TimetableProblem = { line: number; problem: "date" | "times" | "order" };
export type ParsedTimetable = { rows: Record<string, TimetableRow>; days: number; first: Date | null; last: Date | null; errors: TimetableProblem[] };

export function parseTimetable(text: string): ParsedTimetable {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim() !== "");
  const rows: Record<string, TimetableRow> = {};
  const errors: TimetableProblem[] = [];
  const read: Array<{ line: number; date: Date; row: TimetableRow }> = [];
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
        errors.push({ line: index + 1, problem: "date" });
      }
      return;
    }
    const row: TimetableRow = {};
    columns.forEach((key, column) => {
      const time = parseTime(cells[column + 1] ?? "");
      if (time) row[key] = time;
    });
    if (Object.keys(row).length < 5) {
      errors.push({ line: index + 1, problem: "times" });
      return;
    }
    read.push({ line: index + 1, date, row });
  });

  const twelveHour = isTwelveHour(read.map(({ row }) => row));
  for (const { line, date, row } of read) {
    const ordered = inOrder(row, twelveHour);
    if (!ordered) {
      errors.push({ line, problem: "order" });
      continue;
    }
    rows[dayKey(date)] = ordered;
    if (!first || date < first) first = date;
    if (!last || date > last) last = date;
  }
  errors.sort((a, b) => a.line - b.line);

  return { rows, days: Object.keys(rows).length, first, last, errors };
}

/** Uses the timetable's times on the days it covers, the calculation everywhere else. */
export function withTimetable(calc: PrayerCalculator, timetable: Timetable | null, timeZone: string): PrayerCalculator {
  if (!timetable?.enabled || Object.keys(timetable.rows).length === 0) return calc;
  const cache = new Map<string, ReturnType<PrayerCalculator>>();
  // Checked again here: timetables imported before 2.5.1 may hold afternoon times as night.
  const twelveHour = isTwelveHour(Object.values(timetable.rows));
  return (day) => {
    const key = dayKey(day);
    const row = timetable.rows[key] ? inOrder(timetable.rows[key], twelveHour) : null;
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
