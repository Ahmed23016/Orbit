import { paletteFor } from "@/lib/orbit/palettes";
/**
 * App-level side effects, kept out of App.tsx: finding the user's location, keeping alerts,
 * widgets and auto-silent in sync, and noticing when the phone has moved somewhere else.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useStoredState, worshipStamp } from "@/hooks/orbit/useStoredState";
import { t } from "@/lib/i18n";
import type { AdhkarLog } from "@/lib/orbit/adhkarCount";
import {
  getCurrentPosition,
  getDeviceTimeZone,
  getLocationErrorMessage,
  getPositionIfAllowed,
  resolveTimeZone,
  reverseGeocode,
} from "@/lib/orbit/location";
import { nextPrayerAlert, type AlertPlanInput, type PrayerRecord } from "@/lib/orbit/alertPlan";
import { comparePlaces, FAR_KM, type Point } from "@/lib/orbit/placeCheck";
import { shiftDay, type PrayerCalculator } from "@/lib/orbit/schedule";
import type { AppSettings, SettingsPatch } from "@/lib/orbit/settings";
import { formatClock, getDateInTimeZone } from "@/lib/orbit/time";
import { upcomingEclipses } from "@/lib/orbit/tools";
import type { LocationPreset } from "@/lib/orbit/types";
import { logError } from "@/services/errorLog";
import { syncAutoSilent, syncWidget } from "@/services/nativeBridge";
import { syncPrayerNotifications } from "@/services/prayerNotifications";
import { buildDayReminders } from "@/lib/orbit/reminders";

/** Runs `sync` now and every time the app comes back to the foreground. */
function useForegroundSync(enabled: boolean, sync: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const onVisibility = () => {
      if (document.visibilityState === "visible") sync();
    };
    sync();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [enabled, sync]);
}

/** "Use my location": GPS, then the time zone (offline) and a place name (best effort). */
export function useLocator({
  isReady,
  automaticLocation,
  updateSettings,
}: {
  isReady: boolean;
  automaticLocation: boolean;
  updateSettings: (patch: SettingsPatch) => unknown;
}) {
  const [isLocating, setIsLocating] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const locatingRef = useRef(false);

  const apply = useCallback(
    (location: LocationPreset, recordedAt: string) => {
      void updateSettings({ selectedLocation: "custom", customCoords: location, lastCurrentLocationAt: recordedAt });
    },
    [updateSettings]
  );

  /** The place found, or null. */
  const locateMe = useCallback(async (): Promise<LocationPreset | null> => {
    if (locatingRef.current) return null;
    locatingRef.current = true;
    setErrorMessage("");
    setStatusMessage(t("Finding your location…"));
    setIsLocating(true);

    try {
      const position = await getCurrentPosition();
      const recordedAt = new Date(position.timestamp || Date.now()).toISOString();
      const timeZone = await resolveTimeZone(position.latitude, position.longitude).catch((error) => {
        logError("time zone lookup", error);
        return getDeviceTimeZone();
      });
      const location: LocationPreset = {
        latitude: position.latitude,
        longitude: position.longitude,
        label: t("Current location"),
        timeZone,
      };
      apply(location, recordedAt);

      // The place name needs the network; the times are already right without it.
      const label = await reverseGeocode(position.latitude, position.longitude).catch(() => null);
      const found = label ? { ...location, label } : location;
      if (label) apply(found, recordedAt);

      setStatusMessage(t("Location updated."));
      window.setTimeout(() => setStatusMessage(""), 2400);
      return found;
    } catch (error) {
      logError("locate", error);
      setErrorMessage(getLocationErrorMessage(error));
      setStatusMessage("");
      return null;
    } finally {
      locatingRef.current = false;
      setIsLocating(false);
    }
  }, [apply]);

  useEffect(() => {
    if (!isReady || !automaticLocation) return;
    const timeoutId = window.setTimeout(() => void locateMe(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [isReady, automaticLocation, locateMe]);

  const clearMessages = useCallback(() => {
    setErrorMessage("");
    setStatusMessage("");
  }, []);

  return { locateMe, isLocating, statusMessage, errorMessage, clearMessages };
}

/** Keeps alerts (weeks ahead), the widget and auto-silent scheduled; refreshes on every resume. */
export function useAlertSync({
  isReady,
  calc,
  coords,
  hour12,
  settings,
  record,
  combining,
}: {
  isReady: boolean;
  calc: PrayerCalculator;
  coords: LocationPreset;
  hour12: boolean;
  settings: AppSettings;
  /** What is marked in the tracker; left out when it is hidden. */
  record?: PrayerRecord;
  combining: boolean;
}) {
  const { timeZone, label } = coords;
  const {
    notifications,
    jamaah,
    adhkarReminders,
    ramadan,
    hijriMethod,
    hijriAdjustment,
    jumuah,
    language,
    autoSilent,
    quietHours,
    fastingReminders,
    zakatHawl,
    qiblaSunReminder,
    palette,
    wallpaperDim,
  } = settings;

  // Eclipses visible from here in the coming year: a reminder the evening before (only when prayer
  // alerts are on, so nobody gets them unasked).
  const eclipseDays = useMemo(() => {
    const days = new Map<string, string>();
    if (!notifications.enabled) return days;
    for (const eclipse of upcomingEclipses(coords.latitude, coords.longitude, new Date(), 1)) {
      const day = getDateInTimeZone(eclipse.peak, timeZone);
      days.set(
        `${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}`,
        t("{kind} visible here, deepest at {time}. The eclipse prayer is sunnah.", {
          kind: t(eclipse.kind === "solar" ? "Solar eclipse" : "Lunar eclipse"),
          time: formatClock(eclipse.peak, timeZone, hour12),
        })
      );
    }
    return days;
    // `language` changes the reminder text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications.enabled, coords.latitude, coords.longitude, timeZone, hour12, language]);

  // Read when the alerts are made, so marking a prayer doesn't by itself renew weeks of alerts.
  const latestRecord = useRef(record);
  useEffect(() => {
    latestRecord.current = record;
  });

  /** Everything the alerts are planned from; also asked by the alerts page, for the next one. */
  const planInput = useCallback(
    () =>
      ({
        calc,
        today: getDateInTimeZone(new Date(), timeZone),
        settings: notifications,
        timeZone,
        hour12,
        locationLabel: label,
        jamaah,
        adhkarReminders: adhkarReminders.enabled,
        ramadan,
        hijriMethod,
        hijriAdjustment,
        kahfReminder: jumuah.kahfReminder,
        quietHours,
        record: latestRecord.current,
        combining,
        dayReminders:
          fastingReminders || zakatHawl || eclipseDays.size > 0 || qiblaSunReminder
            ? buildDayReminders({
                calc,
                hijriMethod,
                hijriAdjustment,
                fasting: fastingReminders,
                hawl: zakatHawl,
                eclipseDays,
                qiblaSun: qiblaSunReminder
                  ? { latitude: coords.latitude, longitude: coords.longitude, timeZone, hour12 }
                  : undefined,
              })
            : undefined,
      }) satisfies Omit<AlertPlanInput, "now">,
    // `language` and `jumuah.attends` change the alert texts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [calc, timeZone, label, hour12, notifications, jamaah, adhkarReminders.enabled, ramadan, hijriMethod, hijriAdjustment, jumuah.kahfReminder, jumuah.attends, language, quietHours, combining, fastingReminders, zakatHawl, eclipseDays, qiblaSunReminder]
  );
  const syncAlerts = useCallback(() => void syncPrayerNotifications(planInput()), [planInput]);
  const nextAlert = useCallback(() => nextPrayerAlert({ ...planInput(), now: new Date() }), [planInput]);
  useForegroundSync(isReady, syncAlerts);

  // A mark, an undo or a pause changes what is still needed today. A marked prayer's alerts are
  // dropped at once (cancelPrayerAlerts); the rest follows shortly after the last tap, or when the
  // app is left before that.
  const today = getDateInTimeZone(new Date(), timeZone);
  // The adhkār too: taking one back from a finished session brings its alert back.
  const [adhkarLog, , adhkarLoaded] = useStoredState<AdhkarLog>("orbit:adhkar-log", { morning: [], evening: [] });
  const adhkarDay = worshipStamp();
  const recordKey = JSON.stringify([
    record ? [-1, 0, 1].map((offset) => record(shiftDay(today, offset))) : null,
    adhkarLog.morning?.includes(adhkarDay),
    adhkarLog.evening?.includes(adhkarDay),
  ]);
  const lastKey = useRef<string | null>(null);
  // Also when a mark is undone at once: its alert was dropped and has to come back.
  const waiting = useRef(false);
  useEffect(() => {
    if (!isReady || !adhkarLoaded) return;
    if (lastKey.current !== null && lastKey.current !== recordKey) waiting.current = true;
    lastKey.current = recordKey;
    if (!waiting.current) return;
    const run = () => {
      if (!waiting.current) return;
      waiting.current = false;
      syncAlerts();
    };
    const timer = setTimeout(run, 1500);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", run);
    };
  }, [isReady, adhkarLoaded, recordKey, syncAlerts]);

  const syncAndroid = useCallback(() => {
    const input = {
      calc,
      today: getDateInTimeZone(new Date(), timeZone),
      timeZone,
      hour12,
      locationLabel: label,
      jamaah,
      hijriMethod,
      hijriAdjustment,
    };
    void syncWidget({ ...input, accent: paletteFor(palette).dark.accent, wallpaperDim });
    void syncAutoSilent({ ...input, settings: autoSilent });
    // `language` changes the Hijri month names the widget shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calc, timeZone, hour12, label, jamaah, autoSilent, hijriMethod, hijriAdjustment, language, palette, wallpaperDim]);
  useForegroundSync(isReady, syncAndroid);

  return { syncAlerts, nextAlert };
}

/**
 * Notices travel: when location access is already allowed and the phone is 50 km or more from the
 * place the times are for. Checked on launch and on resume, at most every 30 minutes. `here` is where
 * the phone was found, for whoever needs more than a warning (the Qibla).
 */
export function useMovedPrompt({ enabled, place }: { enabled: boolean; place: Point }) {
  const [here, setHere] = useState<Point | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const lastCheck = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const check = async () => {
      if (Date.now() - lastCheck.current < 30 * 60000) return;
      lastCheck.current = Date.now();
      const position = await getPositionIfAllowed();
      if (position) setHere({ latitude: position.latitude, longitude: position.longitude });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [enabled]);

  // Worked out from the place chosen now, so choosing another one is noticed at once.
  const km = here ? comparePlaces(here, place).km : 0;
  const dismiss = useCallback(() => setDismissed(true), []);
  return { here, moved: !dismissed && km >= FAR_KM ? km : null, dismiss, found: setHere };
}
