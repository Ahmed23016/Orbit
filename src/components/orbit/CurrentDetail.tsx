import { t } from "@/lib/i18n";
import type { NowStatus } from "@/lib/orbit/todayState";
import type { PrayerQuality } from "@/lib/orbit/trackerStats";
import { cn } from "@/lib/utils";

/** In a list of times: what stands under the prayer it is time for. Until when, a word of advice, and the button. */
export function CurrentDetail({
  status,
  done,
  paused,
  tracked,
  urgent = false,
  quality = "ontime",
  onPress,
}: {
  status: NowStatus;
  done: boolean;
  paused: boolean;
  /** Prayers are recorded, so there is a button. */
  tracked: boolean;
  /** It is about to run out: count the minutes. */
  urgent?: boolean;
  /** How a marked one was prayed, when that was said. */
  quality?: PrayerQuality;
  /** Marks it, or ends the pause. */
  onPress: () => void;
}) {
  const note = done && quality !== "ontime" ? t(quality === "jamaah" ? "In jamāʿah" : "Late") : status.note;
  return (
    <div className="flex min-h-10 items-center justify-between gap-4">
      <p className="min-w-0 text-sm leading-relaxed text-o-muted lg:text-[0.9375rem]">
        {paused ? (
          t("Your prayers are paused.")
        ) : (
          <>
            {status.prayer || status.name === t("Sunrise") ? null : `${status.name} `}
            <span className={status.late || urgent ? "text-o-danger" : undefined}>
              {urgent ? t("{n} min left", { n: status.minutesLeft ?? 0 }) : status.text.replace(/^· /, "")}
            </span>
            {note ? <span className="block">{note}</span> : null}
          </>
        )}
      </p>
      {tracked && status.prayer && !done ? (
        <button
          type="button"
          onClick={onPress}
          aria-pressed={paused ? undefined : false}
          className={cn(
            "orbit-touch flex h-10 shrink-0 items-center gap-1.5 rounded-[0.625rem] px-4 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent focus-visible:ring-offset-2 focus-visible:ring-offset-o-bg active:scale-95",
            paused ? "bg-o-surface-2 text-o-text" : "bg-o-accent text-o-on-accent",
          )}
        >
          {paused ? t("I pray again") : t("Mark prayed")}
        </button>
      ) : null}
    </div>
  );
}
