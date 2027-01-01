import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications, type ActionPerformed } from "@capacitor/local-notifications";
import { cancelPrayerAlerts, requestNotificationPermission, resetAlertActions, snoozePrayerAlert } from "@/services/prayerNotifications";

import "./App.css";

import { ErrorBoundary } from "@/components/orbit/ErrorBoundary";
import type { AdhkarAsked, PracticeSection } from "@/components/orbit/PracticeView";
import type { ToolKey } from "@/components/orbit/Tools";
import { TabBar, type TabKey } from "@/components/orbit/TabBar";
import { showToast, ToastHost } from "@/components/orbit/Toast";
import { getTravelInfo } from "@/lib/orbit/insights";
import { askedByPause, isValidPause, latestPause, pausedOn, releasePaused, type Pause } from "@/lib/orbit/pause";
import { isPrayerOver, markPrayers, prayerStart, putBackOnQada, takeOffQada, unmarkPrayers } from "@/lib/orbit/record";
import { EMPTY_QADA, type QadaStore } from "@/lib/orbit/qada";
import { snoozedTitle } from "@/lib/orbit/alertPlan";
import type { PrayerQuality } from "@/lib/orbit/trackerStats";
import {
  AlertsBlockedCard,
  BackupNotice,
  DamagedNotice,
  ElsewhereNotice,
  ExactAlarmCard,
  MethodCard,
  RestoredNotice,
  MovedNotice,
  TimetableEndedNotice,
  ZakatCard,
  ZoneNotice,
} from "@/components/orbit/TodayNotices";
import { useMethodHint } from "@/hooks/orbit/useMethodHint";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { YEAR_NIGHT } from "@/components/orbit/YearBand";
import { TodayView } from "@/components/orbit/TodayView";

import { useNow } from "@/hooks/orbit/useNow";
import { usePrayedPlaces } from "@/hooks/orbit/usePrayedPlaces";
import { usePrayerTracker } from "@/hooks/orbit/usePrayerTracker";
import { useSettings } from "@/hooks/useSettings";

import { defaultAdhkarSession, type AdhkarSession } from "@/lib/orbit/adhkar";
import { isNewVisit } from "@/lib/orbit/adhkarPlace";
import { AFTER_FOR } from "@/lib/orbit/worshipNow";
import { calculationMethods, getMethodDetails, locationPresets } from "@/lib/orbit/constants";
import {
  createPrayerCalculator,
  dayKey,
  getPrayerDay,
  getPrayerTimeline,
  prayerLabel,
  setAttendsJumuah,
  type FardKey,
  type PrayerCalculator,
} from "@/lib/orbit/schedule";
import { formatClock, formatCountdown, getDateInTimeZone, setAppDayStart, setAppTimeZone } from "@/lib/orbit/time";
import type { LocationPreset, PresetKey } from "@/lib/orbit/types";
import { applyNativeTheme, hideSplash, installBackButton } from "@/services/native";
import { applyPalette, paletteFor } from "@/lib/orbit/palettes";
import { firstRecord } from "@/lib/orbit/prayerGroups";
import { horizonFor, skyAt } from "@/lib/orbit/horizon";
import { useAlertSync, useLocator, useMovedPrompt } from "@/hooks/orbit/useAppServices";
import { ensureLanguage, isLanguageLoaded, setLanguage, setShowMeanings, setShowPronunciation, t, tn } from "@/lib/i18n";
import { adoptPlaces, madeHere, settingsHere } from "@/lib/orbit/localTuning";
import { timetableEnded, withTimetable } from "@/lib/orbit/timetable";
import { elevationMinutes, layoutFor, type SettingsPatch } from "@/lib/orbit/settings";
import type { SettingsPage } from "@/lib/orbit/settingsSearch";
import { canOpenAppSettings, openAppSettings, syncCountdown } from "@/services/nativeBridge";

const MAX_RECENT_LOCATIONS = 4;
const NO_PAUSES: Pause[] = [];

// Today loads first; the other tabs load on first visit.
// Only on a fresh install.
const Onboarding = lazy(() => import("@/components/orbit/Onboarding").then((m) => ({ default: m.Onboarding })));
const MonthView = lazy(() => import("@/components/orbit/MonthView").then((m) => ({ default: m.MonthView })));
const PracticeView = lazy(() =>
  import("@/components/orbit/PracticeView").then((m) => ({ default: m.PracticeView }))
);
const PrayersView = lazy(() => import("@/components/orbit/PrayersView").then((m) => ({ default: m.PrayersView })));
const QiblaView = lazy(() => import("@/components/orbit/QiblaView").then((m) => ({ default: m.QiblaView })));
const SettingsView = lazy(() =>
  import("@/components/orbit/SettingsView").then((m) => ({ default: m.SettingsView }))
);

/** Keeps the browser/tab title showing the countdown to the next prayer. */
function DocumentTitle({ calc, timeZone }: { calc: PrayerCalculator; timeZone: string }) {
  const now = useNow(1000);
  const { next, day } = getPrayerTimeline(now, getDateInTimeZone(now, timeZone), calc);
  const title = `${t("{prayer} in {time}", { prayer: prayerLabel(next.key, day), time: formatCountdown(next.time, now) })} · Orbit`;

  useEffect(() => {
    document.title = title;
  }, [title]);

  useEffect(() => () => void (document.title = "Orbit"), []);

  return null;
}

function usePrefersDark() {
  const [prefersDark, setPrefersDark] = useState(() =>
    typeof window === "undefined" ? true : window.matchMedia("(prefers-color-scheme: dark)").matches
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => setPrefersDark(media.matches);

    handleChange();
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  return prefersDark;
}

/** Alerts were refused earlier: say so, with the way to still allow them. */
function askForNotifications() {
  showToast({
    text: t("Allow notifications for Orbit to get this reminder."),
    ...(canOpenAppSettings()
      ? { actionLabel: t("Open phone settings"), onAction: () => openAppSettings("notifications") }
      : {}),
  });
}

const TAB_ORDER: TabKey[] = ["today", "calendar", "practice", "qibla", "settings"];

export default function App() {
  const { settings, updateSettings, saveConfirmed, resetSettings, isReady } = useSettings();
  // Module-level language for t(); set before any child renders. Arabic loads on demand.
  setLanguage(settings.language);
  setShowMeanings(settings.showMeanings);
  setShowPronunciation(settings.showPronunciation);
  const [, setLanguageLoads] = useState(0);
  useEffect(() => {
    if (!isLanguageLoaded(settings.language)) {
      void ensureLanguage(settings.language).then(() => setLanguageLoads((n) => n + 1));
    }
  }, [settings.language]);
  const languageReady = isLanguageLoaded(settings.language);
  // "What's new" is for people who used an earlier version, not for a fresh install: remember
  // whether onboarding was already done when the app started.
  const [wasOnboardedAtLaunch, setWasOnboardedAtLaunch] = useState<boolean | null>(null);
  if (isReady && wasOnboardedAtLaunch === null) setWasOnboardedAtLaunch(settings.onboarded);
  const prefersDark = usePrefersDark();
  const [tab, setTab] = useState<TabKey>("today");
  // "Your prayers", opened from Today.
  const [prayersOpen, setPrayersOpen] = useState(false);
  const [practiceTool, setPracticeTool] = useState<ToolKey | null>(null);
  const [practiceSection, setPracticeSection] = useState<PracticeSection>("home");
  const [adhkarAsked, setAdhkarAsked] = useState<AdhkarAsked | null>(null);
  const leftWorship = useRef(0);
  const [tasbihStart, setTasbihStart] = useState<number | undefined>(undefined);
  const tracker = usePrayerTracker();
  const [qada, setQada, qadaLoaded] = useStoredState<QadaStore>("orbit:qada", EMPTY_QADA);
  // For a message that is answered later: the counter as it is then, not as it was when the message appeared.
  const latestQada = useRef(qada);
  useEffect(() => {
    latestQada.current = qada;
  }, [qada]);
  const [pauses, setPauses] = useStoredState<Pause[]>("orbit:pauses", NO_PAUSES);
  const getPaused = useCallback((day: Date) => pausedOn(pauses, day), [pauses]);
  const first = useMemo(() => firstRecord(tracker.log, tracker.detail, pauses), [tracker.log, tracker.detail, pauses]);
  const [settingsPage, setSettingsPage] = useState<SettingsPage | null>(null);
  // Changes to bring the open tab back to its first page.
  const [tabVisit, setTabVisit] = useState(0);
  const prayedPlaces = usePrayedPlaces();

  const resolvedTheme =
    settings.theme === "system" ? (prefersDark ? "dark" : "light") : settings.theme;
  const hour12 = settings.timeFormat === "12h";

  const coords = useMemo(
    () =>
      settings.selectedLocation === "custom"
        ? (settings.customCoords ?? locationPresets.amsterdam)
        : locationPresets[settings.selectedLocation],
    [settings.selectedLocation, settings.customCoords]
  );
  // Jamāʿah times, a timetable and corrections only count at the place they were made for.
  const local = useMemo(() => settingsHere(settings, coords), [settings, coords]);
  const hijriRule = useMemo(
    () => ({ method: settings.hijriMethod, adjustment: settings.hijriAdjustment }),
    [settings.hijriMethod, settings.hijriAdjustment]
  );
  const calcFor = useCallback(
    (place: LocationPreset) =>
      createPrayerCalculator(
        place.latitude,
        place.longitude,
        settings.prayerMethod,
        settings.madhab,
        settings.prayerAdjustments,
        settings.highLatitude,
        undefined,
        hijriRule
      ),
    [settings.prayerMethod, settings.madhab, settings.prayerAdjustments, settings.highLatitude, hijriRule]
  );
  const updateHere = useCallback(
    (patch: SettingsPatch) => void updateSettings(madeHere(settings, patch, coords)),
    [settings, coords, updateSettings]
  );
  // Settings from before 2.5.1 don't say which place they were made for yet.
  useEffect(() => {
    const adopted = isReady && settings.onboarded ? adoptPlaces(settings, coords, calcFor) : null;
    if (adopted) void updateSettings(adopted);
  }, [isReady, settings, coords, calcFor, updateSettings]);
  const traveling =
    settings.travel.enabled && getTravelInfo(settings.travel.home, coords, settings.travel.thresholdKm)?.traveling === true;
  setAttendsJumuah(settings.jumuah.attends && !traveling);
  // Daily counters (adhkār, tasbīḥ, Name of the day) follow the selected place's calendar.
  setAppTimeZone(coords.timeZone);

  // Elevation: seen from higher up, the sun rises a little earlier and sets a little later.
  const elevationShift = elevationMinutes(local.elevation, coords.latitude);
  const offsets = useMemo(
    () =>
      elevationShift
        ? {
            ...local.timeOffsets,
            sunrise: local.timeOffsets.sunrise - elevationShift,
            maghrib: local.timeOffsets.maghrib + elevationShift,
          }
        : local.timeOffsets,
    [local.timeOffsets, elevationShift]
  );

  const calculated = useMemo(
    () =>
      createPrayerCalculator(
        coords.latitude,
        coords.longitude,
        settings.prayerMethod,
        settings.madhab,
        settings.prayerAdjustments,
        settings.highLatitude,
        offsets,
        hijriRule
      ),
    [
      coords.latitude,
      coords.longitude,
      settings.prayerMethod,
      settings.madhab,
      settings.prayerAdjustments,
      settings.highLatitude,
      offsets,
      hijriRule,
    ]
  );

  // A mosque's imported timetable overrides the calculation on the days it covers.
  const calc = useMemo(
    () => withTimetable(calculated, local.timetable, coords.timeZone),
    [calculated, local.timetable, coords.timeZone]
  );

  // Counters for adhkār and tasbīḥ turn at Fajr, so an evening isn't cut off at midnight.
  setAppDayStart((day) => calc(day).fajr);

  const altAsrCalc = useMemo(
    () =>
      createPrayerCalculator(
        coords.latitude,
        coords.longitude,
        settings.prayerMethod,
        settings.madhab === "hanafi" ? "shafi" : "hanafi",
        settings.prayerAdjustments,
        settings.highLatitude,
        offsets,
        hijriRule
      ),
    [
      coords.latitude,
      coords.longitude,
      settings.prayerMethod,
      settings.madhab,
      settings.prayerAdjustments,
      settings.highLatitude,
      offsets,
      hijriRule,
    ]
  );

  const horizon = horizonFor(settings.horizon);
  const look = useMemo(
    () => ({ style: horizon, tokens: paletteFor(settings.palette)[resolvedTheme], dark: resolvedTheme === "dark" }),
    [horizon, settings.palette, resolvedTheme]
  );
  const [skyAtTop, setSkyAtTop] = useState(false);
  const skyNow = useNow(60000);
  const skyTop =
    !skyAtTop || !settings.onboarded || horizon === "plain" ? null : tab === "calendar" ? YEAR_NIGHT : skyAt(skyNow, coords.latitude, coords.longitude).colors[0];

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolvedTheme === "dark");
    root.style.colorScheme = resolvedTheme;
    const tokens = applyPalette(settings.palette, resolvedTheme);
    // Over the sky the status bar takes the sky's colour, with white icons.
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", skyTop ?? tokens.bg);
    applyNativeTheme(skyTop ? "dark" : resolvedTheme, skyTop ?? tokens.bg, settings.onboarded ? tokens.surface : tokens.bg);
  }, [resolvedTheme, settings.palette, settings.onboarded, skyTop]);

  // Text size: everything is sized in rem, so the root font size scales the whole interface.
  useEffect(() => {
    const scale = { standard: "100%", large: "112.5%", larger: "125%" }[settings.textSize] ?? "100%";
    document.documentElement.style.fontSize = scale;
  }, [settings.textSize]);

  const movedPrompt = useMovedPrompt({
    enabled: isReady && settings.onboarded,
    place: coords,
  });
  // With "Locate on startup" the place follows by itself.
  const moved = settings.automaticLocation ? null : movedPrompt.moved;

  // Methods differ by region: after moving to another one, offer the method used there.
  const methodHint = useMethodHint({
    enabled: isReady && settings.onboarded && !settings.prayerAdjustments.enabled && !local.timetable,
    timeZone: coords.timeZone,
    method: settings.prayerMethod,
  });

  // Android's ongoing countdown: follows the next prayer; checked every 30 s while the app is open.
  const countdownNow = useNow(30000);
  const countdownTarget = (() => {
    if (!isReady || !settings.liveCountdown) return null;
    const { next, day } = getPrayerTimeline(countdownNow, getDateInTimeZone(countdownNow, coords.timeZone), calc);
    return { key: `${next.key}-${next.time.getTime()}`, next, day };
  })();
  const countdownKey = countdownTarget?.key ?? "off";
  useEffect(() => {
    if (!countdownTarget) {
      void syncCountdown(null);
      return;
    }
    const { next, day } = countdownTarget;
    void syncCountdown({
      title: t("{prayer} at {time}", { prayer: prayerLabel(next.key, day), time: formatClock(next.time, coords.timeZone, hour12) }),
      body: t(coords.label),
      at: next.time,
    });
    // Only re-post when the next prayer (or language) changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdownKey, settings.language]);

  // Launch screen stays up until settings have loaded, so there's no flash of defaults.
  useEffect(() => {
    if (isReady) hideSplash();
  }, [isReady]);

  // Android back: close an open overlay, else return to Today, else background the app.
  const tabRef = useRef(tab);
  useEffect(() => {
    tabRef.current = tab;
  }, [tab]);
  useEffect(
    () =>
      installBackButton(() => {
        if (tabRef.current === "today") return false;
        setTab("today");
        window.scrollTo({ top: 0 });
        return true;
      }),
    []
  );

  const { syncAlerts, nextAlert } = useAlertSync({
    isReady: isReady && tracker.isLoaded,
    calc,
    coords,
    hour12,
    settings: local,
    record: settings.showTracker ? (day) => ({ done: tracker.getDone(day), paused: getPaused(day) }) : undefined,
    combining: traveling,
  });

  // Tapping an adhkār reminder opens the right list.
  // Taps on alerts and their buttons; handled below.
  // A tap can start the app: it waits in the queue until the stored records are in.
  const alertActions = useRef<ActionPerformed[]>([]);
  const [, setAlertTaps] = useState(0);
  useEffect(() => {
    const listener = LocalNotifications.addListener("localNotificationActionPerformed", (event) => {
      alertActions.current.push(event);
      setAlertTaps((n) => n + 1);
    });
    return () => {
      void listener.then((handle) => handle.remove()).catch(() => {});
    };
  }, []);

  const methodInfo = useMemo(() => {
    const details = getMethodDetails(settings.prayerMethod, settings.prayerAdjustments);
    return {
      label: settings.prayerAdjustments.enabled
        ? `${calculationMethods[settings.prayerMethod].label} (custom)`
        : calculationMethods[settings.prayerMethod].label,
      fajrAngle: details.fajrAngle,
      ishaAngle: details.ishaAngle,
      ishaInterval: details.ishaInterval,
    };
  }, [settings.prayerMethod, settings.prayerAdjustments]);

  // After marking the current day's prayer (anywhere: the sky card, the tracker, an alert's
  // "Prayed" button), Today offers the after-prayer tasbīḥ.
  const [afterPrayer, setAfterPrayer] = useState<{ prayer: FardKey; at: number } | null>(null);
  const dismissAfterPrayer = useCallback(() => setAfterPrayer(null), []);

  /**
   * Something was made up before, and only the person knows whether it was one of these prayers. They
   * stay on qaḍāʾ unless the answer is no: then they are no longer owed, and come off.
   * Undo goes back one step at a time: first to this question, then to before the mark or the pause.
   */
  const askQada = (text: string, slots: string[], undo: () => void) => {
    showToast({
      text: `${text} ${tn("Did you already make it up?", "Did you already make them up?", slots.length)}`,
      wrap: true,
      choice: {
        label: tn("No, take it off", "No, take them off", slots.length),
        onAction: () => {
          const before = latestQada.current;
          const taken = before.fromTracker.length - takeOffQada(before, slots).fromTracker.length;
          if (taken === 0) return;
          setQada((current) => takeOffQada(current, slots));
          showToast({
            text: tn("{n} prayer taken off your qaḍāʾ", "{n} prayers taken off your qaḍāʾ", taken),
            actionLabel: t("Undo"),
            onAction: () => {
              setQada((current) => putBackOnQada(current, before));
              askQada(text, slots, undo);
            },
          });
        },
      },
      actionLabel: t("Undo"),
      onAction: undo,
    });
  };

  /**
   * The one way prayers become "prayed" (the rules are in lib/orbit/record.ts). Forgetting to tap
   * isn't praying late, so a prayer marked after its time counts as on time and the message asks
   * whether it was late; `quality` is given when the person already said. Everything can be undone.
   */
  const markPrayed = (day: Date, prayers: FardKey[], quality?: PrayerQuality) => {
    const before = { record: tracker.getDay(day), qada };
    const { record, qada: nextQada, added, returned, asked } = markPrayers(before.record, qada, day, prayers, quality);
    tracker.setDay(day, record);
    if (nextQada !== qada) setQada(nextQada);
    if (added.length === 0) return;

    const now = new Date();
    const isCurrentDay = dayKey(day) === dayKey(getPrayerDay(now, getDateInTimeZone(now, coords.timeZone), calc));
    const running = isCurrentDay ? added.find((prayer) => !isPrayerOver(day, prayer, now, calc, traveling)) : undefined;
    if (running) {
      // Only a prayer marked in its own time is recorded where you are, and followed by the tasbīḥ:
      // filling in the past doesn't mean you prayed it here or just now.
      prayedPlaces.record(coords, `${dayKey(day)}:${running}`);
      // Whoever said how it was prayed isn't asked again.
      if (!quality) setAfterPrayer({ prayer: running, at: Date.now() });
    }
    void cancelPrayerAlerts(dayKey(day), record.done);

    // One answered in the check-in shows its answer there; nothing more to say, unless qaḍāʾ is asked about.
    if (quality && added.length === 1 && returned.length === 0 && asked.length === 0) return;
    const [first] = added;
    const text =
      added.length === 1
        ? t("{prayer} marked as prayed", { prayer: prayerLabel(first, day) })
        : tn("{n} prayer marked as prayed", "{n} prayers marked as prayed", added.length);
    if (asked.length > 0) {
      const which =
        asked.length < added.length
          ? ` ${tn("{n} of them is on your qaḍāʾ.", "{n} of them are on your qaḍāʾ.", asked.length)}`
          : "";
      askQada(`${text}.${which}`, asked, () => {
        tracker.setDay(day, before.record);
        setAfterPrayer(null);
      });
      return;
    }
    showToast({
      text: returned.length > 0 ? `${text}${t(", and taken off your qaḍāʾ")}` : text,
      choice:
        !quality && added.length === 1 && isPrayerOver(day, first, now, calc, traveling)
          ? { label: t("It was late"), onAction: () => tracker.setQuality(day, first, "late") }
          : undefined,
      actionLabel: t("Undo"),
      onAction: () => {
        tracker.setDay(day, before.record);
        if (returned.length > 0) setQada(before.qada);
        setAfterPrayer(null);
      },
    });
  };

  /** Takes marks away, with Undo (which also brings back "late" and "jamāʿah"). */
  const unmarkPrayed = (day: Date, prayers: FardKey[], notPrayed = false) => {
    const before = tracker.getDay(day);
    const removed = prayers.filter((prayer) => before.done.includes(prayer));
    // "Not prayed" is only an answer once the time is over; before that it can still be prayed.
    const isAnswer = notPrayed && prayers.every((prayer) => isPrayerOver(day, prayer, new Date(), calc, traveling));
    tracker.setDay(day, unmarkPrayers(before, prayers, isAnswer));
    if (removed.length === 0) return;
    setAfterPrayer(null);
    showToast({
      text:
        removed.length === 1
          ? t("{prayer} is no longer marked", { prayer: prayerLabel(removed[0], day) })
          : tn("{n} prayer is no longer marked", "{n} prayers are no longer marked", removed.length),
      actionLabel: t("Undo"),
      onAction: () => tracker.setDay(day, before),
    });
  };

  /** Pauses can be entered afterwards, so what they cover also comes off qaḍāʾ, or is asked about. */
  const savePauses = (next: Pause[], text: string) => {
    const before = { pauses, qada };
    const released = releasePaused(qada, next);
    setPauses(next);
    if (released !== qada) setQada(released);
    const asked = askedByPause(qada, pauses, next);
    if (asked.length > 0) {
      const which = tn("{n} prayer in this pause is on your qaḍāʾ.", "{n} prayers in this pause are on your qaḍāʾ.", asked.length);
      askQada(`${text}. ${which}`, asked, () => setPauses(before.pauses));
      return;
    }
    showToast({
      text: released !== qada ? `${text}${t(", and taken off your qaḍāʾ")}` : text,
      actionLabel: t("Undo"),
      onAction: () => {
        setPauses(before.pauses);
        if (released !== qada) setQada(before.qada);
      },
    });
  };
  const resumePrayers = () => {
    const last = latestPause(pauses);
    if (!last || last.until) return;
    const now = new Date();
    const today = getDateInTimeZone(now, coords.timeZone);
    const { current } = getPrayerTimeline(now, today, calc);
    const until = {
      day: dayKey(getPrayerDay(now, today, calc)),
      prayer: current.key === "sunrise" ? ("dhuhr" as const) : current.key,
    };
    const others = pauses.filter((pause) => pause !== last);
    // Ended before a single prayer passed: there was no pause.
    const next = { ...last, until };
    savePauses(isValidPause(next) ? [...others, next] : others, t("Your prayers count again from {prayer}", { prayer: prayerLabel(until.prayer) }));
  };

  const togglePrayer = (day: Date, prayer: FardKey) =>
    tracker.getDone(day).includes(prayer) ? unmarkPrayed(day, [prayer]) : markPrayed(day, [prayer]);

  // Taps on alerts and their buttons ("Prayed ✓", "Remind in 10 min"), once the records have loaded.
  // Runs after every render on purpose: it needs this render's records, and stops at an empty queue.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!isReady || !tracker.isLoaded || !qadaLoaded) return;
    // One a render, so each sees what the one before it wrote.
    const event = alertActions.current.shift();
    if (!event) return;
    if (alertActions.current.length > 0) setAlertTaps((n) => n + 1);
    const handle = () => {
      const extra = event.notification.extra as
        | { open?: string; session?: AdhkarSession; prayer?: FardKey; also?: FardKey; day?: string; lead?: number }
        | undefined;
      if (extra?.open === "adhkar") {
        setPracticeSection("adhkar");
        setAdhkarAsked(extra.session ? { session: extra.session } : null);
        setTab("practice");
        return;
      }
      // The test alert leads back to its question.
      if (extra?.open === "alerts") {
        setSettingsPage("alerts");
        setTabVisit((n) => n + 1);
        setTab("settings");
        return;
      }
      if (!extra?.prayer || !extra.day) return;
      const [year, month, date] = extra.day.split("-").map(Number);
      const day = new Date(year, month - 1, date, 12);
      if (event.actionId === "prayed") {
        // "Asr in 15 min" has the button too, for afterwards. Before its time there is nothing to mark.
        const start = prayerStart(day, extra.prayer, calc, traveling);
        if (start.getTime() > Date.now()) {
          showToast({
            text: t("{prayer} begins at {time}. You can mark it from then on.", {
              prayer: prayerLabel(extra.prayer, day),
              time: formatClock(start, coords.timeZone, hour12),
            }),
          });
        } else {
          markPrayed(day, extra.also ? [extra.also, extra.prayer] : [extra.prayer]);
        }
        setTab("today");
      } else if (event.actionId === "snooze") {
        const { prayer, lead } = extra;
        const at = new Date(Date.now() + 10 * 60000);
        const sound = prayer === "fajr" ? settings.notifications.fajrSound : settings.notifications.sound;
        void snoozePrayerAlert(
          snoozedTitle(event.notification.title ?? "", prayerLabel(prayer, day), lead, calc(day)[prayer], at),
          event.notification.body ?? "",
          { prayer, day: extra.day, ...(extra.also ? { also: extra.also } : {}), ...(lead ? { lead } : {}) },
          sound,
          at
        ).then((ok) => {
          if (ok) showToast({ text: t("Orbit reminds you again in 10 minutes.") });
        });
      } else {
        setTab("today");
      }
    };
    handle();
  });

  // Alert button titles follow the language.
  useEffect(() => {
    resetAlertActions();
  }, [settings.language]);

  // Tabs slide in from the side you're moving towards (mirrored in Arabic).
  const [slide, setSlide] = useState<"next" | "prev" | null>(null);
  const changeTab = useCallback((next: TabKey) => {
    // An adhkār session opened from an alert applies to that visit only.
    if (next !== "practice") {
      setAdhkarAsked(null);
      setPracticeTool(null);
    }
    // Back on Today at Asr, nobody is asked how they prayed Dhuhr: the next prayer comes first.
    if (next === "today") setAfterPrayer((last) => (last && Date.now() - last.at >= AFTER_FOR ? null : last));
    setSettingsPage(null);
    setPrayersOpen(false);
    setTab((current) => {
      if (current !== next) setSlide(TAB_ORDER.indexOf(next) > TAB_ORDER.indexOf(current) ? "next" : "prev");
      return next;
    });
    window.scrollTo({ top: 0 });
  }, []);

  const [atPause, setAtPause] = useState(false);
  const openPrayers = useCallback((open: boolean, pause = false) => {
    setPrayersOpen(open);
    setAtPause(pause);
    setSlide(open ? "next" : "prev");
    window.scrollTo({ top: 0 });
  }, []);

  const locator = useLocator({ isReady, automaticLocation: settings.automaticLocation, updateSettings });
  const { isLocating } = locator;
  const locateMe = async () => {
    const found = await locator.locateMe();
    if (found) movedPrompt.found(found);
    return found;
  };
  const locationStatusMessage = locator.statusMessage;
  const locationErrorMessage = locator.errorMessage;

  const handlePresetChange = (key: PresetKey) => {
    locator.clearMessages();
    void updateSettings({ selectedLocation: key, customCoords: null });
  };

  const handleCoordsChange = (location: LocationPreset) => {
    locator.clearMessages();
    const recentLocations = [
      location,
      ...settings.recentLocations.filter(
        (recent) =>
          recent.label !== location.label ||
          recent.latitude.toFixed(3) !== location.latitude.toFixed(3)
      ),
    ].slice(0, MAX_RECENT_LOCATIONS);
    void updateSettings({ selectedLocation: "custom", customCoords: location, recentLocations });
  };

  if (!isReady || !languageReady) {
    return (
      <div className="orbit-app grid place-items-center">
        <div className="flex flex-col items-center gap-4">
          <img src="/favicon.svg" alt="" className="h-20 w-20 rounded-[22px] shadow-lg" />
          <LoaderCircle className="h-5 w-5 animate-spin text-o-accent" aria-label={t("Loading")} />
        </div>
      </div>
    );
  }

  const methodCard = methodHint.method ? (
    <MethodCard
      method={methodHint.method}
      place={coords.label}
      onUse={() => {
        const before = settings.prayerMethod;
        void updateSettings({ prayerMethod: methodHint.method! });
        showToast({
          text: t("Now using {method}", { method: t(calculationMethods[methodHint.method!].label) }),
          actionLabel: t("Undo"),
          onAction: () => void updateSettings({ prayerMethod: before }),
        });
      }}
      onKeep={methodHint.keep}
    />
  ) : null;

  const setting = {
    calc,
    timeZone: coords.timeZone,
    latitude: coords.latitude,
    longitude: coords.longitude,
    locationLabel: coords.label,
    hijriMethod: settings.hijriMethod,
    hijriAdjustment: settings.hijriAdjustment,
  };
  const chooseMosque = (name: string) => {
    const before: SettingsPatch = { jamaah: settings.jamaah, madeFor: { jamaah: settings.madeFor.jamaah } };
    updateHere({ jamaah: { mosqueName: name } });
    showToast({
      text: name ? t("{mosque} is now your mosque", { mosque: name }) : t("No longer your mosque"),
      actionLabel: t("Undo"),
      onAction: () => void updateSettings(before),
    });
  };
  const openTool = (tool: ToolKey) => {
    changeTab("practice");
    setPracticeTool(tool);
    setPracticeSection("more");
  };
  const openSettingsPage = (page: SettingsPage) => {
    changeTab("settings");
    setSettingsPage(page);
  };
  const showPrayers = tab === "today" && prayersOpen && settings.showTracker;
  const trackerActions = {
    getDone: tracker.getDone,
    toggle: togglePrayer,
    mark: markPrayed,
    unmark: unmarkPrayed,
    notPrayed: (day: Date, prayers: FardKey[]) => unmarkPrayed(day, prayers, true),
    saidNo: (day: Date, prayer: FardKey) => tracker.getDay(day).n.includes(prayer),
    getQuality: tracker.getQuality,
    setQuality: tracker.setQuality,
    getSunnah: tracker.getSunnah,
    toggleSunnah: tracker.toggleSunnah,
    getPaused,
    first,
    pauses,
    savePauses,
    resume: resumePrayers,
    combining: traveling,
    simple: settings.simpleMode,
    alerts: {
      isOn: (prayer: FardKey) => settings.notifications.enabled && settings.notifications[prayer],
      turnOn: (prayer: FardKey) => {
        void (async () => {
          if ((await requestNotificationPermission()) !== "granted") {
            askForNotifications();
            return;
          }
          void updateSettings({ notifications: { enabled: true, [prayer]: true } });
          showToast({ text: t("{prayer} alert is on", { prayer: prayerLabel(prayer) }) });
        })();
      },
    },
  };

  return (
    <div className="orbit-app" key={settings.language}>
      <main className={"orbit-main relative w-full"}>
        <Suspense
          fallback={
            <div className="grid h-60 place-items-center">
              <LoaderCircle className="h-5 w-5 animate-spin text-o-accent" aria-label={t("Loading")} />
            </div>
          }
        >
        <ErrorBoundary key={showPrayers ? "prayers" : tab}>
        <div className={slide ? `orbit-slide-${slide}` : undefined}>
        {showPrayers ? (
          <PrayersView
            look={look}
            onSkyAtTop={setSkyAtTop}
            tracker={trackerActions}
            calc={calc}
            timeZone={coords.timeZone}
            latitude={coords.latitude}
            longitude={coords.longitude}
            locationLabel={coords.label}
            hijriMethod={settings.hijriMethod}
            hijriAdjustment={settings.hijriAdjustment}
            atPause={atPause}
            onBack={() => openPrayers(false)}
            onOpenQada={() => {
              setPracticeSection("qada");
              changeTab("practice");
            }}
          />
        ) : tab === "today" ? (
          <TodayView
            look={look}
            onSkyAtTop={setSkyAtTop}
            simple={settings.simpleMode}
            layout={layoutFor(settings.todayLayout)}
            notice={<>{moved !== null ? (
              <MovedNotice
                km={Math.round(moved)}
                place={coords.label}
                onUse={() => void locateMe()}
                onDismiss={movedPrompt.dismiss}
              />
            ) : null}
            <RestoredNotice />
            {moved === null && !isLocating ? (
              <ZoneNotice place={coords.label} timeZone={coords.timeZone} now={skyNow} onChange={() => openSettingsPage("location")} />
            ) : null}
            <DamagedNotice onRestore={() => openSettingsPage("data")} />
            <ElsewhereNotice settings={settings} here={coords} onOpen={openSettingsPage} />
            <TimetableEndedNotice
              ended={timetableEnded(local.timetable, getDateInTimeZone(skyNow, coords.timeZone))}
              onAdd={() => openSettingsPage("mosque")}
              onCalculate={() => {
                const { timetable } = settings;
                if (!timetable) return;
                void updateSettings({ timetable: { ...timetable, enabled: false } });
                showToast({
                  text: t("Times are calculated from now on"),
                  actionLabel: t("Undo"),
                  onAction: () => void updateSettings({ timetable }),
                });
              }}
            />
            {methodCard}
            <AlertsBlockedCard
              enabled={settings.notifications.enabled}
              onAllow={async () => {
                if ((await requestNotificationPermission()) !== "granted") {
                  askForNotifications();
                  return false;
                }
                syncAlerts();
                return true;
              }}
              onTurnOff={() => void updateSettings({ notifications: { enabled: false } })}
            />
            <ZakatCard settings={settings} onOpen={() => openTool("zakat")} />
            <ExactAlarmCard needed={settings.notifications.enabled} />
            {tracker.isLoaded ? <BackupNotice log={tracker.log} now={skyNow} onOpen={() => openSettingsPage("data")} /> : null}
            </>}
            latitude={coords.latitude}
            longitude={coords.longitude}
            jamaah={local.jamaah}
            ramadan={settings.ramadan}
            jumuah={settings.jumuah}
            travel={settings.travel}
            method={methodInfo}
            onStartTasbih={() => {
              setTasbihStart(Date.now());
              setPracticeSection("after");
              changeTab("practice");
            }}
            afterPrayer={afterPrayer?.prayer ?? null}
            onDismissAfterPrayer={dismissAfterPrayer}
            onOpenAdhkar={(session) => {
              setAdhkarAsked({ session: session });
              setPracticeSection("adhkar");
              changeTab("practice");
            }}
            onOpenDuas={() => {
              setPracticeSection("duas");
              changeTab("practice");
            }}
            weeklyFasts={settings.fastingReminders}
            onOpenNames={() => {
              setPracticeSection("names");
              changeTab("practice");
            }}
            calc={calc}
            altAsrCalc={altAsrCalc}
            madhab={settings.madhab}
            timeZone={coords.timeZone}
            locationLabel={coords.label}
            hijriMethod={settings.hijriMethod}
            hijriAdjustment={settings.hijriAdjustment}
            hour12={hour12}
            isLocating={isLocating}
            onOpenLocation={() => openSettingsPage("location")}
            cards={settings.todayCards}
            qiblaSun={settings.simpleMode ? undefined : {
              reminder: settings.qiblaSunReminder,
              onToggle: (on) => {
                void (async () => {
                  if (on && (await requestNotificationPermission()) !== "granted") {
                    askForNotifications();
                    return;
                  }
                  void updateSettings({ qiblaSunReminder: on });
                })();
              },
            }}
            showWhatsNew={wasOnboardedAtLaunch === true}
            onRefresh={() => {
              // A place from GPS is refreshed from GPS; a chosen city just gets its times re-synced.
              if (settings.automaticLocation || (settings.selectedLocation === "custom" && settings.lastCurrentLocationAt)) {
                void locateMe();
              } else {
                syncAlerts();
                showToast({ text: t("Times and alerts are up to date") });
              }
            }}
            onNextPlace={
              settings.savedPlaces.length > 0
                ? () => {
                    const places = settings.savedPlaces;
                    const at = places.findIndex(
                      (place) =>
                        Math.abs(place.location.latitude - coords.latitude) < 0.005 &&
                        Math.abs(place.location.longitude - coords.longitude) < 0.005
                    );
                    const next = places[(at + 1) % places.length];
                    const before: SettingsPatch = {
                      selectedLocation: settings.selectedLocation,
                      customCoords: settings.customCoords,
                      recentLocations: settings.recentLocations,
                    };
                    handleCoordsChange(next.location);
                    showToast({
                      text: t("Switched to {place}", { place: t(next.name) }),
                      actionLabel: t("Undo"),
                      onAction: () => void updateSettings(before),
                    });
                    return next.name;
                  }
                : undefined
            }
            tracker={{ ...trackerActions, enabled: settings.showTracker, onOpen: () => openPrayers(true) }}
          />
        ) : tab === "calendar" ? (
          <MonthView
            key={coords.timeZone}
            look={look}
            onSkyAtTop={setSkyAtTop}
            calc={calc}
            timeZone={coords.timeZone}
            hijriMethod={settings.hijriMethod}
            hijriAdjustment={settings.hijriAdjustment}
            hour12={hour12}
            latitude={coords.latitude}
            longitude={coords.longitude}
            ramadan={settings.ramadan}
            locationLabel={t(coords.label)}
            getDone={settings.showTracker ? tracker.getDone : undefined}
            getPaused={getPaused}
            saidNo={trackerActions.saidNo}
            onToggle={togglePrayer}
          />
        ) : tab === "practice" ? (
          <PracticeView
            look={look}
            onSkyAtTop={setSkyAtTop}
            setting={setting}
            simple={settings.simpleMode}
            tasbihStart={tasbihStart}
            initialTool={practiceTool}
            tools={{
              settings: local,
              onUpdate: updateHere,
              onChooseMosque: chooseMosque,
              latitude: coords.latitude,
              longitude: coords.longitude,
              timeZone: coords.timeZone,
              locationLabel: coords.label,
              hour12,
              fajrAngle: methodInfo.fajrAngle,
              ishaAngle: methodInfo.ishaAngle,
              onOpenMosqueSettings: () => openSettingsPage("mosque"),
            }}
            section={practiceSection}
            onSectionChange={setPracticeSection}
            onUpdate={updateSettings}
            adhkarAsked={adhkarAsked}
            onAskAdhkar={setAdhkarAsked}
            marked={afterPrayer}
            adhkarNow={() => {
              const today = calc(getDateInTimeZone(new Date(), coords.timeZone));
              return defaultAdhkarSession(new Date(), today.fajr, today.asr);
            }}
          />
        ) : tab === "qibla" ? (
          <QiblaView
            look={look}
            onSkyAtTop={setSkyAtTop}
            onOpenMosques={
              settings.simpleMode
                ? undefined
                : () => openTool("mosques")
            }
            latitude={coords.latitude}
            longitude={coords.longitude}
            timeZone={coords.timeZone}
            locationLabel={coords.label}
            here={movedPrompt.here}
            isLocating={isLocating}
            locationError={locationErrorMessage}
            onLocate={async () => {
              const { selectedLocation, customCoords, lastCurrentLocationAt } = settings;
              const found = await locateMe();
              if (!found) return;
              showToast({
                text: t("Now for {place}", { place: t(found.label) }),
                actionLabel: t("Undo"),
                onAction: () => void updateSettings({ selectedLocation, customCoords, lastCurrentLocationAt }),
              });
            }}
            onChoosePlace={() => {
              locator.clearMessages();
              openSettingsPage("location");
            }}
            hour12={hour12}
            places={prayedPlaces.places}
            onRemovePlace={(place) => {
              prayedPlaces.remove(place);
              showToast({
                text: t("{place} removed", { place: t(place.label) }),
                actionLabel: t("Undo"),
                onAction: () => prayedPlaces.restore(place),
              });
            }}
          />
        ) : (
          <SettingsView
            key={tabVisit}
            initialPage={settingsPage}
            onFindMosque={() => openTool("mosques")}
            onAlertsAllowed={syncAlerts}
            nextAlert={nextAlert}
            onLeaveFor={(place) => {
              if (place === "qada") {
                setPracticeSection("qada");
                changeTab("practice");
              } else {
                changeTab("today");
                openPrayers(true, place === "pause");
              }
            }}
            locationNotice={methodCard}
            look={look}
            onSkyAtTop={setSkyAtTop}
            calc={calc}
            settings={settings}
            location={coords}
            calcFor={calcFor}
            onUpdate={updateHere}
            onSave={saveConfirmed}
            onReset={() => void resetSettings()}
            onPresetChange={handlePresetChange}
            onCoordsChange={handleCoordsChange}
            onLocateMe={() => void locateMe()}
            isLocating={isLocating}
            locationStatusMessage={locationStatusMessage}
            locationErrorMessage={locationErrorMessage}
          />
        )}
        </div>
        </ErrorBoundary>
        </Suspense>
      </main>

      <TabBar
        value={tab}
        onChange={(next) => {
          // The tab you are on leads back to its first page.
          if (next === tab) {
            setPracticeSection("home");
            setPracticeTool(null);
            setTabVisit((n) => n + 1);
          } else if (tab === "practice") {
            leftWorship.current = Date.now();
          } else if (next === "practice" && isNewVisit(leftWorship.current, Date.now())) {
            // After a while Worship opens with what fits now, not with what was open then.
            setPracticeSection("home");
            setPracticeTool(null);
          }
          changeTab(next);
        }}
        overSky={tab !== "practice" && horizon !== "plain"} />
      <ToastHost />

      {!settings.onboarded ? (
        <Suspense fallback={null}>
        <Onboarding
          settings={settings}
          onUpdate={(patch) => void updateSettings(patch)}
          onLocate={() => void locateMe()}
          isLocating={isLocating}
          onPresetChange={handlePresetChange}
          onCoordsChange={handleCoordsChange}
          locationLabel={coords.label}
          timeZone={coords.timeZone}
          locationError={locationErrorMessage}
        />
        </Suspense>
      ) : null}
      {Capacitor.isNativePlatform() ? null : <DocumentTitle calc={calc} timeZone={coords.timeZone} />}
    </div>
  );
}
