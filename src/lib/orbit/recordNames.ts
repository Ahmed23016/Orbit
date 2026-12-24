import { t } from "@/lib/i18n";

const NAMES: Record<string, string> = {
  "orbit:tracker": "your prayers",
  "orbit:tracker-detail": "how you prayed",
  "orbit:qada": "your qaḍāʾ",
  "orbit:fasts": "your fasts",
  "orbit:pauses": "your pauses",
  "orbit:settings": "your settings",
  "orbit:tasbih": "your tasbīḥ totals",
};

/** What a stored record is called on screen. */
export const recordName = (key: string) => t(NAMES[key] ?? "other records");
