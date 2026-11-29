import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

/**
 * A small on-device error log. Nothing is sent anywhere: the user can share it from
 * Settings → Send feedback, which builds a plain-text report without their coordinates.
 */
const KEY = "orbit:errors";
const LIMIT = 50;

export type LoggedError = { at: string; where: string; message: string };

let pending: Promise<void> = Promise.resolve();

function describe(error: unknown) {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export async function getErrors(): Promise<LoggedError[]> {
  try {
    const { value } = await Preferences.get({ key: KEY });
    const parsed: unknown = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? (parsed as LoggedError[]) : [];
  } catch {
    return [];
  }
}

/** Records an error (newest last, at most 50). Never throws. */
export function logError(where: string, error: unknown) {
  const entry: LoggedError = { at: new Date().toISOString(), where, message: describe(error).slice(0, 500) };
  // Serialise writes so quick successive errors don't overwrite each other.
  pending = pending.then(async () => {
    try {
      const errors = [...(await getErrors()), entry].slice(-LIMIT);
      await Preferences.set({ key: KEY, value: JSON.stringify(errors) });
    } catch {
      // Storage unavailable: nothing else to do.
    }
  });
  if (import.meta.env?.DEV) console.warn(`[orbit] ${where}:`, error);
}

export async function clearErrors() {
  await Preferences.remove({ key: KEY }).catch(() => {});
}

/** Catches anything that escapes: uncaught errors and unhandled promise rejections. */
export function installErrorLog() {
  if (typeof window === "undefined") return;
  window.addEventListener("error", (event) => logError("uncaught", event.error ?? event.message));
  window.addEventListener("unhandledrejection", (event) => logError("unhandled promise", event.reason));
}

/** The plain-text feedback report. Deliberately leaves out coordinates and place names. */
export function buildFeedbackReport(
  errors: LoggedError[],
  info: { version: string; language: string; method: string; madhab: string; timeZone: string }
) {
  const lines = [
    "Orbit feedback",
    "",
    "Write what happened here:",
    "",
    "",
    "---",
    `Version: ${info.version}`,
    `Platform: ${Capacitor.getPlatform()}`,
    `Device: ${typeof navigator !== "undefined" ? navigator.userAgent : "unknown"}`,
    `Language: ${info.language}`,
    `Method: ${info.method} · ${info.madhab}`,
    `Time zone: ${info.timeZone}`,
    "",
    `Recent errors (${errors.length}):`,
    ...(errors.length ? errors.map((e) => `${e.at}  [${e.where}]  ${e.message}`) : ["none"]),
  ];
  return lines.join("\n");
}
