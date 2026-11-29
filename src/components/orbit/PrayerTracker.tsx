import { useState, type ReactNode } from "react";
import { BarChart3, Check, ChevronDown, Clock, Flame, Sparkles, Sunrise, Trophy, Users } from "lucide-react";

import { Constellation } from "@/components/orbit/Constellation";
import { EmptyState, Panel, Segmented } from "@/components/orbit/primitives";
import {
  FARD_KEYS,
  dayKey,
  isSameDay,
  prayerLabel,
  shiftDay,
  type FardKey,
  type PrayerCalculator,
} from "@/lib/orbit/schedule";
import { formatClock, formatDay } from "@/lib/orbit/time";
import { getTrackerStats, summarizePeriod, SUNNAH_KEYS, SUNNAH_LABELS, type PrayerQuality, type SunnahKey } from "@/lib/orbit/trackerStats";
import { cn } from "@/lib/utils";
import { t, tn } from "@/lib/i18n";
import { Tip } from "@/components/orbit/Tip";
import { showToast } from "@/components/orbit/Toast";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { EMPTY_QADA, addMissedPrayers, ramadanDaysOf, unmarkedPrayers, type QadaStore } from "@/lib/orbit/qada";
import { getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey } from "@/lib/orbit/types";

type PrayerTrackerProps = {
  now: Date;
  /** The location's calendar day; used to label the late-night hours before Fajr. */
  today?: Date;
  prayerDay: Date;
  calc: PrayerCalculator;
  timeZone: string;
  hour12: boolean;
  getDone: (day: Date) => FardKey[];
  toggle: (day: Date, prayer: FardKey) => void;
  getQuality: (day: Date, prayer: FardKey) => PrayerQuality;
  setQuality: (day: Date, prayer: FardKey, quality: PrayerQuality) => void;
  getSunnah: (day: Date) => SunnahKey[];
  toggleSunnah: (day: Date, sunnah: SunnahKey) => void;
  /** Simple mode: no Stats tab. */
  simple?: boolean;
  /** Prayer alerts, so Stats can offer one for the prayer you log least. */
  alerts?: { isOn: (prayer: FardKey) => boolean; turnOn: (prayer: FardKey) => void };
  /** For the Hijri-year and Ramadan reviews in Stats. */
  hijriMethod?: HijriMethodKey;
  hijriAdjustment?: number;
};

const RADIUS = 13;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function Ring({ ratio }: { ratio: number }) {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 -rotate-90" aria-hidden="true">
      <circle cx="16" cy="16" r={RADIUS} fill="none" strokeWidth="3" className="stroke-o-surface-2" />
      {ratio > 0 ? (
        <circle
          cx="16"
          cy="16"
          r={RADIUS}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${CIRCUMFERENCE * ratio} ${CIRCUMFERENCE}`}
          className="stroke-o-accent transition-[stroke-dasharray] duration-500"
        />
      ) : null}
    </svg>
  );
}

export function PrayerTracker({
  now,
  today,
  prayerDay,
  calc,
  timeZone,
  hour12,
  getDone,
  toggle,
  getQuality,
  setQuality,
  getSunnah,
  toggleSunnah,
  simple = false,
  alerts,
  hijriMethod = "ummalqura",
  hijriAdjustment = 0,
}: PrayerTrackerProps) {
  // The prayer whose details (on time / late / jamāʿah) are shown below the row.
  const [focus, setFocus] = useState<FardKey | null>(null);
  const [showSunnah, setShowSunnah] = useState(false);
  const [selectedKey, setSelectedKey] = useState(() => dayKey(prayerDay));
  const [view, setView] = useState<"week" | "month" | "stats">("week");
  const [month, setMonth] = useState(() => new Date(prayerDay.getFullYear(), prayerDay.getMonth(), 1, 12));
  const days = Array.from({ length: 7 }, (_, index) => shiftDay(prayerDay, index - 6));
  const selected = (() => {
    const [year, monthNumber, date] = selectedKey.split("-").map(Number);
    const parsed = new Date(year, monthNumber - 1, date, 12);
    return Number.isNaN(parsed.getTime()) || parsed.getTime() > prayerDay.getTime() ? prayerDay : parsed;
  })();
  const isToday = isSameDay(selected, prayerDay);
  // Between midnight and Fajr the prayer day is still yesterday (its Isha is not over yet).
  const lateNight = today ? !isSameDay(prayerDay, today) : false;
  const selectedTimes = calc(selected);
  const done = getDone(selected);

  const counts = days.map((day) => getDone(day).length);
  const total = counts.reduce((sum, count) => sum + count, 0);
  let streak = counts[counts.length - 1] === FARD_KEYS.length ? 1 : 0;
  for (let index = counts.length - 2; index >= 0 && counts[index] === FARD_KEYS.length; index -= 1) {
    streak += 1;
  }

  const allDone = done.length === FARD_KEYS.length;

  // Past prayers left unmarked on days the tracker was used: prayed and not ticked, or missed.
  const [qada, setQada] = useStoredState<QadaStore>("orbit:qada", EMPTY_QADA);
  const missed = unmarkedPrayers(getDone, prayerDay, now, calc, qada.fromTracker);
  const toggleAll = () => {
    for (const key of FARD_KEYS) {
      if (allDone || !done.includes(key)) toggle(selected, key);
    }
  };

  return (
    <Panel className="px-4 py-4">
      <div className="flex items-center justify-between gap-3 px-1">
        <div className="text-xs font-medium tracking-[0.12em] text-o-faint uppercase">
          {t("Prayer tracker")}
        </div>
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "week", label: t("Week") },
            { value: "month", label: t("Month") },
            ...(simple ? [] : [{ value: "stats" as const, label: t("Stats") }]),
          ]}
          className="w-52"
        />
      </div>

      {view === "month" ? (
        <div className="mt-3">
          <Constellation
            month={month}
            prayerDay={prayerDay}
            selectedKey={dayKey(selected)}
            getDone={getDone}
            onSelect={(day) => setSelectedKey(dayKey(day))}
            onMonthChange={setMonth}
          />
        </div>
      ) : null}

      {view === "stats" ? (
        <TrackerStatsView getDone={getDone} today={prayerDay} getQuality={getQuality} getSunnah={getSunnah} onStart={() => setView("week")} alerts={alerts} hijriMethod={hijriMethod} hijriAdjustment={hijriAdjustment} />
      ) : (
        <>
      <div className="mt-3 flex items-center justify-between gap-3 px-1">
        <div className="min-w-0 truncate text-[0.9375rem] font-semibold">
          {isToday && !lateNight
            ? t("Today")
            : formatDay(selected, { weekday: "long", day: "numeric", month: "short" })}
          {isToday && lateNight ? <span className="ms-1.5 font-normal text-o-muted">{t("· until Fajr")}</span> : null}
          <span className="ms-1.5 font-normal text-o-muted tabular-nums">
            {done.length}/{FARD_KEYS.length}
          </span>
        </div>
        <button
          type="button"
          onClick={toggleAll}
          className="h-8 shrink-0 whitespace-nowrap rounded-full bg-o-surface-2 px-3 text-xs font-medium text-o-muted transition hover:text-o-text active:scale-95"
        >
          {allDone ? t("Clear") : t("Mark all")}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {FARD_KEYS.map((key) => {
          const isDone = done.includes(key);
          const upcoming = isToday && selectedTimes[key].getTime() > now.getTime();

          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setFocus(isDone ? null : key);
                toggle(selected, key);
              }}
              aria-pressed={isDone}
              aria-label={t(isDone ? "{prayer} prayed" : "{prayer} not prayed", { prayer: prayerLabel(key, selected) })}
              className={cn(
                "relative flex flex-col items-center gap-1.5 rounded-2xl py-2.5 transition active:scale-95",
                isDone ? "bg-o-accent-soft" : "bg-o-surface-2/60 hover:bg-o-surface-2"
              )}
            >
              <span
                className={cn(
                  "grid h-8 w-8 place-items-center rounded-full border-[1.5px] transition-colors",
                  isDone
                    ? "border-o-accent bg-o-accent text-o-on-accent"
                    : upcoming
                      ? "border-dashed border-o-faint/50 text-transparent"
                      : "border-o-faint/70 text-transparent"
                )}
              >
                <Check key={isDone ? "done" : "open"} className={cn("h-4 w-4", isDone && "orbit-pop")} strokeWidth={3} />
              </span>
              {isDone && getQuality(selected, key) !== "ontime" ? (
                <span
                  className="absolute top-1.5 end-1.5 grid h-4 w-4 place-items-center rounded-full bg-o-surface text-o-accent"
                  aria-hidden="true"
                >
                  {getQuality(selected, key) === "jamaah" ? <Users className="h-2.5 w-2.5" /> : <Clock className="h-2.5 w-2.5" />}
                </span>
              ) : null}
              <span
                className={cn(
                  "max-w-full truncate px-1 text-[0.75rem] font-medium",
                  isDone ? "text-o-accent" : "text-o-text"
                )}
              >
                {prayerLabel(key, selected)}
              </span>
              <span className="-mt-1 text-[0.625rem] text-o-faint tabular-nums">
                {formatClock(selectedTimes[key], timeZone, hour12)}
              </span>
            </button>
          );
        })}
      </div>

      {focus && done.includes(focus) ? (
        <div className="mt-2 flex items-center gap-2 px-1">
          <span className="shrink-0 text-xs text-o-muted">{prayerLabel(focus, selected)}</span>
          <Segmented
            className="flex-1"
            value={getQuality(selected, focus)}
            onChange={(quality) => setQuality(selected, focus, quality)}
            options={[
              { value: "ontime", label: t("On time") },
              { value: "late", label: t("Late") },
              { value: "jamaah", label: t("Jamāʿah") },
            ]}
          />
        </div>
      ) : (
        <Tip
          id="tracker-quality"
          className="mt-2"
          text={t("Tap a prayed prayer again to undo; after marking, choose on time, late or in jamāʿah.")}
        />
      )}

      <div className="mt-3 px-1">
        <button
          type="button"
          onClick={() => setShowSunnah(!showSunnah)}
          aria-expanded={showSunnah}
          className="flex w-full items-center justify-between text-xs font-medium text-o-muted"
        >
          <span>
            {t("Sunnah prayers")} · <span className="tabular-nums">{getSunnah(selected).length}/{SUNNAH_KEYS.length}</span>
          </span>
          <ChevronDown className={cn("h-4 w-4 transition-transform", showSunnah && "rotate-180")} />
        </button>
        {showSunnah ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUNNAH_KEYS.map((key) => {
              const on = getSunnah(selected).includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleSunnah(selected, key)}
                  className={cn(
                    "h-8 rounded-full px-3 text-xs font-medium transition",
                    on ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-muted"
                  )}
                >
                  {t(SUNNAH_LABELS[key])}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {view === "week" && missed.length > 0 ? (
        <div className="mt-3 rounded-2xl bg-o-surface-2/70 p-3">
          <div className="text-xs font-semibold">
            {tn("{n} prayer this week isn't marked", "{n} prayers this week aren't marked", missed.length)}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {missed.slice(0, 6).map((slot) => (
              <button
                key={slot.key}
                type="button"
                onClick={() => toggle(slot.day, slot.prayer)}
                aria-label={t("Mark {prayer} on {day} as prayed", { prayer: prayerLabel(slot.prayer, slot.day), day: formatDay(slot.day, { weekday: "long" }) })}
                className="h-7 rounded-full bg-o-surface px-2.5 text-xs font-medium text-o-muted transition active:scale-95"
              >
                {prayerLabel(slot.prayer, slot.day)} · {formatDay(slot.day, { weekday: "short" })}
              </button>
            ))}
            {missed.length > 6 ? <span className="self-center text-xs text-o-faint">+{missed.length - 6}</span> : null}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-o-muted">{t("Tap the ones you prayed. If you missed them, add them to your qaḍāʾ.")}</p>
          <button
            type="button"
            onClick={() => {
              const before = qada;
              setQada((current) => addMissedPrayers(current, missed));
              showToast({
                text: tn("{n} prayer added to qaḍāʾ", "{n} prayers added to qaḍāʾ", missed.length),
                actionLabel: t("Undo"),
                onAction: () => setQada(before),
              });
            }}
            className="mt-2 h-9 w-full rounded-xl bg-o-accent-soft text-xs font-semibold text-o-accent transition active:scale-[0.98]"
          >
            {tn("Add {n} to qaḍāʾ", "Add {n} to qaḍāʾ", missed.length)}
          </button>
        </div>
      ) : null}

      {view === "week" ? (
        <>
          <div className="mt-4 grid grid-cols-7 gap-1">
            {days.map((day, index) => {
              const isSelected = dayKey(day) === selectedKey || (index === 6 && !days.some((d) => dayKey(d) === selectedKey));

              return (
                <button
                  key={dayKey(day)}
                  type="button"
                  onClick={() => setSelectedKey(dayKey(day))}
                  aria-pressed={isSelected}
                  aria-label={t("{day}: {count} of 5 prayed", { day: formatDay(day, { weekday: "long" }), count: counts[index] })}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl py-1.5 transition",
                    isSelected ? "bg-o-surface-2" : "hover:bg-o-surface-2/60"
                  )}
                >
                  <Ring ratio={counts[index] / FARD_KEYS.length} />
                  <span
                    className={cn(
                      "text-[0.6875rem]",
                      isSelected ? "font-semibold text-o-text" : "text-o-faint",
                      index === 6 && !isSelected && "text-o-accent"
                    )}
                  >
                    {formatDay(day, { weekday: "narrow" })}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between px-1 text-xs text-o-muted tabular-nums">
            <span>
              {total}/{days.length * FARD_KEYS.length}{" "}{t("this week")}
            </span>
            {streak > 0 ? (
              <span className="flex items-center gap-1 font-medium text-o-accent">
                <Flame className="h-3.5 w-3.5" />
                {tn("{n}-day streak", "{n}-day streak", streak)}
              </span>
            ) : (
              <span className="text-o-faint">{t("Tap a day to edit it")}</span>
            )}
          </div>
        </>
      ) : null}
        </>
      )}
    </Panel>
  );
}

/* ---------- Stats ---------- */

function StatTile({ icon, value, label }: { icon: ReactNode; value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-o-surface-2/70 px-3 py-3">
      <div className="flex items-center gap-1.5 text-o-accent">
        {icon}
        <span className="text-xl font-semibold tabular-nums text-o-text">{value}</span>
      </div>
      <div className="mt-0.5 text-[0.6875rem] leading-tight text-o-muted">{label}</div>
    </div>
  );
}

function TrackerStatsView({
  getDone,
  today,
  getQuality,
  getSunnah,
  onStart,
  alerts,
  hijriMethod,
  hijriAdjustment,
}: {
  getDone: (day: Date) => FardKey[];
  today: Date;
  getQuality: (day: Date, prayer: FardKey) => PrayerQuality;
  getSunnah: (day: Date) => SunnahKey[];
  onStart?: () => void;
  alerts?: PrayerTrackerProps["alerts"];
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
}) {
  const stats = getTrackerStats(getDone, today, { getQuality, getSunnah });

  if (stats.days === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title={t("No stats yet")}
        body={t("Tick off your prayers in Week view. Your streaks and a 30-day summary will appear here.")}
        action={onStart ? { label: t("Start in Week view"), onClick: onStart } : undefined}
      />
    );
  }

  // 12 weeks as columns, Monday at the top.
  const offset = (stats.heatmap[0].day.getDay() + 6) % 7;
  const cells = [...Array.from({ length: offset }, () => null), ...stats.heatmap];
  const shade = (count: number) => (count ? { opacity: 0.25 + (count / FARD_KEYS.length) * 0.75 } : undefined);

  return (
    <div className="mt-4 grid gap-4">
      <div className="grid grid-cols-3 gap-2">
        <StatTile icon={<Flame className="h-4 w-4" />} value={stats.currentStreak} label={t("day streak, all five")} />
        <StatTile icon={<Trophy className="h-4 w-4" />} value={stats.bestStreak} label={t("best streak")} />
        <StatTile icon={<Sunrise className="h-4 w-4" />} value={stats.fajrStreak} label={t("days of Fajr in a row")} />
        <StatTile icon={<Clock className="h-4 w-4" />} value={Math.round(stats.onTimeRate * 100)} label={t("% on time")} />
        <StatTile icon={<Users className="h-4 w-4" />} value={stats.jamaah} label={t("in jamāʿah, 30 days")} />
        <StatTile icon={<Sparkles className="h-4 w-4" />} value={stats.sunnahWeek} label={t("sunnah prayers this week")} />
      </div>

      <PeriodReview
        today={today}
        getDone={getDone}
        getQuality={getQuality}
        getSunnah={getSunnah}
        hijriMethod={hijriMethod}
        hijriAdjustment={hijriAdjustment}
      />

      <div>
        <div className="flex items-baseline justify-between px-1">
          <span className="text-sm font-semibold">
            {tn("Last {n} day", "Last {n} days", stats.days)}
          </span>
          <span className="text-xs text-o-muted tabular-nums">
            {stats.prayed}/{stats.possible} · {tn("{n} full day", "{n} full days", stats.fullDays)}
          </span>
        </div>
        <div className="mt-3 grid gap-2">
          {FARD_KEYS.map((key) => {
            const percent = Math.round(stats.perPrayer[key].rate * 100);
            return (
              <div key={key} className="grid grid-cols-[64px_1fr_40px] items-center gap-2 text-xs">
                <span className={cn("font-medium", key === stats.weakest && "text-o-accent")}>{prayerLabel(key)}</span>
                <span className="h-2 overflow-hidden rounded-full bg-o-surface-2">
                  <span
                    className="block h-full rounded-full bg-o-accent transition-[width] duration-500"
                    style={{ width: `${percent}%` }}
                  />
                </span>
                <span className="text-end text-o-muted tabular-nums">{percent}%</span>
              </div>
            );
          })}
        </div>
        {stats.weakest ? (
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-o-surface-2/70 px-3 py-2.5">
            <p className="min-w-0 flex-1 text-xs leading-relaxed text-o-muted">
              {alerts?.isOn(stats.weakest)
                ? t("{prayer} is the prayer you log least. Its alert is on; a jamāʿah alert can help too.", { prayer: prayerLabel(stats.weakest) })
                : t("{prayer} is the prayer you log least. An alert for it can help.", { prayer: prayerLabel(stats.weakest) })}
            </p>
            {alerts && !alerts.isOn(stats.weakest) ? (
              <button
                type="button"
                onClick={() => stats.weakest && alerts.turnOn(stats.weakest)}
                className="h-8 shrink-0 rounded-full bg-o-accent px-3 text-xs font-semibold text-o-on-accent transition active:scale-95"
              >
                {t("Turn on its alert")}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div>
        <div className="px-1 text-sm font-semibold">{t("Last 12 weeks")}</div>
        <div className="mt-2 grid grid-flow-col grid-rows-7 gap-[3px]" aria-label={t("Prayers logged per day over 12 weeks")}>
          {cells.map((cell, index) =>
            cell ? (
              <span
                key={index}
                title={`${formatDay(cell.day, { weekday: "short", day: "numeric", month: "short" })}: ${cell.count}/5`}
                className={cn("aspect-square rounded-[3px]", cell.count === 0 ? "bg-o-surface-2" : "bg-o-accent")}
                // Size as well as shade, so the count reads without relying on colour.
                style={cell.count ? { ...shade(cell.count), transform: `scale(${0.55 + (0.45 * cell.count) / FARD_KEYS.length})` } : undefined}
              />
            ) : (
              <span key={index} />
            )
          )}
        </div>
        <div className="mt-2 flex items-center justify-end gap-1 px-1 text-[0.625rem] text-o-faint">
          {t("Fewer")}
          {[0, 1, 3, 5].map((count) => (
            <span
              key={count}
              className={cn("h-2.5 w-2.5 rounded-[2px]", count ? "bg-o-accent" : "bg-o-surface-2")}
              style={shade(count)}
            />
          ))}
          {t("More")}
        </div>
      </div>
    </div>
  );
}

/* ---------- Hijri year and Ramadan reviews ---------- */

function PeriodReview({
  today,
  getDone,
  getQuality,
  getSunnah,
  hijriMethod,
  hijriAdjustment,
}: {
  today: Date;
  getDone: (day: Date) => FardKey[];
  getQuality: (day: Date, prayer: FardKey) => PrayerQuality;
  getSunnah: (day: Date) => SunnahKey[];
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
}) {
  const [fasts] = useStoredState<{ kept: string[] }>("orbit:fasts", { kept: [] });
  const [period, setPeriod] = useState<"year" | "ramadan">("year");
  const hijri = getHijriParts(today, hijriMethod, hijriAdjustment);
  // This Hijri year so far, from 1 Muḥarram to today.
  const yearDays: Date[] = [];
  for (let offset = 0; offset < 360; offset += 1) {
    const day = shiftDay(today, -offset);
    if (getHijriParts(day, hijriMethod, hijriAdjustment).year !== hijri.year) break;
    yearDays.unshift(day);
  }
  // The latest Ramadan (the current one while it lasts).
  const ramadanYear = hijri.month >= 9 ? hijri.year : hijri.year - 1;
  const ramadanDays = ramadanDaysOf(ramadanYear, today, hijriMethod, hijriAdjustment).map((key) => {
    const [year, month, date] = key.split("-").map(Number);
    return new Date(year, month - 1, date, 12);
  });
  const year = summarizePeriod(yearDays, getDone, getQuality, getSunnah);
  const ramadan = summarizePeriod(ramadanDays, getDone, getQuality, getSunnah);
  const fastsKept = fasts.kept.filter((entry) => entry.startsWith(`${ramadanYear}:`)).length;
  const hasRamadan = ramadan.loggedDays > 0 || fastsKept > 0;
  if (year.loggedDays === 0 && !hasRamadan) return null;
  const shown = period === "ramadan" && hasRamadan ? ramadan : year;

  return (
    <div className="rounded-2xl bg-o-surface-2/50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{t("Your review")}</span>
        {hasRamadan ? (
          <Segmented
            className="w-56"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "year", label: t("{year} AH", { year: hijri.year }) },
              { value: "ramadan", label: t("Ramadan {year}", { year: ramadanYear }) },
            ]}
          />
        ) : (
          <span className="text-xs text-o-muted">{t("{year} AH so far", { year: hijri.year })}</span>
        )}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatTile icon={<Check className="h-4 w-4" />} value={shown.prayed} label={t("prayers marked")} />
        <StatTile icon={<Trophy className="h-4 w-4" />} value={shown.fullDays} label={t("days with all five")} />
        <StatTile icon={<Users className="h-4 w-4" />} value={shown.jamaah} label={t("in jamāʿah")} />
        <StatTile icon={<Sparkles className="h-4 w-4" />} value={shown.sunnah} label={t("sunnah prayers")} />
        {period === "ramadan" && hasRamadan ? (
          <StatTile icon={<Flame className="h-4 w-4" />} value={fastsKept} label={tn("fast kept of {n}", "fasts kept of {n}", ramadanDays.length)} />
        ) : (
          <StatTile icon={<Clock className="h-4 w-4" />} value={shown.loggedDays} label={tn("day logged of {n}", "days logged of {n}", shown.days)} />
        )}
      </div>
    </div>
  );
}
