import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronRight, LoaderCircle, MapPin, RefreshCw } from "lucide-react";

import { DayBanners } from "@/components/orbit/DayBanners";
import { DayInsights } from "@/components/orbit/DayInsights";
import { DayPrayers } from "@/components/orbit/DayPrayers";
import { HorizonHero, type HorizonLook } from "@/components/orbit/HorizonHero";
import { PrayerTracker } from "@/components/orbit/PrayerTracker";
import { useNextOccasion } from "@/hooks/orbit/useNextOccasion";
import { useNow } from "@/hooks/orbit/useNow";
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
import { getSeason } from "@/lib/orbit/seasons";
import type { JamaahSettings, JumuahSettings, RamadanSettings, TravelSettings } from "@/lib/orbit/settings";
import { formatClock, formatDay, formatHijri, getDateInTimeZone, getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey, MadhabKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { isRtl, t, tn } from "@/lib/i18n";
import type { PrayerQuality, SunnahKey } from "@/lib/orbit/trackerStats";
import { vibrate } from "@/hooks/orbit/useStoredState";
import { Tip, WhatsNew } from "@/components/orbit/Tip";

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
  cards: { reminder: boolean; insights: boolean; lookUp?: boolean };
  /** Rasd al-Qibla card: its daily reminder and switch. */
  qiblaSun?: { reminder: boolean; onToggle: (on: boolean) => void };
  /** The prayer just marked as prayed: offer the after-prayer tasbīḥ. */
  afterPrayer?: FardKey | null;
  onDismissAfterPrayer?: () => void;
  /** People who used an earlier version see "What's new" once after an update. */
  showWhatsNew: boolean;
  /** Pull down at the top of Today: re-locate or refresh times and alerts. */
  onRefresh?: () => void;
  tracker: {
    enabled: boolean;
    getDone: (day: Date) => FardKey[];
    toggle: (day: Date, prayer: FardKey) => void;
    getQuality: (day: Date, prayer: FardKey) => PrayerQuality;
    setQuality: (day: Date, prayer: FardKey, quality: PrayerQuality) => void;
    getSunnah: (day: Date) => SunnahKey[];
    toggleSunnah: (day: Date, sunnah: SunnahKey) => void;
    simple?: boolean;
    alerts?: { isOn: (prayer: FardKey) => boolean; turnOn: (prayer: FardKey) => void };
  };
};

const PULL_TRIGGER = 64;

const MADHAB_LABELS: Record<MadhabKey, string> = { shafi: "Standard", hanafi: "Hanafi" };

export function TodayView({
  look,
  onSkyAtTop,
  notice,
  latitude,
  longitude,
  jamaah,
  ramadan,
  jumuah,
  travel,
  method,
  onStartTasbih,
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
  const todayTimes = calc(today);
  const prayerDay = getPrayerDay(now, today, calc);
  const [sheet, setSheet] = useState<PrayerKey | null>(null);
  const windows = getPrayerWindows(day, calc);

  // The Islamic day begins at Maghrib: from then on, the header shows the coming Hijri date.
  const afterMaghrib = now.getTime() >= todayTimes.maghrib.getTime();
  const hijriDay = afterMaghrib ? shiftDay(today, 1) : today;
  const hijri = getHijriParts(hijriDay, hijriMethod, hijriAdjustment);
  // Seasons and banners still follow the daytime date (they handle the evening themselves).
  const hijriToday = getHijriParts(today, hijriMethod, hijriAdjustment);

  const currentIsFard = current.key !== "sunrise";
  const doneToday = tracker.getDone(prayerDay);

  // How long the current prayer's time lasts, and its preferred part (Asr before the sun yellows,
  // Isha before the middle of the night).
  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  const currentEnd = (() => {
    if (!currentIsFard) return null;
    const windows = getPrayerWindows(prayerDay, calc);
    const key = current.key as FardKey;
    if (key === "isha") {
      return now.getTime() < windows.isha.getTime()
        ? {
            until: t("until midnight, {time}", { time: clock(windows.isha) }),
            note: t("Valid until Fajr; best before midnight."),
          }
        : {
            until: t("· past midnight"),
            note: t("Pray it before Fajr ({time}).", { time: clock(next.time) }),
            late: true,
          };
    }
    if (key === "asr") {
      const yellowing = new Date(windows.asr.getTime() - 20 * 60000);
      return now.getTime() < yellowing.getTime()
        ? {
            until: t("until {time}", { time: clock(windows.asr) }),
            note: t("Best before the sun yellows, around {time}.", { time: clock(yellowing) }),
          }
        : {
            until: t("until {time}", { time: clock(windows.asr) }),
            note: t("The sun is yellowing: pray it now."),
            late: true,
          };
    }
    return { until: t("until {time}", { time: clock(windows[key]) }) };
  })();

  // The previous prayer, if its time has passed unmarked: a gentle "did you pray it?".
  const previousUnmarked = (() => {
    if (!tracker.enabled) return null;
    const order = FARD_KEYS;
    const index = current.key === "sunrise" ? 1 : order.indexOf(current.key as FardKey);
    const previous = index > 0 ? order[index - 1] : "isha";
    const onDay = index > 0 ? prayerDay : shiftDay(prayerDay, -1);
    if (tracker.getDone(onDay).includes(previous)) return null;
    // Only when the tracker is in use that day (something marked), so it never nags new users.
    if (tracker.getDone(onDay).length === 0 && tracker.getDone(shiftDay(onDay, -1)).length === 0) return null;
    return { prayer: previous, day: onDay };
  })();
  const [skyOpen, setSkyOpen] = useState(false);
  const [pull, setPull] = useState(0);
  const pullStart = useRef<number | null>(null);
  const holdTimer = useRef<number | undefined>(undefined);
  const heldRef = useRef(false);
  const travelInfo = travel.enabled ? getTravelInfo(travel.home, { latitude, longitude }, travel.thresholdKm) : null;
  const travelCard = travelInfo?.traveling && travel.home ? { info: travelInfo, homeLabel: travel.home.label } : null;
  // The after-prayer prompt fades after a minute; it isn't meant to linger.
  useEffect(() => {
    if (!afterPrayer) return;
    const timeoutId = window.setTimeout(() => onDismissAfterPrayer?.(), 60000);
    return () => window.clearTimeout(timeoutId);
  }, [afterPrayer, onDismissAfterPrayer]);

  const season = getSeason(hijriToday, afterMaghrib);
  const jamaahFor = (key: PrayerKey, onDay: Date, adhan: Date) =>
    key === "sunrise" ? null : getJamaahTime(key, onDay, adhan, jamaah, timeZone);
  const listJamaah = Object.fromEntries(FARD_KEYS.map((key) => [key, jamaahFor(key, day, times[key])])) as Partial<
    Record<PrayerKey, Date | null>
  >;

  const nextEvent = useNextOccasion(dayKey(today), hijriMethod, hijriAdjustment);

  const clockOf = (minutes: number, from: Date) => clock(new Date(from.getTime() + minutes * 60000));
  // What the time is for now. Sunrise isn't a prayer: say when prayer opens again instead.
  const currentStatus: { name: string; text: string; note?: string; late?: boolean } = (() => {
    if (current.key !== "sunrise") {
      return {
        name: prayerLabel(current.key, prayerDay),
        text: currentEnd?.until ?? "",
        note: currentEnd?.note,
        late: currentEnd?.late,
      };
    }
    if (now.getTime() < current.time.getTime() + 15 * 60000) {
      return { name: t("Sunrise"), text: t("· no prayer until {time}", { time: clockOf(15, current.time) }) };
    }
    return now.getTime() < next.time.getTime() - 10 * 60000
      ? { name: t("Ḍuḥā time"), text: t("· until {time}", { time: clockOf(-10, next.time) }) }
      : // The few minutes at the zenith, just before Dhuhr.
        { name: t("Zenith"), text: t("· no prayer until {time}", { time: clock(next.time) }) };
  })();
  const currentDone = currentIsFard && doneToday.includes(current.key as FardKey);
  const week = Array.from({ length: 7 }, (_, index) => shiftDay(prayerDay, index - 6));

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
      className="-ms-2 flex min-h-10 min-w-0 shrink items-center gap-1.5 rounded-lg px-2 text-start text-[0.9375rem] outline-none focus-visible:ring-2 focus-visible:ring-current active:opacity-70"
    >
      {isLocating ? (
        <LoaderCircle className="h-3.5 w-3.5 shrink-0 animate-spin" />
      ) : (
        <MapPin className="h-3.5 w-3.5 shrink-0" />
      )}
      <span className="truncate">{t(locationLabel)}</span>
    </button>
  );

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
          onOpenSky={() => setSkyOpen(true)}
          header={
            <div className="flex min-h-11 items-start justify-between gap-2 lg:justify-end lg:gap-6">
              {placeButton}
              <p className="shrink-0 pt-2 text-end text-[0.9375rem] leading-snug">
                {formatHijri(hijri)}
                {afterMaghrib ? <span className="sr-only"> · {t("from Maghrib")}</span> : null}
                <span className="block text-[0.8125rem]">
                  {formatDay(today, { weekday: "long", day: "numeric", month: "long" })}
                </span>
              </p>
            </div>
          }
        />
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
        {notice}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.25fr_1fr_1fr] lg:gap-16">
          <section aria-label={currentStatus.name}>
            <div className="flex items-start justify-between gap-4 lg:block">
              <div className="min-w-0">
                <h2 className="text-[1.0625rem] font-medium lg:text-[1.375rem] lg:tracking-tight">
                  {currentStatus.name}{" "}
                  <span className={cn("font-normal", currentStatus.late ? "text-o-danger" : "text-o-muted")}>
                    {currentStatus.text}
                  </span>
                </h2>
                {currentStatus.note ? (
                  <p className="mt-0.5 text-sm leading-relaxed text-o-muted lg:mt-1.5 lg:text-[0.9375rem]">
                    {currentStatus.note}
                  </p>
                ) : null}
              </div>
              {tracker.enabled && currentIsFard ? (
                <button
                  type="button"
                  onClick={() => tracker.toggle(prayerDay, current.key as FardKey)}
                  aria-pressed={currentDone}
                  className={cn(
                    "flex h-10 shrink-0 items-center gap-1.5 rounded-[0.625rem] px-4 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent focus-visible:ring-offset-2 focus-visible:ring-offset-o-bg active:scale-95 lg:mt-4",
                    currentDone ? "bg-o-surface-2 text-o-text" : "bg-o-accent text-o-on-accent",
                  )}
                >
                  {currentDone ? <Check className="orbit-pop h-4 w-4 text-o-accent" strokeWidth={2.4} /> : null}
                  {currentDone ? t("Prayed") : t("Mark prayed")}
                </button>
              ) : null}
            </div>
          </section>

          {tracker.enabled ? (
            <section className="hidden lg:block" aria-labelledby="today-week">
              <h2 id="today-week" className="text-[1.375rem] font-medium tracking-tight">
                {t("This week")}
              </h2>
              <ul className="mt-3 grid max-w-72 grid-cols-7">
                {week.map((onDay) => {
                  const done = tracker.getDone(onDay);
                  const weekday = formatDay(onDay, { weekday: "short" });
                  return (
                    <li
                      key={dayKey(onDay)}
                      className="grid justify-items-center gap-[0.4375rem]"
                      aria-label={`${weekday}: ${t("{n} of {total} prayed", { n: done.length, total: FARD_KEYS.length })}`}
                    >
                      {/* Fajr at the bottom, Isha at the top: the day fills upwards. */}
                      {[...FARD_KEYS].reverse().map((key) => (
                        <span
                          key={key}
                          className={cn(
                            "h-2 w-2 rounded-full",
                            done.includes(key) ? "bg-o-accent" : "border border-o-faint/70",
                          )}
                        />
                      ))}
                      <span className="mt-1 text-[0.8125rem] text-o-muted" aria-hidden="true">
                        {/* Arabic has no short weekday names; its one-letter ones fit. */}
                        {isRtl() ? formatDay(onDay, { weekday: "narrow" }) : weekday}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {nextEvent ? (
            <section className="hidden lg:block">
              <h2 className="text-[1.375rem] font-medium tracking-tight">{t("Coming up")}</h2>
              <p className="mt-2 text-[0.9375rem] leading-relaxed">
                {t(nextEvent.name)}
                <span className="block text-o-muted">
                  {nextEvent.hijri.day} {nextEvent.hijri.monthName},{" "}
                  {tn("in {n} day", "in {n} days", nextEvent.daysAway + 1)}
                </span>
              </p>
            </section>
          ) : null}
        </div>

        {previousUnmarked && !afterPrayer ? (
          <div className="orbit-fade -mt-1 flex items-center gap-3 rounded-2xl border border-o-line bg-o-surface px-4 py-2.5">
            <span className="min-w-0 flex-1 text-sm text-o-muted">
              {t("Did you pray {prayer}?", { prayer: prayerLabel(previousUnmarked.prayer, previousUnmarked.day) })}
            </span>
            <button
              type="button"
              onClick={() => tracker.toggle(previousUnmarked.day, previousUnmarked.prayer)}
              className="h-8 shrink-0 rounded-full bg-o-accent-soft px-3 text-xs font-semibold text-o-accent transition active:scale-95"
            >
              {t("Mark prayed")}
            </button>
          </div>
        ) : null}

        {afterPrayer ? (
          <button
            type="button"
            onClick={() => {
              onDismissAfterPrayer?.();
              onStartTasbih();
            }}
            className="orbit-fade flex items-center gap-3 rounded-3xl border border-o-line bg-o-accent-soft p-4 text-start transition active:scale-[0.99]"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[0.9375rem] font-semibold">{t("Start the after-prayer tasbīḥ")}</span>
              <span className="block text-sm text-o-muted">{t("SubḥānAllāh, Alḥamdulillāh, Allāhu akbar")}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-o-accent" />
          </button>
        ) : null}

        <WhatsNew version={__APP_VERSION__} show={showWhatsNew} />

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_1.25fr] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-8">
          <div className="grid grid-cols-1 gap-4">
            <section aria-labelledby="today-times">
              <h2
                id="today-times"
                className={
                  rolledOver
                    ? "mb-1 text-sm text-o-muted lg:text-[1.375rem] lg:font-medium lg:tracking-tight lg:text-o-text"
                    : "sr-only lg:not-sr-only lg:mb-1 lg:text-[1.375rem] lg:font-medium lg:tracking-tight"
                }
              >
                {rolledOver
                  ? `${t("Tomorrow")}, ${formatDay(day, { weekday: "long", day: "numeric", month: "long" })}`
                  : t("Today")}
              </h2>
              <DayPrayers
                times={times}
                day={day}
                timeZone={timeZone}
                hour12={hour12}
                next={next.key}
                now={rolledOver ? undefined : now}
                jamaah={listJamaah}
                onSelect={setSheet}
                prayed={
                  tracker.enabled && !rolledOver
                    ? { done: tracker.getDone(day), onToggle: (key) => tracker.toggle(day, key) }
                    : undefined
                }
              />
            </section>

            <Tip id="prayer-details" text={t("Tap a prayer to see its rakʿahs, its time and its virtue.")} />
            {onNextPlace ? (
              <Tip id="hold-location" text={t("Hold the place name at the top to switch between your saved places.")} />
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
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
              jumuahTime={today.getDay() === 5 ? jamaahFor("dhuhr", today, todayTimes.dhuhr) : null}
              travel={travelCard}
              lookUp={cards.lookUp === true}
              qiblaSun={qiblaSun}
              onOpenSky={() => setSkyOpen(true)}
            />

            {tracker.enabled ? (
              <PrayerTracker
                key={dayKey(prayerDay)}
                now={now}
                today={today}
                prayerDay={prayerDay}
                calc={calc}
                timeZone={timeZone}
                hour12={hour12}
                getDone={tracker.getDone}
                toggle={tracker.toggle}
                getQuality={tracker.getQuality}
                setQuality={tracker.setQuality}
                getSunnah={tracker.getSunnah}
                toggleSunnah={tracker.toggleSunnah}
                simple={tracker.simple}
                alerts={tracker.alerts}
                hijriMethod={hijriMethod}
                hijriAdjustment={hijriAdjustment}
              />
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4">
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
          </div>
        </div>
      </div>

      {sheet ? (
        <Suspense fallback={null}>
          <PrayerSheet
            prayer={sheet}
            day={day}
            start={times[sheet]}
            end={sheet === "sunrise" ? undefined : windows[sheet]}
            timeZone={timeZone}
            hour12={hour12}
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
