import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Moon, MoonStar, Sparkles, CalendarPlus } from "lucide-react";

import { Panel, Segmented } from "@/components/orbit/primitives";
import { PrayerTimesList } from "@/components/orbit/PrayerTimesList";
import { useNow } from "@/hooks/orbit/useNow";
import {
  formatDaysAway,
  getIslamicEvents,
  getUpcomingEvents,
  isWhiteDay,
} from "@/lib/orbit/events";
import {
  PRAYER_KEYS,
  PRAYER_LABELS,
  dayKey,
  getMonthDays,
  getNightTimes,
  isSameDay,
  type PrayerCalculator,
} from "@/lib/orbit/schedule";
import {
  formatClock,
  formatDay,
  formatHijri,
  getDateInTimeZone,
  getHijriParts,
} from "@/lib/orbit/time";
import { getRamadanCalendar } from "@/lib/orbit/ramadan";
import type { RamadanSettings } from "@/lib/orbit/settings";
import { getCrescentWatch } from "@/lib/orbit/sighting";
import type { HijriMethodKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { getLanguage, t, tn } from "@/lib/i18n";
import { buildCalendar } from "@/lib/orbit/ics";
import { shareTextFile } from "@/services/backup";
import { logError } from "@/services/errorLog";

type MonthViewProps = {
  calc: PrayerCalculator;
  timeZone: string;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  hour12: boolean;
  latitude: number;
  longitude: number;
  ramadan: RamadanSettings;
  locationLabel: string;
};

type Mode = "calendar" | "list" | "ramadan";

function RamadanTimetable({
  calc,
  today,
  timeZone,
  hour12,
  hijriMethod,
  hijriAdjustment,
  imsakMinutes,
}: {
  calc: PrayerCalculator;
  today: Date;
  timeZone: string;
  hour12: boolean;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  imsakMinutes: number;
}) {
  const todayKey = dayKey(today);
  const ramadan = useMemo(
    () => getRamadanCalendar(today, calc, hijriMethod, hijriAdjustment, imsakMinutes),
    // today is derived from todayKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayKey, calc, hijriMethod, hijriAdjustment, imsakMinutes]
  );
  const listRef = useRef<HTMLTableElement>(null);

  useEffect(() => {
    listRef.current?.querySelector('[aria-current="date"]')?.scrollIntoView({ block: "center" });
  }, [ramadan]);

  if (!ramadan || ramadan.days.length === 0) {
    return (
      <Panel className="p-5 text-sm text-o-muted">{t("The next Ramadan could not be worked out for this location.")}</Panel>
    );
  }

  const first = ramadan.days[0];
  const last = ramadan.days[ramadan.days.length - 1];
  const daysUntil = Math.round((first.day.getTime() - today.getTime()) / 86400000);
  const ongoing = daysUntil <= 0 && today.getTime() <= last.day.getTime();
  const longest = ramadan.days.reduce((max, entry) => Math.max(max, entry.iftar.getTime() - entry.fajr.getTime()), 0);
  const shortest = ramadan.days.reduce(
    (min, entry) => Math.min(min, entry.iftar.getTime() - entry.fajr.getTime()),
    Number.POSITIVE_INFINITY
  );
  const hours = (ms: number) => `${Math.floor(ms / 3600000)}h ${Math.round((ms % 3600000) / 60000)}m`;
  const compactHours = (ms: number) => {
    const minutes = Math.round(ms / 60000);
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
  };

  return (
    <>
      <Panel className="flex items-center gap-3.5 p-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-o-accent-soft text-o-accent">
          <MoonStar className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className="text-[0.9375rem] font-semibold">
            {t("Ramadan")}{" "}{ramadan.year} ·{" "}
            {ongoing ? t("in progress") : daysUntil === 1 ? t("starts tomorrow") : t("starts in {n} days", { n: daysUntil })}
          </div>
          <div className="mt-0.5 text-sm text-o-muted">
            {formatDay(first.day, { day: "numeric", month: "short" })} –{" "}
            {formatDay(last.day, { day: "numeric", month: "short", year: "numeric" })}{" "}{t("· fasts of")}{" "}{hours(shortest)}
            {shortest !== longest ? ` to ${hours(longest)}` : ""}
          </div>
        </div>
      </Panel>

      <Panel className="overflow-clip">
        <table ref={listRef} className="w-full table-fixed text-center text-[0.8125rem] tabular-nums">
          <thead className="sticky top-0 bg-o-surface">
            <tr className="border-b border-o-line text-[0.6875rem] text-o-faint">
              <th className="w-[26%] py-2.5 ps-3 text-start font-medium">{t("Day")}</th>
              {imsakMinutes > 0 ? <th className="py-2.5 font-medium">{t("Imsak")}</th> : null}
              <th className="py-2.5 font-medium">{t("Fajr")}</th>
              <th className="py-2.5 font-medium">{t("Iftar")}</th>
              <th className="py-2.5 pe-3 text-end font-medium">{t("Fast")}</th>
            </tr>
          </thead>
          <tbody>
            {ramadan.days.map((entry) => {
              const isToday = isSameDay(entry.day, today);
              const lastTen = entry.number >= 20;
              return (
                <tr
                  key={dayKey(entry.day)}
                  aria-current={isToday ? "date" : undefined}
                  className={cn(
                    "border-b border-o-line last:border-b-0",
                    isToday && "bg-o-accent-soft font-semibold text-o-accent",
                    !isToday && lastTen && "bg-o-surface-2/60"
                  )}
                >
                  <td className="py-2 ps-3 text-start leading-tight">
                    <div className="flex items-center gap-1">
                      {entry.number}
                      {entry.oddNightAfter ? (
                        <Sparkles className="h-3 w-3 text-o-accent" aria-label={t("Odd night of the last ten")} />
                      ) : null}
                    </div>
                    <div className="text-[0.625rem] font-normal text-o-faint">
                      {formatDay(entry.day, { weekday: "short", day: "numeric", month: "short" })}
                    </div>
                  </td>
                  {imsakMinutes > 0 ? <td className="py-2 text-o-muted">{formatClock(entry.imsak, timeZone, hour12)}</td> : null}
                  <td className="py-2">{formatClock(entry.fajr, timeZone, hour12)}</td>
                  <td className="py-2">{formatClock(entry.iftar, timeZone, hour12)}</td>
                  <td className="py-2 pe-3 text-end text-o-muted">
                    {compactHours(entry.iftar.getTime() - entry.fajr.getTime())}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
      <p className="px-1 text-xs text-o-faint">
        <Sparkles className="me-1 inline h-3 w-3 text-o-accent" />
        {t("The night after this day is an odd night of the last ten. Dates follow your Hijri setting; the start can differ by a day where it depends on the moon sighting.")}
      </p>
    </>
  );
}

/** Calendar dots by kind of day. */
const EVENT_DOT = {
  eid: "bg-emerald-400",
  fast: "bg-sky-400",
  season: "bg-o-accent",
  white: "bg-o-faint",
} as const;
const EVENT_LABELS = { eid: "Eid", fast: "Fasting day", season: "Sacred time", white: "White days" } as const;

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAYS_AR = ["إث", "ثل", "أر", "خم", "جم", "سب", "أح"];

function monthStartOf(day: Date) {
  return new Date(day.getFullYear(), day.getMonth(), 1, 12, 0, 0);
}

export function MonthView({
  calc,
  timeZone,
  hijriMethod,
  hijriAdjustment,
  hour12,
  latitude,
  longitude,
  ramadan,
  locationLabel,
}: MonthViewProps) {
  const [exporting, setExporting] = useState(false);
  const nextEvent = useMemo(
    () => getUpcomingEvents(getDateInTimeZone(new Date(), timeZone), hijriMethod, hijriAdjustment, 1)[0],
    [timeZone, hijriMethod, hijriAdjustment]
  );
  const exportCalendar = async () => {
    setExporting(true);
    try {
      const content = buildCalendar({ calc, from: today, days: 30, locationLabel, hijriMethod, hijriAdjustment });
      await shareTextFile("orbit-prayer-times.ics", content, "text/calendar", t("Add to calendar"));
    } catch (error) {
      logError("calendar export", error);
    } finally {
      setExporting(false);
    }
  };
  const now = useNow(60000);
  const today = getDateInTimeZone(now, timeZone);
  const [monthStart, setMonthStart] = useState(() => monthStartOf(today));
  const [selected, setSelected] = useState(today);
  const [mode, setMode] = useState<Mode>("calendar");
  const touchStartX = useRef<number | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);

  useEffect(() => {
    if (mode === "list") {
      tableRef.current
        ?.querySelector('[aria-current="date"]')
        ?.scrollIntoView({ block: "center" });
    }
  }, [mode, monthStart]);

  const days = useMemo(
    () =>
      getMonthDays(monthStart).map((date) => {
        const hijri = getHijriParts(date, hijriMethod, hijriAdjustment);
        return { date, times: calc(date), hijri, events: getIslamicEvents(hijri) };
      }),
    [monthStart, calc, hijriMethod, hijriAdjustment]
  );

  const firstHijri = days[0].hijri;
  const lastHijri = days[days.length - 1].hijri;
  const hijriRange =
    firstHijri.month === lastHijri.month
      ? `${firstHijri.monthName} ${firstHijri.year}`
      : firstHijri.year === lastHijri.year
        ? `${firstHijri.monthName} – ${lastHijri.monthName} ${lastHijri.year}`
        : `${firstHijri.monthName} ${firstHijri.year} – ${lastHijri.monthName} ${lastHijri.year}`;

  const leadingBlanks = (monthStart.getDay() + 6) % 7;
  const isCurrentMonth = monthStart.getMonth() === today.getMonth() && monthStart.getFullYear() === today.getFullYear();

  const changeMonth = (delta: number) => {
    const nextStart = new Date(monthStart.getFullYear(), monthStart.getMonth() + delta, 1, 12, 0, 0);
    setMonthStart(nextStart);
    const containsToday =
      nextStart.getMonth() === today.getMonth() && nextStart.getFullYear() === today.getFullYear();
    setSelected(containsToday ? today : nextStart);
  };

  const goToDay = (day: Date) => {
    setMonthStart(monthStartOf(day));
    setSelected(day);
    setMode("calendar");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goToToday = () => goToDay(today);

  const todayKey = dayKey(today);
  const upcoming = useMemo(() => {
    const [year, month, date] = todayKey.split("-").map(Number);
    return getUpcomingEvents(new Date(year, month - 1, date, 12), hijriMethod, hijriAdjustment, 5);
  }, [todayKey, hijriMethod, hijriAdjustment]);

  const selectedEntry = days.find((entry) => isSameDay(entry.date, selected)) ?? days[0];
  const selectedNight = getNightTimes(selectedEntry.date, calc);
  const selectedKey = dayKey(selectedEntry.date);
  const crescent = useMemo(() => {
    const sunset = calc(selectedEntry.date).maghrib;
    if (Number.isNaN(sunset.getTime())) return null;
    const watch = getCrescentWatch(sunset, calc, latitude, longitude, timeZone);
    return watch.evenings.find((evening) => dayKey(evening.day) === selectedKey)?.forecast ?? null;
    // selectedEntry is derived from selectedKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey, calc, latitude, longitude, timeZone]);

  return (
    <div className="orbit-fade grid grid-cols-1 gap-4">
      <header className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => changeMonth(-1)}
          aria-label={t("Previous month")}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-o-line bg-o-surface text-o-muted transition active:scale-95"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="min-w-0 text-center">
          <h1 className="text-[1.25rem] leading-tight font-semibold tracking-tight">
            {formatDay(monthStart, { month: "long", year: "numeric" })}
          </h1>
          <p className="mt-0.5 truncate text-xs text-o-muted">{hijriRange}{" "}{t("AH")}</p>
          {nextEvent ? (
            <p className="mt-0.5 truncate text-xs font-medium text-o-accent">
              {t("Next: {name}", { name: t(nextEvent.name) })} ·{" "}
              {nextEvent.daysAway === 0
                ? t("Today")
                : nextEvent.daysAway === 1
                  ? t("Tomorrow")
                  : tn("in {n} day", "in {n} days", nextEvent.daysAway)}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => changeMonth(1)}
          aria-label={t("Next month")}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-o-line bg-o-surface text-o-muted transition active:scale-95"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </header>

      <div className="flex items-center gap-2">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: "calendar", label: t("Calendar") },
            { value: "list", label: t("Timetable") },
            ...(ramadan.enabled ? [{ value: "ramadan" as const, label: t("Ramadan") }] : []),
          ]}
          className="flex-1"
        />
        {isCurrentMonth && isSameDay(selected, today) ? null : (
          <button
            type="button"
            onClick={goToToday}
            className="orbit-fade h-10 rounded-xl border border-o-line bg-o-surface px-4 text-sm font-medium text-o-accent transition active:scale-95"
          >
            {t("Today")}
          </button>
        )}
      </div>

      {mode === "list" ? (
        <button
          type="button"
          disabled={exporting}
          onClick={() => void exportCalendar()}
          className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-o-accent-soft text-sm font-medium text-o-accent transition active:scale-[0.98] disabled:opacity-60"
        >
          <CalendarPlus className="h-4 w-4" />
          {t("Add to calendar")}
          <span className="font-normal text-o-muted">· {t("next 30 days and this year's events")}</span>
        </button>
      ) : null}

      {mode === "ramadan" && ramadan.enabled ? (
        <RamadanTimetable
          calc={calc}
          today={today}
          timeZone={timeZone}
          hour12={hour12}
          hijriMethod={hijriMethod}
          hijriAdjustment={hijriAdjustment}
          imsakMinutes={ramadan.imsakMinutes}
        />
      ) : mode === "calendar" ? (
        <>
          <Panel className="p-3">
            <div
              onTouchStart={(event) => {
                touchStartX.current = event.touches[0].clientX;
              }}
              onTouchEnd={(event) => {
                if (touchStartX.current === null) return;
                const dx = event.changedTouches[0].clientX - touchStartX.current;
                touchStartX.current = null;
                if (Math.abs(dx) > 60) changeMonth(dx < 0 ? 1 : -1);
              }}
            >
              <div className="grid grid-cols-7 pb-1">
                {WEEKDAYS.map((label, index) => (
                  <div
                    key={label}
                    className={cn(
                      "py-1.5 text-center text-[0.6875rem] font-medium",
                      label === "Fri" ? "text-o-accent" : "text-o-faint"
                    )}
                  >
                    {getLanguage() === "ar" ? WEEKDAYS_AR[index] : label}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: leadingBlanks }, (_, index) => (
                  <div key={`blank-${index}`} />
                ))}

                {days.map(({ date, hijri, events }) => {
                  const isToday = isSameDay(date, today);
                  const isSelected = isSameDay(date, selected);
                  const isEid = events.some((event) => event.kind === "eid");

                  return (
                    <button
                      key={dayKey(date)}
                      type="button"
                      onClick={() => setSelected(date)}
                      aria-pressed={isSelected}
                      aria-label={`${formatDay(date, { weekday: "long", day: "numeric", month: "long" })}, ${formatHijri(hijri)}`}
                      className={cn(
                        "relative flex aspect-square flex-col items-center justify-center rounded-xl transition active:scale-95",
                        isSelected
                          ? "bg-o-accent text-o-on-accent shadow-sm"
                          : isToday
                            ? "bg-o-accent-soft text-o-accent"
                            : isEid
                              ? "ring-1 ring-o-accent/50 ring-inset"
                              : "hover:bg-o-surface-2"
                      )}
                    >
                      <span className="text-[0.9375rem] leading-none font-medium tabular-nums">
                        {date.getDate()}
                      </span>
                      <span
                        className={cn(
                          "mt-1 text-[0.625rem] leading-none tabular-nums",
                          isSelected ? "text-o-on-accent/75" : "text-o-faint",
                          hijri.day === 1 && !isSelected && "font-semibold text-o-accent"
                        )}
                      >
                        {hijri.day}
                      </span>
                      {events.length > 0 || isWhiteDay(hijri) ? (
                        <span
                          className={cn(
                            "absolute top-1.5 end-1.5 h-2 w-2 rounded-full",
                            isSelected ? "bg-o-on-accent" : EVENT_DOT[events[0]?.kind ?? "white"]
                          )}
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {/* What the dots mean: colour plus a word, so it never relies on colour alone. */}
              <div className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[0.6875rem] text-o-muted">
                {(["eid", "fast", "season", "white"] as const).map((kind) => (
                  <span key={kind} className="flex items-center gap-1.5">
                    <span className={cn("h-2 w-2 rounded-full", EVENT_DOT[kind])} />
                    {t(EVENT_LABELS[kind])}
                  </span>
                ))}
              </div>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="px-5 pt-4 pb-2">
              <div className="text-[0.9375rem] font-semibold">
                {formatDay(selectedEntry.date, { weekday: "long", day: "numeric", month: "long" })}
              </div>
              <div className="mt-0.5 text-xs text-o-muted">{formatHijri(selectedEntry.hijri)}</div>
              {selectedEntry.events.length > 0 || isWhiteDay(selectedEntry.hijri) || crescent ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedEntry.events.map((event) => (
                    <span
                      key={event.name}
                      className="inline-flex h-6 items-center gap-1 rounded-full bg-o-accent-soft px-2.5 text-xs font-medium text-o-accent"
                    >
                      <Sparkles className="h-3 w-3" />
                      {t(event.name)}
                    </span>
                  ))}
                  {isWhiteDay(selectedEntry.hijri) ? (
                    <span className="inline-flex h-6 items-center rounded-full bg-o-surface-2 px-2.5 text-xs text-o-muted">
                      {t("White day · sunnah fast")}
                    </span>
                  ) : null}
                  {crescent ? (
                    <span
                      className={cn(
                        "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium",
                        crescent.verdict === "easy" || crescent.verdict === "likely"
                          ? "bg-o-accent-soft text-o-accent"
                          : "bg-o-surface-2 text-o-muted"
                      )}
                      title={crescent.detail}
                    >
                      <Moon className="h-3 w-3" />
                      {t("Crescent:")}{" "}{crescent.title.toLowerCase()}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
            <PrayerTimesList
              times={selectedEntry.times}
              day={selectedEntry.date}
              timeZone={timeZone}
              hour12={hour12}
            />
            <div className="grid grid-cols-2 gap-2 border-t border-o-line p-3">
              <div className="rounded-2xl bg-o-surface-2 px-3.5 py-2.5">
                <div className="text-xs text-o-faint">{t("Islamic midnight")}</div>
                <div className="mt-0.5 text-sm font-medium tabular-nums">
                  {formatClock(selectedNight.midnight, timeZone, hour12)}
                </div>
              </div>
              <div className="rounded-2xl bg-o-surface-2 px-3.5 py-2.5">
                <div className="text-xs text-o-faint">{t("Last third")}</div>
                <div className="mt-0.5 text-sm font-medium tabular-nums">
                  {formatClock(selectedNight.lastThird, timeZone, hour12)}
                </div>
              </div>
            </div>
          </Panel>

          {upcoming.length > 0 ? (
            <div>
              <div className="px-1 pb-2 text-xs font-medium tracking-[0.12em] text-o-faint uppercase">
                {t("Upcoming")}
              </div>
              <Panel className="overflow-hidden">
                <ul className="divide-y divide-o-line">
                  {upcoming.map((event) => (
                    <li key={`${dayKey(event.date)}-${event.name}`}>
                      <button
                        type="button"
                        onClick={() => goToDay(event.date)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-start transition hover:bg-o-surface-2"
                      >
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-o-surface-2 text-center leading-none">
                          <span>
                            <span className="block text-[0.9375rem] font-semibold tabular-nums">
                              {event.date.getDate()}
                            </span>
                            <span className="mt-0.5 block text-[0.625rem] text-o-faint uppercase">
                              {formatDay(event.date, { month: "short" })}
                            </span>
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.9375rem] font-medium">{t(event.name)}</span>
                          <span className="block truncate text-xs text-o-faint">
                            {event.hijri.day} {event.hijri.monthName}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 text-xs font-medium",
                            event.daysAway <= 7 ? "text-o-accent" : "text-o-muted"
                          )}
                        >
                          {formatDaysAway(event.daysAway)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          ) : null}
        </>
      ) : (
        <Panel className="overflow-clip">
          <table ref={tableRef} className="w-full table-fixed text-center text-[0.8125rem] tabular-nums">
            <thead className="sticky top-0 bg-o-surface">
              <tr className="border-b border-o-line text-[0.6875rem] text-o-faint">
                <th className="w-[15%] py-2.5 ps-2 text-start font-medium">{t("Day")}</th>
                {PRAYER_KEYS.map((key) => (
                  <th key={key} className="py-2.5 font-medium">
                    {key === "sunrise" ? t("Rise") : PRAYER_LABELS[key]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map(({ date, times, hijri }) => {
                const isToday = isSameDay(date, today);
                const isFriday = date.getDay() === 5;

                return (
                  <tr
                    key={dayKey(date)}
                    aria-current={isToday ? "date" : undefined}
                    className={cn(
                      "border-b border-o-line last:border-b-0",
                      isToday && "bg-o-accent-soft font-semibold text-o-accent"
                    )}
                  >
                    <td className="py-2 ps-2 text-start leading-tight">
                      <div className={cn(isFriday && !isToday && "text-o-accent")}>
                        {date.getDate()}{" "}
                        <span className="text-[0.625rem] font-normal text-o-faint">
                          {formatDay(date, { weekday: "narrow" })}
                        </span>
                      </div>
                      <div className="text-[0.625rem] font-normal text-o-faint">{hijri.day}</div>
                    </td>
                    {PRAYER_KEYS.map((key) => (
                      <td
                        key={key}
                        className={cn("py-2", key === "sunrise" && !isToday && "text-o-muted")}
                      >
                        {formatClock(times[key], timeZone, false)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
