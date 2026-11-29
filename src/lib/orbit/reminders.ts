/**
 * Personal day reminders, scheduled alongside prayer alerts: sunnah fasts (the evening before),
 * Hijri birthdays/anniversaries (that morning), the zakāt year (ḥawl) and eclipses.
 * Pure: given a day, returns what to remind about.
 */
import { t } from "@/lib/i18n";
import { shiftDay, type PrayerCalculator } from "./schedule";
import { getHijriParts, type HijriParts } from "./time";
import type { HijriMethodKey } from "./types";

export type HijriDate = { id: string; name: string; month: number; day: number };
export type DayReminder = { key: string; title: string; body: string; at: Date };

/** Why tomorrow is a recommended (sunnah) fast, or null. Ramadan and Eid days are excluded. */
export function sunnahFastReason(tomorrow: Date, hijri: HijriParts): string | null {
  if (hijri.month === 9) return null; // Ramadan is obligatory, not a reminder.
  if (hijri.month === 10 && hijri.day === 1) return null; // Eid al-Fitr: fasting is forbidden.
  if (hijri.month === 12 && hijri.day >= 10 && hijri.day <= 13) return null; // Eid al-Adha, tashrīq.
  if (hijri.month === 12 && hijri.day === 9) return t("The Day of Arafah");
  if (hijri.month === 1 && (hijri.day === 9 || hijri.day === 10)) return t("ʿĀshūrāʾ (the 9th and 10th of Muḥarram)");
  if (hijri.day >= 13 && hijri.day <= 15) return t("A white day (13th–15th)");
  const weekday = tomorrow.getDay();
  if (weekday === 1) return t("Monday");
  if (weekday === 4) return t("Thursday");
  return null;
}

/** The next Gregorian date (local noon) on which a Hijri month/day falls, from `from` on. */
export function nextHijriOccurrence(
  month: number,
  day: number,
  from: Date,
  hijriMethod: HijriMethodKey,
  hijriAdjustment: number,
  maxDays = 400
): Date | null {
  for (let offset = 0; offset <= maxDays; offset += 1) {
    const date = shiftDay(from, offset);
    const hijri = getHijriParts(date, hijriMethod, hijriAdjustment);
    if (hijri.month !== month) continue;
    if (hijri.day === day) return date;
    // A 30th that doesn't exist this year falls on the month's last day (the 29th).
    if (day === 30 && hijri.day === 29 && getHijriParts(shiftDay(date, 1), hijriMethod, hijriAdjustment).month !== month) {
      return date;
    }
  }
  return null;
}

export function buildDayReminders({
  calc,
  hijriMethod,
  hijriAdjustment,
  fasting,
  hijriDates,
  hawl,
  eclipseDays,
}: {
  calc: PrayerCalculator;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  fasting: boolean;
  hijriDates: HijriDate[];
  hawl: { month: number; day: number } | null;
  /** Local day keys (Y-M-D) with a visible eclipse, mapped to a one-line description. */
  eclipseDays?: Map<string, string>;
}) {
  return (day: Date): DayReminder[] => {
    const out: DayReminder[] = [];
    const times = calc(day);
    const hijri = getHijriParts(day, hijriMethod, hijriAdjustment);
    const tomorrow = shiftDay(day, 1);
    const hijriTomorrow = getHijriParts(tomorrow, hijriMethod, hijriAdjustment);
    const morning = new Date(times.sunrise.getTime() + 90 * 60000);
    const evening = new Date(times.isha.getTime() + 30 * 60000);

    if (fasting) {
      const reason = sunnahFastReason(tomorrow, hijriTomorrow);
      if (reason) {
        out.push({
          key: "fast",
          title: t("Tomorrow is a sunnah fast"),
          body: t("{reason}. Eat suhoor before Fajr if you intend to fast.", { reason }),
          at: evening,
        });
      }
    }

    for (const date of hijriDates) {
      if (date.month === hijri.month && date.day === hijri.day) {
        out.push({ key: `hijri-${date.id}`, title: date.name, body: t("Today in the Hijri calendar."), at: morning });
      }
    }

    if (hawl && hawl.month === hijri.month && hawl.day === hijri.day) {
      out.push({
        key: "hawl",
        title: t("Your zakāt year is complete"),
        body: t("Check your savings against the niṣāb in Orbit → Worship → More → Zakāt."),
        at: morning,
      });
    }

    const eclipse = eclipseDays?.get(`${tomorrow.getFullYear()}-${tomorrow.getMonth() + 1}-${tomorrow.getDate()}`);
    if (eclipse) {
      out.push({ key: "eclipse", title: t("Eclipse tomorrow"), body: eclipse, at: evening });
    }
    return out;
  };
}
