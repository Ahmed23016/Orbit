import { useState } from "react";
import { Check, Flame, RotateCcw } from "lucide-react";

import { Panel, Segmented } from "@/components/orbit/primitives";
import { todayStamp, useStoredState, vibrate, worshipStamp } from "@/hooks/orbit/useStoredState";
import { adhkarFor, type AdhkarSession } from "@/lib/orbit/adhkar";
import { cn } from "@/lib/utils";
import { cancelTodaysAdhkarAlert } from "@/services/prayerNotifications";
import { pronunciationShown, showEnglishMeanings, t, tn, tRef } from "@/lib/i18n";
import { adhkarLatin } from "@/lib/orbit/pronunciation";
import { dayKey, shiftDay } from "@/lib/orbit/schedule";
import { worshipDay } from "@/lib/orbit/time";

type AdhkarStore = { day: string; counts: Record<string, number> };
/** Days each session was completed, for the streak. */
type AdhkarLog = Record<AdhkarSession, string[]>;

/** Days in a row up to today (or up to yesterday, if today's isn't done yet). */
function streakOf(days: string[]): number {
  const done = new Set(days);
  let day = worshipDay();
  if (!done.has(dayKey(day))) day = shiftDay(day, -1);
  let streak = 0;
  while (done.has(dayKey(day))) {
    streak += 1;
    day = shiftDay(day, -1);
  }
  return streak;
}

export function AdhkarList({ initialSession }: { initialSession: AdhkarSession }) {
  const [session, setSession] = useState<AdhkarSession>(initialSession);
  const [store, setStore] = useStoredState<AdhkarStore>("orbit:adhkar", { day: "", counts: {} });
  const [log, setLog] = useStoredState<AdhkarLog>("orbit:adhkar-log", { morning: [], evening: [] });
  const streak = streakOf(log[session] ?? []);
  const items = adhkarFor(session);
  const counts = store.day === worshipStamp() ? store.counts : {};
  const countOf = (id: string) => counts[`${session}:${id}`] ?? 0;
  const completed = items.filter((item) => countOf(item.id) >= item.repeat).length;

  const tap = (id: string, repeat: number) => {
    const current = countOf(id);
    if (current >= repeat) return;
    const next = current + 1;
    vibrate(next >= repeat ? [20, 40, 20] : 8);
    const nextCounts = { ...counts, [`${session}:${id}`]: next };
    setStore({ day: worshipStamp(), counts: nextCounts });
    if (items.every((item) => (nextCounts[`${session}:${item.id}`] ?? 0) >= item.repeat)) {
      // After midnight the alert still to come is for the next evening.
      if (worshipStamp() === todayStamp()) void cancelTodaysAdhkarAlert(session);
      const today = worshipStamp();
      setLog((current) => ({
        ...current,
        [session]: [...(current[session] ?? []).filter((day) => day !== today), today].slice(-400),
      }));
    }
  };

  const resetSession = () => {
    setStore({
      day: worshipStamp(),
      counts: Object.fromEntries(Object.entries(counts).filter(([key]) => !key.startsWith(`${session}:`))),
    });
  };

  return (
    <div className="grid grid-cols-1 gap-3">
      <Segmented
        value={session}
        onChange={setSession}
        options={[
          { value: "morning", label: t("Morning") },
          { value: "evening", label: t("Evening") },
        ]}
      />

      <div className="mt-1 flex items-center justify-between gap-3">
        <div className="text-[0.9375rem] text-o-muted">
          <span className="font-semibold text-o-text tabular-nums">
            {completed}/{items.length}
          </span>{" "}
          {t("completed · tap one to count")}
          {streak > 1 ? (
            <span className="ms-2 inline-flex items-center gap-1 font-medium text-o-accent">
              <Flame className="h-3.5 w-3.5" />
              {tn("{n}-day streak", "{n}-day streak", streak)}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={resetSession}
          className="-me-2 flex h-11 items-center gap-1.5 rounded-lg px-2 text-[0.9375rem] text-o-muted outline-none focus-visible:ring-2 focus-visible:ring-o-accent"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t("Reset")}
        </button>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-o-surface-2">
        <div
          className="h-full rounded-full bg-o-accent transition-[width] duration-500"
          style={{ width: `${(completed / items.length) * 100}%` }}
        />
      </div>

      {items.map((item) => {
        const count = countOf(item.id);
        const done = count >= item.repeat;

        return (
          <Panel key={item.id} className={cn("overflow-hidden transition-opacity", done && "opacity-60")}>
            <button
              type="button"
              onClick={() => tap(item.id, item.repeat)}
              className="block w-full py-4 text-start outline-none select-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70"
              aria-label={t("{title}, {count} of {total}", { title: t(item.title), count, total: item.repeat })}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-base font-medium">{t(item.title)}</div>
                <span
                  className={cn(
                    "flex h-7 min-w-14 items-center justify-center gap-1 rounded-full px-2.5 text-xs font-semibold tabular-nums",
                    done ? "bg-o-accent text-o-on-accent" : "bg-o-accent-soft text-o-accent"
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
                  {count}/{item.repeat}
                </span>
              </div>

              {!done ? (
                <>
                  <p className="mt-3 font-arabic text-[1.5rem] leading-[1.95] whitespace-pre-line text-o-text" dir="rtl" lang="ar">
                    {item.arabic}
                  </p>
                  {pronunciationShown() ? (
                    <p className="mt-2 text-[1rem] leading-relaxed whitespace-pre-line italic">{adhkarLatin(item.id, session)}</p>
                  ) : null}
                  {showEnglishMeanings() ? (<p className="mt-2 text-[0.9375rem] leading-relaxed text-o-muted" dir="auto">{item.meaning}</p>) : null}
                  {item.virtue ? <p className="mt-2 text-[0.875rem] leading-relaxed text-o-accent" dir="auto">{t(item.virtue)}</p> : null}
                  <p className="mt-2 text-[0.8125rem] text-o-muted">{tRef(item.source)}</p>
                  {item.repeat > 1 ? (
                    <div className="mt-3 h-1 overflow-hidden rounded-full bg-o-surface-2">
                      <div
                        className="h-full rounded-full bg-o-accent transition-[width] duration-200"
                        style={{ width: `${(count / item.repeat) * 100}%` }}
                      />
                    </div>
                  ) : null}
                </>
              ) : null}
            </button>
          </Panel>
        );
      })}
    </div>
  );
}
