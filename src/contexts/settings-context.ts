import { createContext } from "react";

import type { SaveConfirmed } from "@/lib/orbit/confirmedSave";
import type { AppSettings, SettingsPatch } from "@/lib/orbit/settings";

export type SettingsContextValue = {
  settings: AppSettings;
  isReady: boolean;
  updateSettings: (patch: SettingsPatch) => Promise<void>;
  /** Writes first and changes the app after, and tells how it went. For changes that say "saved". */
  saveConfirmed: SaveConfirmed;
  resetSettings: () => Promise<void>;
};

export const SettingsContext = createContext<SettingsContextValue | null>(null);
