import type { PrayerKey } from "./schedule";

export type SkyPhase = "night" | "dawn" | "morning" | "day" | "golden" | "dusk";

export const SKY_GLOWS: Record<SkyPhase, { glow: string }> = {
  night: {
    glow: "rgba(91, 104, 196, 0.32)",
  },
  dawn: {
    glow: "rgba(217, 138, 122, 0.30)",
  },
  morning: {
    glow: "rgba(79, 144, 212, 0.30)",
  },
  day: {
    glow: "rgba(63, 134, 207, 0.30)",
  },
  golden: {
    glow: "rgba(234, 176, 99, 0.32)",
  },
  dusk: {
    glow: "rgba(213, 109, 88, 0.30)",
  },
};

const GOLDEN_MINUTES = 45;

export function getSkyPhase(currentKey: PrayerKey, now: Date, maghrib: Date): SkyPhase {
  switch (currentKey) {
    case "fajr":
      return "dawn";
    case "sunrise":
      return "morning";
    case "dhuhr":
      return "day";
    case "asr":
      return maghrib.getTime() - now.getTime() < GOLDEN_MINUTES * 60000 ? "golden" : "day";
    case "maghrib":
      return "dusk";
    default:
      return "night";
  }
}
