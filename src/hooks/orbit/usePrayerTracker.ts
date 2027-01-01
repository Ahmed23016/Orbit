import { useCallback, useEffect, useRef, useState } from "react";
import { Preferences } from "@capacitor/preferences";

import { useStoredState } from "@/hooks/orbit/useStoredState";
import type { DayRecord } from "@/lib/orbit/record";
import { dayKey, type FardKey } from "@/lib/orbit/schedule";
import type { PrayerQuality, SunnahKey, TrackerDetail } from "@/lib/orbit/trackerStats";
import { logError } from "@/services/errorLog";
import { readStored } from "@/services/safeStorage";

const STORAGE_KEY = "orbit:tracker";

export type TrackerLog = Record<string, FardKey[]>;

/**
 * Drops days with nothing logged. Every logged day is kept: a year is about 10 KB, and streaks,
 * stats and backups need the full history. (Before 1.2 days older than 120 days were deleted.)
 */
export function prune(log: TrackerLog): TrackerLog {
  return Object.fromEntries(Object.entries(log).filter(([, prayers]) => Array.isArray(prayers) && prayers.length > 0));
}

export function usePrayerTracker() {
  const [log, setLog] = useState<TrackerLog>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const writable = useRef(true);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      // A broken log never blocks the app, and is never written over before a copy is kept.
      const stored = await readStored(STORAGE_KEY, (found) => typeof found === "object" && !Array.isArray(found));
      if (cancelled) return;
      writable.current = stored.writable;
      if (stored.value !== undefined) setLog(prune(stored.value as TrackerLog));
      setIsLoaded(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded || !writable.current) {
      return;
    }

    void Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(prune(log)) }).catch((error) => logError("tracker write", error));
  }, [log, isLoaded]);

  const getDone = useCallback((day: Date) => log[dayKey(day)] ?? [], [log]);

  // How each prayer was prayed, and the sunnah prayers, kept beside the log (added in 1.2) so the
  // log's format and older backups stay as they were.
  const [detail, setDetail, detailLoaded] = useStoredState<TrackerDetail>("orbit:tracker-detail", {});

  const getQuality = useCallback(
    (day: Date, prayer: FardKey): PrayerQuality => detail[dayKey(day)]?.q?.[prayer] ?? "ontime",
    [detail]
  );

  const setQuality = useCallback(
    (day: Date, prayer: FardKey, quality: PrayerQuality) => {
      const key = dayKey(day);
      setDetail((current) => {
        const entry = current[key] ?? {};
        const q = { ...entry.q };
        if (quality === "ontime") delete q[prayer];
        else q[prayer] = quality;
        return { ...current, [key]: { ...entry, q } };
      });
    },
    [setDetail]
  );

  const getSunnah = useCallback((day: Date): SunnahKey[] => detail[dayKey(day)]?.s ?? [], [detail]);

  const toggleSunnah = useCallback(
    (day: Date, sunnah: SunnahKey) => {
      const key = dayKey(day);
      setDetail((current) => {
        const entry = current[key] ?? {};
        const list = entry.s ?? [];
        return {
          ...current,
          [key]: { ...entry, s: list.includes(sunnah) ? list.filter((item) => item !== sunnah) : [...list, sunnah] },
        };
      });
    },
    [setDetail]
  );

  const getDay = useCallback(
    (day: Date): DayRecord => {
      const entry = detail[dayKey(day)];
      return { done: log[dayKey(day)] ?? [], q: entry?.q ?? {}, n: entry?.n ?? [] };
    },
    [log, detail]
  );

  /** Writes a day's record (see lib/orbit/record.ts); its sunnah prayers stay as they are. */
  const setDay = useCallback(
    (day: Date, record: DayRecord) => {
      const key = dayKey(day);
      setLog((current) => ({ ...current, [key]: record.done }));
      setDetail((current) => ({ ...current, [key]: { ...current[key], q: record.q, n: record.n } }));
    },
    [setDetail]
  );

  /** Nothing may be written before the stored log is in, or loading would overwrite it. */
  return { isLoaded: isLoaded && detailLoaded, log, detail, getDone, getDay, setDay, getQuality, setQuality, getSunnah, toggleSunnah };
}
