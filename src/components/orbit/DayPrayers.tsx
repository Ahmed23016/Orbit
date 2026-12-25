import type { ReactNode } from "react";

import { PrayerMark } from "@/components/orbit/PrayerMark";

import { t } from "@/lib/i18n";
import { PRAYER_KEYS, prayerLabel, type FardKey, type PrayerKey } from "@/lib/orbit/schedule";
import { formatClock } from "@/lib/orbit/time";
import { prayerState, stateText } from "@/lib/orbit/todayState";
import type { PrayerSet } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";

type DayPrayersProps = {
  times: PrayerSet;
  day: Date;
  timeZone: string;
  hour12: boolean;
  next?: PrayerKey;
  /** When set, prayers before this moment are dimmed and can be marked as prayed. */
  now?: Date;
  /** Congregation times, shown under the adhan time. */
  jamaah?: Partial<Record<PrayerKey, Date | null>>;
  /** Leave out when a row has nothing to open. */
  onSelect?: (key: PrayerKey) => void;
  /** Leave out to hide the ticks. */
  prayed?: { done: FardKey[]; paused?: FardKey[]; missed?: FardKey[]; onToggle: (key: FardKey) => void };
  /** More about one prayer, below its row. `button` says it can be marked there, so the row needs no circle. */
  under?: { key: PrayerKey; content: ReactNode; button: boolean };
};

/** The day's times as a quiet list: tap a name for its details, tap the circle to mark it prayed. */
export function DayPrayers({ times, day, timeZone, hour12, next, now, jamaah, onSelect, prayed, under }: DayPrayersProps) {
  return (
    <ul>
      {PRAYER_KEYS.map((key) => {
        const isNext = key === next;
        const started = now ? times[key].getTime() <= now.getTime() : false;
        const name = prayerLabel(key, day);
        const done = key !== "sunrise" && prayed?.done.includes(key) === true;
        const state = prayerState({
          done,
          started,
          paused: key !== "sunrise" && prayed?.paused?.includes(key) === true,
          saidNo: key !== "sunrise" && prayed?.missed?.includes(key) === true,
        });
        const row = cn(
          "flex min-h-12 min-w-0 flex-1 items-center justify-between gap-3 text-start text-[1.0625rem] font-medium",
          isNext ? "text-o-accent" : under?.key === key && key !== "sunrise" ? "text-o-text" : started || key === "sunrise" ? "text-o-muted" : "text-o-text",
        );
        const content = (
          <>
            <span className="truncate">{name}</span>
            <span className="text-end tabular-nums">
              {formatClock(times[key], timeZone, hour12)}
              {jamaah?.[key] ? (
                <span className="block text-xs font-normal text-o-faint">
                  {t("Jamāʿah")} {formatClock(jamaah[key]!, timeZone, hour12)}
                </span>
              ) : null}
            </span>
          </>
        );

        return (
          <li key={key} aria-current={isNext ? "time" : undefined} className="flex flex-wrap items-center">
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(key)}
                aria-label={`${t("{prayer} details", { prayer: name })}, ${formatClock(times[key], timeZone, hour12)}`}
                className={cn(row, "rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70")}
              >
                {content}
              </button>
            ) : (
              <div className={row}>{content}</div>
            )}
            {prayed ? (
              key !== "sunrise" && started && !(under?.button && under.key === key && !done) ? (
                <button
                  type="button"
                  aria-pressed={done}
                  aria-label={`${t("{prayer} prayed", { prayer: name })}${state === "paused" || state === "missed" ? `${t(", ")}${stateText(state)}` : ""}`}
                  onClick={() => prayed.onToggle(key)}
                  className="-me-3 grid h-12 w-12 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:scale-90"
                >
                  <PrayerMark state={state} small />
                </button>
              ) : (
                <span className="-me-3 h-12 w-12 shrink-0" />
              )
            ) : null}
            {under?.key === key ? <div className="w-full pb-2.5">{under.content}</div> : null}
          </li>
        );
      })}
    </ul>
  );
}
