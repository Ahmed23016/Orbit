import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  DEFAULT_SETTINGS,
  mergeSettings,
  type AppSettings,
  type SettingsPatch,
} from "@/lib/orbit/settings";
import { confirmedSaver, type SaveConfirmed } from "@/lib/orbit/confirmedSave";
import { SettingsContext, type SettingsContextValue } from "@/contexts/settings-context";
import {
  getSettings as loadStoredSettings,
  resetSettings as resetStoredSettings,
  saveSettings,
} from "@/services/settingsStorage";

function applyTheme(theme: AppSettings["theme"]) {
  if (typeof document === "undefined") {
    return;
  }

  const root = document.documentElement;
  const resolvedTheme =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme;

  root.dataset.theme = theme;
  root.classList.toggle("dark", resolvedTheme === "dark");
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isReady, setIsReady] = useState(false);
  /** The newest settings, also before React has shown them. */
  const latest = useRef(settings);
  const saver = useRef<SaveConfirmed | null>(null);
  const take = useCallback((next: AppSettings) => {
    latest.current = next;
    setSettings(next);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const stored = await loadStoredSettings();
      if (!cancelled) {
        take(stored);
        setIsReady(true);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [take]);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    // Also after saveConfirmed: an older save may have been waiting behind it, and the newest has to be the last.
    void saveSettings(settings);
    applyTheme(settings.theme);
  }, [settings, isReady]);

  const updateSettings = useCallback(async (patch: SettingsPatch) => {
    take(mergeSettings(latest.current, patch));
  }, [take]);

  const saveConfirmed = useCallback<SaveConfirmed>(
    (change) => {
      saver.current ??= confirmedSaver({
        latest: () => latest.current,
        merge: mergeSettings,
        write: saveSettings,
        accept: take,
      });
      return saver.current(change);
    },
    [take],
  );

  const resetSettings = useCallback(async () => {
    const defaults = await resetStoredSettings();
    take(defaults);
  }, [take]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      isReady,
      updateSettings,
      saveConfirmed,
      resetSettings,
    }),
    [settings, isReady, updateSettings, saveConfirmed, resetSettings]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
