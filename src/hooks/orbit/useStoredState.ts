import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Preferences } from "@capacitor/preferences";
import { haptic } from "@/services/native";
import { appToday, worshipDay } from "@/lib/orbit/time";
import { logError } from "@/services/errorLog";
import { readStored } from "@/services/safeStorage";

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Fills in fields missing from an older stored object with the defaults. Arrays and other values
 * are used as stored (spreading an array into an object would turn `[]` into `{}`), and a stored
 * value of the wrong shape falls back to the default.
 */
export function mergeStored<T>(initial: T, stored: unknown): T {
  if (isPlainObject(initial)) {
    return isPlainObject(stored) ? ({ ...initial, ...stored } as T) : initial;
  }
  if (Array.isArray(initial)) {
    return (Array.isArray(stored) ? stored : initial) as T;
  }
  return (stored ?? initial) as T;
}

/** Whether a stored value is the kind of thing this record holds; if not, it is kept as damaged. */
const fitsShape = (initial: unknown, stored: unknown) =>
  isPlainObject(initial) ? isPlainObject(stored) : Array.isArray(initial) ? Array.isArray(stored) : true;

/** Every mounted useStoredState per key, so a change in one place shows everywhere at once. */
const listeners = new Map<string, Set<(value: unknown) => void>>();

/** The copies that have loaded, to change a record through one of them: it saves, and tells the others. */
const loadedCopies = new Map<string, Set<Dispatch<SetStateAction<unknown>>>>();

/** Changes a record for a screen that is gone: through a copy that is still open, or else where it is stored. */
async function changeStored<T>(key: string, initial: T, change: (now: T) => T) {
  const copy = loadedCopies.get(key)?.values().next().value;
  if (copy) return copy((now: unknown) => change(now as T));
  const stored = await readStored(key, (found) => fitsShape(initial, found));
  if (!stored.writable) return;
  const next = change(mergeStored(initial, stored.value));
  await Preferences.set({ key, value: JSON.stringify(next) }).catch((error) => logError(`storage write ${key}`, error));
  for (const listener of listeners.get(key) ?? []) listener(next);
}

/**
 * useState that is restored from and saved to device storage (Capacitor Preferences).
 * Returns the initial value until the stored one has loaded. Components using the same key stay in
 * step: the tracker on Today and the qaḍāʾ list can both change the qaḍāʾ store.
 * The fourth is for an Undo: it also works after the screen it belongs to is gone.
 */
export function useStoredState<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>, boolean, (change: (now: T) => T) => void] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  // Off when what is stored couldn't be read: saving would then destroy it.
  const writable = useRef(true);
  // What another copy just told this one. It is saved there and isn't passed on: an echo that arrives
  // after a newer change would undo it.
  const heard = useRef<{ value: unknown } | null>(null);
  const own = useRef<((next: unknown) => void) | null>(null);

  useEffect(() => {
    const set = listeners.get(key) ?? new Set();
    listeners.set(key, set);
    const listener = (next: unknown) => {
      heard.current = { value: next };
      setValue(next as T);
    };
    own.current = listener;
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  }, [key]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const stored = await readStored(key, (found) => fitsShape(initial, found));
      if (cancelled) return;
      writable.current = stored.writable;
      if (stored.value !== undefined) setValue(mergeStored(initial, stored.value));
      setLoaded(true);
    })();

    return () => {
      cancelled = true;
    };
    // The initial value only seeds the first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const echo = heard.current !== null && heard.current.value === value;
    heard.current = null;
    if (loaded && !echo) {
      if (writable.current) {
        void Preferences.set({ key, value: JSON.stringify(value) }).catch((error) => logError(`storage write ${key}`, error));
      }
      // Tell the other copies; one that already has this value ignores it (same reference).
      for (const listener of listeners.get(key) ?? []) if (listener !== own.current) listener(value);
    }
  }, [key, value, loaded]);

  const latest = useRef(initial);
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const set = loadedCopies.get(key) ?? new Set();
    loadedCopies.set(key, set);
    const copy = setValue as Dispatch<SetStateAction<unknown>>;
    set.add(copy);
    return () => {
      set.delete(copy);
    };
  }, [key, loaded]);
  const changeLater = useCallback(
    (change: (now: T) => T) => {
      if (open.current) setValue(change);
      else void changeStored(key, latest.current, change);
    },
    [key],
  );

  return [value, setValue, loaded, changeLater];
}

/** A day key for daily counters, by the selected place's calendar (not the phone's). */
export function todayStamp(now = new Date()) {
  const date = appToday(now);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** The same for counters that follow the prayers: their day turns at Fajr, not at midnight. */
export function worshipStamp(now = new Date()) {
  const date = worshipDay(now);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** Haptic feedback; native haptics on the phone apps, `navigator.vibrate` on the web. */
export function vibrate(pattern: number | number[]) {
  haptic(pattern);
}
