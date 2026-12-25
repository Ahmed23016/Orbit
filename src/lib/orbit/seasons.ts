import type { HijriParts } from "./time";
import { t } from "@/lib/i18n";

export type Season = {
  kind: "qadr" | "eid" | "arafah";
  label: string;
};

/**
 * What is special about this moment of the Hijri year, if anything. `hijri` is the Hijri date of the
 * moment, as the header shows it: from Maghrib that is the coming day's. A plain day of Ramadan or
 * Dhuʻl-Hijjah has no word of its own, since the date says it.
 * `isNight` (Maghrib to Fajr): Laylat al-Qadr is a night; the fast of ʿArafah and the standing there are by day.
 */
export function getSeason({ month, day }: HijriParts, isNight: boolean): Season | null {
  if (month === 9 && isNight && day >= 21 && day % 2 === 1) {
    return { kind: "qadr", label: t("Night {n} · seek Laylat al-Qadr", { n: day }) };
  }
  if (month === 10 && day <= 3) return { kind: "eid", label: t("Eid al-Fitr Mubarak") };
  if (month === 12 && day === 9 && !isNight) return { kind: "arafah", label: t("Day of Arafah") };
  if (month === 12 && day >= 10 && day <= 13) return { kind: "eid", label: t("Eid al-Adha Mubarak") };
  return null;
}
