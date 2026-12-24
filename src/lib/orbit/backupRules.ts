/**
 * The rules around backups: what a restore would leave behind, which copies are kept to go back to,
 * and when months of records are worth a reminder. Pure; services/backup.ts does the storing.
 */

/** Stored records as they are, key by key; null when there is nothing under it. */
export type Raw = Record<string, string | null>;

/** What was on the device before a restore (or before one was undone). */
export type KeptCopy = {
  id: string;
  at: string;
  kind: "restore" | "undo";
  prayers: number;
  data: Raw;
  /** Its notice on Today has been answered. */
  seen?: boolean;
};

/** When the last backup was made, and when a reminder was last put off. */
export type BackupMemo = { at: string | null; later: string | null };
export const NO_BACKUP: BackupMemo = { at: null, later: null };

const isLog = (value: unknown): value is Record<string, unknown[]> => typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** How many prayers a tracker log holds. */
export const prayersIn = (log: unknown) => (isLog(log) ? Object.values(log).reduce((sum, done) => sum + list(done).length, 0) : 0);

/** Prayers marked here that the backup doesn't have: an older backup would take them away. */
export function prayersNotIn(here: unknown, backup: unknown) {
  if (!isLog(here)) return 0;
  return Object.entries(here).reduce((sum, [day, done]) => {
    const there = isLog(backup) ? list(backup[day]) : [];
    return sum + list(done).filter((prayer) => !there.includes(prayer)).length;
  }, 0);
}

const MAX_COPIES = 3;

/**
 * Newest first, at most three: after two wrong files the first state is still there. Restoring again
 * without having changed anything doesn't push an older copy out.
 */
export function addCopy(copies: KeptCopy[], copy: KeptCopy): KeptCopy[] {
  const same = (other: KeptCopy) => Object.keys(copy.data).every((key) => (other.data[key] ?? null) === copy.data[key]);
  return [copy, ...copies.filter((other) => !same(other)).map((other) => ({ ...other, seen: true }))].slice(0, MAX_COPIES);
}

const DAY = 86400000;
const RECORDED_DAYS = 30;
const WAIT_DAYS = 60;
const LATER_DAYS = 180;

/**
 * How many days with prayers are only on this device, once that is worth saying: a month of them,
 * at least two months after the last backup (or the first record). Zero when there is no need, also
 * for half a year after "Not now".
 */
export function daysToBackUp(log: Record<string, unknown[]>, memo: BackupMemo, now: Date): number {
  const time = (iso: string | null) => (iso && !Number.isNaN(Date.parse(iso)) ? Date.parse(iso) : null);
  const last = time(memo.at);
  const later = time(memo.later);
  if (later !== null && now.getTime() - later < LATER_DAYS * DAY) return 0;
  const days = Object.entries(log)
    .filter(([, done]) => list(done).length > 0)
    .map(([key]) => {
      const [year, month, date] = key.split("-").map(Number);
      return new Date(year, month - 1, date, 12).getTime();
    })
    .filter((day) => day <= now.getTime() + DAY && (last === null || day > last));
  if (days.length < RECORDED_DAYS) return 0;
  return now.getTime() - (last ?? Math.min(...days)) >= WAIT_DAYS * DAY ? days.length : 0;
}
