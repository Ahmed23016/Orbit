/**
 * Personal day reminders, scheduled alongside prayer alerts: sunnah fasts (the evening before),
 * Hijri birthdays/anniversaries (that morning), the zakāt year (ḥawl) and eclipses.
 * Pure: given a day, returns what to remind about.
 */
import { t } from "@/lib/i18n";
import { isSameDay, shiftDay, type PrayerCalculator } from "./schedule";
import { formatClock, getDateInTimeZone, getHijriParts, type HijriParts } from "./time";
import type { HijriMethodKey } from "./types";
import { nextKaabaTransits, qiblaSunMoments } from "./tools";

export type HijriDate = { id: string; name: string; month: number; day: number };
export type DayReminder = { key: string; title: string; body: string; at: Date };

/**
 * Only two personal alerts fit in a day, so rare things come first: a yearly date or an eclipse
 * must never lose its place to the daily Qibla-sun alert.
 */
const PRIORITY = ["hawl", "hijri", "eclipse", "kaaba", "fast", "qibla-sun"];
const rank = (key: string) => {
  const index = PRIORITY.findIndex((prefix) => key === prefix || key.startsWith(`${prefix}-`));
  return index === -1 ? PRIORITY.length : index;
};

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
  qiblaSun,
}: {
  calc: PrayerCalculator;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  fasting: boolean;
  hijriDates: HijriDate[];
  hawl: { month: number; day: number } | null;
  /** Local day keys (Y-M-D) with a visible eclipse, mapped to a one-line description. */
  eclipseDays?: Map<string, string>;
  /** Daily: when the sun points to the Qibla here; yearly: the sun over the Kaʿbah. */
  qiblaSun?: { latitude: number; longitude: number; timeZone: string; hour12: boolean };
}) {
  const transits = qiblaSun ? nextKaabaTransits(new Date(), 2) : [];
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

    if (qiblaSun) {
      const clock = (date: Date) => formatClock(date, qiblaSun.timeZone, qiblaSun.hour12);
      const transit = transits.find((item) => isSameDay(getDateInTimeZone(item.time, qiblaSun.timeZone), day));
      if (transit) {
        out.push({
          key: "kaaba",
          title: t("The sun is over the Kaʿbah today"),
          body: t("At {time} every shadow points straight away from Makkah. Look at yours to find the Qibla.", { time: clock(transit.time) }),
          at: new Date(transit.time.getTime() - 20 * 60000),
        });
      } else {
        const moments = qiblaSunMoments(day, qiblaSun.latitude, qiblaSun.longitude);
        const moment = moments.find((item) => item.kind === "facing") ?? moments[0];
        if (moment) {
          out.push({
            key: "qibla-sun",
            title: t("The sun points to the Qibla at {time}", { time: clock(moment.time) }),
            body:
              moment.kind === "facing"
                ? t("Face the sun and you face the Qibla; every shadow points away from Makkah.")
                : t("Put the sun behind you and you face the Qibla; every shadow points toward Makkah."),
            at: new Date(moment.time.getTime() - 5 * 60000),
          });
        }
      }
    }

    const eclipse = eclipseDays?.get(`${tomorrow.getFullYear()}-${tomorrow.getMonth() + 1}-${tomorrow.getDate()}`);
    if (eclipse) {
      out.push({ key: "eclipse", title: t("Eclipse tomorrow"), body: eclipse, at: evening });
    }
    return out.sort((a, b) => rank(a.key) - rank(b.key));
  };
}
