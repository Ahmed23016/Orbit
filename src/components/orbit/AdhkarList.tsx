import { useEffect, useState } from "react";
import { Check, Circle, Flame, RotateCcw, Undo2 } from "lucide-react";

import { Panel, Segmented, SourceLine } from "@/components/orbit/primitives";
import { useAdhkar } from "@/hooks/orbit/useAdhkar";
import { useKept, useScreen } from "@/hooks/orbit/useScreen";
import type { AdhkarSession } from "@/lib/orbit/adhkar";
import { leftOf, saidOf } from "@/lib/orbit/adhkarPlace";
import { cn } from "@/lib/utils";
import { pronunciationShown, showEnglishMeanings, t, tn } from "@/lib/i18n";
import { adhkarLatin } from "@/lib/orbit/pronunciation";
import { dayKey, shiftDay } from "@/lib/orbit/schedule";
import { worshipDay } from "@/lib/orbit/time";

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

/** All of them on one page: the choice of whoever prefers a list. */
export function AdhkarList({ initialSession, initialPlace = null }: { initialSession: AdhkarSession; /** Found by searching: this one comes into view. */ initialPlace?: number | null }) {
  const [session, setSession] = useKept<AdhkarSession>("session", initialSession);
  const { items, counts, countOf, loaded, days, started, say, takeBack, restart } = useAdhkar(session);
  const streak = streakOf(days);
  const found = initialPlace === null || session !== initialSession ? undefined : items[initialPlace]?.id;
  const returning = useScreen()?.returning;
  useEffect(() => {
    if (found && loaded && !returning) document.getElementById(`dhikr-${found}`)?.scrollIntoView({ block: "center" });
  }, [found, loaded, returning]);
  const left = leftOf(items, saidOf(counts, session, items));
  const completed = items.length - left.length;

  // What was finished before this visit is folded. What is finished now stays where it is, or the next one
  // would come under the finger.
  const [folded, setFolded] = useState<Record<string, number> | null>(null);
  if (loaded && folded === null) setFolded(counts);
  const isFolded = (id: string, repeat: number) => (folded?.[`${session}:${id}`] ?? 0) >= repeat;
  const unfold = (id: string) => setFolded((before) => ({ ...before, [`${session}:${id}`]: 0 }));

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
          {t("marked · tap one to count")}
          {streak > 1 ? (
            <span className="ms-2 inline-flex items-center gap-1 font-medium text-o-accent">
              <Flame className="h-3.5 w-3.5" />
              {tn("{n}-day streak", "{n}-day streak", streak)}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => {
            setFolded({});
            restart();
          }}
          disabled={!started}
          className="-me-2 flex h-11 items-center gap-1.5 rounded-lg px-2 text-[0.9375rem] text-o-muted outline-none focus-visible:ring-2 focus-visible:ring-o-accent disabled:opacity-40"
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

      {items.map((item, index) => {
        const count = countOf(item.id);
        const done = !left.includes(index);
        const shut = done && isFolded(item.id, item.repeat);

        return (
          <Panel key={item.id} className="relative overflow-hidden">
            <button
              type="button"
              id={`dhikr-${item.id}`}
              onClick={() => say(item.id)}
              className={cn(
                "block w-full py-4 text-start outline-none select-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70",
                done && "text-o-muted",
              )}
              aria-label={
                item.repeat > 1
                  ? t("{title}, {count} of {total}", { title: t(item.title), count, total: item.repeat })
                  : `${t(item.title)}${done ? `${t(", ")}${t("Marked")}` : ""}`
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 pt-0.5 text-base font-medium">{t(item.title)}</div>
                {/* The place of the button below, which can't stand inside this one. */}
                <span className="w-8 shrink-0" aria-hidden />
                <span
                  className={cn(
                    "flex h-7 min-w-14 items-center justify-center gap-1 rounded-full px-2.5 text-xs font-semibold tabular-nums",
                    done ? "bg-o-accent text-o-on-accent" : "bg-o-accent-soft text-o-accent"
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : item.repeat === 1 ? <Circle className="h-3.5 w-3.5" strokeWidth={2.5} /> : null}
                  {item.repeat > 1 ? `${count}/${item.repeat}` : null}
                </span>
              </div>

              {!shut ? (
                <>
                  <p className="mt-3 font-arabic text-[1.5rem] leading-[1.95] whitespace-pre-line" dir="rtl" lang="ar">
                    {item.arabic}
                  </p>
                  {pronunciationShown() ? (
                    <p className="mt-2 text-[1rem] leading-relaxed whitespace-pre-line italic">{adhkarLatin(item.id, session)}</p>
                  ) : null}
                  {showEnglishMeanings() ? (<p className="mt-2 text-[0.9375rem] leading-relaxed text-o-muted" dir="auto">{item.meaning}</p>) : null}
                  {item.virtue ? <p className={cn("mt-2 text-[0.875rem] leading-relaxed", !done && "text-o-accent")} dir="auto">{t(item.virtue)}</p> : null}
                  <SourceLine source={item.source} className="mt-2" />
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
            {count > 0 ? (
              <button
                type="button"
                onClick={() => {
                  unfold(item.id);
                  takeBack(item.id);
                }}
                aria-label={t("{title}: take one back", { title: t(item.title) })}
                className="absolute top-2 end-[3.75rem] grid h-11 w-11 place-items-center rounded-full text-o-muted outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:scale-95"
              >
                <Undo2 className="h-4 w-4 rtl:-scale-x-100" />
              </button>
            ) : null}
          </Panel>
        );
      })}
    </div>
  );
}
