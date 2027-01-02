import type { ReactNode } from "react";
import { X } from "lucide-react";

import { useKept } from "@/hooks/orbit/useScreen";
import { t } from "@/lib/i18n";
import type { ReminderId } from "@/lib/orbit/reminderOrder";
import { cn } from "@/lib/utils";

/** One thing worth saying on Today: what it is, a word about it, and what to do. */
export type TodayLineItem = {
  id: ReminderId;
  title: string;
  /** Its name on the button that leads to it. */
  short?: string;
  /** When it stops making sense, and whether it is halfway through. */
  until?: Date;
  begun?: boolean;
  note?: string;
  actions?: Array<{ label: string; onClick: () => void }>;
  /** Opens under the line when asked for. */
  more?: ReactNode;
  onHide?: () => void;
};

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-o-accent";
const LINE_BUTTON = cn("orbit-touch min-h-10 shrink-0 rounded-lg px-1.5 text-[0.9375rem] font-medium text-o-accent transition active:opacity-70", FOCUS);

export function TodayLine({ item }: { item: TodayLineItem }) {
  const [open, setOpen] = useKept(`line-${item.id}`, false);
  return (
    <div className="orbit-fade py-1.5">
      <div className="flex min-h-11 items-center gap-1">
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3">
          <p className="min-w-0 flex-[1_1_7rem] text-[0.9375rem] leading-snug">
            {item.title}
            {item.note ? <span className="block text-[0.8125rem] text-o-muted">{item.note}</span> : null}
          </p>
          <span className="-mx-1.5 flex flex-wrap gap-x-2">
            {item.actions?.map(({ label, onClick }) => (
              <button key={label} type="button" onClick={onClick} className={LINE_BUTTON}>
                {label}
              </button>
            ))}
            {item.more ? (
              <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={LINE_BUTTON}>
                {open ? t("Hide") : t("Show")}
              </button>
            ) : null}
          </span>
        </div>
        {item.onHide ? (
          <button
            type="button"
            onClick={item.onHide}
            aria-label={`${t("Not today")}${t(", ")}${item.title}`}
            className={cn("orbit-touch -me-2.5 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-o-muted", FOCUS)}
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      {open ? <div className="orbit-fade pb-2">{item.more}</div> : null}
    </div>
  );
}
