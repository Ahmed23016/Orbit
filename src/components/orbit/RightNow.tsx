import type { ReactNode } from "react";
import { X } from "lucide-react";

import { IftarDua } from "@/components/orbit/IftarDua";
import { LiveCountdown } from "@/components/orbit/primitives";
import type { TodayLineItem } from "@/components/orbit/TodayLine";
import { useRightNow, type RightNowProps } from "@/hooks/orbit/useRightNow";
import { useKept } from "@/hooks/orbit/useScreen";
import { vibrate } from "@/hooks/orbit/useStoredState";
import { t } from "@/lib/i18n";
import { combinedWith } from "@/lib/orbit/record";
import { dayKey, isJumuah, prayerLabel } from "@/lib/orbit/schedule";
import { formatClock } from "@/lib/orbit/time";
import { cn } from "@/lib/utils";

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-o-accent";
const BUTTON = cn("orbit-touch min-h-10 shrink-0 rounded-[0.625rem] px-3.5 text-sm font-medium transition active:scale-95", FOCUS);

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

/**
 * Simple mode's one place that says what fits this moment, and changes through the day. It shows a
 * single suggestion at a time and nothing at all when there is nothing to do.
 */
export function RightNow(props: RightNowProps) {
  const { prayerDay, timeZone, hour12, tracker, afterPrayer } = props;
  const found = useRightNow(props);
  // Which prayer was answered with "alone": until then neither answer is shown as chosen.
  const [alone, setAlone] = useKept("alone", "");
  if (!found) return null;
  const { fast, askFast, moments: [moment = null] } = found;
  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  const line = (item: TodayLineItem, quiet = false) => (
    <Line
      title={item.title}
      note={item.note}
      onHide={item.onHide}
      action={
        item.actions ? (
          <div className="flex gap-1.5">
            {item.actions.map(({ label, onClick }) => (
              <button key={label} type="button" onClick={onClick} className={cn(BUTTON, quiet ? "bg-o-surface-2 text-o-text" : "bg-o-accent text-o-on-accent")}>
                {label}
              </button>
            ))}
          </div>
        ) : undefined
      }
    />
  );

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
            <IftarDua />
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

      {askFast ? line(askFast, true) : null}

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
        line(moment)
      ) : null}
    </section>
  );
}
