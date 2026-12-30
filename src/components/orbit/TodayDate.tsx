import { t } from "@/lib/i18n";
import { formatDay, formatHijri, type HijriParts } from "@/lib/orbit/time";

/** The date in the corner of Today. The Hijri day is already the next one after Maghrib. */
export function TodayDate({ hijri, day, afterMaghrib }: { hijri: HijriParts; day: Date; afterMaghrib: boolean }) {
  return (
    <p className="min-w-0 pt-2 text-end text-[0.9375rem] leading-snug text-balance">
      {formatHijri(hijri).replace(` ${t("AH")}`, "")}
      <span data-extra>
        <span data-long> {t("AH")}</span>
      </span>
      {afterMaghrib ? <span className="sr-only"> · {t("from Maghrib")}</span> : null}
      <span data-extra className="block text-[0.8125rem]">
        <span data-long>{formatDay(day, { weekday: "long", day: "numeric", month: "long" })}</span>
        <span data-short className="hidden">{formatDay(day, { weekday: "short", day: "numeric", month: "long" })}</span>
      </span>
    </p>
  );
}
