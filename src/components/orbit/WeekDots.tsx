import { isRtl, t } from "@/lib/i18n";
import { dayKey, FARD_KEYS, type FardKey } from "@/lib/orbit/schedule";
import { formatDay } from "@/lib/orbit/time";
import { cn } from "@/lib/utils";

/** Seven days as small columns of five dots: Fajr at the bottom, Isha at the top. */
export function WeekDots({
  week,
  getDone,
  small = false,
}: {
  week: Date[];
  getDone: (day: Date) => FardKey[];
  /** Without the names of the days. */
  small?: boolean;
}) {
  return (
    <span className={cn("grid grid-cols-7", small ? "gap-x-1.5" : "w-full max-w-72")} role="list">
      {week.map((day) => {
        const done = getDone(day);
        const weekday = formatDay(day, { weekday: "short" });
        return (
          <span
            key={dayKey(day)}
            role="listitem"
            className={cn("grid justify-items-center", small ? "gap-[0.1875rem]" : "gap-[0.4375rem]")}
            aria-label={`${weekday}: ${t("{n} of {total} prayed", { n: done.length, total: FARD_KEYS.length })}`}
          >
            {[...FARD_KEYS].reverse().map((key) => (
              <span
                key={key}
                className={cn(
                  "rounded-full",
                  small ? "h-[0.3125rem] w-[0.3125rem]" : "h-2 w-2",
                  done.includes(key) ? "bg-o-accent" : small ? "bg-o-faint/40" : "border border-o-faint/70",
                )}
              />
            ))}
            {small ? null : (
              <span className="mt-1 text-[0.8125rem] text-o-muted" aria-hidden="true">
                {/* Arabic has no short weekday names; its one-letter ones fit. */}
                {isRtl() ? formatDay(day, { weekday: "narrow" }) : weekday}
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
