import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";

import { DayPrayers } from "@/components/orbit/DayPrayers";
import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { Segmented } from "@/components/orbit/primitives";
import { showToast } from "@/components/orbit/Toast";
import { EMPTY_QADA, makeUpFast, type QadaStore } from "@/lib/orbit/qada";
import { PlaceAndDate } from "@/components/orbit/QuietHero";
import { YEAR_NIGHT, YearBand } from "@/components/orbit/YearBand";
import { useSize, useSkyAtTop } from "@/hooks/orbit/useScene";
import { useNow } from "@/hooks/orbit/useNow";
import { useKept } from "@/hooks/orbit/useScreen";
import { formatDaysAway, getIslamicEvents, getUpcomingEvents, isRamadan, isWhiteDay } from "@/lib/orbit/events";
import {
  PRAYER_KEYS,
  PRAYER_LABELS,
  type FardKey,
  dayKey,
  getMonthDays,
  getNightTimes,
  FARD_KEYS,
  isSameDay,
  type PrayerCalculator,
} from "@/lib/orbit/schedule";
import { formatClock, formatDay, formatHijri, getDateInTimeZone, getHijriParts } from "@/lib/orbit/time";
import { fastKindOn, getRamadanCalendar, markFast, type FastStore } from "@/lib/orbit/ramadan";
import type { RamadanSettings } from "@/lib/orbit/settings";
import { getCrescentWatch } from "@/lib/orbit/sighting";
import type { HijriMethodKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { getLanguage, isRtl, t, tn } from "@/lib/i18n";
import { buildCalendar } from "@/lib/orbit/ics";
import { shareTextFile } from "@/services/backup";
import { logError } from "@/services/errorLog";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { pageMoves } from "@/lib/orbit/standStill";
import { nextKaabaTransits, upcomingEclipses, type VisibleEclipse } from "@/lib/orbit/tools";
import { isFastForbidden, sunnahFastReason } from "@/lib/orbit/reminders";

type MonthViewProps = {
  look: HorizonLook;
  onSkyAtTop?: (atTop: boolean) => void;
  calc: PrayerCalculator;
  timeZone: string;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  hour12: boolean;
  latitude: number;
  longitude: number;
  ramadan: RamadanSettings;
  locationLabel: string;
  /** The tracker, to show what was prayed on past days. */
  getDone?: (day: Date) => FardKey[];
  getPaused?: (day: Date) => FardKey[];
  saidNo?: (day: Date, prayer: FardKey) => boolean;
  /** Marks or un-marks a prayer. */
  onToggle?: (day: Date, prayer: FardKey) => void;
};

const HEADING = "text-[1.25rem] font-medium tracking-tight lg:text-[1.375rem]";
const ROUND_BUTTON =
  "grid h-11 w-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-current active:opacity-70";
const BUTTON =
  "flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-[0.9375rem] font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-[0.98] disabled:opacity-60";

/** Something about the picked day: a name, and what it means. */
function Note({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div>
      <h3 className="text-base font-medium">{title}</h3>
      {children ? <p className="mt-0.5 text-[0.9375rem] leading-relaxed text-o-muted">{children}</p> : null}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 text-[0.9375rem]">
      <dt className="text-o-muted">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}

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
    [todayKey, calc, hijriMethod, hijriAdjustment, imsakMinutes],
  );
  if (!ramadan || ramadan.days.length === 0) {
    return (
      <p className="text-[0.9375rem] text-o-muted">
        {t("The next Ramadan could not be worked out for this location.")}
      </p>
    );
  }

  const first = ramadan.days[0];
  const last = ramadan.days[ramadan.days.length - 1];
  const daysUntil = Math.round((first.day.getTime() - today.getTime()) / 86400000);
  const ongoing = daysUntil <= 0 && today.getTime() <= last.day.getTime();
  const longest = ramadan.days.reduce((max, entry) => Math.max(max, entry.iftar.getTime() - entry.fajr.getTime()), 0);
  const shortest = ramadan.days.reduce(
    (min, entry) => Math.min(min, entry.iftar.getTime() - entry.fajr.getTime()),
    Number.POSITIVE_INFINITY,
  );
  const hours = (ms: number) => t("{h}h {m}m", { h: Math.floor(ms / 3600000), m: Math.round((ms % 3600000) / 60000) });
  const compactHours = (ms: number) => {
    const minutes = Math.round(ms / 60000);
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
  };

  return (
    <>
      <div>
        <h2 className={HEADING}>{t("Ramadan {year}", { year: ramadan.year })}</h2>
        <p className="mt-1 text-[0.9375rem] text-o-muted">
          {ongoing
            ? t("in progress")
            : daysUntil === 1
              ? t("starts tomorrow")
              : tn("starts in {n} day", "starts in {n} days", daysUntil)}
          {t(", ")}
          {formatDay(first.day, { day: "numeric", month: "short" })} –{" "}
          {formatDay(last.day, { day: "numeric", month: "short", year: "numeric" })}{" "}
          {shortest !== longest
            ? t("· fasts of {min} to {max}", { min: hours(shortest), max: hours(longest) })
            : t("· fasts of {min}", { min: hours(shortest) })}
        </p>
      </div>

      <div>
        <table className="w-full table-fixed text-center text-[0.875rem] tabular-nums lg:text-base">
          <thead className="sticky top-0 z-10 bg-o-bg">
            <tr className="border-b border-o-line text-[0.75rem] text-o-muted">
              <th className="w-[26%] py-2.5 text-start font-medium">{t("Day")}</th>
              {imsakMinutes > 0 ? <th className="py-2.5 font-medium">{t("Imsak")}</th> : null}
              <th className="py-2.5 font-medium">{t("Fajr")}</th>
              <th className="py-2.5 font-medium">{t("Iftar")}</th>
              <th className="py-2.5 text-end font-medium">{t("Fast")}</th>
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
                  tabIndex={isToday ? -1 : undefined}
                  className={cn(
                    "border-b border-o-line outline-none last:border-b-0",
                    isToday && "font-semibold text-o-accent",
                    !isToday && lastTen && "bg-o-surface-2/50",
                  )}
                >
                  <td className="py-2 text-start leading-tight">
                    <div className="flex items-center gap-1">
                      {entry.number}
                      {entry.oddNightAfter ? (
                        <Sparkles className="h-3 w-3 text-o-accent" aria-label={t("Odd night of the last ten")} />
                      ) : null}
                    </div>
                    <div className="text-[0.6875rem] font-normal text-o-muted">
                      {formatDay(entry.day, { weekday: "short", day: "numeric", month: "short" })}
                    </div>
                  </td>
                  {imsakMinutes > 0 ? (
                    <td className="py-2 text-o-muted">{formatClock(entry.imsak, timeZone, hour12)}</td>
                  ) : null}
                  <td className="py-2">{formatClock(entry.fajr, timeZone, hour12)}</td>
                  <td className="py-2">{formatClock(entry.iftar, timeZone, hour12)}</td>
                  <td className="py-2 text-end text-o-muted">
                    {compactHours(entry.iftar.getTime() - entry.fajr.getTime())}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[0.8125rem] leading-relaxed text-o-muted">
        <Sparkles className="me-1 inline h-3 w-3 text-o-accent" />
        {t(
          "The night after this day is an odd night of the last ten. Dates follow your Hijri setting; the start can differ by a day where it depends on the moon sighting.",
        )}
      </p>
    </>
  );
}

/** Calendar dots by kind of day. */
const EVENT_DOT = {
  eid: "bg-emerald-400",
  eclipse: "bg-violet-400",
  fast: "bg-sky-400",
  season: "bg-o-accent",
  white: "bg-o-faint",
} as const;
const EVENT_LABELS = {
  eid: "Eid",
  eclipse: "Eclipse",
  fast: "Fasting day",
  season: "Sacred time",
  white: "White days",
} as const;
type DotKind = keyof typeof EVENT_DOT;

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAYS_AR = ["إث", "ثل", "أر", "خم", "جم", "سب", "أح"];

/** Of the chosen day: its name and the five prayers. */
const SHOWN_OF_DAY = 400;

function monthStartOf(day: Date) {
  return new Date(day.getFullYear(), day.getMonth(), 1, 12, 0, 0);
}

export function MonthView({
  look,
  onSkyAtTop,
  calc,
  timeZone,
  hijriMethod,
  hijriAdjustment,
  hour12,
  latitude,
  longitude,
  ramadan,
  locationLabel,
  getDone,
  getPaused,
  saidNo,
  onToggle,
}: MonthViewProps) {
  const [ref, { width }] = useSize({ width: 375, height: 300 });
  useSkyAtTop(ref, onSkyAtTop);
  const wide = width >= 1024;
  const [fastStore, setFastStore] = useStoredState<FastStore>("orbit:fasts", { kept: [] });
  const [qada, setQada] = useStoredState<QadaStore>("orbit:qada", EMPTY_QADA);
  const keptFasts = useMemo(
    () => new Set(fastStore.kept.map((entry) => entry.slice(entry.indexOf(":") + 1))),
    [fastStore.kept],
  );
  // Eclipses seen from here and the days the sun stands over the Kaʿbah, by local day. Worked out
  // after the first paint, so opening the Calendar never waits for the eclipse search.
  const [skyReady, setSkyReady] = useState(false);
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 60));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(() => setSkyReady(true));
    return () => cancel(handle);
  }, []);
  const sky = useMemo(() => {
    if (!skyReady) return { eclipses: new Map<string, VisibleEclipse>(), kaaba: new Map<string, Date>() };
    const eclipses = new Map<string, VisibleEclipse>();
    const from = new Date();
    from.setDate(from.getDate() - 40);
    for (const eclipse of upcomingEclipses(latitude, longitude, from, 3)) {
      eclipses.set(dayKey(getDateInTimeZone(eclipse.peak, timeZone)), eclipse);
    }
    const kaaba = new Map<string, Date>();
    for (const transit of nextKaabaTransits(new Date(new Date().getFullYear(), 0, 1), 6)) {
      kaaba.set(dayKey(getDateInTimeZone(transit.time, timeZone)), transit.time);
    }
    return { eclipses, kaaba };
  }, [latitude, longitude, timeZone, skyReady]);
  const [exporting, setExporting] = useState(false);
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
  const [monthStart, setMonthStart] = useKept("month", () => monthStartOf(today));
  const [selected, setSelected] = useKept("day", today);
  const [mode, setMode] = useKept<Mode>("view", "calendar");
  const touchStartX = useRef<number | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const dayRef = useRef<HTMLElement>(null);

  // On a phone the chosen day stands below the month, behind the menu. After choosing one the page
  // moves just far enough to show it, and never so far that the day itself leaves the screen.
  const [chosen, setChosen] = useState(0);
  useEffect(() => {
    const cell = gridRef.current?.querySelector('[aria-pressed="true"]')?.getBoundingClientRect();
    const day = dayRef.current?.getBoundingClientRect();
    if (!chosen || !cell || !day || window.matchMedia("(min-width: 1024px)").matches) return;
    const menu = document.querySelector("[data-tab-bar]")?.getBoundingClientRect().top ?? window.innerHeight;
    const by = Math.min(cell.top - 12, day.top + Math.min(day.height, SHOWN_OF_DAY) - menu);
    if (by <= 0) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pageMoves();
    window.scrollBy({ top: by, behavior: still ? "auto" : "smooth" });
  }, [chosen]);

  // Asked for today above a table: its row comes into view. The table never scrolls there by itself.
  const [askedRow, setAskedRow] = useState(0);
  useEffect(() => {
    const row = askedRow ? tableRef.current?.querySelector<HTMLElement>('[aria-current="date"]') : null;
    if (!row) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pageMoves();
    row.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    row.focus({ preventScroll: true });
  }, [askedRow]);

  const days = useMemo(
    () =>
      getMonthDays(monthStart).map((date) => {
        const hijri = getHijriParts(date, hijriMethod, hijriAdjustment);
        const key = dayKey(date);
        const events = getIslamicEvents(hijri);
        const eclipse = sky.eclipses.get(key);
        const dot: DotKind | null = events.some((event) => event.kind === "eid")
          ? "eid"
          : eclipse
            ? "eclipse"
            : events[0]
              ? events[0].kind
              : isWhiteDay(hijri)
                ? "white"
                : null;
        return { date, times: calc(date), hijri, events, eclipse, kaaba: sky.kaaba.get(key), dot };
      }),
    [monthStart, calc, hijriMethod, hijriAdjustment, sky],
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

  const goToMonth = (month: number) => {
    const nextStart = new Date(monthStart.getFullYear(), month, 1, 12, 0, 0);
    setMonthStart(nextStart);
    const containsToday = nextStart.getMonth() === today.getMonth() && nextStart.getFullYear() === today.getFullYear();
    setSelected(containsToday ? today : nextStart);
  };
  const changeMonth = (delta: number) => goToMonth(monthStart.getMonth() + delta);

  const goToDay = (day: Date) => {
    setMonthStart(monthStartOf(day));
    setSelected(day);
    setMode("calendar");
    // From the top: the month and the day are both new.
    pageMoves();
    window.scrollTo({ top: 0 });
    setChosen((count) => count + 1);
  };

  const todayInRamadan = ramadan.enabled && isRamadan(getHijriParts(today, hijriMethod, hijriAdjustment));
  const goToToday = () => {
    if (mode === "calendar") return goToDay(today);
    if (mode === "list") {
      setMonthStart(monthStartOf(today));
      setSelected(today);
    }
    setAskedRow((count) => count + 1);
  };
  // Its place is always there, so choosing another day or view moves nothing beside it.
  const todayOffered = mode === "list" || (mode === "ramadan" ? todayInRamadan : !isCurrentMonth || !isSameDay(selected, today));

  const todayKey = dayKey(today);
  const upcoming = useMemo(() => {
    const [year, month, date] = todayKey.split("-").map(Number);
    return getUpcomingEvents(new Date(year, month - 1, date, 12), hijriMethod, hijriAdjustment, 5);
  }, [todayKey, hijriMethod, hijriAdjustment]);

  const selectedEntry = days.find((entry) => isSameDay(entry.date, selected)) ?? days[0];
  const selectedNight = getNightTimes(selectedEntry.date, calc);
  const fastKept = keptFasts.has(dayKey(selectedEntry.date));
  const fastReason = sunnahFastReason(selectedEntry.date, selectedEntry.hijri);
  const selectedKey = dayKey(selectedEntry.date);
  const started = selectedEntry.date.getTime() <= today.getTime();
  const daylight = selectedEntry.times.maghrib.getTime() - selectedEntry.times.sunrise.getTime();
  // A Ramadan fast is kept under its Hijri year, where the Ramadan card counts it; others under "sunnah".
  const inRamadan = isRamadan(selectedEntry.hijri);
  // Any day can be fasted, except the days it isn't allowed and those someone doesn't pray.
  const pausedFast = (getPaused?.(selectedEntry.date) ?? []).some((prayer) => prayer !== "maghrib" && prayer !== "isha");
  const canFast = fastKept || (started && !isFastForbidden(selectedEntry.hijri) && !pausedFast);
  const madeUp = fastKindOn(fastStore, selectedKey) === "qada";
  const canMakeUp = !fastKept && !inRamadan && qada.fastsOwed > 0;
  const makeUpToday = () => {
    const before = { fastStore, qada };
    setFastStore((current) => markFast(current, selectedKey, "qada"));
    setQada((current) => makeUpFast(current, 1));
    showToast({
      text: t("One fast made up. May Allah accept it."),
      actionLabel: t("Undo"),
      onAction: () => {
        setFastStore(before.fastStore);
        setQada(before.qada);
      },
    });
  };
  const toggleFast = () => {
    // Taking back a fast that was made up means it is owed again.
    if (madeUp) setQada((current) => makeUpFast(current, -1));
    setFastStore((current) =>
      markFast(current, selectedKey, fastKept ? null : inRamadan ? String(selectedEntry.hijri.year) : "sunnah"),
    );
  };
  const crescent = useMemo(() => {
    const sunset = calc(selectedEntry.date).maghrib;
    if (Number.isNaN(sunset.getTime())) return null;
    const watch = getCrescentWatch(sunset, calc, latitude, longitude, timeZone);
    return watch.evenings.find((evening) => dayKey(evening.day) === selectedKey)?.forecast ?? null;
    // selectedEntry is derived from selectedKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey, calc, latitude, longitude, timeZone]);

  const plain = look.style === "plain";
  const monthName = formatDay(monthStart, { month: "long" });
  const thisYear = monthStart.getFullYear() === today.getFullYear();

  return (
    <div className="orbit-fade">
      <section
        ref={ref}
        className={cn(
          "orbit-horizon relative overflow-hidden",
          plain ? "border-b border-o-line text-o-text" : "text-white",
        )}
        style={plain ? undefined : { background: YEAR_NIGHT }}
      >
        <div className="orbit-page">
          <PlaceAndDate
            setting={{ calc, timeZone, latitude, longitude, locationLabel, hijriMethod, hijriAdjustment }}
            now={now}
            className="hidden min-h-11 pt-2 text-end text-[0.9375rem] lg:block"
          />
          <div className="flex items-start justify-between gap-3 lg:mt-7">
            <div className="min-w-0">
              <h1 className="pt-2 text-[min(2.5rem,11.5vw)] leading-none font-medium tracking-[-0.03em] lg:text-[4.25rem]">
                {monthName}
                {thisYear ? null : (
                  <span className="font-normal opacity-75"> {formatDay(monthStart, { year: "numeric" })}</span>
                )}
              </h1>
            </div>
            <div className="-me-2.5 flex shrink-0">
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                aria-label={t("Previous month")}
                className={ROUND_BUTTON}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => changeMonth(1)}
                aria-label={t("Next month")}
                className={ROUND_BUTTON}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
          <p className="mt-2 text-[1.0625rem] leading-snug lg:mt-4 lg:text-[1.375rem]">
            {hijriRange} {t("AH")}
          </p>
        </div>
        <div className="mt-4 lg:mt-6">
          <YearBand
            look={look}
            year={monthStart.getFullYear()}
            month={monthStart.getMonth()}
            selected={selectedEntry.date}
            latitude={latitude}
            width={width}
            height={wide ? 190 : 124}
            wide={wide}
            onMonth={goToMonth}
          />
        </div>
      </section>

      <div className="orbit-page orbit-flat grid grid-cols-1 gap-6 pt-5 lg:gap-8 lg:pt-8">
        <div className="flex items-center gap-3">
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: "calendar", label: t("Calendar") },
              { value: "list", label: t("Timetable") },
              ...(ramadan.enabled ? [{ value: "ramadan" as const, label: t("Ramadan") }] : []),
            ]}
            className="flex-1 lg:w-96 lg:flex-none"
          />
          <button
            type="button"
            onClick={goToToday}
            className={cn(
              "h-11 min-w-11 rounded-xl px-2 text-[0.9375rem] font-medium text-o-accent outline-none focus-visible:ring-2 focus-visible:ring-o-accent",
              !todayOffered && "invisible",
            )}
          >
            {t("Today")}
          </button>
        </div>

        {mode === "list" ? (
          <button
            type="button"
            disabled={exporting}
            onClick={() => void exportCalendar()}
            className={cn(BUTTON, "justify-self-start bg-o-accent-soft text-o-accent")}
          >
            <CalendarPlus className="h-4 w-4" />
            {t("Add 30 days to your calendar app")}
          </button>
        ) : null}

        {mode === "ramadan" && ramadan.enabled ? (
          <div ref={tableRef} className="grid grid-cols-1 gap-6 lg:gap-8">
            <RamadanTimetable
              calc={calc}
              today={today}
              timeZone={timeZone}
              hour12={hour12}
              hijriMethod={hijriMethod}
              hijriAdjustment={hijriAdjustment}
              imsakMinutes={ramadan.imsakMinutes}
            />
          </div>
        ) : mode === "calendar" ? (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.45fr_1fr] lg:grid-rows-[auto_1fr] lg:gap-x-20 lg:gap-y-10">
            <div
              className="-mx-2 lg:mx-0"
              onTouchStart={(event) => {
                touchStartX.current = event.touches[0].clientX;
              }}
              onTouchEnd={(event) => {
                if (touchStartX.current === null) return;
                const dx = event.changedTouches[0].clientX - touchStartX.current;
                touchStartX.current = null;
                // Swiping towards the start of the line brings the next month (mirrored in Arabic).
                if (Math.abs(dx) > 60) changeMonth(dx < 0 !== isRtl() ? 1 : -1);
              }}
              onTouchCancel={() => {
                touchStartX.current = null;
              }}
            >
              <div className="grid grid-cols-7">
                {WEEKDAYS.map((label, index) => (
                  <div
                    key={label}
                    className={cn(
                      "py-2 text-center text-[0.8125rem]",
                      label === "Fri" ? "text-o-accent" : "text-o-muted",
                    )}
                  >
                    {getLanguage() === "ar" ? WEEKDAYS_AR[index] : label}
                  </div>
                ))}
              </div>
              <div ref={gridRef} className="grid grid-cols-7">
                {Array.from({ length: leadingBlanks }, (_, index) => (
                  <div key={`blank-${index}`} />
                ))}
                {days.map(({ date, hijri, dot }) => {
                  const isToday = isSameDay(date, today);
                  const isSelected = isSameDay(date, selected);
                  return (
                    <button
                      key={dayKey(date)}
                      type="button"
                      onClick={() => {
                        setSelected(date);
                        setChosen((count) => count + 1);
                      }}
                      aria-pressed={isSelected}
                      aria-current={isToday ? "date" : undefined}
                      aria-label={`${formatDay(date, { weekday: "long", day: "numeric", month: "long" })}, ${formatHijri(hijri)}${dot ? `, ${t(EVENT_LABELS[dot])}` : ""}`}
                      className={cn(
                        "flex h-[3.625rem] flex-col items-center rounded-xl pt-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-o-accent lg:h-[5.25rem] lg:pt-3",
                        isSelected ? "ring-2 ring-o-accent ring-inset" : "hover:bg-o-surface-2",
                      )}
                    >
                      <span
                        className={cn(
                          "text-[1.0625rem] leading-none tabular-nums lg:text-[1.3125rem]",
                          isToday ? "font-semibold text-o-accent" : "font-medium",
                        )}
                      >
                        {date.getDate()}
                      </span>
                      <span
                        className={cn(
                          "mt-1.5 text-[0.75rem] leading-none tabular-nums lg:text-[0.875rem]",
                          hijri.day === 1 ? "font-semibold text-o-accent" : "text-o-muted",
                        )}
                      >
                        {hijri.day}
                      </span>
                      {dot ? (
                        <span className={cn("mt-1.5 h-1.5 w-1.5 rounded-full lg:mt-2.5", EVENT_DOT[dot])} />
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {/* What the dots mean: colour plus a word, so it never relies on colour alone. */}
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 px-2 text-[0.8125rem] text-o-muted">
                {(["eid", "fast", "season", "white", "eclipse"] as const)
                  .filter((kind) => days.some((entry) => entry.dot === kind))
                  .map((kind) => (
                    <span key={kind} className="flex items-center gap-1.5">
                      <span className={cn("h-1.5 w-1.5 rounded-full", EVENT_DOT[kind])} />
                      {t(EVENT_LABELS[kind])}
                    </span>
                  ))}
              </div>
            </div>

            <section ref={dayRef} className="lg:row-span-2" aria-live="polite">
              <h2 className={cn(HEADING, "lg:text-[1.875rem]")}>
                {formatDay(selectedEntry.date, { weekday: "long", day: "numeric", month: "long" })}
              </h2>
              <p className="mt-1 text-[0.9375rem] text-o-muted">
                {formatHijri(selectedEntry.hijri)}
                {Number.isFinite(daylight) && daylight > 0
                  ? `. ${t("The sun is up for {h}h {m}m.", { h: Math.floor(daylight / 3600000), m: Math.floor((daylight % 3600000) / 60000) })}`
                  : null}
              </p>
              <div className="mt-3">
                <DayPrayers
                  times={selectedEntry.times}
                  day={selectedEntry.date}
                  timeZone={timeZone}
                  hour12={hour12}
                  now={started ? now : undefined}
                  prayed={
                    started && getDone && onToggle
                      ? {
                          done: getDone(selectedEntry.date),
                          paused: getPaused?.(selectedEntry.date),
                          missed: FARD_KEYS.filter((key) => saidNo?.(selectedEntry.date, key)),
                          onToggle: (prayer) => onToggle(selectedEntry.date, prayer),
                        }
                      : undefined
                  }
                />
              </div>
              <dl className="mt-2 border-t border-o-line pt-2">
                <Fact label={t("Islamic midnight")} value={formatClock(selectedNight.midnight, timeZone, hour12)} />
                <Fact label={t("Last third")} value={formatClock(selectedNight.lastThird, timeZone, hour12)} />
              </dl>
              <div className="mt-2 grid gap-4 border-t border-o-line pt-5 empty:hidden">
                {selectedEntry.events.map((event) => (
                  <Note key={event.name} title={t(event.name)}>
                    {event.note ? t(event.note) : null}
                  </Note>
                ))}
                {selectedEntry.eclipse ? (
                  <Note title={t(selectedEntry.eclipse.kind === "solar" ? "Solar eclipse" : "Lunar eclipse")}>
                    {t("{kind} · deepest at {time}", {
                      kind: t(selectedEntry.eclipse.type),
                      time: formatClock(selectedEntry.eclipse.peak, timeZone, hour12),
                    })}
                  </Note>
                ) : null}
                {selectedEntry.kaaba ? (
                  <Note
                    title={t("Sun over the Kaʿbah · {time}", {
                      time: formatClock(selectedEntry.kaaba, timeZone, hour12),
                    })}
                  >
                    {t("Face the sun at that moment and you face the Qibla.")}
                  </Note>
                ) : null}
                {fastReason ? <Note title={t("Sunnah fast")}>{fastReason}</Note> : null}
                {crescent ? <Note title={t("The new crescent")}>{t(crescent.title)}</Note> : null}
                {canFast ? (
                  <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={fastKept}
                    onClick={toggleFast}
                    className={cn(
                      BUTTON,
                      "justify-self-start",
                      fastKept ? "bg-o-accent-soft text-o-accent" : "bg-o-accent text-o-on-accent",
                    )}
                  >
                    {fastKept ? <Check className="h-4 w-4" strokeWidth={2.4} /> : null}
                    {madeUp ? t("Fast made up") : fastKept ? t("Fast kept") : t("I fasted")}
                  </button>
                  {canMakeUp ? (
                    <button type="button" onClick={makeUpToday} className={cn(BUTTON, "bg-o-surface-2 text-o-text")}>
                      {tn("To make up one ({n} left)", "To make up one ({n} left)", qada.fastsOwed)}
                    </button>
                  ) : null}
                  </div>
                ) : null}
              </div>
            </section>

            {upcoming.length > 0 ? (
              <section>
                <h2 className={HEADING}>{t("Upcoming")}</h2>
                <ul className="mt-1">
                  {upcoming.map((event) => (
                    <li key={`${dayKey(event.date)}-${event.name}`} className="border-b border-o-line">
                      <button
                        type="button"
                        onClick={() => goToDay(event.date)}
                        className="flex min-h-16 w-full items-center justify-between gap-4 py-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70"
                      >
                        <span className="min-w-0">
                          <span className="block text-base font-medium">{t(event.name)}</span>
                          <span className="block text-[0.875rem] text-o-muted">
                            {formatDay(event.date, { day: "numeric", month: "long" })}
                            {t(", ")}
                            {event.hijri.day} {event.hijri.monthName}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 text-[0.9375rem]",
                            event.daysAway <= 7 ? "font-medium text-o-accent" : "text-o-muted",
                          )}
                        >
                          {formatDaysAway(event.daysAway)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        ) : (
          <div ref={tableRef}>
            <table
              className="w-full table-fixed text-center text-[min(0.8125rem,3.4vw)] tabular-nums lg:text-base"
            >
              <thead className="sticky top-0 z-10 bg-o-bg">
                <tr className="border-b border-o-line text-[0.75rem] text-o-muted">
                  <th className="w-[14%] py-2.5 text-start font-medium">{t("Day")}</th>
                  {PRAYER_KEYS.map((key) => (
                    <th key={key} className="py-2.5 font-medium">
                      {key === "sunrise" ? t("Rise") : t(PRAYER_LABELS[key])}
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
                      tabIndex={isToday ? -1 : undefined}
                      className={cn("border-b border-o-line outline-none last:border-b-0", isToday && "font-semibold text-o-accent")}
                    >
                      <td className="py-2 text-start leading-tight">
                        <div className={cn(isFriday && !isToday && "text-o-accent")}>
                          {date.getDate()}{" "}
                          <span className="text-[0.6875rem] font-normal text-o-muted">
                            {formatDay(date, { weekday: "narrow" })}
                          </span>
                        </div>
                        <div className="text-[0.6875rem] font-normal text-o-muted">{hijri.day}</div>
                      </td>
                      {PRAYER_KEYS.map((key) => (
                        <td key={key} className={cn("py-2", key === "sunrise" && !isToday && "text-o-muted")}>
                          {formatClock(times[key], timeZone, false)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
