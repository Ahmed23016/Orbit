/**
 * Reading what is stored without ever losing it. Data that can't be understood is set aside before
 * the app continues with an empty record, and data that can't be read at all isn't written over.
 */
import { useSyncExternalStore } from "react";
import { Preferences } from "@capacitor/preferences";

import { logError } from "@/services/errorLog";

export type Damaged = { key: string; raw: string; at: string; seen?: boolean };

const KEY = "orbit:damaged";
let damaged: Damaged[] = [];
let unread = false;
let snapshot = { damaged, unread };
const listeners = new Set<() => void>();
const publish = () => {
  snapshot = { damaged, unread };
  for (const listener of listeners) listener();
};

async function readRaw(key: string) {
  try {
    return (await Preferences.get({ key })).value;
  } catch {
    // Once more: storage can be busy just after the phone starts.
    await new Promise((resolve) => setTimeout(resolve, 300));
    return (await Preferences.get({ key })).value;
  }
}

/** The copies set aside earlier; loaded once, before the first one is added. */
let loading: Promise<void> | null = null;
export const loadDamaged = () =>
  (loading ??= (async () => {
    try {
      const value = await readRaw(KEY);
      const parsed: unknown = value ? JSON.parse(value) : [];
      if (Array.isArray(parsed)) damaged = parsed as Damaged[];
      if (damaged.length) publish();
    } catch (error) {
      logError("damaged copies", error);
    }
  })());

let writing: Promise<unknown> = Promise.resolve();
/** One change at a time: several records can turn out damaged at once. */
function change(update: (list: Damaged[]) => Damaged[]): Promise<void> {
  const next = writing.then(async () => {
    await loadDamaged();
    const list = update(damaged);
    if (list === damaged) return;
    await Preferences.set({ key: KEY, value: JSON.stringify(list) });
    damaged = list;
    publish();
  });
  writing = next.catch(() => {});
  return next;
}

export const markDamagedSeen = () => change((list) => list.map((item) => ({ ...item, seen: true })));
export const removeDamaged = () => change(() => []);

/**
 * The stored value, or undefined when there is none. `writable` is false when saving over it would
 * destroy something that couldn't be read or set aside.
 */
export async function readStored(key: string, valid: (value: unknown) => boolean = () => true): Promise<{ value: unknown; writable: boolean }> {
  let raw: string | null;
  try {
    raw = await readRaw(key);
  } catch (error) {
    logError(`storage read ${key}`, error);
    unread = true;
    publish();
    return { value: undefined, writable: false };
  }
  if (!raw) return { value: undefined, writable: true };
  try {
    const value: unknown = JSON.parse(raw);
    if (value === null) return { value: undefined, writable: true };
    if (valid(value)) return { value, writable: true };
    throw new Error("unexpected shape");
  } catch (error) {
    logError(`storage read ${key}`, error);
    try {
      const copy = { key, raw, at: new Date().toISOString() };
      await change((list) => (list.some((item) => item.key === key && item.raw === raw) ? list : [...list, copy]));
      return { value: undefined, writable: true };
    } catch (problem) {
      logError(`set aside ${key}`, problem);
      unread = true;
      publish();
      return { value: undefined, writable: false };
    }
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  void loadDamaged();
  return () => void listeners.delete(listener);
};
export const useStorageProblems = () => useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
