/**
 * The rules for what gets written down about a day's prayers, and what each change does to qaḍāʾ.
 * Three principles: ask instead of assuming, keep what is unanswered in view, and let every change
 * be taken back. Pure functions, so tests can walk through the slips people make.
 */
import { getPrayerWindows } from "./insights";
import type { QadaStore } from "./qada";
import { dayKey, shiftDay, type FardKey, type PrayerCalculator } from "./schedule";
import type { PrayerQuality } from "./trackerStats";

/** What is recorded about one day: prayed, how (only when not simply on time), and "not prayed". */
export type DayRecord = {
  done: FardKey[];
  q: Partial<Record<FardKey, PrayerQuality>>;
  n: FardKey[];
};

/** The later prayer a traveller may join each one with. */
export const COMBINES: Partial<Record<FardKey, FardKey>> = { dhuhr: "asr", maghrib: "isha" };

/** The prayer combined with this one, whichever of the two comes first. */
export function combinedWith(prayer: FardKey): FardKey | undefined {
  return COMBINES[prayer] ?? (Object.keys(COMBINES) as FardKey[]).find((key) => COMBINES[key] === prayer);
}

export const EMPTY_DAY: DayRecord = { done: [], q: {}, n: [] };

/**
 * When a prayer's time is over. Isha lasts until the next Fajr; midnight only ends its best time.
 * A traveller may join Dhuhr with Asr and Maghrib with Isha, so those last as long as the later one.
 */
export function prayerEnd(day: Date, prayer: FardKey, calc: PrayerCalculator, combining = false): Date {
  if (combining && COMBINES[prayer]) return prayerEnd(day, COMBINES[prayer], calc);
  return prayer === "isha" ? calc(shiftDay(day, 1)).fajr : getPrayerWindows(day, calc)[prayer];
}

/** From when it can be prayed. Joined on a journey, Asr may come with Dhuhr and Isha with Maghrib. */
export function prayerStart(day: Date, prayer: FardKey, calc: PrayerCalculator, combining = false): Date {
  const earlier = combining ? (Object.keys(COMBINES) as FardKey[]).find((key) => COMBINES[key] === prayer) : undefined;
  return calc(day)[earlier ?? prayer];
}

export function isPrayerOver(day: Date, prayer: FardKey, now: Date, calc: PrayerCalculator, combining = false) {
  return now.getTime() >= prayerEnd(day, prayer, calc, combining).getTime();
}

const without = <T,>(list: T[], remove: T[]) => list.filter((item) => !remove.includes(item));

/**
 * Takes prayers that were added from the tracker off qaḍāʾ, each once: one that is no longer on the
 * list is left alone. `slots` are keys such as "2026-11-29:fajr".
 */
export function takeOffQada(qada: QadaStore, slots: string[]): QadaStore {
  const found = qada.fromTracker.filter((slot) => slots.includes(slot));
  if (found.length === 0) return qada;
  const owed = { ...qada.owed };
  for (const slot of found) {
    const prayer = slot.split(":")[1] as FardKey;
    owed[prayer] = Math.max(0, (owed[prayer] ?? 0) - 1);
  }
  return { ...qada, owed, fromTracker: without(qada.fromTracker, found) };
}

/** Undo of taking off: the prayers as they were `before`; what else changed since (a fast) stays. */
export const putBackOnQada = (qada: QadaStore, before: QadaStore): QadaStore => ({
  ...qada,
  owed: before.owed,
  fromTracker: before.fromTracker,
});

/**
 * Once something was made up, nobody knows whether it was this prayer. Lowering the counter by itself
 * could then hide one that is still owed, so Orbit asks first.
 */
export const mustAskQada = (qada: QadaStore) => qada.madeUp > 0;

/**
 * Marks prayers as prayed. Without a `quality`, a new mark counts as on time whenever it is made:
 * forgetting to tap is not the same as praying late. A prayer that was already added to qaḍāʾ as
 * unmarked is taken off again, since it turns out it was prayed (`returned`). If something was made
 * up already, it stays on and is in `asked` instead.
 */
export function markPrayers(
  record: DayRecord,
  qada: QadaStore,
  day: Date,
  prayers: FardKey[],
  quality?: PrayerQuality
): { record: DayRecord; qada: QadaStore; added: FardKey[]; returned: FardKey[]; asked: string[] } {
  const added = without(prayers, record.done);
  const q = { ...record.q };
  for (const prayer of quality ? prayers : added) {
    if (quality && quality !== "ontime") q[prayer] = quality;
    else delete q[prayer];
  }
  const slotOf = (prayer: FardKey) => `${dayKey(day)}:${prayer}`;
  const listed = added.filter((prayer) => qada.fromTracker.includes(slotOf(prayer)));
  const ask = mustAskQada(qada);
  return {
    record: { done: [...record.done, ...added], q, n: without(record.n, prayers) },
    qada: ask ? qada : takeOffQada(qada, listed.map(slotOf)),
    added,
    returned: ask ? [] : listed,
    asked: ask ? listed.map(slotOf) : [],
  };
}

/** Takes marks away. With `notPrayed`, that is remembered as the answer, so it isn't asked again. */
export function unmarkPrayers(record: DayRecord, prayers: FardKey[], notPrayed = false): DayRecord {
  const q = { ...record.q };
  for (const prayer of prayers) delete q[prayer];
  const n = without(record.n, prayers);
  return { done: without(record.done, prayers), q, n: notPrayed ? [...n, ...prayers] : n };
}
