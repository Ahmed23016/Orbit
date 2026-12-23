import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, MapPin, X } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications, type ActionPerformed } from "@capacitor/local-notifications";
import { requestNotificationPermission, resetAlertActions, snoozePrayerAlert } from "@/services/prayerNotifications";

import "./App.css";

import { ErrorBoundary } from "@/components/orbit/ErrorBoundary";
import type { PracticeSection } from "@/components/orbit/PracticeView";
import type { ToolKey } from "@/components/orbit/Tools";
import { TabBar, type TabKey } from "@/components/orbit/TabBar";
import { showToast, ToastHost } from "@/components/orbit/Toast";
import { getPrayerWindows } from "@/lib/orbit/insights";
import { TodayView } from "@/components/orbit/TodayView";

import { useNow } from "@/hooks/orbit/useNow";
import { usePrayedPlaces } from "@/hooks/orbit/usePrayedPlaces";
import { usePrayerTracker } from "@/hooks/orbit/usePrayerTracker";
import { useSettings } from "@/hooks/useSettings";

import { defaultAdhkarSession, type AdhkarSession } from "@/lib/orbit/adhkar";
import { calculationMethods, getMethodDetails, locationPresets } from "@/lib/orbit/constants";
import {
  createPrayerCalculator,
  dayKey,
  getPrayerDay,
  getPrayerTimeline,
  prayerLabel,
  type FardKey,
  type PrayerCalculator,
} from "@/lib/orbit/schedule";
import { SKY_GLOWS, getSkyPhase } from "@/lib/orbit/sky";
import { formatClock, formatCountdown, getDateInTimeZone, setAppTimeZone } from "@/lib/orbit/time";
import type { LocationPreset, PresetKey } from "@/lib/orbit/types";
import { applyNativeTheme, hideSplash, installBackButton } from "@/services/native";
import { applyPalette, paletteFor } from "@/lib/orbit/palettes";
import { horizonFor, skyAt } from "@/lib/orbit/horizon";
import { cn } from "@/lib/utils";
import { useAlertSync, useLocator, useMovedPrompt } from "@/hooks/orbit/useAppServices";
import { ensureLanguage, isLanguageLoaded, setLanguage, setShowMeanings, t } from "@/lib/i18n";
import { withTimetable } from "@/lib/orbit/timetable";
import { elevationMinutes } from "@/lib/orbit/settings";
import { syncCountdown } from "@/services/nativeBridge";

const MAX_RECENT_LOCATIONS = 4;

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

/** Soft ambient light at the top of the screen, tinted by the time of day. */
function SkyGlow({ calc, timeZone }: { calc: PrayerCalculator; timeZone: string }) {
  const now = useNow(30000);
  const today = getDateInTimeZone(now, timeZone);
  const { current } = getPrayerTimeline(now, today, calc);
  const phase = getSkyPhase(current.key, now, calc(today).maghrib);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 h-[28rem] transition-[background] duration-1000"
      style={{
        background: `radial-gradient(120% 65% at 50% 0%, ${SKY_GLOWS[phase].glow}, transparent 72%)`,
      }}
    />
  );
}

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

const TAB_ORDER: TabKey[] = ["today", "calendar", "practice", "qibla", "settings"];

export default function App() {
  const { settings, updateSettings, resetSettings, isReady } = useSettings();
  // Module-level language for t(); set before any child renders. Arabic loads on demand.
  setLanguage(settings.language);
  setShowMeanings(settings.showMeanings);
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
  const [practiceSection, setPracticeSection] = useState<PracticeSection>("tasbih");
  const [adhkarSession, setAdhkarSession] = useState<AdhkarSession | null>(null);
  const [tasbihStart, setTasbihStart] = useState<number | undefined>(undefined);
  const tracker = usePrayerTracker();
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
  // Daily counters (adhkār, tasbīḥ, Name of the day) follow the selected place's calendar.
  setAppTimeZone(coords.timeZone);

  // Elevation: seen from higher up, the sun rises a little earlier and sets a little later.
  const elevationShift = elevationMinutes(settings.elevation, coords.latitude);
  const offsets = useMemo(
    () =>
      elevationShift
        ? {
            ...settings.timeOffsets,
            sunrise: settings.timeOffsets.sunrise - elevationShift,
            maghrib: settings.timeOffsets.maghrib + elevationShift,
          }
        : settings.timeOffsets,
    [settings.timeOffsets, elevationShift]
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
        offsets
      ),
    [
      coords.latitude,
      coords.longitude,
      settings.prayerMethod,
      settings.madhab,
      settings.prayerAdjustments,
      settings.highLatitude,
      offsets,
    ]
  );

  // A mosque's imported timetable overrides the calculation on the days it covers.
  const calc = useMemo(
    () => withTimetable(calculated, settings.timetable, coords.timeZone),
    [calculated, settings.timetable, coords.timeZone]
  );

  const altAsrCalc = useMemo(
    () =>
      createPrayerCalculator(
        coords.latitude,
        coords.longitude,
        settings.prayerMethod,
        settings.madhab === "hanafi" ? "shafi" : "hanafi",
        settings.prayerAdjustments,
        settings.highLatitude,
        offsets
      ),
    [
      coords.latitude,
      coords.longitude,
      settings.prayerMethod,
      settings.madhab,
      settings.prayerAdjustments,
      settings.highLatitude,
      offsets,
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
    skyAtTop && horizon !== "plain" ? skyAt(skyNow, calc(getDateInTimeZone(skyNow, coords.timeZone))).colors[0] : null;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolvedTheme === "dark");
    root.style.colorScheme = resolvedTheme;
    const tokens = applyPalette(settings.palette, resolvedTheme);
    // Over Today's sky the status bar takes the sky's colour, with white icons.
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", skyTop ?? tokens.bg);
    applyNativeTheme(skyTop ? "dark" : resolvedTheme, skyTop ?? tokens.bg);
  }, [resolvedTheme, settings.palette, skyTop]);

  // Text size: everything is sized in rem, so the root font size scales the whole interface.
  useEffect(() => {
    const scale = { standard: "100%", large: "112.5%", larger: "125%" }[settings.textSize] ?? "100%";
    document.documentElement.style.fontSize = scale;
  }, [settings.textSize]);

  const movedPrompt = useMovedPrompt({
    enabled: isReady && settings.onboarded && !settings.automaticLocation,
    latitude: coords.latitude,
    longitude: coords.longitude,
  });
  const moved = movedPrompt.moved;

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

  const syncAlerts = useAlertSync({ isReady, calc, coords, hour12, settings });

  // Tapping an adhkār reminder opens the right list.
  // Taps on alerts and their buttons; see the handler set below.
  const alertActionRef = useRef<((event: ActionPerformed) => void) | null>(null);
  useEffect(() => {
    const listener = LocalNotifications.addListener("localNotificationActionPerformed", (event) =>
      alertActionRef.current?.(event)
    );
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
  const [afterPrayer, setAfterPrayer] = useState<FardKey | null>(null);
  const dismissAfterPrayer = useCallback(() => setAfterPrayer(null), []);

  /**
   * The one way a prayer becomes "prayed". A prayer marked on its own day after its time has ended
   * counts as late; the place is remembered for the Qibla history; a toast offers Undo; and the
   * after-prayer tasbīḥ is offered.
   */
  const markPrayed = (day: Date, prayer: FardKey) => {
    if (tracker.getDone(day).includes(prayer)) return;
    tracker.mark(day, prayer);
    const now = new Date();
    const prayerDay = getPrayerDay(now, getDateInTimeZone(now, coords.timeZone), calc);
    const isCurrentDay = dayKey(day) === dayKey(prayerDay);
    if (isCurrentDay) {
      // Only today's prayers are recorded where you are: ticking off past days doesn't mean you
      // prayed them here.
      prayedPlaces.record(coords, `${dayKey(day)}:${prayer}`);
      if (now > getPrayerWindows(day, calc)[prayer]) tracker.setQuality(day, prayer, "late");
      setAfterPrayer(prayer);
    }
    showToast({
      text: t("{prayer} marked as prayed", { prayer: prayerLabel(prayer, day) }),
      actionLabel: t("Undo"),
      onAction: () => {
        tracker.toggle(day, prayer);
        tracker.setQuality(day, prayer, "ontime");
        setAfterPrayer(null);
      },
    });
  };

  /** Marks or un-marks a prayer. */
  const togglePrayer = (day: Date, prayer: FardKey) => {
    if (!tracker.getDone(day).includes(prayer)) {
      markPrayed(day, prayer);
      return;
    }
    tracker.toggle(day, prayer);
    tracker.setQuality(day, prayer, "ontime");
    setAfterPrayer(null);
  };

  // Taps on alerts and their buttons ("Prayed ✓", "Remind in 10 min"). The listener is registered
  // once, so it calls through a ref that always sees the current tracker.
  useEffect(() => {
    alertActionRef.current = (event) => {
      const extra = event.notification.extra as
        | { open?: string; session?: AdhkarSession; prayer?: FardKey; day?: string }
        | undefined;
      if (extra?.open === "adhkar") {
        setPracticeSection("adhkar");
        setAdhkarSession(extra.session ?? null);
        setTab("practice");
        return;
      }
      if (!extra?.prayer || !extra.day) return;
      const [year, month, date] = extra.day.split("-").map(Number);
      const day = new Date(year, month - 1, date, 12);
      if (event.actionId === "prayed") {
        markPrayed(day, extra.prayer);
        setTab("today");
      } else if (event.actionId === "snooze") {
        void snoozePrayerAlert(event.notification.title ?? "", event.notification.body ?? "");
      } else {
        setTab("today");
      }
    };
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
      setAdhkarSession(null);
      setPracticeTool(null);
    }
    setPrayersOpen(false);
    setTab((current) => {
      if (current !== next) setSlide(TAB_ORDER.indexOf(next) > TAB_ORDER.indexOf(current) ? "next" : "prev");
      return next;
    });
    window.scrollTo({ top: 0 });
  }, []);

  const openPrayers = useCallback((open: boolean) => {
    setPrayersOpen(open);
    setSlide(open ? "next" : "prev");
    window.scrollTo({ top: 0 });
  }, []);

  const locator = useLocator({ isReady, automaticLocation: settings.automaticLocation, updateSettings });
  const { locateMe, isLocating } = locator;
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

  // These draw their own sky up to the edges of the screen.
  const hasSky = tab === "today" || tab === "qibla";
  const showPrayers = tab === "today" && prayersOpen && settings.showTracker;
  const trackerActions = {
    getDone: tracker.getDone,
    toggle: togglePrayer,
    getQuality: tracker.getQuality,
    setQuality: tracker.setQuality,
    getSunnah: tracker.getSunnah,
    toggleSunnah: tracker.toggleSunnah,
    simple: settings.simpleMode,
    alerts: {
      isOn: (prayer: FardKey) => settings.notifications.enabled && settings.notifications[prayer],
      turnOn: (prayer: FardKey) => {
        void (async () => {
          if ((await requestNotificationPermission()) !== "granted") {
            showToast({ text: t("Allow notifications for Orbit to get this reminder.") });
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
      {hasSky ? null : <SkyGlow calc={calc} timeZone={coords.timeZone} />}
      <main className={cn("orbit-main relative mx-auto w-full", hasSky ? "orbit-main-sky" : "max-w-xl")}>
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
            notice={moved !== null ? (
          <div className="orbit-fade flex items-center gap-3 rounded-3xl border border-o-line bg-o-accent-soft p-4">
            <MapPin className="h-5 w-5 shrink-0 text-o-accent" />
            <button
              type="button"
              onClick={() => {
                movedPrompt.clear();
                void locateMe();
              }}
              className="min-w-0 flex-1 text-start"
            >
              <span className="block text-[0.9375rem] font-semibold">{t("You seem to be somewhere else")}</span>
              <span className="block text-sm text-o-muted">
                {t("About {km} km from {place}. Tap to use your current location.", { km: Math.round(moved), place: t(coords.label) })}
              </span>
            </button>
            <button
              type="button"
              aria-label={t("Dismiss")}
              onClick={movedPrompt.dismiss}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-o-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
            ) : null}
            latitude={coords.latitude}
            longitude={coords.longitude}
            jamaah={settings.jamaah}
            ramadan={settings.ramadan}
            jumuah={settings.jumuah}
            travel={settings.travel}
            method={methodInfo}
            onStartTasbih={() => {
              setTasbihStart(Date.now());
              setPracticeSection("tasbih");
              changeTab("practice");
            }}
            afterPrayer={afterPrayer}
            onDismissAfterPrayer={dismissAfterPrayer}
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
            onOpenLocation={() => changeTab("settings")}
            cards={settings.todayCards}
            qiblaSun={{
              reminder: settings.qiblaSunReminder,
              onToggle: (on) => {
                void (async () => {
                  if (on && (await requestNotificationPermission()) !== "granted") {
                    showToast({ text: t("Allow notifications for Orbit to get this reminder.") });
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
                    handleCoordsChange(next.location);
                    showToast({ text: t("Switched to {place}", { place: t(next.name) }) });
                    return next.name;
                  }
                : undefined
            }
            tracker={{ ...trackerActions, enabled: settings.showTracker, onOpen: () => openPrayers(true) }}
          />
        ) : tab === "calendar" ? (
          <MonthView
            key={coords.timeZone}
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
          />
        ) : tab === "practice" ? (
          <PracticeView
            simple={settings.simpleMode}
            tasbihStart={tasbihStart}
            initialTool={practiceTool}
            tools={{
              settings,
              onUpdate: (patch) => void updateSettings(patch),
              latitude: coords.latitude,
              longitude: coords.longitude,
              timeZone: coords.timeZone,
              locationLabel: coords.label,
              hour12,
              fajrAngle: methodInfo.fajrAngle,
              ishaAngle: methodInfo.ishaAngle,
            }}
            section={practiceSection}
            onSectionChange={setPracticeSection}
            adhkarSession={
              adhkarSession ??
              (() => {
                const today = calc(getDateInTimeZone(new Date(), coords.timeZone));
                return defaultAdhkarSession(new Date(), today.fajr, today.asr);
              })()
            }
          />
        ) : tab === "qibla" ? (
          <QiblaView
            look={look}
            onSkyAtTop={setSkyAtTop}
            calc={calc}
            onOpenMosques={
              settings.simpleMode
                ? undefined
                : () => {
                    changeTab("practice");
                    setPracticeTool("mosques");
                    setPracticeSection("more");
                  }
            }
            latitude={coords.latitude}
            longitude={coords.longitude}
            timeZone={coords.timeZone}
            locationLabel={coords.label}
            hour12={hour12}
            places={prayedPlaces.places}
            onRemovePlace={prayedPlaces.remove}
          />
        ) : (
          <SettingsView
            settings={settings}
            dark={look.dark}
            location={coords}
            onUpdate={(patch) => void updateSettings(patch)}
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

      <TabBar value={tab} onChange={changeTab} overSky={hasSky && horizon !== "plain"} />
      <ToastHost />

      {!settings.onboarded ? (
        <Suspense fallback={null}>
        <Onboarding
          settings={settings}
          onUpdate={(patch) => void updateSettings(patch)}
          onLocate={() => void locateMe()}
          isLocating={isLocating}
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
