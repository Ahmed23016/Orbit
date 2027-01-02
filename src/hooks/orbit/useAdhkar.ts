import { showToast } from "@/components/orbit/Toast";
import { todayStamp, useStoredState, vibrate, worshipStamp } from "@/hooks/orbit/useStoredState";
import { adhkarFor, type AdhkarSession } from "@/lib/orbit/adhkar";
import { countDhikr, countsOn, resetCounts, type AdhkarLog, type AdhkarStore } from "@/lib/orbit/adhkarCount";
import { t } from "@/lib/i18n";
import { cancelTodaysAdhkarAlert } from "@/services/prayerNotifications";

/**
 * What was counted in the morning or evening adhkār, for the page with everything and for reading one at
 * a time. `day` is the day it counts for: whoever is still reading at Fajr finishes the evening they began.
 */
export function useAdhkar(session: AdhkarSession, day = worshipStamp()) {
  const [store, setStore, loaded] = useStoredState<AdhkarStore>("orbit:adhkar", { day: "", counts: {} });
  const [log, setLog] = useStoredState<AdhkarLog>("orbit:adhkar-log", { morning: [], evening: [] });
  const items = adhkarFor(session);
  const counts = countsOn(store, day);
  const countOf = (id: string) => counts[`${session}:${id}`] ?? 0;

  const change = (id: string, by: number) => {
    const after = countDhikr(store, log, { session, items, day }, id, by);
    setStore(after.store);
    if (after.log !== log) setLog(after.log);
    return after;
  };

  return {
    items,
    counts,
    countOf,
    loaded,
    /** The days on which this session was completed. */
    days: log[session] ?? [],
    started: items.some((item) => countOf(item.id) > 0),
    /** One more, or the `n` that were held, unless it was counted often enough. */
    say: (id: string, n = 1) => {
      const repeat = items.find((item) => item.id === id)?.repeat ?? 0;
      const before = countOf(id);
      if (before >= repeat) return;
      vibrate(before + n >= repeat ? [20, 40, 20] : 8);
      // After midnight the alert still to come is for the next evening.
      if (change(id, n).completed && day === todayStamp()) void cancelTodaysAdhkarAlert(session);
    },
    takeBack: (id: string, n = 1) => {
      vibrate(8);
      change(id, -n);
    },
    restart: (onUndo?: () => void) => {
      const before = store;
      setStore(resetCounts(store, { session, day }));
      showToast({
        text: t("Counting starts again"),
        actionLabel: t("Undo"),
        onAction: () => {
          setStore(before);
          onUndo?.();
        },
      });
    },
  };
}
