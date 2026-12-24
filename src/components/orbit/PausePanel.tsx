import { useState } from "react";

import type { TrackerActions } from "@/components/orbit/PrayersView";
import { NativeSelect } from "@/components/orbit/primitives";
import { t } from "@/lib/i18n";
import { dayFromKey, isValidPause, latestPause, pointOrder, type Pause, type PausePoint } from "@/lib/orbit/pause";
import { dayKey, FARD_KEYS, isSameDay, prayerLabel, PRAYER_LABELS, shiftDay, type FardKey } from "@/lib/orbit/schedule";
import { formatDay } from "@/lib/orbit/time";
import { cn } from "@/lib/utils";

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-o-accent";
const BUTTON = cn("orbit-touch min-h-10 rounded-[0.625rem] px-3.5 text-sm font-medium transition active:scale-95", FOCUS);
const QUIET = cn(BUTTON, "bg-o-surface-2 text-o-text");
/** How far back a pause can be entered, and how long a finished one is offered to correct. */
const DAYS_BACK = 30;

const pointName = ({ day, prayer }: PausePoint) => {
  const date = dayFromKey(day);
  return `${formatDay(date, { weekday: "short", day: "numeric", month: "short" })}${t(", ")}${prayerLabel(prayer, date)}`;
};

/**
 * "Pause" on Your prayers, for days someone doesn't pray. Both ends can be set to an earlier
 * moment, since people remember this afterwards as often as at the time.
 */
export function PausePanel({ tracker, current }: { tracker: TrackerActions; /** The prayer it is time for now. */ current: PausePoint }) {
  const { pauses, savePauses } = tracker;
  const last = latestPause(pauses);
  const running = last !== null && last.until === null;
  const recent = last?.until && pointOrder(current) - pointOrder(last.until) < DAYS_BACK * FARD_KEYS.length ? last : null;
  // The pause being entered; `replaces` is the one being corrected.
  const [draft, setDraft] = useState<(Pause & { replaces: Pause | null }) | null>(null);

  const others = (pause: Pause | null) => pauses.filter((item) => item !== pause);
  const today = dayFromKey(current.day);
  const dayOptions = (value: string) => {
    const days = Array.from({ length: DAYS_BACK + 1 }, (_, back) => shiftDay(today, -back));
    if (!days.some((day) => dayKey(day) === value)) days.push(dayFromKey(value));
    return days.map((day) => ({
      value: dayKey(day),
      label: isSameDay(day, today) ? t("Today") : formatDay(day, { weekday: "short", day: "numeric", month: "short" }),
    }));
  };
  const prayerOptions = FARD_KEYS.map((key) => ({ value: key, label: PRAYER_LABELS[key] }));

  const pointFields = (point: PausePoint, label: string, onChange: (point: PausePoint) => void) => (
    <div className="flex gap-2">
      <NativeSelect
        label={`${label}: ${t("day")}`}
        className="max-w-none min-w-0 flex-[1.3]"
        value={point.day}
        onChange={(day) => onChange({ ...point, day })}
        options={dayOptions(point.day)}
      />
      <NativeSelect<FardKey>
        label={`${label}: ${t("prayer")}`}
        className="max-w-none min-w-0 flex-1"
        value={point.prayer}
        onChange={(prayer) => onChange({ ...point, prayer })}
        options={prayerOptions}
      />
    </div>
  );

  if (draft) {
    const valid = isValidPause(draft);
    return (
      <section className="border-t border-o-line pt-5" aria-labelledby="prayers-pause">
        <h2 id="prayers-pause" className="text-base font-medium">
          {t("Pause")}
        </h2>
        <div className="mt-3 grid max-w-md gap-4">
          <div className="grid gap-1.5">
            <span className="text-[0.9375rem] text-o-muted">{t("First prayer I don't pray")}</span>
            {pointFields(draft.from, t("First prayer I don't pray"), (from) => setDraft({ ...draft, from }))}
          </div>
          <div className="grid gap-1.5">
            <span className="text-[0.9375rem] text-o-muted">{t("First prayer I pray again")}</span>
            {draft.until ? pointFields(draft.until, t("First prayer I pray again"), (until) => setDraft({ ...draft, until })) : null}
            <button
              type="button"
              aria-pressed={draft.until === null}
              onClick={() => setDraft({ ...draft, until: draft.until ? null : current })}
              className={cn(QUIET, "justify-self-start")}
            >
              {draft.until ? t("Not yet") : t("Choose when it ended")}
            </button>
          </div>
          {valid ? null : (
            <p role="alert" className="text-sm text-o-danger">
              {t("The end has to come after the start.")}
            </p>
          )}
          <p className="text-sm leading-relaxed text-o-muted">
            {t("Schools differ on the prayer in whose time it begins or ends. If you owe that one, choose the next prayer as the start.")}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!valid}
              onClick={() => {
                const { replaces, from, until } = draft;
                savePauses([...others(replaces), { from, until }], until ? t("Pause saved") : t("Paused"));
                setDraft(null);
              }}
              className={cn(BUTTON, "bg-o-accent text-o-on-accent disabled:opacity-40")}
            >
              {t("Save")}
            </button>
            <button type="button" onClick={() => setDraft(null)} className={QUIET}>
              {t("Cancel")}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const edit = (pause: Pause) => setDraft({ ...pause, replaces: pause });
  return (
    <section className="border-t border-o-line pt-5" aria-labelledby="prayers-pause">
      <h2 id="prayers-pause" className="text-base font-medium">
        {running ? t("Paused since {when}", { when: pointName(last.from) }) : t("Pause")}
      </h2>
      <p className="mt-1 text-[0.9375rem] leading-relaxed text-o-muted">
        {running
          ? t("Nothing is asked or added to qaḍāʾ, and your streak stays. Ramadan fasts of these days are still made up.")
          : t("For days you don't pray, such as during menstruation. Nothing is asked or added to qaḍāʾ, and your streak stays.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {running ? (
          <>
            {pointOrder(current) > pointOrder(last.from) ? (
              <button type="button" onClick={tracker.resume} className={cn(BUTTON, "bg-o-accent text-o-on-accent")}>
                {t("I pray again")}
              </button>
            ) : null}
            <button type="button" onClick={() => edit(last)} className={QUIET}>
              {t("Change")}
            </button>
            <button type="button" onClick={() => savePauses(others(last), t("Pause removed"))} className={QUIET}>
              {t("Remove")}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setDraft({ from: current, until: null, replaces: null })} className={QUIET}>
            {t("Start or enter a pause")}
          </button>
        )}
      </div>
      {recent?.until ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem] text-o-muted">
          <span>
            {t("Last one: {from} to {until}", { from: pointName(recent.from), until: pointName(recent.until) })}
          </span>
          <span className="flex gap-4">
            <button type="button" onClick={() => edit(recent)} className={cn("orbit-touch min-h-10 rounded-lg font-medium text-o-accent", FOCUS)}>
              {t("Change")}
            </button>
            <button
              type="button"
              onClick={() => savePauses(others(recent), t("Pause removed"))}
              className={cn("orbit-touch min-h-10 rounded-lg font-medium text-o-accent", FOCUS)}
            >
              {t("Remove")}
            </button>
          </span>
        </div>
      ) : null}
    </section>
  );
}
