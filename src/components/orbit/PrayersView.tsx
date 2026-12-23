import { useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { HorizonScene } from "@/components/orbit/HorizonScene";
import { LinkRow, Segmented } from "@/components/orbit/primitives";
import { showToast } from "@/components/orbit/Toast";
import { useNow } from "@/hooks/orbit/useNow";
import { useSize, useSkyAtTop } from "@/hooks/orbit/useScene";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { isRtl, t, tn } from "@/lib/i18n";
import { moonPhaseAngle, moonPosition } from "@/lib/orbit/celestial";
import { addMissedPrayers, EMPTY_QADA, ramadanDaysOf, unmarkedPrayers, type QadaStore } from "@/lib/orbit/qada";
import {
  dayKey,
  FARD_KEYS,
  getPrayerDay,
  isSameDay,
  prayerLabel,
  shiftDay,
  type FardKey,
  type PrayerCalculator,
} from "@/lib/orbit/schedule";
import { formatDay, formatHijri, getDateInTimeZone, getHijriParts } from "@/lib/orbit/time";
import {
  getTrackerStats,
  heatWeeks,
  summarizePeriod,
  SUNNAH_KEYS,
  SUNNAH_LABELS,
  type PrayerQuality,
  type SunnahKey,
} from "@/lib/orbit/trackerStats";
import type { HijriMethodKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { useBackHandler } from "@/services/native";

export type TrackerActions = {
  getDone: (day: Date) => FardKey[];
  toggle: (day: Date, prayer: FardKey) => void;
  getQuality: (day: Date, prayer: FardKey) => PrayerQuality;
  setQuality: (day: Date, prayer: FardKey, quality: PrayerQuality) => void;
  getSunnah: (day: Date) => SunnahKey[];
  toggleSunnah: (day: Date, sunnah: SunnahKey) => void;
  /** Simple mode: no statistics. */
  simple?: boolean;
  /** Prayer alerts, so the statistics can offer one for the prayer you log least. */
  alerts?: { isOn: (prayer: FardKey) => boolean; turnOn: (prayer: FardKey) => void };
};

type PrayersViewProps = {
  look: HorizonLook;
  onSkyAtTop?: (atTop: boolean) => void;
  tracker: TrackerActions;
  calc: PrayerCalculator;
  timeZone: string;
  latitude: number;
  longitude: number;
  locationLabel: string;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  onBack: () => void;
  /** Goes to Worship → Qaḍāʾ. */
  onOpenQada: () => void;
};

const WEEKS = 12;
const HEADING = "whitespace-nowrap text-[1.25rem] font-medium tracking-tight lg:text-[1.375rem]";
const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-o-accent";

/** Earlier and later, around the dates in view. */
function Pager({
  label,
  earlier,
  later,
  onEarlier,
  onLater,
}: {
  label: string;
  earlier: string;
  later: string;
  onEarlier: () => void;
  /** Null at the present: there is nothing later. */
  onLater: (() => void) | null;
}) {
  const button = cn("grid h-11 w-11 place-items-center rounded-full text-o-muted disabled:opacity-30", FOCUS);
  return (
    <div className="-me-3 ms-auto flex items-center">
      <span className="me-1 whitespace-nowrap text-[0.9375rem] text-o-muted tabular-nums">{label}</span>
      <button type="button" aria-label={earlier} onClick={onEarlier} className={button}>
        <ChevronLeft className="h-[1.125rem] w-[1.125rem] rtl:rotate-180" />
      </button>
      <button
        type="button"
        aria-label={later}
        onClick={onLater ?? undefined}
        disabled={!onLater}
        className={cn(button, "-ms-2")}
      >
        <ChevronRight className="h-[1.125rem] w-[1.125rem] rtl:rotate-180" />
      </button>
    </div>
  );
}

const rangeLabel = (from: Date, to: Date) =>
  from.getMonth() === to.getMonth()
    ? `${formatDay(from, { day: "numeric" })} – ${formatDay(to, { day: "numeric", month: "short" })}`
    : `${formatDay(from, { day: "numeric", month: "short" })} – ${formatDay(to, { day: "numeric", month: "short" })}`;

/** One prayer: filled when prayed, half when late, ringed when prayed in congregation. */
function PrayerDot({ state }: { state: PrayerQuality | "open" | "coming" }) {
  if (state === "coming") return <span className="h-1 w-1 rounded-full bg-o-faint/60" />;
  if (state === "open") return <span className="h-3 w-3 rounded-full border-[1.5px] border-o-faint" />;
  if (state === "late")
    return (
      <span className="h-3 w-3 overflow-hidden rounded-full border-[1.5px] border-o-accent">
        <span className="block h-full w-1/2 bg-o-accent" />
      </span>
    );
  return (
    <span
      className={cn(
        "h-3 w-3 rounded-full bg-o-accent",
        state === "jamaah" && "ring-[1.5px] ring-o-accent ring-offset-2 ring-offset-o-bg",
      )}
    />
  );
}

export function PrayersView({
  look,
  onSkyAtTop,
  tracker,
  calc,
  timeZone,
  latitude,
  longitude,
  locationLabel,
  hijriMethod,
  hijriAdjustment,
  onBack,
  onOpenQada,
}: PrayersViewProps) {
  useBackHandler(onBack);
  const [ref, { width, height }] = useSize({ width: 375, height: 220 });
  useSkyAtTop(ref, onSkyAtTop);
  const wide = width >= 1024;
  const now = useNow(30000);
  const today = getDateInTimeZone(now, timeZone);
  // Between midnight and Fajr the prayer day is still yesterday (its Isha is not over yet).
  const prayerDay = getPrayerDay(now, today, calc);
  const times = calc(today);
  const { getDone, getQuality, getSunnah } = tracker;

  const [weeksBack, setWeeksBack] = useState(0);
  const [picked, setPicked] = useState<{ day: Date; prayer: FardKey | null }>({ day: prayerDay, prayer: null });
  const [heatBack, setHeatBack] = useState(0);
  const table = useRef<HTMLElement>(null);

  const weekEnd = shiftDay(prayerDay, -7 * weeksBack);
  const week = Array.from({ length: 7 }, (_, index) => shiftDay(weekEnd, index - 6));
  // The picked day is always one of the seven in view.
  const selected = week.find((day) => isSameDay(day, picked.day)) ?? weekEnd;
  const done = getDone(selected);
  const focus = isSameDay(selected, picked.day) && picked.prayer && done.includes(picked.prayer) ? picked.prayer : null;
  const total = week.reduce((sum, day) => sum + getDone(day).length, 0);
  const isComing = (day: Date, prayer: FardKey) =>
    isSameDay(day, prayerDay) && calc(day)[prayer].getTime() > now.getTime();
  const qualities = week.flatMap((day) => getDone(day).map((prayer) => getQuality(day, prayer)));

  const [qada, setQada] = useStoredState<QadaStore>("orbit:qada", EMPTY_QADA);
  const owed = FARD_KEYS.reduce((sum, key) => sum + (qada.owed[key] ?? 0), 0);
  // Prayers left unmarked on days the tracker was used: prayed and not ticked, or missed.
  const missed = unmarkedPrayers(getDone, prayerDay, now, calc, qada.fromTracker);

  // Marking the whole day leaves out prayers whose time hasn't come.
  const markable = FARD_KEYS.filter((key) => !isComing(selected, key));
  const allDone = markable.length > 0 && markable.every((key) => done.includes(key));

  const goToWeek = (back: number) => {
    setWeeksBack(back);
    setPicked({ day: shiftDay(prayerDay, -7 * back), prayer: null });
  };
  const openDay = (day: Date) => {
    const daysBack = Math.round((prayerDay.getTime() - day.getTime()) / 86400000);
    setWeeksBack(Math.floor(daysBack / 7));
    setPicked({ day, prayer: null });
    if (!wide) table.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  const heat = heatWeeks(prayerDay, WEEKS, heatBack);
  const minute = Math.floor(now.getTime() / 60000);
  const moon = useMemo(() => {
    const at = new Date(minute * 60000);
    return { ...moonPosition(at, latitude, longitude), phase: moonPhaseAngle(at) / 360, south: latitude < 0 };
  }, [minute, latitude, longitude]);
  const hijriDay = now.getTime() >= times.maghrib.getTime() ? shiftDay(today, 1) : today;

  return (
    <div className="orbit-fade">
      <section
        ref={ref}
        className={cn("orbit-horizon relative overflow-hidden", look.style === "plain" ? "text-o-text" : "text-white")}
      >
        <HorizonScene
          quiet
          style={look.style}
          tokens={look.tokens}
          dark={look.dark}
          now={now}
          times={times}
          width={width}
          height={height}
          horizon={height - (wide ? 52 : 34)}
          up={wide ? 96 : 62}
          down={30}
          scale={wide ? 1.2 : 0.72}
          moon={moon}
        />
        <div className="orbit-page relative">
          <div className="flex min-h-11 items-start justify-between gap-4 text-[0.9375rem]">
            <button
              type="button"
              onClick={onBack}
              className="-ms-2 flex min-h-11 items-center gap-1 rounded-lg pe-3 outline-none focus-visible:ring-2 focus-visible:ring-current active:opacity-70 lg:hidden"
            >
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
              {t("Today")}
            </button>
            <p className="ms-auto hidden pt-2 lg:block">
              {t(locationLabel)}
              {t(", ")}
              {formatHijri(getHijriParts(hijriDay, hijriMethod, hijriAdjustment))}
            </p>
          </div>
          <h1 className="mt-2 text-[2.5rem] leading-none font-medium tracking-[-0.03em] lg:mt-10 lg:text-[4.25rem]">
            {t("Your prayers")}
          </h1>
        </div>
        <div className="h-[7.25rem] lg:h-[11rem]" />
      </section>

      <div className="orbit-page grid grid-cols-1 items-start gap-10 pt-2 lg:grid-cols-[1.25fr_1fr] lg:gap-24 lg:pt-4">
        <div className="grid grid-cols-1 gap-6">
          <dl className="flex flex-wrap items-baseline gap-x-10 gap-y-2">
            <Figure value={total} label={weeksBack ? t("of 35 that week") : t("of 35 this week")} />
            {owed > 0 ? <Figure value={owed} label={t("qaḍāʾ left")} /> : null}
          </dl>

          <section ref={table} className="scroll-mt-4" aria-labelledby="prayers-week">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <h2 id="prayers-week" className={HEADING}>
                {weeksBack ? t("Week") : t("This week")}
              </h2>
              <Pager
                label={rangeLabel(week[0], week[6])}
                earlier={t("Previous week")}
                later={t("Next week")}
                onEarlier={() => goToWeek(weeksBack + 1)}
                onLater={weeksBack ? () => goToWeek(weeksBack - 1) : null}
              />
            </div>
            <table className="mt-1 w-full table-fixed border-collapse">
              <thead>
                <tr>
                  <td className="w-[4.75rem] lg:w-36" />
                  {week.map((day) => {
                    const active = isSameDay(day, selected);
                    return (
                      <th key={dayKey(day)} scope="col" className="p-0 font-normal">
                        <button
                          type="button"
                          onClick={() => setPicked({ day, prayer: null })}
                          aria-pressed={active}
                          aria-label={t("{day}: {count} of 5 prayed", {
                            day: formatDay(day, { weekday: "long", day: "numeric", month: "long" }),
                            count: getDone(day).length,
                          })}
                          className={cn(
                            "h-11 w-full rounded-t-xl text-[0.9375rem]",
                            FOCUS,
                            active ? "bg-o-surface-2 font-semibold text-o-text" : "text-o-muted hover:text-o-text",
                          )}
                        >
                          {formatDay(day, { weekday: wide && !isRtl() ? "short" : "narrow" })}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {FARD_KEYS.map((prayer, row) => (
                  <tr key={prayer}>
                    <th scope="row" className="p-0 text-start text-base font-medium lg:text-[1.125rem]">
                      {prayerLabel(prayer)}
                    </th>
                    {week.map((day) => {
                      const prayed = getDone(day).includes(prayer);
                      const coming = !prayed && isComing(day, prayer);
                      const active = isSameDay(day, selected);
                      const name = t("{prayer}, {day}", {
                        prayer: prayerLabel(prayer, day),
                        day: formatDay(day, { weekday: "long" }),
                      });
                      return (
                        <td key={dayKey(day)} className="p-0">
                          <button
                            type="button"
                            disabled={coming}
                            aria-pressed={prayed}
                            aria-label={name}
                            onClick={() => {
                              // A prayed one opens its details first, so a slip of the finger never removes it.
                              if (!prayed) tracker.toggle(day, prayer);
                              setPicked({ day, prayer });
                            }}
                            className={cn(
                              "grid h-11 w-full place-items-center transition lg:h-[3.25rem]",
                              FOCUS,
                              active && "bg-o-surface-2",
                              active && row === FARD_KEYS.length - 1 && "rounded-b-xl",
                              !coming && "active:scale-90",
                            )}
                          >
                            <PrayerDot state={prayed ? getQuality(day, prayer) : coming ? "coming" : "open"} />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            {qualities.some((quality) => quality !== "ontime") ? (
              <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-o-muted">
                <span className="flex items-center gap-2">
                  <PrayerDot state="late" /> {t("Late")}
                </span>
                <span className="flex items-center gap-2.5 ps-0.5">
                  <PrayerDot state="jamaah" /> {t("Jamāʿah")}
                </span>
              </p>
            ) : null}
          </section>

          <section aria-label={formatDay(selected, { weekday: "long", day: "numeric", month: "long" })}>
            <div className="flex min-h-11 items-center justify-between gap-3">
              <h2 className="min-w-0 text-base font-medium">
                {focus ? `${prayerLabel(focus, selected)}${t(", ")}` : null}
                {formatDay(selected, { weekday: "long", day: "numeric", month: focus ? "short" : "long" })}
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (focus) tracker.toggle(selected, focus);
                  else for (const key of markable) if (allDone || !done.includes(key)) tracker.toggle(selected, key);
                  setPicked({ day: selected, prayer: null });
                }}
                className={cn(
                  "h-10 shrink-0 rounded-[0.625rem] bg-o-surface-2 px-3.5 text-sm font-medium transition active:scale-95",
                  FOCUS,
                )}
              >
                {focus ? t("Not prayed") : allDone ? t("Clear") : t("Mark all")}
              </button>
            </div>
            {focus ? (
              <Segmented
                className="mt-2"
                value={getQuality(selected, focus)}
                onChange={(quality) => tracker.setQuality(selected, focus, quality)}
                options={[
                  { value: "ontime", label: t("On time") },
                  { value: "late", label: t("Late") },
                  { value: "jamaah", label: t("Jamāʿah") },
                ]}
              />
            ) : (
              <p className="text-[0.9375rem] text-o-muted">{t("Tap a dot to change it.")}</p>
            )}
          </section>

          {weeksBack === 0 && missed.length > 0 ? (
            <section className="border-t border-o-line pt-5">
              <h2 className="text-base font-medium">
                {tn("{n} prayer this week isn't marked", "{n} prayers this week aren't marked", missed.length)}
              </h2>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-o-muted">
                {t("Tap the ones you prayed. If you missed them, add them to your qaḍāʾ.")}
              </p>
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
                className={cn(
                  "mt-3 h-10 rounded-[0.625rem] bg-o-accent-soft px-4 text-sm font-medium text-o-accent transition active:scale-[0.98]",
                  FOCUS,
                )}
              >
                {tn("Add {n} to qaḍāʾ", "Add {n} to qaḍāʾ", missed.length)}
              </button>
            </section>
          ) : null}

          <section aria-labelledby="prayers-sunnah" className="border-t border-o-line pt-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="prayers-sunnah" className="text-base font-medium">
                {t("Sunnah prayers")}
              </h2>
              <span className="text-[0.9375rem] text-o-muted tabular-nums">
                {t("{n} of {total}", { n: getSunnah(selected).length, total: SUNNAH_KEYS.length })}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUNNAH_KEYS.map((key) => {
                const on = getSunnah(selected).includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => tracker.toggleSunnah(selected, key)}
                    className={cn(
                      "h-10 rounded-[0.625rem] px-3.5 text-sm font-medium transition active:scale-95",
                      FOCUS,
                      on ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-text",
                    )}
                  >
                    {t(SUNNAH_LABELS[key])}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="border-t border-o-line">
            <LinkRow
              title={t("Make up a missed prayer")}
              value={owed ? t("{n} left", { n: owed }) : undefined}
              onClick={onOpenQada}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-10">
          <section aria-labelledby="prayers-heat">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <h2 id="prayers-heat" className={HEADING}>
                {heatBack ? t("12 weeks") : t("Last 12 weeks")}
              </h2>
              <Pager
                label={heatBack ? rangeLabel(heat[0][0], heat[WEEKS - 1][6]) : ""}
                earlier={t("Earlier weeks")}
                later={t("Later weeks")}
                onEarlier={() => setHeatBack(heatBack + 1)}
                onLater={heatBack ? () => setHeatBack(heatBack - 1) : null}
              />
            </div>
            <div className="mt-2 grid grid-cols-[auto_1fr] gap-x-3">
              <div className="grid grid-rows-7 text-sm text-o-muted" aria-hidden="true">
                {heat[0].map((day) => (
                  <span key={day.getDay()} className="flex h-7 items-center lg:h-8">
                    {formatDay(day, { weekday: "short" })}
                  </span>
                ))}
              </div>
              <div className="grid grid-flow-col grid-cols-12 grid-rows-7" role="group" aria-labelledby="prayers-heat">
                {heat.flat().map((day) => {
                  if (day.getTime() > prayerDay.getTime() && !isSameDay(day, prayerDay)) {
                    return <span key={dayKey(day)} className="h-7 lg:h-8" />;
                  }
                  const count = getDone(day).length;
                  const size = count ? 0.3125 + count * 0.125 : 0.25;
                  return (
                    <button
                      key={dayKey(day)}
                      type="button"
                      onClick={() => openDay(day)}
                      aria-label={t("{day}: {count} of 5 prayed", {
                        day: formatDay(day, { weekday: "short", day: "numeric", month: "short", year: "numeric" }),
                        count,
                      })}
                      className={cn(
                        "grid h-7 place-items-center rounded-md lg:h-8",
                        FOCUS,
                        isSameDay(day, selected) && "bg-o-surface-2",
                      )}
                    >
                      <span
                        className={cn("rounded-full", count ? "bg-o-accent" : "bg-o-faint/60")}
                        style={{ width: `${size}rem`, height: `${size}rem`, opacity: count ? 0.5 + count * 0.1 : 1 }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="mt-2 text-sm text-o-muted">{t("A larger dot means more of the five were prayed.")}</p>
          </section>

          {tracker.simple ? null : (
            <Statistics
              tracker={tracker}
              today={prayerDay}
              hijriMethod={hijriMethod}
              hijriAdjustment={hijriAdjustment}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-baseline gap-2.5">
      <dt className="order-2 text-base text-o-muted">{label}</dt>
      <dd className="order-1 text-[2.5rem] leading-none font-medium tracking-tight tabular-nums lg:text-[3.25rem]">
        {value}
      </dd>
    </div>
  );
}

/* ---------- Statistics ---------- */

function Line({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 border-b border-o-line py-2 text-[0.9375rem]">
      <dt className="text-o-muted">{label}</dt>
      <dd className="shrink-0 font-medium tabular-nums">{value}</dd>
    </div>
  );
}

function Statistics({
  tracker,
  today,
  hijriMethod,
  hijriAdjustment,
}: {
  tracker: TrackerActions;
  today: Date;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
}) {
  const { getDone, getQuality, getSunnah, alerts } = tracker;
  // The day object is new on every render; its time isn't.
  const day = today.getTime();
  const stats = useMemo(
    () => getTrackerStats(getDone, new Date(day), { getQuality, getSunnah }),
    [getDone, getQuality, getSunnah, day],
  );
  if (stats.days === 0) return null;
  const { weakest } = stats;

  return (
    <>
      <section aria-labelledby="prayers-30">
        <h2 id="prayers-30" className={HEADING}>
          {tn("Last {n} day", "Last {n} days", stats.days)}
        </h2>
        <dl className="mt-3 grid gap-2.5">
          {FARD_KEYS.map((key) => {
            const percent = Math.round(stats.perPrayer[key].rate * 100);
            return (
              <div key={key} className="grid grid-cols-[4.75rem_1fr_3rem] items-center gap-3 text-[0.9375rem]">
                <dt>{prayerLabel(key)}</dt>
                <span className="h-1 overflow-hidden rounded-full bg-o-surface-2" aria-hidden="true">
                  <span className="block h-full rounded-full bg-o-accent" style={{ width: `${percent}%` }} />
                </span>
                <dd className="text-end text-o-muted tabular-nums">{percent}%</dd>
              </div>
            );
          })}
        </dl>
        {weakest ? (
          <div className="mt-4">
            <p className="text-[0.9375rem] leading-relaxed text-o-muted">
              {alerts?.isOn(weakest)
                ? t("{prayer} is the prayer you log least. Its alert is on; a jamāʿah alert can help too.", {
                    prayer: prayerLabel(weakest),
                  })
                : t("{prayer} is the prayer you log least. An alert for it can help.", {
                    prayer: prayerLabel(weakest),
                  })}
            </p>
            {alerts && !alerts.isOn(weakest) ? (
              <button
                type="button"
                onClick={() => alerts.turnOn(weakest)}
                className={cn(
                  "mt-2 h-10 rounded-[0.625rem] bg-o-surface-2 px-3.5 text-sm font-medium transition active:scale-95",
                  FOCUS,
                )}
              >
                {t("Turn on its alert")}
              </button>
            ) : null}
          </div>
        ) : null}
        <dl className="mt-4 border-t border-o-line">
          <Line label={t("Days in a row with all five")} value={stats.currentStreak} />
          <Line label={t("Longest run of full days")} value={stats.bestStreak} />
          <Line label={t("Days in a row with Fajr")} value={stats.fajrStreak} />
          <Line label={t("Prayed on time")} value={`${Math.round(stats.onTimeRate * 100)}%`} />
          <Line label={t("Prayed in jamāʿah")} value={stats.jamaah} />
          <Line label={t("Sunnah prayers, last 7 days")} value={stats.sunnahWeek} />
        </dl>
      </section>
      <PeriodReview tracker={tracker} today={today} hijriMethod={hijriMethod} hijriAdjustment={hijriAdjustment} />
    </>
  );
}

/** The Hijri year so far, and the latest Ramadan. */
function PeriodReview({
  tracker: { getDone, getQuality, getSunnah },
  today,
  hijriMethod,
  hijriAdjustment,
}: {
  tracker: TrackerActions;
  today: Date;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
}) {
  const [fasts] = useStoredState<{ kept: string[] }>("orbit:fasts", { kept: [] });
  const [period, setPeriod] = useState<"year" | "ramadan">("year");
  const time = today.getTime();
  const { hijri, yearDays, ramadanYear, ramadanDays } = useMemo(() => {
    const today = new Date(time);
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
    return { hijri, yearDays, ramadanYear, ramadanDays };
  }, [time, hijriMethod, hijriAdjustment]);
  const year = summarizePeriod(yearDays, getDone, getQuality, getSunnah);
  const ramadan = summarizePeriod(ramadanDays, getDone, getQuality, getSunnah);
  const fastsKept = fasts.kept.filter((entry) => entry.startsWith(`${ramadanYear}:`)).length;
  const hasRamadan = ramadan.loggedDays > 0 || fastsKept > 0;
  if (year.loggedDays === 0 && !hasRamadan) return null;
  const isRamadan = period === "ramadan" && hasRamadan;
  const shown = isRamadan ? ramadan : year;
  const outOf = (n: number, total: number) => t("{n} of {total}", { n, total });

  return (
    <section aria-labelledby="prayers-review">
      <h2 id="prayers-review" className={HEADING}>
        {hasRamadan ? t("Your review") : t("{year} AH so far", { year: hijri.year })}
      </h2>
      {hasRamadan ? (
        <Segmented
          className="mt-3"
          value={period}
          onChange={setPeriod}
          options={[
            { value: "year", label: t("{year} AH", { year: hijri.year }) },
            { value: "ramadan", label: t("Ramadan {year}", { year: ramadanYear }) },
          ]}
        />
      ) : null}
      <dl className="mt-2">
        <Line label={t("Prayers marked")} value={shown.prayed} />
        <Line label={t("Days with all five")} value={shown.fullDays} />
        <Line label={t("Prayed in jamāʿah")} value={shown.jamaah} />
        <Line label={t("Sunnah prayers")} value={shown.sunnah} />
        {isRamadan ? (
          <Line label={t("Fasts kept")} value={outOf(fastsKept, ramadanDays.length)} />
        ) : (
          <Line label={t("Days logged")} value={outOf(shown.loggedDays, shown.days)} />
        )}
      </dl>
    </section>
  );
}
