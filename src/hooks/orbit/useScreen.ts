import { createContext, useContext, useEffect, useState, type Dispatch, type SetStateAction } from "react";

import type { Memory } from "@/lib/orbit/places";

/** The page that is open: what it remembers, and whether someone comes back to it. */
export type Screen = {
  id: number;
  memory: Memory;
  /** Of the first page of this part, which a wide screen keeps beside the others. */
  first: Memory;
  /** It was open before, so it goes to where it was and not to where it begins. */
  returning: boolean;
};

export const ScreenContext = createContext<Screen | null>(null);

export const useScreen = () => useContext(ScreenContext);

/**
 * useState that is still there when someone comes back to the page. It isn't stored: closing the app forgets
 * it. A null name keeps nothing. `beside` is for the list a wide screen keeps beside its pages.
 */
export function useKept<T>(name: string | null, initial: T | (() => T), beside = false): [T, Dispatch<SetStateAction<T>>] {
  const screen = useContext(ScreenContext);
  const memory = name === null || !screen ? null : beside ? screen.first : screen.memory;
  const key = `kept:${name}`;
  const [value, setValue] = useState<T>(() =>
    memory?.has(key) ? (memory.get(key) as T) : typeof initial === "function" ? (initial as () => T)() : initial,
  );
  useEffect(() => {
    memory?.set(key, value);
  }, [memory, key, value]);
  return [value, setValue];
}
