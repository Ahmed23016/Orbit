import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, LoaderCircle, MapPin, RefreshCw } from "lucide-react";

import { CheckIn } from "@/components/orbit/CheckIn";
import { CurrentDetail } from "@/components/orbit/CurrentDetail";
import { DayBanners } from "@/components/orbit/DayBanners";
import { DayInsights } from "@/components/orbit/DayInsights";
import { DayPrayers } from "@/components/orbit/DayPrayers";
import { DayRow } from "@/components/orbit/DayRow";
import { HorizonHero, type HorizonLook } from "@/components/orbit/HorizonHero";
import { HorizonToday } from "@/components/orbit/HorizonToday";
import { IftarDua } from "@/components/orbit/IftarDua";
import { NoticeLine } from "@/components/orbit/noticeLine";
import { NowBlock } from "@/components/orbit/NowBlock";
import { Fold } from "@/components/orbit/primitives";
import type { PrayerRecord } from "@/components/orbit/Knowledge";
import type { TrackerActions } from "@/components/orbit/PrayersView";
import { TodayDate } from "@/components/orbit/TodayDate";
import { RightNow } from "@/components/orbit/RightNow";
import { TodayLine, type TodayLineItem } from "@/components/orbit/TodayLine";
import { zoneText } from "@/components/orbit/TodayNotices";
import { WeekDots } from "@/components/orbit/WeekDots";
import { useNextOccasion } from "@/hooks/orbit/useNextOccasion";
import { useNow } from "@/hooks/orbit/useNow";
import { useRightNow, type RightNowProps } from "@/hooks/orbit/useRightNow";
import { getPrayerWindows, getTravelInfo } from "@/lib/orbit/insights";
import { getJamaahTime } from "@/lib/orbit/jamaah";
import {
  FARD_KEYS,
  type FardKey,
  type PrayerCalculator,
  type PrayerKey,
  dayKey,
  getPrayerDay,
  getPrayerTimeline,
  prayerLabel,
  shiftDay,
} from "@/lib/orbit/schedule";
import type { AdhkarSession } from "@/lib/orbit/adhkar";
import { EMPTY_QADA, openPrayers, type QadaStore } from "@/lib/orbit/qada";
import { orderReminders } from "@/lib/orbit/reminderOrder";
import { isPrayerOver, prayerStart } from "@/lib/orbit/record";
import { getSeason } from "@/lib/orbit/seasons";
import type { JamaahSettings, JumuahSettings, RamadanSettings, TodayLayout, TravelSettings } from "@/lib/orbit/settings";
import { formatClock, formatDay, getDateInTimeZone, getHijriParts } from "@/lib/orbit/time";
import { aheadOf, dayRow, isUrgent, nowStatus, stateText, timesList } from "@/lib/orbit/todayState";
import type { HijriMethodKey, MadhabKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { t, tn } from "@/lib/i18n";
import { useStoredState, vibrate } from "@/hooks/orbit/useStoredState";
import { Tip, WhatsNew, WhatsNewLines } from "@/components/orbit/Tip";

// Knowledge content (ḥadīth, prayer guide) is a separate chunk.
const DailyReminderCard = lazy(() =>
  import("@/components/orbit/Knowledge").then((m) => ({ default: m.DailyReminderCard })),
);
const PrayerSheet = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.PrayerSheet })));

const SkyView = lazy(() => import("@/components/orbit/SkyView").then((module) => ({ default: module.SkyView })));

export type MethodInfo = {
  label: string;
  fajrAngle: number;
  ishaAngle: number;
  ishaInterval: number;
};

type TodayViewProps = {
  look: HorizonLook;
  onSkyAtTop?: (atTop: boolean) => void;
  /** Simple mode: the times as a plain list at the top, under a low sky. */
  simple?: boolean;
  /** How the full app shows the times; Simple mode goes before it. It only decides where things stand, never what is recorded. */
  layout?: TodayLayout;
  /** Something to say before the rest of the page (you seem to have moved). */
  notice?: ReactNode;
  latitude: number;
  longitude: number;
  jamaah: JamaahSettings;
  ramadan: RamadanSettings;
  jumuah: JumuahSettings;
  travel: TravelSettings;
  method: MethodInfo;
  onStartTasbih: () => void;
  onOpenAdhkar: (session: AdhkarSession) => void;
  onOpenDuas: () => void;
  /** Fasting reminders are on: mention Mondays and Thursdays the evening before too. */
  weeklyFasts: boolean;
  /** Opens the 99 Names in Practice. */
  onOpenNames: () => void;
  calc: PrayerCalculator;
  altAsrCalc: PrayerCalculator;
  madhab: MadhabKey;
  timeZone: string;
  locationLabel: string;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  hour12: boolean;
  isLocating: boolean;
  onOpenLocation: () => void;
  /** Hold the location button to switch to the next saved place (Home, Work, Mosque…). */
  onNextPlace?: () => string | null;
  /** Which optional cards to show (Settings → Appearance → Today screen). */
  cards: { reminder: boolean; insights: boolean; lookUp?: boolean; suggestions?: boolean };
  /** Rasd al-Qibla card: its daily reminder and switch. */
  qiblaSun?: { reminder: boolean; onToggle: (on: boolean) => void };
  /** The prayer just marked as prayed: offer the after-prayer tasbīḥ. */
  afterPrayer?: FardKey | null;
  onDismissAfterPrayer?: () => void;
  /** People who used an earlier version see "What's new" once after an update. */
  showWhatsNew: boolean;
  /** Pull down at the top of Today: re-locate or refresh times and alerts. */
  onRefresh?: () => void;
  tracker: TrackerActions & {
    enabled: boolean;
    /** Opens "Your prayers": the week, the last months and the statistics. */
    onOpen: () => void;
  };
};

const PULL_TRIGGER = 64;
const FOOT_BUTTON =
  "orbit-touch inline-flex min-h-11 items-center gap-1 rounded-lg font-medium text-o-text outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-o-accent active:opacity-70";

const MADHAB_LABELS: Record<MadhabKey, string> = { shafi: "Standard", hanafi: "Hanafi" };

export function TodayView({
  look,
  onSkyAtTop,
  simple = false,
  layout = "horizon",
  notice,
  latitude,
  longitude,
  jamaah,
  ramadan,
  jumuah,
  travel,
  method,
  onStartTasbih,
  onOpenAdhkar,
  onOpenDuas,
  weeklyFasts,
  onOpenNames,
  calc,
  altAsrCalc,
  madhab,
  timeZone,
  locationLabel,
  hijriMethod,
  hijriAdjustment,
  hour12,
  isLocating,
  onOpenLocation,
  onNextPlace,
  cards,
  qiblaSun,
  afterPrayer = null,
  onDismissAfterPrayer,
  showWhatsNew,
  onRefresh,
  tracker,
}: TodayViewProps) {
  // Most of Today changes by the minute; live countdowns tick on their own (LiveCountdown).
  const now = useNow(15000);
  const today = getDateInTimeZone(now, timeZone);
  const { current, next, times, day, rolledOver } = getPrayerTimeline(now, today, calc);
  const timetable = !simple && layout === "timetable";
  const todayTimes = calc(today);
  const prayerDay = getPrayerDay(now, today, calc);
  const [sheet, setSheet] = useState<{ key: PrayerKey; day: Date } | null>(null);
  const [comingOpen, setComingOpen] = useState(false);
  const list = timesList({ stays: simple || timetable, now, today, calc });
  const { day: listDay, times: listTimes, upcoming } = list;

  // The Islamic day begins at Maghrib: from then on, the header shows the coming Hijri date.
  const afterMaghrib = now.getTime() >= todayTimes.maghrib.getTime();
  const hijriDay = afterMaghrib ? shiftDay(today, 1) : today;
  const hijri = getHijriParts(hijriDay, hijriMethod, hijriAdjustment);

  const missedOn = (onDay: Date) => FARD_KEYS.filter((key) => tracker.saidNo(onDay, key));
  const currentIsFard = current.key !== "sunrise";
  const doneToday = tracker.getDone(prayerDay);

  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  const status = nowStatus({ now, prayerDay, current, next, calc, clock, combining: tracker.combining });

  const [skyOpen, setSkyOpen] = useState(false);
  const [pull, setPull] = useState(0);
  const pullStart = useRef<number | null>(null);
  const holdTimer = useRef<number | undefined>(undefined);
  const heldRef = useRef(false);
  const travelInfo = travel.enabled ? getTravelInfo(travel.home, { latitude, longitude }, travel.thresholdKm) : null;
  const travelCard = travelInfo?.traveling && travel.home ? { info: travelInfo, homeLabel: travel.home.label } : null;
  // The after-prayer prompt goes away by itself; it isn't meant to linger.
  useEffect(() => {
    if (!afterPrayer) return;
    const timeoutId = window.setTimeout(() => onDismissAfterPrayer?.(), 5 * 60000);
    return () => window.clearTimeout(timeoutId);
  }, [afterPrayer, onDismissAfterPrayer]);

  const season = getSeason(hijri, afterMaghrib || now.getTime() < todayTimes.fajr.getTime());
  const jamaahFor = (key: PrayerKey, onDay: Date, adhan: Date) =>
    key === "sunrise" ? null : getJamaahTime(key, onDay, adhan, jamaah, timeZone);
  const jamaahOn = (onDay: Date) => {
    const adhan = calc(onDay);
    return Object.fromEntries(FARD_KEYS.map((key) => [key, jamaahFor(key, onDay, adhan[key])])) as Partial<Record<PrayerKey, Date | null>>;
  };

  const nextEvent = useNextOccasion(dayKey(today), hijriMethod, hijriAdjustment);

  const currentDone = currentIsFard && doneToday.includes(current.key as FardKey);
  const week = Array.from({ length: 7 }, (_, index) => shiftDay(prayerDay, index - 6));
  const pausedInWeek = week.reduce(
    (sum, onDay) => sum + tracker.getPaused(onDay).filter((prayer) => !tracker.getDone(onDay).includes(prayer)).length,
    0,
  );
  const paused = tracker.enabled && currentIsFard && !currentDone && tracker.getPaused(prayerDay).includes(current.key as FardKey);

  const placeButton = (
    <button
      type="button"
      onClick={() => {
        if (heldRef.current) {
          heldRef.current = false;
          return;
        }
        onOpenLocation();
      }}
      onPointerDown={() => {
        if (!onNextPlace) return;
        holdTimer.current = window.setTimeout(() => {
          heldRef.current = true;
          const name = onNextPlace();
          if (name) vibrate(12);
        }, 550);
      }}
      onPointerUp={() => window.clearTimeout(holdTimer.current)}
      onPointerLeave={() => window.clearTimeout(holdTimer.current)}
      onContextMenu={(event) => onNextPlace && event.preventDefault()}
      title={onNextPlace ? t("Hold to switch saved place") : undefined}
      className="orbit-touch -ms-2 flex min-h-10 max-w-[62%] min-w-0 shrink-0 items-center gap-1.5 rounded-lg px-2 text-start text-[0.9375rem] outline-none focus-visible:ring-2 focus-visible:ring-current active:opacity-70"
    >
      {isLocating ? (
        <LoaderCircle className="h-3.5 w-3.5 shrink-0 animate-spin" />
      ) : (
        <MapPin className="h-3.5 w-3.5 shrink-0" />
      )}
      <span className="truncate">{t(locationLabel)}</span>
    </button>
  );

  const settled = currentDone || paused || !tracker.enabled;
  const urgent = isUrgent(status, settled);
  // In a list this stands under the prayer it is time for. Simple mode doesn't count minutes or say how it was prayed.
  const currentDetail = (
    <CurrentDetail
      status={status}
      done={currentDone}
      paused={paused}
      tracked={tracker.enabled}
      urgent={timetable && urgent}
      quality={timetable && currentDone ? tracker.getQuality(prayerDay, current.key as FardKey) : undefined}
      onPress={() => (paused ? tracker.resume() : tracker.toggle(prayerDay, current.key as FardKey))}
    />
  );
  const heading = simple || timetable
    ? dayKey(prayerDay) === dayKey(today)
      ? ""
      : `${t("Yesterday")}${t(", ")}${formatDay(prayerDay, { weekday: "long", day: "numeric", month: "long" })}`
    : rolledOver
      ? `${t("Tomorrow")}${t(", ")}${formatDay(day, { weekday: "long", day: "numeric", month: "long" })}`
      : "";
  const rightNowProps: RightNowProps = {
    now,
    today,
    prayerDay,
    calc,
    timeZone,
    hour12,
    hijriMethod,
    hijriAdjustment,
    ramadan,
    jumuah: jumuah.enabled,
    weeklyFasts,
    suggestions: cards.suggestions !== false,
    tracker,
    paused,
    afterPrayer,
    onDismissAfterPrayer,
    onStartTasbih,
    onOpenAdhkar,
    onOpenDuas,
  };
  const checkIn = tracker.enabled ? (
    <CheckIn
      tracker={tracker}
      now={now}
      today={today}
      prayerDay={prayerDay}
      calc={calc}
      evening={!simple && !timetable && status.prayer === "isha"}
    />
  ) : null;
  const elsewhere = zoneText(locationLabel, timeZone, now);
  const timesSection = (
    <section aria-labelledby="today-times" className="scroll-mt-4" id="today-all">
      <h2
        id="today-times"
        className={
          heading
            ? "mb-1 text-sm text-o-muted lg:text-[1.375rem] lg:font-medium lg:tracking-tight lg:text-o-text"
            : "sr-only lg:not-sr-only lg:mb-1 lg:text-[1.375rem] lg:font-medium lg:tracking-tight"
        }
      >
        {heading || t("Today")}
      </h2>
      <DayPrayers
        times={listTimes}
        day={listDay}
        timeZone={timeZone}
        hour12={hour12}
        next={list.next}
        now={list.now}
        jamaah={jamaahOn(listDay)}
        onSelect={(key) => setSheet({ key, day: listDay })}
        under={
          simple
            ? { key: current.key, content: currentDetail, button: tracker.enabled && !paused && currentIsFard }
            : timetable
              ? {
                  key: current.key,
                  // After marking, the questions that belong to it stand here, one after the other.
                  content: (
                    <NowBlock
                      status={status}
                      prayerDay={prayerDay}
                      tracker={tracker}
                      urgent={urgent}
                      afterPrayer={afterPrayer}
                      onDismissAfterPrayer={onDismissAfterPrayer}
                      onStartTasbih={onStartTasbih}
                      detail={currentDetail}
                    />
                  ),
                  button: tracker.enabled && !paused && currentIsFard,
                }
              : undefined
        }
        prayed={
          tracker.enabled && list.marks
            ? { done: tracker.getDone(listDay), paused: tracker.getPaused(listDay), missed: missedOn(listDay), onToggle: (key) => tracker.toggle(listDay, key) }
            : undefined
        }
      />
      {timetable && upcoming ? (
        <div className="mt-2 border-t border-o-line">
          <Fold
            title={`${dayKey(upcoming.day) === dayKey(today) ? t("Today") : t("Tomorrow")}${t(", ")}${formatDay(upcoming.day, { weekday: "long", day: "numeric", month: "long" })}`}
            open={comingOpen}
            onToggle={() => setComingOpen(!comingOpen)}
          >
            <DayPrayers
              times={upcoming.times}
              day={upcoming.day}
              timeZone={timeZone}
              hour12={hour12}
              next={next.key}
              jamaah={jamaahOn(upcoming.day)}
              onSelect={(key) => setSheet({ key, day: upcoming.day })}
            />
          </Fold>
        </div>
      ) : null}
      {elsewhere && !simple ? <p className="mt-2 text-sm leading-relaxed text-o-muted">{elsewhere}</p> : null}
    </section>
  );
  const yourPrayers = tracker.enabled ? (
    <button
      type="button"
      onClick={tracker.onOpen}
      className={cn(
        "my-1 flex min-h-[4.75rem] w-full items-center gap-4 border-y border-o-line py-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70",
        !simple && "lg:hidden",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[1.0625rem] font-medium">{t("Your prayers")}</span>
        <span className="block text-sm text-o-muted tabular-nums">
          {week.reduce((sum, onDay) => sum + tracker.getDone(onDay).length, 0)}{" "}
          {pausedInWeek ? t("of {total}, the rest paused", { total: 35 - pausedInWeek }) : t("of 35 this week")}
        </span>
      </span>
      <WeekDots small week={week} getDone={tracker.getDone} getPaused={tracker.getPaused} />
      <ChevronRight className="h-4 w-4 shrink-0 text-o-muted" />
    </button>
  ) : null;
  const tips = (
    <>
      <Tip id="prayer-details" text={t("Tap a prayer to see its rakʿahs, its time and its virtue.")} />
      {onNextPlace ? (
        <Tip id="hold-location" text={t("Hold the place name at the top to switch between your saved places.")} />
      ) : null}
    </>
  );
  // Only on a wide screen, which has the room.
  const weekAhead = (
    <>
      {tracker.enabled ? (
        <section className="hidden lg:block" aria-labelledby="today-week">
          <h2 id="today-week" className="text-[1.375rem] font-medium tracking-tight">
            {t("This week")}
          </h2>
          <button
            type="button"
            onClick={tracker.onOpen}
            className="-mx-3 mt-1 block w-full max-w-80 rounded-xl px-3 pt-2 pb-2 text-start outline-none transition hover:bg-o-surface-2/60 focus-visible:ring-2 focus-visible:ring-o-accent"
          >
            <WeekDots week={week} getDone={tracker.getDone} getPaused={tracker.getPaused} />
            <span className="mt-3 flex items-center gap-1 text-[0.9375rem] text-o-muted">
              {t("See your prayers")}
              <ChevronRight className="h-4 w-4" />
            </span>
          </button>
        </section>
      ) : null}

      {nextEvent ? (
        <section className="hidden lg:block">
          <h2 className="text-[1.375rem] font-medium tracking-tight">{t("Coming up")}</h2>
          <p className="mt-2 text-[0.9375rem] leading-relaxed">
            {t(nextEvent.name)}
            <span className="block text-o-muted">
              {nextEvent.hijri.day} {nextEvent.hijri.monthName}
              {t(", ")}
              {tn("in {n} day", "in {n} days", nextEvent.daysAway + 1)}
            </span>
          </p>
        </section>
      ) : null}
    </>
  );
  const cardsBelow = (
    <>
      <DayBanners
        now={now}
        today={today}
        calc={calc}
        timeZone={timeZone}
        hour12={hour12}
        hijriMethod={hijriMethod}
        hijriAdjustment={hijriAdjustment}
        latitude={latitude}
        longitude={longitude}
        ramadan={ramadan}
        jumuah={jumuah}
        kahfAsked={cards.suggestions !== false}
        jumuahTime={today.getDay() === 5 ? jamaahFor("dhuhr", today, todayTimes.dhuhr) : null}
        travel={travelCard}
        lookUp={cards.lookUp === true}
        qiblaSun={qiblaSun}
        onOpenSky={() => setSkyOpen(true)}
        getPaused={tracker.getPaused}
      />

      {cards.reminder ? (
        <Suspense fallback={null}>
          <DailyReminderCard day={today} onOpenNames={onOpenNames} />
        </Suspense>
      ) : null}

      {cards.insights ? (
        <DayInsights
          day={day}
          calc={calc}
          altAsrCalc={altAsrCalc}
          madhabLabel={MADHAB_LABELS[madhab]}
          altMadhabLabel={MADHAB_LABELS[madhab === "hanafi" ? "shafi" : "hanafi"]}
          timeZone={timeZone}
          hour12={hour12}
          nextEvent={nextEvent ? { ...nextEvent, daysAway: nextEvent.daysAway + 1 } : undefined}
        />
      ) : null}
    </>
  );

  const header = (
    <div className="flex min-h-11 items-start justify-between gap-2 lg:justify-end lg:gap-6">
      {placeButton}
      <TodayDate hijri={hijri} day={today} afterMaghrib={afterMaghrib} />
    </div>
  );

  // ---------- The first screen ----------
  const found = useRightNow(rightNowProps);
  const ahead = aheadOf({ next, nextDay: day, fast: found?.fast ?? null, beforeFajr: dayKey(prayerDay) !== dayKey(today), clock });
  const jamaahNext = jamaahFor(next.key, day, next.time);
  const jamaahNow = jamaahFor(current.key, prayerDay, current.time);
  const aside = [jamaahNext && ahead.kind === "prayer" ? `${t("Jamāʿah")} ${clock(jamaahNext)}` : null, ahead.aside, season?.label].filter(Boolean).join(" · ");
  const rowOf = (onDay: Date) =>
    dayRow({ now, prayerDay: onDay, calc, current, next, done: tracker.enabled ? tracker.getDone(onDay) : [], paused: tracker.getPaused(onDay), missed: tracker.enabled ? missedOn(onDay) : [] });
  const row = rowOf(prayerDay);
  // The path is always today's, also after midnight, when the row still shows yesterday.
  const marks = tracker.enabled ? Object.fromEntries(rowOf(today).map((cell) => [cell.key, cell.state])) : undefined;

  const [qada, , qadaLoaded] = useStoredState<QadaStore>("orbit:qada", EMPTY_QADA);
  const [seenVersion, setSeenVersion, seenLoaded] = useStoredState<string>("orbit:seen-version", "");
  const [notices, setNotices] = useState(0);
  const [lineRoom, setLineRoom] = useState(true);
  const countNotice = useCallback((change: number) => setNotices((count) => count + change), []);
  const open = tracker.enabled && qadaLoaded ? openPrayers(tracker, prayerDay, now, calc, qada) : [];
  const openBefore = open.filter((slot) => dayKey(slot.day) !== dayKey(prayerDay));
  const goTo = (id: string) => {
    const place = document.getElementById(id);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    place?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    place?.focus({ preventScroll: true });
  };
  const lines: TodayLineItem[] = [
    found?.fast?.kind === "dua" ? { id: "dua", title: t("Duʿāʾ on breaking the fast"), short: t("Duʿāʾ of iftar"), more: <IftarDua /> } : null,
    found?.askFast ?? null,
    openBefore.length > 0
      ? {
          id: "open",
          title: tn("{n} earlier prayer isn't marked", "{n} earlier prayers aren't marked", openBefore.length),
          actions: [{ label: t("Answer"), onClick: () => goTo("today-unmarked") }],
        }
      : null,
    ...(found?.moments ?? []),
    seenLoaded && showWhatsNew && seenVersion !== __APP_VERSION__
      ? { id: "new", title: t("New in Orbit {version}", { version: __APP_VERSION__ }), short: t("What's new"), more: <WhatsNewLines />, onHide: () => setSeenVersion(__APP_VERSION__) }
      : null,
  ].filter((item): item is TodayLineItem => item !== null);
  // The last minutes before iftar are for that alone; so is a prayer about to run out, and the question after one.
  const nearIftar = ahead.kind === "iftar" && ahead.target.getTime() - now.getTime() <= 5 * 60000;
  const busy = urgent || nearIftar || afterPrayer !== null;
  const { order, first: fitting, passing } = orderReminders(lines, {
    now,
    busy,
    beforeFajr: dayKey(prayerDay) !== dayKey(today),
    isha: status.prayer === "isha",
    prayed: currentDone ? (current.key as FardKey) : null,
  });
  // Without room it waits below; the button there says its name.
  // In the timetable all of them stand below the times, in the same order.
  const shown = !timetable && notices === 0 && lineRoom ? fitting : null;
  const below = order.filter((item) => item !== shown && item.id !== "open");
  const reminders = below.map((item) => <TodayLine key={item.id} item={item} />);
  // What waits below is named, so nobody has to guess what is behind the button.
  const waiting = [
    ...below.map((item) => item.short ?? item.title),
    ...(open.length > openBefore.length || (openBefore.length > 0 && shown?.id !== "open") ? [t("Unmarked prayers")] : []),
  ];

  /** Setting it from its details. One that was marked already only changes how it was prayed. */
  const recordOf = (day: Date, key: PrayerKey): PrayerRecord | undefined => {
    if (!tracker.enabled || key === "sunrise" || prayerStart(day, key, calc, tracker.combining) > now) return undefined;
    const done = tracker.getDone(day).includes(key);
    return {
      value: done ? tracker.getQuality(day, key) : tracker.saidNo(day, key) ? "no" : null,
      over: isPrayerOver(day, key, now, calc, tracker.combining),
      paused: tracker.getPaused(day).includes(key),
      onSet: (value) => {
        if (value === "no") tracker.notPrayed(day, [key]);
        else if (done) tracker.setQuality(day, key, value);
        else tracker.mark(day, [key], value);
      },
    };
  };

  return (
    <div
      className="orbit-fade"
      onTouchStart={(event) => {
        pullStart.current = window.scrollY <= 0 && onRefresh ? event.touches[0].clientY : null;
      }}
      onTouchMove={(event) => {
        if (pullStart.current === null) return;
        const distance = event.touches[0].clientY - pullStart.current;
        setPull(distance > 0 ? Math.min(distance * 0.5, 96) : 0);
      }}
      onTouchEnd={() => {
        if (pull >= PULL_TRIGGER) {
          vibrate(12);
          onRefresh?.();
        }
        setPull(0);
        pullStart.current = null;
      }}
    >
      <div className="relative">
        {simple || timetable ? (
          <HorizonHero
            look={look}
            onSkyAtTop={onSkyAtTop}
            now={now}
            times={todayTimes}
            day={today}
            next={next}
            nextDay={day}
            rolledOver={rolledOver}
            latitude={latitude}
            longitude={longitude}
            timeZone={timeZone}
            hour12={hour12}
            jamaah={jamaahFor(next.key, day, next.time)}
            season={season}
            ahead={timetable ? ahead : undefined}
            aside={aside}
            onOpenSky={() => setSkyOpen(true)}
            header={header}
          />
        ) : (
          <HorizonToday
            look={look}
            onSkyAtTop={onSkyAtTop}
            now={now}
            times={todayTimes}
            day={today}
            latitude={latitude}
            longitude={longitude}
            clock={clock}
            header={header}
            ahead={ahead}
            tomorrow={rolledOver}
            aside={aside}
            marks={marks}
            pointLabel={(key) => [prayerLabel(key, today), clock(todayTimes[key]), marks?.[key] ? stateText(marks[key], tracker.getQuality(today, key)) : null].filter(Boolean).join(t(", "))}
            onOpenSky={() => setSkyOpen(true)}
            onPoint={(key) => setSheet({ key, day: today })}
            current={
              <NowBlock
                status={status}
                prayerDay={prayerDay}
                tracker={tracker}
                urgent={urgent}
                note={jamaahNow && jamaahNow > now ? `${t("Jamāʿah")} ${clock(jamaahNow)}` : undefined}
                afterPrayer={afterPrayer}
                onDismissAfterPrayer={onDismissAfterPrayer}
                onStartTasbih={onStartTasbih}
              />
            }
            notices={notice}
            line={shown ? <TodayLine key={shown.id} item={shown} /> : null}
            onNotice={countNotice}
            quiet={busy || passing}
            onLineFits={setLineRoom}
            row={
              <>
                {dayKey(prayerDay) === dayKey(today) ? null : (
                  <h2 className="pt-1.5 pb-1 text-sm text-o-muted group-data-tight/first:py-0">
                    {t("Yesterday")}
                    {t(", ")}
                    {formatDay(prayerDay, { weekday: "long" })}
                    <span className="group-data-tight/first:hidden"> {formatDay(prayerDay, { day: "numeric", month: "long" })}</span>
                  </h2>
                )}
                <DayRow
                  cells={row}
                  day={prayerDay}
                  clock={clock}
                  label={t("The day's prayers")}
                  getQuality={(key) => tracker.getQuality(prayerDay, key)}
                  onToggle={tracker.enabled ? (key) => tracker.toggle(prayerDay, key) : undefined}
                  onDetails={(key) => setSheet({ key, day: prayerDay })}
                />
              </>
            }
            foot={
              // One line high: when it doesn't fit, sunrise is the one to go (it is under All times too).
              <div className="flex h-11 flex-row-reverse flex-wrap items-center justify-between gap-x-3 overflow-hidden text-[0.9375rem] text-o-muted">
                <span className="flex max-w-full items-center gap-x-3">
                  {waiting.length > 0 ? (
                    <button type="button" onClick={() => goTo("today-more")} aria-label={t("Below: {list}", { list: waiting.join(t(", ")) })} className={cn(FOOT_BUTTON, "min-w-0 gap-2")}>
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-o-accent" />
                      <span className="truncate">{waiting.length === 1 || (passing && !shown) ? waiting[0] : tn("{n} reminder", "{n} reminders", waiting.length)}</span>
                    </button>
                  ) : null}
                  <button type="button" onClick={() => goTo("today-all")} className={cn(FOOT_BUTTON, "shrink-0")}>
                    {t("All times")}
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </span>
                <span className="flex h-11 items-center tabular-nums">
                  {t("Sunrise")} {clock(times.sunrise)}
                  {rolledOver ? t(" · tomorrow") : ""}
                </span>
              </div>
            }
          />
        )}
        {pull > 0 ? (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 flex items-end justify-center text-white"
            style={{ height: pull + 12 }}
            aria-hidden="true"
          >
            <RefreshCw
              className="h-5 w-5"
              style={{
                transform: `rotate(${pull * 4}deg)`,
                opacity: pull >= PULL_TRIGGER ? 1 : 0.6,
                color: look.style === "plain" ? "var(--o-text)" : undefined,
              }}
            />
          </div>
        ) : null}
      </div>

      <div className="orbit-page grid grid-cols-1 gap-4 pt-3 lg:gap-12 lg:pt-6">
        {simple ? (
          <>
            {notice}
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
              {timesSection}
              <div className="grid grid-cols-1 gap-4">
                <RightNow {...rightNowProps} />
                {checkIn}
                <WhatsNew version={__APP_VERSION__} show={showWhatsNew} />
                {yourPrayers}
                {tips}
                {cardsBelow}
              </div>
            </div>
          </>
        ) : timetable ? (
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 md:gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
            <div className="grid grid-cols-1 gap-2">
              <div className="empty:hidden">
                <NoticeLine.Provider value={{ count: countNotice, quiet: busy || passing }}>{notice}</NoticeLine.Provider>
              </div>
              {timesSection}
            </div>
            <div className="grid grid-cols-1 gap-4 lg:gap-10">
              <div className="grid gap-4 empty:hidden">
                {below.length > 0 ? <div className="divide-y divide-o-line">{reminders}</div> : null}
                {checkIn}
              </div>
              {yourPrayers}
              <div className="grid gap-4 empty:hidden">{tips}</div>
              <div className="hidden gap-16 lg:grid lg:grid-cols-2">{weekAhead}</div>
              {cardsBelow}
            </div>
          </div>
        ) : (
          <>
            <div id="today-more" tabIndex={-1} className="grid scroll-mt-4 gap-4 outline-none empty:hidden md:max-w-2xl">
              {below.length > 0 ? (
                <div className="divide-y divide-o-line">{reminders}</div>
              ) : null}
              {checkIn}
            </div>
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 md:gap-10 lg:grid-cols-[1fr_1.25fr] lg:gap-16">
              {timesSection}
              <div className="grid grid-cols-1 gap-4 lg:gap-10">
                {yourPrayers}
                <div className="grid gap-4 empty:hidden">{tips}</div>
                <div className="hidden gap-16 lg:grid lg:grid-cols-2">
                  {weekAhead}
                </div>
                {cardsBelow}
              </div>
            </div>
          </>
        )}
      </div>

      {sheet ? (
        <Suspense fallback={null}>
          <PrayerSheet
            prayer={sheet.key}
            day={sheet.day}
            start={calc(sheet.day)[sheet.key]}
            end={sheet.key === "sunrise" ? undefined : getPrayerWindows(sheet.day, calc)[sheet.key]}
            timeZone={timeZone}
            hour12={hour12}
            record={recordOf(sheet.day, sheet.key)}
            onClose={() => setSheet(null)}
          />
        </Suspense>
      ) : null}

      {skyOpen ? (
        <Suspense fallback={null}>
          <SkyView
            onClose={() => setSkyOpen(false)}
            calc={calc}
            latitude={latitude}
            longitude={longitude}
            timeZone={timeZone}
            locationLabel={locationLabel}
            hour12={hour12}
            madhab={madhab}
            methodLabel={method.label}
            fajrAngle={method.fajrAngle}
            ishaAngle={method.ishaAngle}
            ishaInterval={method.ishaInterval}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
