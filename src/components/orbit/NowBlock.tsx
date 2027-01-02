import { useRef, type ReactNode } from "react";
import { Check, X } from "lucide-react";

import type { TrackerActions } from "@/components/orbit/PrayersView";
import { showToast } from "@/components/orbit/Toast";
import { useKept } from "@/hooks/orbit/useScreen";
import { vibrate } from "@/hooks/orbit/useStoredState";
import { t } from "@/lib/i18n";
import { combinedWith } from "@/lib/orbit/record";
import { dayKey, isJumuah, prayerLabel, type FardKey } from "@/lib/orbit/schedule";
import type { NowStatus } from "@/lib/orbit/todayState";
import { cn } from "@/lib/utils";

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-o-accent focus-visible:ring-offset-2 focus-visible:ring-offset-o-bg";
const BUTTON = cn("inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-base font-medium transition active:scale-[0.97]", FOCUS);
const QUIET = cn(BUTTON, "bg-o-surface-2 px-2.5 text-o-text");
/** A second tap this soon was meant for what stood here before. */
const SETTLE_MS = 500;

/**
 * The prayer it is time for, and what to do about it. After marking, the questions that belong to it
 * take the same place one after the other, so nothing on the screen moves under a finger.
 */
export function NowBlock({
  status,
  prayerDay,
  tracker,
  urgent,
  note,
  afterPrayer,
  onDismissAfterPrayer,
  onStartTasbih,
  detail,
}: {
  status: NowStatus;
  prayerDay: Date;
  tracker: TrackerActions & { enabled: boolean };
  urgent: boolean;
  /** When there is no advice about the time: the congregation, for instance. */
  note?: string;
  afterPrayer: FardKey | null;
  onDismissAfterPrayer?: () => void;
  onStartTasbih: () => void;
  /** In the timetable: what stands under the prayer's own row while there is nothing to ask. */
  detail?: ReactNode;
}) {
  const [asked, setAsked] = useKept<string[]>("asked", []);
  const changed = useRef(0);
  const { prayer } = status;
  const done = prayer !== null && tracker.getDone(prayerDay).includes(prayer);
  const paused = prayer !== null && !done && tracker.enabled && tracker.getPaused(prayerDay).includes(prayer);
  const quality = done ? tracker.getQuality(prayerDay, prayer) : "ontime";

  const advice = paused
    ? t("Your prayers are paused.")
    : done
      ? quality === "ontime"
        ? null
        : t(quality === "jamaah" ? "In jamāʿah" : "Late")
      : (status.note ?? note);

  const slot = afterPrayer ? `${dayKey(prayerDay)}:${afterPrayer}` : "";
  const partner = afterPrayer && tracker.combining ? combinedWith(afterPrayer) : undefined;
  // Jumuʿah is always in congregation, so there is nothing to ask.
  const step = !afterPrayer
    ? null
    : !isJumuah(afterPrayer, prayerDay) && !asked.includes(`how:${slot}`)
      ? "how"
      : partner && !tracker.getDone(prayerDay).includes(partner) && !asked.includes(`join:${slot}`)
        ? "join"
        : "tasbih";
  const pass = (id: "how" | "join") => setAsked((current) => [...current, `${id}:${slot}`]);

  const answer = (prayed: FardKey, jamaah: boolean) => {
    const before = tracker.getQuality(prayerDay, prayed);
    vibrate(8);
    tracker.setQuality(prayerDay, prayed, jamaah ? "jamaah" : "ontime");
    pass("how");
    showToast({
      text: t(jamaah ? "{prayer} in jamāʿah" : "{prayer} alone", { prayer: prayerLabel(prayed, prayerDay) }),
      actionLabel: t("Undo"),
      onAction: () => {
        tracker.setQuality(prayerDay, prayed, before);
        setAsked((current) => current.filter((id) => id !== `how:${slot}`));
      },
    });
  };

  const until = urgent ? t("{n} min left", { n: status.minutesLeft ?? 0 }) : prayer === "isha" && done && status.late ? "" : status.text.replace(/^· /, "");
  const untilColor = (urgent || status.late) && !done ? "text-o-danger" : "text-o-muted";

  const question = (title: string, actions: ReactNode, onSkip?: () => void) => (
    <div key={step} className="orbit-fade flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div className="flex min-w-0 flex-[1_1_12rem] items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm text-o-muted group-data-tight/first:hidden">
            <Check className="h-3.5 w-3.5 shrink-0 text-o-accent" strokeWidth={2.4} />
            {t("{prayer} prayed", { prayer: prayerLabel(afterPrayer!, prayerDay) })}
          </p>
          <h2 className="text-[1.0625rem] leading-snug font-medium">{title}</h2>
        </div>
        <button
          type="button"
          onClick={onSkip}
          aria-label={t("Dismiss")}
          className={cn("orbit-touch grid h-10 w-10 shrink-0 place-items-center rounded-lg text-o-muted", FOCUS)}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex flex-[1_1_auto] flex-wrap gap-2 *:flex-1 *:whitespace-nowrap sm:flex-initial">{actions}</div>
    </div>
  );

  const body =
    step === "how" ? (
      question(
        t("How did you pray {prayer}?", { prayer: prayerLabel(afterPrayer!, prayerDay) }),
        <>
          <button type="button" onClick={() => answer(afterPrayer!, false)} className={QUIET}>
            {t("Alone")}
          </button>
          <button type="button" onClick={() => answer(afterPrayer!, true)} className={QUIET}>
            {t("In jamāʿah")}
          </button>
        </>,
        () => pass("how"),
      )
    ) : step === "join" ? (
      question(
        t("Travelling: combined with {prayer}?", { prayer: prayerLabel(partner!, prayerDay) }),
        <button type="button" onClick={() => tracker.mark(prayerDay, [partner!])} className={QUIET}>
          {t("Mark {prayer} too", { prayer: prayerLabel(partner!, prayerDay) })}
        </button>,
        () => pass("join"),
      )
    ) : step === "tasbih" ? (
      question(
        t("The tasbīḥ after the prayer"),
        <button
          type="button"
          onClick={() => {
            onDismissAfterPrayer?.();
            onStartTasbih();
          }}
          className={QUIET}
        >
          {t("Begin")}
        </button>,
        onDismissAfterPrayer,
      )
    ) : detail ? (
      <div key="now" className="w-full">
        {detail}
      </div>
    ) : (
      <div key="now" className="orbit-fade w-full">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="min-w-0 flex-[1_1_5rem]">
            <p className="text-sm text-o-muted">{t("Now")}</p>
            <h2 className="text-[1.1875rem] leading-snug font-medium lg:text-[1.375rem]">
              {status.name}{" "}
              <span className={cn("inline-block text-[1.0625rem] font-normal tabular-nums group-data-tight/first:hidden", untilColor)}>{until}</span>
            </h2>
          </div>
          {tracker.enabled && prayer ? (
            <button
              type="button"
              onClick={() => (paused ? tracker.resume() : tracker.toggle(prayerDay, prayer))}
              aria-pressed={paused ? undefined : done}
              className={cn(BUTTON, "sm:px-5", done || paused ? "bg-o-surface-2 text-o-text" : "bg-o-accent text-o-on-accent")}
            >
              {done ? <Check className="orbit-pop h-4 w-4 text-o-accent" strokeWidth={2.4} /> : null}
              {done ? t("Prayed") : paused ? t("I pray again") : t("Mark prayed")}
            </button>
          ) : null}
        </div>
        {/* On a small screen the words next to the button would break into a tower, so they get the whole width. */}
        <p className={cn("mt-1 text-sm leading-snug text-o-muted", !advice && "hidden", until && "group-data-tight/first:block")}>
          {until ? (
            <span className={cn("hidden tabular-nums group-data-tight/first:inline", untilColor)}>
              {until}
              {advice ? ". " : ""}
            </span>
          ) : null}
          {advice}
        </p>
      </div>
    );

  return (
    <div
      role="group"
      aria-label={status.name}
      // As high as the question that follows marking, so the times below stay where they are.
      // In the timetable only prayers that haven't begun stand below it, and those can't be marked by a slip.
      className={detail ? "flex items-center" : cn("flex min-h-[6.25rem] items-center py-2 group-data-tight/first:py-1", done && !step ? "group-data-tight/first:min-h-[4.75rem]" : "group-data-tight/first:min-h-[7rem]")}
      onClickCapture={(event) => {
        const at = Date.now();
        // Every tap in here changes what stands here.
        if (at - changed.current < SETTLE_MS) {
          event.preventDefault();
          event.stopPropagation();
        } else if ((event.target as Element).closest("button")) changed.current = at;
      }}
    >
      {body}
    </div>
  );
}
