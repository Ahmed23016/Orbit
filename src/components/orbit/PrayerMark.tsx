import { Check, X } from "lucide-react";

import type { RowState } from "@/lib/orbit/todayState";
import { cn } from "@/lib/utils";

/**
 * How one prayer stands, the same in the row, the timetable and the calendar: a filled check when it is
 * prayed, an empty ring when nothing is recorded, a small cross when you said it wasn't prayed, a line
 * while you are paused and a dot when its time hasn't come. The ring of the prayer it is time for is stronger.
 */
export function PrayerMark({ state, now = false, small = false }: { state: RowState; now?: boolean; small?: boolean }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-full",
        small ? "h-5 w-5" : "h-6 w-6",
        state === "done" && "bg-o-accent text-o-on-accent",
        state === "open" && (now ? "border-2 border-o-accent" : "border-[1.5px] border-o-muted"),
        state === "missed" && "bg-o-surface-2 text-o-muted",
      )}
    >
      {state === "done" ? <Check className={cn("orbit-pop", small ? "h-3 w-3" : "h-3.5 w-3.5")} strokeWidth={3} /> : null}
      {state === "missed" ? <X className={small ? "h-3 w-3" : "h-3.5 w-3.5"} strokeWidth={2.4} /> : null}
      {state === "paused" ? <span className="h-0.5 w-3 rounded-full bg-o-faint" /> : null}
      {state === "coming" ? <span className="h-1 w-1 rounded-full bg-o-faint" /> : null}
    </span>
  );
}
