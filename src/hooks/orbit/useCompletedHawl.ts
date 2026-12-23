import { useMemo } from "react";

import { useStoredState } from "@/hooks/orbit/useStoredState";
import { completedHawl } from "@/lib/orbit/reminders";
import { dayKey } from "@/lib/orbit/schedule";
import type { AppSettings } from "@/lib/orbit/settings";
import { appToday } from "@/lib/orbit/time";

/** The zakāt year that completed lately, until it is marked as taken care of. */
export function useCompletedHawl({ zakatHawl, hijriMethod, hijriAdjustment }: AppSettings) {
  const [settled, setSettled, loaded] = useStoredState<number[]>("orbit:zakat-settled", []);
  const today = appToday();
  const todayKey = dayKey(today);
  const completed = useMemo(
    () => (loaded ? completedHawl(zakatHawl, today, hijriMethod, hijriAdjustment, settled) : null),
    // today is derived from todayKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayKey, zakatHawl, hijriMethod, hijriAdjustment, settled, loaded]
  );
  return {
    completed,
    settle: () => completed && setSettled([...settled, completed.year].slice(-40)),
    undo: () => setSettled(settled),
  };
}
