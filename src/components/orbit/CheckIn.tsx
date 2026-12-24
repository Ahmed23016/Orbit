import { useEffect, useState } from "react";
import { Check, ChevronRight } from "lucide-react";

import type { TrackerActions } from "@/components/orbit/PrayersView";
import { showToast } from "@/components/orbit/Toast";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { t, tn } from "@/lib/i18n";
import { addMissedPrayers, EMPTY_QADA, unmarkedPrayers, type MissedSlot, type QadaStore } from "@/lib/orbit/qada";
import { dayKey, FARD_KEYS, isSameDay, prayerLabel, shiftDay, type PrayerCalculator } from "@/lib/orbit/schedule";
import { formatDay } from "@/lib/orbit/time";
import type { PrayerQuality } from "@/lib/orbit/trackerStats";
import { cn } from "@/lib/utils";

/** From this many open prayers, yesterday is one line to answer at once instead of a list. */
const FOLD_FROM = 3;
/** Answers stay in view this long after the last question, to see them and change them. */
const SETTLE_MS = 6000;

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-o-accent";
const CHIP = "orbit-touch min-h-10 rounded-[0.625rem] px-3 text-sm font-medium transition active:scale-95";

type Answer = Extract<PrayerQuality, "ontime" | "late"> | "no";

/**
 * Prayers whose time is over and that nobody marked, today's and yesterday's: asks how each was
 * prayed and stays until it is answered. In the evening, when the list below has moved on to
 * tomorrow, it also says how today went.
 */
export function CheckIn({
  tracker,
  now,
  today,
  prayerDay,
  calc,
  evening,
}: {
  tracker: TrackerActions & { onOpen: () => void };
  now: Date;
  today: Date;
  prayerDay: Date;
  calc: PrayerCalculator;
  /** Isha has begun: the day's prayers are all behind you, or running. */
  evening: boolean;
}) {
  const [qada, setQada, loaded] = useStoredState<QadaStore>("orbit:qada", EMPTY_QADA);
  const [answered, setAnswered] = useState<MissedSlot[]>([]);
  const [unfolded, setUnfolded] = useState(false);

  const open = unmarkedPrayers(tracker.getDone, prayerDay, now, calc, qada.fromTracker, 2, {
    getPaused: tracker.getPaused,
    combining: tracker.combining,
  }).filter(
    (slot) => !tracker.saidNo(slot.day, slot.prayer)
  );
  const keys = new Set(answered.map((slot) => slot.key));
  const slots = [...open.filter((slot) => !keys.has(slot.key)), ...answered].sort(
    (a, b) => a.day.getTime() - b.day.getTime() || FARD_KEYS.indexOf(a.prayer) - FARD_KEYS.indexOf(b.prayer)
  );

  const answerOf = (slot: MissedSlot): Answer | null => {
    if (tracker.getDone(slot.day).includes(slot.prayer)) {
      return tracker.getQuality(slot.day, slot.prayer) === "late" ? "late" : "ontime";
    }
    return tracker.saidNo(slot.day, slot.prayer) ? "no" : null;
  };
  // "Not prayed" still has a question behind it (qaḍāʾ or not), so those rows wait.
  const waiting = open.length > 0 || answered.some((slot) => answerOf(slot) === "no" && !qada.fromTracker.includes(slot.key));
  useEffect(() => {
    if (waiting || answered.length === 0) return;
    const timeoutId = window.setTimeout(() => setAnswered([]), SETTLE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [waiting, answered]);

  if (!loaded) return null;

  const answer = (slot: MissedSlot, value: Answer) => {
    setAnswered((current) => [...current.filter((item) => item.key !== slot.key), slot]);
    if (value === "no") tracker.notPrayed(slot.day, [slot.prayer]);
    else tracker.mark(slot.day, [slot.prayer], value);
  };

  const addToQada = (slot: MissedSlot) => {
    const before = qada;
    setQada((current) => addMissedPrayers(current, [slot]));
    showToast({
      text: tn("{n} prayer added to qaḍāʾ", "{n} prayers added to qaḍāʾ", 1),
      actionLabel: t("Undo"),
      onAction: () => setQada(before),
    });
  };

  const row = (slot: MissedSlot) => {
    const current = answerOf(slot);
    const name = prayerLabel(slot.prayer, slot.day);
    return (
      <li key={slot.key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-1.5">
        <span className="min-w-[4.5rem] text-[1.0625rem] font-medium">{name}</span>
        <div role="group" aria-label={t("Did you pray {prayer}?", { prayer: name })} className="flex flex-wrap gap-1.5">
          {(
            [
              ["ontime", t("On time")],
              ["late", t("Late")],
              ["no", t("Not prayed")],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={current === value}
              onClick={() => answer(slot, value)}
              className={cn(
                CHIP,
                FOCUS,
                current === value ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-text",
                current !== null && current !== value && "text-o-muted"
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {current === "no" ? (
          <div className="flex w-full justify-end">
            {qada.fromTracker.includes(slot.key) ? (
              <span className="flex min-h-10 items-center gap-1.5 text-sm text-o-muted">
                <Check className="h-4 w-4 text-o-accent" />
                {t("In your qaḍāʾ")}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => addToQada(slot)}
                className={cn("orbit-touch min-h-10 rounded-lg px-1 text-sm font-medium text-o-accent", FOCUS)}
              >
                {t("Add to qaḍāʾ")}
              </button>
            )}
          </div>
        ) : null}
      </li>
    );
  };

  const yesterday = shiftDay(prayerDay, -1);
  const earlier = slots.filter((slot) => isSameDay(slot.day, yesterday));
  const current = slots.filter((slot) => isSameDay(slot.day, prayerDay));
  const earlierOpen = earlier.filter((slot) => answerOf(slot) === null);
  const folded = !unfolded && earlierOpen.length >= FOLD_FROM;
  // Between midnight and Fajr the day being asked about is no longer "today" on the calendar.
  const dayName = (day: Date) =>
    isSameDay(day, today)
      ? t("Today")
      : isSameDay(day, shiftDay(today, -1))
        ? t("Yesterday")
        : formatDay(day, { weekday: "long" });
  const done = tracker.getDone(prayerDay).length;
  const summary = evening && done > 0;
  if (earlier.length === 0 && current.length === 0 && !summary) return null;

  const title = "text-[0.9375rem] text-o-muted";
  return (
    <section aria-label={t("Not marked yet")} className="orbit-fade grid gap-3 border-y border-o-line py-3">
      {earlier.length > 0 ? (
        <div>
          <h3 className={title}>
            {dayName(yesterday)}
            {": "}
            {earlierOpen.length > 0
              ? tn("{n} prayer isn't marked", "{n} prayers aren't marked", earlierOpen.length)
              : t("all marked")}
          </h3>
          {folded ? (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => tracker.mark(yesterday, earlierOpen.map((slot) => slot.prayer), "ontime")}
                className={cn(CHIP, FOCUS, "bg-o-surface-2 text-o-text")}
              >
                {t("I prayed them on time")}
              </button>
              <button
                type="button"
                onClick={() => setUnfolded(true)}
                className={cn(CHIP, FOCUS, "bg-o-surface-2 text-o-text")}
              >
                {t("One by one")}
              </button>
            </div>
          ) : (
            <ul>{earlier.map(row)}</ul>
          )}
        </div>
      ) : null}

      {current.length > 0 || summary ? (
        <div>
          {evening ? (
            <button
              type="button"
              onClick={tracker.onOpen}
              className={cn("orbit-touch flex min-h-10 w-full items-center justify-between gap-3 rounded-lg text-start", title, FOCUS)}
            >
              <span>
                {dayName(prayerDay)}
                {": "}
                {done >= FARD_KEYS.length ? t("all five marked") : t("{n} of 5 marked", { n: done })}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>
          ) : (
            <h3 className={title}>
              {dayName(prayerDay)}
              {": "}
              {t("not marked yet")}
            </h3>
          )}
          {current.length > 0 ? <ul key={dayKey(prayerDay)}>{current.map(row)}</ul> : null}
        </div>
      ) : null}
    </section>
  );
}
