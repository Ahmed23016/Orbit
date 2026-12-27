import { Capacitor, registerPlugin } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { addCopy, prayersIn, type Raw, type KeptCopy } from "@/lib/orbit/backupRules";
import { logError } from "@/services/errorLog";
import { readStored } from "@/services/safeStorage";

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
  "orbit:reading",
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
  "orbit:alert-far-plan",
  "orbit:alert-test",
  "orbit:errors",
  "orbit:last-backup",
  "orbit:before-restore",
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

/**
 * Makes a backup file and hands it over. Android doesn't say what happened in its share sheet, so
 * there the result is "unsure" and the person is asked; a sheet that was closed isn't a backup.
 */
export async function exportBackup(): Promise<{ at: string; result: "saved" | "unsure" | "cancelled" }> {
  const backup = await createBackup();
  const at = backup.createdAt;
  try {
    await shareTextFile(backupFileName(), JSON.stringify(backup, null, 2), "application/json", "Save Orbit backup");
  } catch (error) {
    if ((error as Error).name === "AbortError") return { at, result: "cancelled" };
    throw error;
  }
  return { at, result: Capacitor.getPlatform() === "android" ? "unsure" : "saved" };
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

export const LAST_BACKUP_KEY = "orbit:last-backup";
export const KEPT_KEY = "orbit:before-restore";
/** What a restore replaces, and what the copy made before it holds: also when the last backup was. */
const REPLACED_KEYS = [...BACKUP_KEYS, LAST_BACKUP_KEY] as const;

/** The stored tracker as it is now, to compare a backup with. */
export async function currentTracker(): Promise<unknown> {
  try {
    const { value } = await Preferences.get({ key: "orbit:tracker" });
    return value ? JSON.parse(value) : {};
  } catch {
    return {};
  }
}

async function write(raw: Raw) {
  for (const [key, value] of Object.entries(raw)) {
    if (value === null) await Preferences.remove({ key });
    else await Preferences.set({ key, value });
  }
}

const parsed = (value: string | null | undefined): unknown => {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

/**
 * Puts `next` in place of what is stored, after keeping a copy of that. If the copy can't be made
 * nothing changes; if writing stops halfway, everything goes back to how it was.
 */
async function replaceStored(next: Raw, kind: KeptCopy["kind"], putBack?: string) {
  const before: Raw = {};
  for (const key of REPLACED_KEYS) before[key] = (await Preferences.get({ key })).value;

  const stored = await readStored(KEPT_KEY, Array.isArray);
  if (!stored.writable) throw new Error("The copy can't be written.");
  const copies = (stored.value ?? []) as KeptCopy[];
  const now = new Date();
  const prayers = prayersIn(parsed(before["orbit:tracker"]));
  // On a new phone there is nothing to go back to yet.
  const used = prayers > 0 || (parsed(before["orbit:settings"]) as { onboarded?: boolean } | null)?.onboarded === true;
  const others = copies.filter((copy) => copy.id !== putBack);
  const kept = used ? addCopy(others, { id: String(now.getTime()), at: now.toISOString(), kind, prayers, data: before }) : others;

  try {
    await Preferences.set({ key: KEPT_KEY, value: JSON.stringify(kept) });
    await write(next);
  } catch (error) {
    logError("restore", error);
    // With full storage there is only room for the old records once the new copy is gone.
    const dropCopy = () => Preferences.set({ key: KEPT_KEY, value: JSON.stringify(copies) });
    try {
      await write(before);
      await dropCopy();
    } catch {
      await dropCopy();
      await write(before);
    }
    throw error;
  }
}

/**
 * Replaces the stored data with the backup's and reloads so every screen picks it up. Records the
 * backup doesn't have are removed, so two sets never mix; a backup without settings leaves those.
 */
export async function restoreBackup(backup: Backup) {
  const next: Raw = {};
  for (const key of BACKUP_KEYS) {
    const value = backup.data[key];
    if (value !== undefined) next[key] = JSON.stringify(value);
    else if (key !== "orbit:settings") next[key] = null;
  }
  // What is here now is in that file.
  next[LAST_BACKUP_KEY] = JSON.stringify({ at: backup.createdAt, later: null });
  await replaceStored(next, "restore");
  window.location.reload();
}

/** Undoes a restore. What is here now is kept in its turn, so this can be undone as well. */
export async function putBackCopy(copy: KeptCopy) {
  await replaceStored(copy.data, "undo", copy.id);
  window.location.reload();
}
