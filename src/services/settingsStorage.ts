import { Preferences } from "@capacitor/preferences";

import {
  DEFAULT_SETTINGS,
  mergeSettings,
  normalizeSettings,
  type AppSettings,
  type SettingsPatch,
} from "@/lib/orbit/settings";
import { logError } from "@/services/errorLog";
import { readStored } from "@/services/safeStorage";

const STORAGE_KEY = "orbit:settings";

/** Off when the stored settings couldn't be read: saving would then destroy them. */
let writable = true;

function canUsePreferences() {
  return typeof window !== "undefined";
}

export async function getSettings(): Promise<AppSettings> {
  if (!canUsePreferences()) {
    return DEFAULT_SETTINGS;
  }

  const stored = await readStored(STORAGE_KEY, (value) => typeof value === "object" && !Array.isArray(value));
  writable = stored.writable;
  return stored.value === undefined ? DEFAULT_SETTINGS : normalizeSettings(stored.value as Partial<AppSettings>);
}

/** One write at a time, so the last one asked for is the one that stays. */
let writing: Promise<unknown> = Promise.resolve();

/** Tells whether it was really written. */
export function saveSettings(settings: AppSettings): Promise<"saved" | "failed" | "blocked"> {
  if (!canUsePreferences() || !writable) {
    return Promise.resolve("blocked");
  }

  const write = writing.then(async () => {
    try {
      await Preferences.set({
        key: STORAGE_KEY,
        value: JSON.stringify(settings),
      });
      return "saved" as const;
    } catch (error) {
      // Keep the app usable, but record it: settings that don't save are a real problem.
      logError("settings save", error);
      return "failed" as const;
    }
  });
  writing = write;
  return write;
}

export async function updateSettings(patch: SettingsPatch): Promise<AppSettings> {
  const current = await getSettings();
  const next = mergeSettings(current, patch);
  await saveSettings(next);
  return next;
}

export async function resetSettings(): Promise<AppSettings> {
  await saveSettings(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}
