import { Capacitor, registerPlugin } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { logError } from "@/services/errorLog";

/**
 * Everything worth keeping. Left out on purpose (see NOT_BACKED_UP): progress that resets daily
 * (adhkār, Jumuʿah checklist), device state (compass permission, alert status, error log) and
 * one-time tips.
 */
export const BACKUP_KEYS = [
  "orbit:settings",
  "orbit:tracker",
  "orbit:qada",
  "orbit:qada-plan",
  "orbit:places",
  "orbit:tasbih",
  "orbit:fasts",
  "orbit:names-learned",
  "orbit:tracker-detail",
  "orbit:pauses",
  "orbit:zakat",
  "orbit:zakat-settled",
  "orbit:dua-favourites",
  "orbit:tasbih-own",
  "orbit:tasbih-volume",
  "orbit:qibla-haptics",
  "orbit:adhkar-log",
] as const;

/** Stored keys that a backup deliberately skips. A test checks every key is in one list or the other. */
export const NOT_BACKED_UP = [
  "orbit:adhkar",
  "orbit:jumuah",
  "orbit:right-now",
  "orbit:tasbih-session",
  "orbit:travel-stay",
  "orbit:tips",
  "orbit:seen-version",
  "orbit:method-settled",
  "orbit:zone-settled",
  "orbit:away-settled",
  "orbit:damaged",
  "orbit:compass-granted",
  "orbit:alert-status",
  "orbit:errors",
] as const;

type BackupKey = (typeof BACKUP_KEYS)[number];

export type Backup = {
  app: "orbit";
  version: 1;
  createdAt: string;
  data: Partial<Record<BackupKey, unknown>>;
};

export type BackupSummary = {
  createdAt: Date;
  prayersLogged: number;
  places: number;
  hasSettings: boolean;
};

type SharePlugin = {
  shareFile(options: { name: string; content: string; mimeType: string; title?: string }): Promise<void>;
  shareText(options: { text: string; title: string }): Promise<void>;
};

const OrbitNative = registerPlugin<SharePlugin>("OrbitNative");

export async function createBackup(): Promise<Backup> {
  const data: Backup["data"] = {};
  for (const key of BACKUP_KEYS) {
    try {
      const { value } = await Preferences.get({ key });
      if (value) data[key] = JSON.parse(value);
    } catch (error) {
      // Skip anything unreadable rather than failing the whole backup.
      logError(`backup read ${key}`, error);
    }
  }
  return { app: "orbit", version: 1, createdAt: new Date().toISOString(), data };
}

export function backupFileName(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `orbit-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

/** Whether this device can hand a text to another app. */
export function canShareText() {
  return Capacitor.getPlatform() === "android" || typeof navigator.share === "function";
}

/** Hands a text to another app through the share sheet. */
export async function shareText(text: string, title: string) {
  try {
    if (Capacitor.getPlatform() === "android") await OrbitNative.shareText({ text, title });
    else await navigator.share({ text, title });
  } catch (error) {
    // Closing the share sheet is not an error.
    if ((error as Error).name !== "AbortError") logError("share text", error);
  }
}

/**
 * Hands a text file to the user: the share sheet on Android (save to Files/Drive, send to someone),
 * the system share sheet on iOS, a download on the web. Used by backups, feedback and calendar export.
 */
export async function shareTextFile(name: string, content: string, mimeType: string, title = name) {
  if (Capacitor.getPlatform() === "android") {
    await OrbitNative.shareFile({ name, content, mimeType, title });
    return;
  }

  if (Capacitor.isNativePlatform() && typeof navigator.share === "function") {
    const file = new File([content], name, { type: mimeType });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return;
    }
  }

  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportBackup() {
  const backup = await createBackup();
  await shareTextFile(backupFileName(), JSON.stringify(backup, null, 2), "application/json", "Save Orbit backup");
}

/** Validates a backup file's text. Throws with a readable message when it isn't one. */
export function parseBackup(text: string): Backup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("This file isn't a valid backup.");
  }

  const candidate = parsed as Partial<Backup> | null;
  if (!candidate || candidate.app !== "orbit" || typeof candidate.data !== "object" || candidate.data === null) {
    throw new Error("This file isn't an Orbit backup.");
  }
  if (candidate.version !== 1) {
    throw new Error("This backup was made by a newer version of Orbit.");
  }

  const data: Backup["data"] = {};
  for (const key of BACKUP_KEYS) {
    const value = (candidate.data as Record<string, unknown>)[key];
    if (value !== undefined && value !== null && (typeof value === "object" || typeof value === "boolean")) data[key] = value;
  }

  return {
    app: "orbit",
    version: 1,
    createdAt: typeof candidate.createdAt === "string" ? candidate.createdAt : new Date().toISOString(),
    data,
  };
}

export function summarizeBackup(backup: Backup): BackupSummary {
  const tracker = backup.data["orbit:tracker"] as Record<string, unknown[]> | undefined;
  const places = backup.data["orbit:places"] as { places?: unknown[] } | undefined;
  const created = new Date(backup.createdAt);

  return {
    createdAt: Number.isNaN(created.getTime()) ? new Date() : created,
    prayersLogged: tracker
      ? Object.values(tracker).reduce((sum, done) => sum + (Array.isArray(done) ? done.length : 0), 0)
      : 0,
    places: Array.isArray(places?.places) ? places.places.length : 0,
    hasSettings: Boolean(backup.data["orbit:settings"]),
  };
}

/** Replaces the stored data with the backup's and reloads so every screen picks it up. */
export async function restoreBackup(backup: Backup) {
  for (const key of BACKUP_KEYS) {
    const value = backup.data[key];
    if (value === undefined) continue;
    await Preferences.set({ key, value: JSON.stringify(value) });
  }
  window.location.reload();
}
