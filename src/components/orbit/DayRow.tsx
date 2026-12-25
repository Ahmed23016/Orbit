import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

import { t } from "@/lib/i18n";
import { prayerLabel, type FardKey } from "@/lib/orbit/schedule";
import type { RowCell, RowState } from "@/lib/orbit/todayState";
import { cn } from "@/lib/utils";

const NAME = "text-xs leading-tight";
const TIME = "text-base leading-tight tabular-nums";

/** The ring under a prayer: marked, paused, still open or not begun yet. */
function Mark({ state, now }: { state: RowState; now: boolean }) {
  return (
    <span
      className={cn(
        "grid h-6 w-6 shrink-0 place-items-center rounded-full",
        state === "done" && "bg-o-accent text-o-on-accent",
        state === "open" && (now ? "border-2 border-o-accent" : "border-[1.5px] border-o-muted"),
      )}
    >
      {state === "done" ? <Check className="orbit-pop h-3.5 w-3.5" strokeWidth={3} /> : null}
      {state === "paused" ? <span className="h-0.5 w-3 rounded-full bg-o-faint" /> : null}
      {state === "coming" ? <span className="h-1 w-1 rounded-full bg-o-faint" /> : null}
    </span>
  );
}

/**
 * The five prayers of the day side by side: a tap marks one, or takes the mark away. One that hasn't
 * begun opens its details instead. When the text is too large for five columns they become five lines,
 * so no time is ever made smaller than the size someone chose. A long name (Jumuʿah) takes room from a short one.
 */
export function DayRow({
  cells,
  day,
  clock,
  label,
  onToggle,
  onDetails,
}: {
  cells: RowCell[];
  day: Date;
  clock: (time: Date) => string;
  label: string;
  /** Leave out when prayers aren't tracked: every prayer then opens its details. */
  onToggle?: (key: FardKey) => void;
  onDetails: (key: FardKey) => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [columns, setColumns] = useState(true);
  useEffect(() => {
    const measure = () => {
      if (!list.current || !probe.current || list.current.clientWidth === 0) return;
      setColumns(probe.current.offsetWidth + 4 * cells.length <= list.current.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    if (list.current) observer.observe(list.current);
    if (probe.current) observer.observe(probe.current);
    return () => observer.disconnect();
  }, [cells.length]);

  // Side by side there is no room for AM and PM; the order of the day says which it is.
  const short = (time: Date) => clock(time).replace(/ [AP]M$/, "");
  return (
    <div className="relative">
      <span ref={probe} aria-hidden="true" className="invisible absolute grid w-max grid-flow-col">
        {cells.map((cell) => (
          <span key={cell.key} className="grid font-medium">
            <span className={NAME}>{prayerLabel(cell.key, day)}</span>
            <span className={TIME}>{short(cell.time)}</span>
          </span>
        ))}
      </span>
      <ul ref={list} aria-label={label} className={cn("-mx-3", columns && "grid grid-cols-[repeat(5,minmax(max-content,1fr))]")}>
        {cells.map((cell) => {
          const { key, time, state, now, next } = cell;
          const name = prayerLabel(key, day);
          const marks = onToggle !== undefined && state !== "coming";
          return (
            <li key={key}>
              <button
                type="button"
                aria-current={now ? "time" : undefined}
                aria-pressed={marks ? state === "done" : undefined}
                aria-label={`${t(marks ? "{prayer} prayed" : "{prayer} details", { prayer: name })}${t(", ")}${clock(time)}${state === "paused" ? `${t(", ")}${t("paused")}` : ""}`}
                onClick={() => (marks ? onToggle(key) : onDetails(key))}
                className={cn(
                  "w-full rounded-xl transition-colors outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70",
                  columns ? "grid justify-items-center gap-[0.1875rem] px-[2px] py-2" : "flex min-h-12 items-center gap-4 px-3 py-1.5",
                  now && "bg-o-surface-2",
                )}
              >
                <span className={cn(columns ? NAME : "min-w-0 flex-1 text-start text-[1.0625rem]", now || next ? "font-medium text-o-text" : "text-o-muted")}>
                  {name}
                </span>
                <span className={cn(TIME, next ? "font-medium text-o-accent" : now ? "font-medium" : state === "coming" ? "text-o-text" : "text-o-muted")}>
                  {columns ? short(time) : clock(time)}
                </span>
                {onToggle ? (
                  <span className={columns ? "mt-1" : ""}>
                    <Mark state={state} now={now} />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
