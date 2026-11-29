/**
 * Calendar export (.ics, RFC 5545): prayer times for the coming days and the Islamic events of the
 * coming year, for Google Calendar, Apple Calendar or Outlook.
 */
import { t } from "@/lib/i18n";
import { getUpcomingEvents } from "./events";
import { FARD_KEYS, dayKey, isValidTime, prayerLabel, shiftDay, type PrayerCalculator } from "./schedule";
import type { HijriMethodKey } from "./types";

const CRLF = "\r\n";

/** Escapes TEXT values (backslash, semicolon, comma, newline). */
export function icsEscape(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds a content line to at most 75 octets (UTF-8), continuing lines with a leading space. */
export function icsFold(line: string) {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (size + bytes > limit) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join(`${CRLF} `);
}

const utcStamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dateValue = (date: Date) =>
  `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;

export function buildCalendar({
  calc,
  from,
  days = 30,
  locationLabel,
  hijriMethod,
  hijriAdjustment,
  includeEvents = true,
  now = new Date(),
}: {
  calc: PrayerCalculator;
  from: Date;
  days?: number;
  locationLabel: string;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  includeEvents?: boolean;
  now?: Date;
}) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Orbit//Prayer times//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(`Orbit · ${locationLabel}`)}`,
  ];
  const stamp = utcStamp(now);

  for (let offset = 0; offset < days; offset += 1) {
    const day = shiftDay(from, offset);
    const times = calc(day);
    for (const key of FARD_KEYS) {
      const start = times[key];
      if (!isValidTime(start)) continue;
      const end = new Date(start.getTime() + 15 * 60000);
      lines.push(
        "BEGIN:VEVENT",
        `UID:orbit-${dayKey(day)}-${key}@orbit.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${utcStamp(start)}`,
        `DTEND:${utcStamp(end)}`,
        `SUMMARY:${icsEscape(prayerLabel(key, day))}`,
        `LOCATION:${icsEscape(locationLabel)}`,
        "TRANSP:TRANSPARENT",
        "END:VEVENT"
      );
    }
  }

  if (includeEvents) {
    for (const event of getUpcomingEvents(from, hijriMethod, hijriAdjustment, 40, 366)) {
      const next = shiftDay(event.date, 1);
      lines.push(
        "BEGIN:VEVENT",
        `UID:orbit-event-${dayKey(event.date)}-${event.name.replace(/[^A-Za-z0-9]+/g, "-")}@orbit.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dateValue(event.date)}`,
        `DTEND;VALUE=DATE:${dateValue(next)}`,
        `SUMMARY:${icsEscape(t(event.name))}`,
        ...(event.note ? [`DESCRIPTION:${icsEscape(t(event.note))}`] : []),
        "TRANSP:TRANSPARENT",
        "END:VEVENT"
      );
    }
  }

  lines.push("END:VCALENDAR");
  return lines.map(icsFold).join(CRLF) + CRLF;
}
