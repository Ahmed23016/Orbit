import { useState, type ReactNode } from "react";
import { X } from "lucide-react";

import type { TrackerActions } from "@/components/orbit/PrayersView";
import { LiveCountdown } from "@/components/orbit/primitives";
import { showToast } from "@/components/orbit/Toast";
import { useStoredState, vibrate, worshipStamp } from "@/hooks/orbit/useStoredState";
import { isRtl, pronunciationShown, t, tRef } from "@/lib/i18n";
import { adhkarFor, type AdhkarSession } from "@/lib/orbit/adhkar";
import { isRamadan } from "@/lib/orbit/events";
import { IFTAR_DUA } from "@/lib/orbit/pronunciation";
import { getFastState, recordFast, type FastStore } from "@/lib/orbit/ramadan";
import { momentsNow, type HiddenId, type Moment, type MomentId } from "@/lib/orbit/rightNow";
import { combinedWith } from "@/lib/orbit/record";
import { dayKey, isJumuah, prayerLabel, shiftDay, type FardKey, type PrayerCalculator } from "@/lib/orbit/schedule";
import type { RamadanSettings } from "@/lib/orbit/settings";
import { formatClock, getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-o-accent";
const BUTTON = cn("orbit-touch min-h-10 shrink-0 rounded-[0.625rem] px-3.5 text-sm font-medium transition active:scale-95", FOCUS);
/** The duʿāʾ of breaking the fast stays this long after Maghrib; then the count to suhoor starts. */
const IFTAR_MS = 60 * 60000;

type RightNowProps = {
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

/** One line of the spot: what it is, a word about it, and what to do. */
function Line({ title, note, action, onHide }: { title: ReactNode; note?: ReactNode; action?: ReactNode; onHide?: () => void }) {
  return (
    <div className="flex items-start gap-2 py-3.5 ps-4 pe-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2.5 pe-1">
        <div className="min-w-0 flex-[1_1_8.5rem]">
          <h2 className="text-[1.0625rem] font-medium">{title}</h2>
          {note ? <p className="mt-0.5 text-sm leading-relaxed text-o-muted">{note}</p> : null}
        </div>
        {action}
      </div>
      {onHide ? (
        <button
          type="button"
          onClick={onHide}
          aria-label={t("Not today")}
          className={cn("orbit-touch grid h-10 w-10 shrink-0 place-items-center rounded-lg text-o-muted", FOCUS)}
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

/** In Ramadan: the time that matters now, iftar while fasting and the end of suhoor at night. */
function fastMoment({ now, today, calc, ramadan, hijriMethod, hijriAdjustment }: RightNowProps) {
  if (!ramadan.enabled) return null;
  const inRamadan = (day: Date) => isRamadan(getHijriParts(day, hijriMethod, hijriAdjustment));
  const maghrib = calc(today).maghrib.getTime();
  const fastingDay = inRamadan(today);
  if (!fastingDay && !(inRamadan(shiftDay(today, 1)) && now.getTime() >= maghrib)) return null;
  const state = getFastState(now, today, calc, ramadan.imsakMinutes, !fastingDay);
  if (!state) return null;
  if (state.fasting) return { kind: "iftar" as const, target: state.iftar };
  if (fastingDay && now.getTime() >= maghrib && now.getTime() < maghrib + IFTAR_MS) return { kind: "dua" as const };
  // After the last fast there is no suhoor to count to.
  if (!inRamadan(state.fastDay)) return null;
  return ramadan.imsakMinutes > 0 && now.getTime() < state.imsak.getTime()
    ? { kind: "imsak" as const, target: state.imsak }
    : { kind: "suhoor" as const, target: state.suhoorEnds };
}

/**
 * The one place on Today that says what fits this moment, and changes through the day. It shows a
 * single suggestion at a time and nothing at all when there is nothing to do.
 */
export function RightNow(props: RightNowProps) {
  const { now, today, prayerDay, timeZone, hour12, tracker, afterPrayer } = props;
  const stamp = worshipStamp(now);
  const [adhkar, , adhkarLoaded] = useStoredState<{ day: string; counts: Record<string, number> }>("orbit:adhkar", { day: "", counts: {} });
  const [log, , logLoaded] = useStoredState<Record<AdhkarSession, string[]>>("orbit:adhkar-log", { morning: [], evening: [] });
  const [friday, setFriday, fridayLoaded] = useStoredState<{ day: string; done: string[] }>("orbit:jumuah", { day: "", done: [] });
  const [put, setPut, putLoaded] = useStoredState<{ day: string; hidden: HiddenId[] }>("orbit:right-now", { day: "", hidden: [] });
  const [fasts, setFasts, fastsLoaded] = useStoredState<FastStore>("orbit:fasts", { kept: [] });
  // Which prayer was answered with "alone": until then neither answer is shown as chosen.
  const [alone, setAlone] = useState("");
  if (!adhkarLoaded || !logLoaded || !fridayLoaded || !putLoaded || !fastsLoaded) return null;

  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  const hidden = put.day === stamp ? put.hidden : [];
  const fridayDone = friday.day === dayKey(today) ? friday.done : [];
  const done: MomentId[] = (["morning", "evening"] as const).filter((session) => (log[session] ?? []).includes(stamp));
  if (fridayDone.includes("kahf")) done.push("kahf");
  if (fridayDone.includes("dua")) done.push("last-hour");
  const counts = adhkar.day === stamp ? adhkar.counts : {};
  const begunIn = (session: AdhkarSession) => Object.entries(counts).some(([key, count]) => count > 0 && key.startsWith(`${session}:`));
  const begun = (["morning", "evening"] as const).filter(begunIn);
  // Someone who isn't praying now isn't fasting tomorrow either, as far as anyone knows.
  if (props.paused) done.push("fast");
  const moment = momentsNow({ ...props, done, hidden, begun })[0];
  const fast = fastMoment(props);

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

  const accent = cn(BUTTON, "bg-o-accent text-o-on-accent");

  const suggestion = ({ id, until, reason, fastDay }: Moment) => {
    const onHide = () => hide(id);
    if (id === "morning" || id === "evening") {
      const items = adhkarFor(id);
      const said = items.filter((item) => (counts[`${id}:${item.id}`] ?? 0) >= item.repeat).length;
      const started = begunIn(id);
      return (
        <Line
          title={id === "morning" ? t("Morning adhkār") : t("Evening adhkār")}
          note={started ? t("{n} of {total} said", { n: said, total: items.length }) : t("{total} short remembrances", { total: items.length })}
          action={
            <button type="button" onClick={() => props.onOpenAdhkar(id)} className={accent}>
              {started ? t("Continue") : t("Begin")}
            </button>
          }
          onHide={onHide}
        />
      );
    }
    if (id === "last-hour") {
      return (
        <Line
          title={t("The last hour of Friday")}
          note={t("A time when duʿāʾ is answered, until {time}.", { time: clock(until) })}
          action={
            <button type="button" onClick={props.onOpenDuas} className={accent}>
              {t("Open duʿāʾs")}
            </button>
          }
          onHide={onHide}
        />
      );
    }
    if (id === "kahf") {
      return (
        <Line
          title={t("Read Sūrat al-Kahf")}
          note={t("A sunnah of Friday, until Maghrib at {time}.", { time: clock(until) })}
          action={
            <button type="button" onClick={readKahf} className={accent}>
              {t("I have read it")}
            </button>
          }
          onHide={onHide}
        />
      );
    }
    return (
      <Line
        title={fastDay && dayKey(fastDay) === dayKey(today) ? t("Today is a sunnah fast") : t("Tomorrow is a sunnah fast")}
        note={t("{reason}. Suhoor ends at {time}.", { reason: reason ?? "", time: clock(until) })}
        onHide={onHide}
      />
    );
  };

  const prayed = afterPrayer ? prayerLabel(afterPrayer, prayerDay) : "";
  const slot = `${dayKey(prayerDay)}:${afterPrayer}`;
  const inJamaah = afterPrayer ? tracker.getQuality(prayerDay, afterPrayer) === "jamaah" : false;
  const chosen = (value: boolean) => (value ? inJamaah : !inJamaah && alone === slot);
  // Jumuʿah is always in congregation, so there is nothing to ask.
  const askHow = afterPrayer !== null && !isJumuah(afterPrayer, prayerDay);
  const partner = afterPrayer && tracker.combining ? combinedWith(afterPrayer) : undefined;
  const canCombine = partner !== undefined && !tracker.getDone(prayerDay).includes(partner);

  if (!fast && !afterPrayer && !moment && !askFast) return null;
  return (
    <section aria-label={t("Right now")} className="orbit-fade divide-y divide-o-line rounded-2xl bg-o-accent-soft lg:max-w-2xl">
      {fast ? (
        fast.kind === "dua" ? (
          <div className="px-4 py-3.5">
            <h2 className="text-sm text-o-muted">{t("On breaking your fast")}</h2>
            <p dir="rtl" lang="ar" className="mt-1.5 font-arabic text-[1.375rem] leading-[1.9]">
              {IFTAR_DUA.arabic}
            </p>
            {pronunciationShown() ? <p className="mt-1 text-[0.9375rem] leading-relaxed italic">{IFTAR_DUA.latin}</p> : null}
            <p className="mt-1 text-sm leading-relaxed text-o-muted">
              {isRtl()
                ? tRef("Abū Dāwūd")
                : t("“The thirst is gone, the veins are moistened, and the reward is certain, if Allah wills.” · Abū Dāwūd")}
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3.5">
            <h2 className="text-[1.0625rem] font-medium">
              {fast.kind === "iftar" ? t("Iftar") : fast.kind === "imsak" ? t("Imsak") : t("Suhoor ends")}{" "}
              <span className="font-normal text-o-muted tabular-nums">
                {t("at")} {clock(fast.target)}
              </span>
            </h2>
            <span className="text-[1.75rem] leading-none font-medium tracking-tight tabular-nums">
              <LiveCountdown target={fast.target} />
            </span>
          </div>
        )
      ) : null}

      {askFast ? (
        <Line
          title={t("Did you fast yesterday?")}
          action={
            <div className="flex gap-1.5">
              <button type="button" onClick={() => answerFast(true)} className={cn(BUTTON, "bg-o-surface-2 text-o-text")}>
                {t("Yes")}
              </button>
              <button type="button" onClick={() => answerFast(false)} className={cn(BUTTON, "bg-o-surface-2 text-o-text")}>
                {t("No")}
              </button>
            </div>
          }
          onHide={() => hide("fasted")}
        />
      ) : null}

      {afterPrayer ? (
        <div className="flex items-start gap-2 py-3.5 ps-4 pe-2">
          <div className="grid min-w-0 flex-1 gap-3 pe-1">
            {askHow ? (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h2 className="text-[1.0625rem] font-medium">{t("How did you pray {prayer}?", { prayer: prayed })}</h2>
                <div role="group" aria-label={t("How did you pray {prayer}?", { prayer: prayed })} className="flex gap-1.5">
                  {(
                    [
                      [false, t("Alone")],
                      [true, t("In jamāʿah")],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={chosen(value)}
                      onClick={() => {
                        vibrate(8);
                        setAlone(value ? "" : slot);
                        tracker.setQuality(prayerDay, afterPrayer, value ? "jamaah" : "ontime");
                      }}
                      className={cn(BUTTON, chosen(value) ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-text")}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {canCombine ? (
              <div className="flex items-center justify-between gap-4">
                <p className="min-w-0 text-[0.9375rem] text-o-muted">
                  {t("Travelling: combined with {prayer}?", { prayer: prayerLabel(partner, prayerDay) })}
                </p>
                <button type="button" onClick={() => tracker.mark(prayerDay, [partner])} className={cn(BUTTON, "bg-o-surface-2 text-o-text")}>
                  {t("Mark {prayer} too", { prayer: prayerLabel(partner, prayerDay) })}
                </button>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-4">
              <p className={cn("min-w-0", askHow ? "text-[0.9375rem] text-o-muted" : "text-[1.0625rem] font-medium")}>{t("The tasbīḥ after the prayer")}</p>
              <button
                type="button"
                onClick={() => {
                  props.onDismissAfterPrayer?.();
                  props.onStartTasbih();
                }}
                className={cn(BUTTON, "bg-o-surface-2 text-o-text")}
              >
                {t("Begin")}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={props.onDismissAfterPrayer}
            aria-label={t("Dismiss")}
            className={cn("orbit-touch grid h-10 w-10 shrink-0 place-items-center rounded-lg text-o-muted", FOCUS)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : moment ? (
        suggestion(moment)
      ) : null}
    </section>
  );
}
