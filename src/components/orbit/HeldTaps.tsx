import { t, tn } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Taps that ran on after a finished dhikr: said quietly, and counted only when someone asks for it. The
 * words and the button are apart, because after the prayer the words stand in the sky, always in sight.
 */
export function HeldTapsText({ held, className }: { held: number; className?: string }) {
  if (held === 0) return null;
  return (
    // A screen reader hears it from HeldTapsSpoken.
    <span aria-hidden className={className}>
      {tn("1 extra tap, not counted", "{n} extra taps, not counted", held)}
    </span>
  );
}

export function CountHeld({ onCount, alone, className }: { onCount: () => void; /** The words stand somewhere else, so the button says it all. */ alone?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={onCount}
      aria-label={t("Count the extra taps")}
      className={cn("orbit-touch min-h-11 shrink-0 rounded-lg px-1 text-[0.9375rem] font-medium text-o-accent outline-none focus-visible:ring-2 focus-visible:ring-o-accent", className)}
    >
      {alone ? t("Count the extra taps") : t("Count them")}
    </button>
  );
}

/** Always there, so a screen reader hears what appears in it. */
export function HeldTapsSpoken({ held }: { held: number }) {
  return (
    <p className="sr-only" aria-live="polite">
      {held > 0 ? tn("1 extra tap, not counted", "{n} extra taps, not counted", held) : ""}
    </p>
  );
}
