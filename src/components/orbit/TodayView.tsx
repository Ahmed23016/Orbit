import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ChevronRight, LoaderCircle, MapPin, RefreshCw, Sparkles } from "lucide-react";

import { DayBanners } from "@/components/orbit/DayBanners";
import { DayInsights } from "@/components/orbit/DayInsights";
import { Panel } from "@/components/orbit/primitives";
import { PrayerTimesList } from "@/components/orbit/PrayerTimesList";
import { PrayerTracker } from "@/components/orbit/PrayerTracker";
import { SkyHero } from "@/components/orbit/SkyHero";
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
import { getSkyArc, getSkyPhase } from "@/lib/orbit/sky";
import { formatClock, formatDay, formatHijri, getDateInTimeZone, getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey, MadhabKey } from "@/lib/orbit/types";
import { t } from "@/lib/i18n";
import type { PrayerQuality, SunnahKey } from "@/lib/orbit/trackerStats";
import { vibrate } from "@/hooks/orbit/useStoredState";
import { Tip, WhatsNew } from "@/components/orbit/Tip";

// Knowledge content (ḥadīth, prayer guide) is a separate chunk.
const DailyReminderCard = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.DailyReminderCard })));
const PrayerSheet = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.PrayerSheet })));

const SkyView = lazy(() =>
  import("@/components/orbit/SkyView").then((module) => ({ default: module.SkyView }))
);

export type MethodInfo = {
  label: string;
  fajrAngle: number;
  ishaAngle: number;
  ishaInterval: number;
};

type TodayViewProps = {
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
  const phase = getSkyPhase(current.key, now, todayTimes.maghrib);
  const arc = getSkyArc(now, today, calc);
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
        ? { until: t("until midnight, {time}", { time: clock(windows.isha) }), note: t("Valid until Fajr; best before midnight.") }
        : { until: t("· past midnight"), note: t("Pray it before Fajr ({time}).", { time: clock(next.time) }), late: true };
    }
    if (key === "asr") {
      const yellowing = new Date(windows.asr.getTime() - 20 * 60000);
      return now.getTime() < yellowing.getTime()
        ? { until: t("until {time}", { time: clock(windows.asr) }), note: t("Best before the sun yellows, around {time}.", { time: clock(yellowing) }) }
        : { until: t("until {time}", { time: clock(windows.asr) }), note: t("The sun is yellowing: pray it now."), late: true };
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
  const travelCard =
    travelInfo?.traveling && travel.home ? { info: travelInfo, homeLabel: travel.home.label } : null;
  // The after-prayer prompt fades after a minute; it isn't meant to linger.
  useEffect(() => {
    if (!afterPrayer) return;
    const timeoutId = window.setTimeout(() => onDismissAfterPrayer?.(), 60000);
    return () => window.clearTimeout(timeoutId);
  }, [afterPrayer, onDismissAfterPrayer]);

  const season = getSeason(hijriToday, afterMaghrib);
  const jamaahFor = (key: PrayerKey, onDay: Date, adhan: Date) =>
    key === "sunrise" ? null : getJamaahTime(key, onDay, adhan, jamaah, timeZone);
  const listJamaah = Object.fromEntries(
    FARD_KEYS.map((key) => [key, jamaahFor(key, day, times[key])])
  ) as Partial<Record<PrayerKey, Date | null>>;

  const nextEvent = useNextOccasion(dayKey(today), hijriMethod, hijriAdjustment);

  return (
    <div
      className="orbit-fade grid grid-cols-1 gap-4"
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
      {pull > 0 ? (
        <div className="-mb-4 flex items-end justify-center overflow-hidden" style={{ height: pull }} aria-hidden="true">
          <RefreshCw
            className={pull >= PULL_TRIGGER ? "h-5 w-5 text-o-accent" : "h-5 w-5 text-o-faint"}
            style={{ transform: `rotate(${pull * 4}deg)` }}
          />
        </div>
      ) : null}
      <header className="pt-1">
        <div className="flex items-center justify-between gap-3">
          <p className="line-clamp-2 min-w-0 text-sm leading-snug font-medium text-o-accent">
            {formatHijri(hijri)}
            {afterMaghrib ? <span className="text-xs font-normal whitespace-nowrap text-o-faint"> · {t("from Maghrib")}</span> : null}
          </p>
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
            className="flex h-8 max-w-[50%] shrink-0 items-center gap-1.5 rounded-full border border-o-line bg-o-surface pe-2 ps-2.5 text-[0.8125rem] text-o-text transition active:scale-[0.97]"
          >
            {isLocating ? (
              <LoaderCircle className="h-3.5 w-3.5 shrink-0 animate-spin text-o-accent" />
            ) : (
              <MapPin className="h-3.5 w-3.5 shrink-0 text-o-accent" />
            )}
            <span className="truncate">{t(locationLabel)}</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-o-faint" />
          </button>
        </div>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-semibold tracking-tight">
          {formatDay(today, { weekday: "long", day: "numeric", month: "long" })}
        </h1>
      </header>

      <WhatsNew version={__APP_VERSION__} show={showWhatsNew} />

      <SkyHero
        now={now}
        phase={phase}
        arc={arc}
        next={next}
        nextDay={day}
        current={current}
        currentDay={prayerDay}
        rolledOver={rolledOver}
        timeZone={timeZone}
        hour12={hour12}
        jamaah={jamaahFor(next.key, day, next.time)}
        season={season}
        currentEnd={currentEnd}
        onOpenSky={() => setSkyOpen(true)}
        prayed={
          tracker.enabled && currentIsFard
            ? {
                done: doneToday.includes(current.key as FardKey),
                onToggle: () => tracker.toggle(prayerDay, current.key as FardKey),
              }
            : undefined
        }
      />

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
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-o-accent text-o-on-accent">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold">{t("Start the after-prayer tasbīḥ")}</span>
            <span className="block text-sm text-o-muted">{t("SubḥānAllāh, Alḥamdulillāh, Allāhu akbar")}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-o-accent" />
        </button>
      ) : null}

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

      <Panel className="overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-4 pb-2 text-xs font-medium tracking-[0.12em] text-o-faint uppercase">
          <span>{rolledOver ? t("Tomorrow") : t("Today")}</span>
          <span className="tracking-normal normal-case">
            {formatDay(day, { weekday: "short", day: "numeric", month: "short" })}
          </span>
        </div>
        <PrayerTimesList
          times={times}
          day={day}
          timeZone={timeZone}
          hour12={hour12}
          highlight={next.key}
          now={rolledOver ? undefined : now}
          windows={windows}
          jamaah={listJamaah}
          onSelect={setSheet}
        />
      </Panel>

      <Tip id="prayer-details" text={t("Tap a prayer to see its rakʿahs, its time and its virtue.")} />
      {onNextPlace ? (
        <Tip id="hold-location" text={t("Hold the place name at the top to switch between your saved places.")} />
      ) : null}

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
