/**
 * Days when someone doesn't pray, such as during menstruation. A pause runs from one prayer to the
 * first one prayed again. Prayers inside it are neither missed nor owed: nothing is asked, nothing
 * is added to qaḍāʾ, and streaks carry over it. It can be entered or corrected afterwards.
 */
import type { QadaStore } from "./qada";
import { mustAskQada, takeOffQada } from "./record";
import { FARD_KEYS, dayKey, type FardKey } from "./schedule";

export type PausePoint = { day: string; prayer: FardKey };
/** `until` is the first prayer prayed again; null while the pause lasts. */
export type Pause = { from: PausePoint; until: PausePoint | null };

export function dayFromKey(key: string) {
  const [year, month, date] = key.split("-").map(Number);
  return new Date(year, month - 1, date, 12);
}

/** Prayers in one running count, so two moments can be compared. */
export function pointOrder({ day, prayer }: PausePoint) {
  const [year, month, date] = day.split("-").map(Number);
  return Math.round(Date.UTC(year, month - 1, date) / 86400000) * FARD_KEYS.length + FARD_KEYS.indexOf(prayer);
}

export function isPaused(pauses: Pause[], point: PausePoint) {
  const at = pointOrder(point);
  return pauses.some(({ from, until }) => at >= pointOrder(from) && (until === null || at < pointOrder(until)));
}

/** The prayers of `day` that fall in a pause. */
export function pausedOn(pauses: Pause[], day: Date): FardKey[] {
  if (pauses.length === 0) return [];
  const key = dayKey(day);
  return FARD_KEYS.filter((prayer) => isPaused(pauses, { day: key, prayer }));
}

export const isValidPause = ({ from, until }: Pause) => until === null || pointOrder(until) > pointOrder(from);

/** The pause that is running, or the one that began last. */
export function latestPause(pauses: Pause[]): Pause | null {
  return pauses.reduce<Pause | null>(
    (last, pause) => (!last || pointOrder(pause.from) >= pointOrder(last.from) ? pause : last),
    null
  );
}

/** The prayers on qaḍāʾ, added from the tracker, that fall in one of these pauses. */
const pausedOnQada = (qada: QadaStore, pauses: Pause[]) =>
  qada.fromTracker.filter((slot) => {
    const [day, prayer] = slot.split(":");
    return isPaused(pauses, { day, prayer: prayer as FardKey });
  });

/**
 * Prayers already added to qaḍāʾ that turn out to fall in a pause are not owed: they come off. Not
 * once something was made up: then it is asked first (`askedByPause`).
 */
export const releasePaused = (qada: QadaStore, pauses: Pause[]): QadaStore =>
  mustAskQada(qada) ? qada : takeOffQada(qada, pausedOnQada(qada, pauses));

/**
 * The prayers to ask about after saving `next`: those in the pause that was entered or changed. An
 * older pause was asked about when it was saved itself.
 */
export const askedByPause = (qada: QadaStore, before: Pause[], next: Pause[]): string[] =>
  mustAskQada(qada) ? pausedOnQada(qada, next.filter((pause) => !before.includes(pause))) : [];
