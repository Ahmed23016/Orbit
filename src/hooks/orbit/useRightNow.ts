import type { TodayLineItem } from "@/components/orbit/TodayLine";
import type { TrackerActions } from "@/components/orbit/PrayersView";
import { showToast } from "@/components/orbit/Toast";
import { useStoredState, vibrate, worshipStamp } from "@/hooks/orbit/useStoredState";
import { t } from "@/lib/i18n";
import { adhkarFor, type AdhkarSession } from "@/lib/orbit/adhkar";
import { sessionsDone } from "@/lib/orbit/adhkarCount";
import { leftOf, saidOf } from "@/lib/orbit/adhkarPlace";
import { isRamadan } from "@/lib/orbit/events";
import { recordFast, type FastStore } from "@/lib/orbit/ramadan";
import { momentsNow, type HiddenId, type Moment, type MomentId } from "@/lib/orbit/rightNow";
import { dayKey, shiftDay, type FardKey, type PrayerCalculator } from "@/lib/orbit/schedule";
import type { RamadanSettings } from "@/lib/orbit/settings";
import { formatClock, getHijriParts } from "@/lib/orbit/time";
import { fastMoment, type FastMoment } from "@/lib/orbit/todayState";
import type { HijriMethodKey } from "@/lib/orbit/types";

export type RightNowProps = {
  now: Date;
  today: Date;
  prayerDay: Date;
  calc: PrayerCalculator;
  timeZone: string;
  hour12: boolean;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  ramadan: RamadanSettings;
  jumuah: boolean;
  weeklyFasts: boolean;
  /** Off: no adhkār, al-Kahf or sunnah fasts on Today. */
  suggestions: boolean;
  tracker: TrackerActions;
  /** The prayer it is time for falls in a pause. */
  paused: boolean;
  /** The prayer just marked in its own time. */
  afterPrayer: FardKey | null;
  onDismissAfterPrayer?: () => void;
  onStartTasbih: () => void;
  onOpenAdhkar: (session: AdhkarSession) => void;
  onOpenDuas: () => void;
};

/** What fits this moment of the day, for whoever shows it. Null while the records load. */
export function useRightNow(props: RightNowProps): { fast: FastMoment | null; askFast: TodayLineItem | null; moments: TodayLineItem[] } | null {
  const { now, today, timeZone, hour12, tracker } = props;
  const stamp = worshipStamp(now);
  const [adhkar, , adhkarLoaded] = useStoredState<{ day: string; counts: Record<string, number> }>("orbit:adhkar", { day: "", counts: {} });
  const [log, , logLoaded] = useStoredState<Record<AdhkarSession, string[]>>("orbit:adhkar-log", { morning: [], evening: [] });
  const [friday, setFriday, fridayLoaded] = useStoredState<{ day: string; done: string[] }>("orbit:jumuah", { day: "", done: [] });
  const [put, setPut, putLoaded] = useStoredState<{ day: string; hidden: HiddenId[] }>("orbit:right-now", { day: "", hidden: [] });
  const [fasts, setFasts, fastsLoaded] = useStoredState<FastStore>("orbit:fasts", { kept: [] });
  if (!adhkarLoaded || !logLoaded || !fridayLoaded || !putLoaded || !fastsLoaded) return null;

  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  const hidden = put.day === stamp ? put.hidden : [];
  const fridayDone = friday.day === dayKey(today) ? friday.done : [];
  const done: MomentId[] = sessionsDone(adhkar, log, stamp);
  if (fridayDone.includes("kahf")) done.push("kahf");
  if (fridayDone.includes("dua")) done.push("last-hour");
  const counts = adhkar.day === stamp ? adhkar.counts : {};
  const begunIn = (session: AdhkarSession) => Object.entries(counts).some(([key, count]) => count > 0 && key.startsWith(`${session}:`));
  const begun = (["morning", "evening"] as const).filter(begunIn);
  // Someone who isn't praying now isn't fasting tomorrow either, as far as anyone knows.
  if (props.paused) done.push("fast");
  const moments = props.suggestions ? momentsNow({ ...props, done, hidden, begun }) : [];

  // Yesterday's Ramadan fast, when it was never answered: asked once the day itself is over.
  const yesterday = shiftDay(today, -1);
  const yesterdayHijri = getHijriParts(yesterday, props.hijriMethod, props.hijriAdjustment);
  const fastEntry = `${yesterdayHijri.year}:${dayKey(yesterday)}`;
  const askFast =
    props.ramadan.enabled &&
    isRamadan(yesterdayHijri) &&
    !hidden.includes("fasted") &&
    !fasts.kept.includes(fastEntry) &&
    !fasts.missed?.includes(fastEntry) &&
    !tracker.getPaused(yesterday).some((prayer) => prayer !== "maghrib" && prayer !== "isha");
  const answerFast = (fasted: boolean) => {
    const before = fasts;
    vibrate(8);
    setFasts((current) => recordFast(current, fastEntry, fasted));
    showToast({
      text: fasted ? t("Fast marked as kept") : t("Noted. After Ramadan, Orbit asks whether to add it to your fasts to make up."),
      actionLabel: t("Undo"),
      onAction: () => setFasts(before),
    });
  };

  const hide = (id: HiddenId) => {
    const before = put;
    setPut({ day: stamp, hidden: [...hidden, id] });
    showToast({ text: t("Put away for today"), actionLabel: t("Undo"), onAction: () => setPut(before) });
  };
  const readKahf = () => {
    const before = friday;
    vibrate(12);
    setFriday({ day: dayKey(today), done: [...fridayDone, "kahf"] });
    showToast({ text: t("Sūrat al-Kahf marked as read"), actionLabel: t("Undo"), onAction: () => setFriday(before) });
  };

  const suggestion = ({ id, until, reason, fastDay }: Moment): TodayLineItem => {
    const onHide = () => hide(id);
    if (id === "morning" || id === "evening") {
      const items = adhkarFor(id);
      const said = items.length - leftOf(items, saidOf(counts, id, items)).length;
      const started = begunIn(id);
      return {
        id,
        title: id === "morning" ? t("Morning adhkār") : t("Evening adhkār"),
        note: started ? t("{n} of {total} marked", { n: said, total: items.length }) : t("{total} short remembrances", { total: items.length }),
        actions: [{ label: started ? t("Continue") : t("Begin"), onClick: () => props.onOpenAdhkar(id) }],
        onHide,
      };
    }
    if (id === "last-hour") {
      return {
        id,
        title: t("The last hour of Friday"),
        short: t("Friday duʿāʾ"),
        note: t("A time when duʿāʾ is answered, until {time}.", { time: clock(until) }),
        actions: [{ label: t("Open duʿāʾs"), onClick: props.onOpenDuas }],
        onHide,
      };
    }
    if (id === "kahf") {
      return {
        id,
        title: t("Read Sūrat al-Kahf"),
        short: t("Sūrat al-Kahf"),
        note: t("A sunnah of Friday, until Maghrib at {time}.", { time: clock(until) }),
        actions: [{ label: t("I have read it"), onClick: readKahf }],
        onHide,
      };
    }
    return {
      id,
      title: fastDay && dayKey(fastDay) === dayKey(today) ? t("Today is a sunnah fast") : t("Tomorrow is a sunnah fast"),
      short: t("Sunnah fast"),
      note: t("{reason}. Suhoor ends at {time}.", { reason: reason ?? "", time: clock(until) }),
      onHide,
    };
  };

  return {
    fast: fastMoment({ ...props, getPaused: tracker.getPaused, maghribPrayed: tracker.getDone(today).includes("maghrib") }),
    askFast: askFast
      ? {
          id: "fasted",
          title: t("Did you fast yesterday?"),
          short: t("Yesterday's fast"),
          actions: [
            { label: t("Yes"), onClick: () => answerFast(true) },
            { label: t("No"), onClick: () => answerFast(false) },
          ],
          onHide: () => hide("fasted"),
        }
      : null,
    moments: moments.map((moment) => ({ ...suggestion(moment), until: moment.until, begun: begun.some((id) => id === moment.id) })),
  };
}
