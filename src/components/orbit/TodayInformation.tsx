import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { Panel } from "@/components/orbit/primitives";
import { WeekDots } from "@/components/orbit/WeekDots";
import { t } from "@/lib/i18n";
import { orderOf, type Information } from "@/lib/orbit/information";
import type { FardKey } from "@/lib/orbit/schedule";
import type { TodayModule } from "@/lib/orbit/settings";
import { cn } from "@/lib/utils";

export type WeekSummary = {
  days: Date[];
  /** Null when nothing was recorded, which isn't the same as nothing prayed. */
  marked: number | null;
  getDone: (day: Date) => FardKey[];
  getPaused?: (day: Date) => FardKey[];
};

const countOf = ({ marked }: WeekSummary) => (marked === null ? t("No records this week") : `${marked} ${t("marked this week")}`);

/** The way to Your prayers. It is always there while prayers are tracked; the summary of the week in it is optional. */
export function PrayersEntry({ week, simple, onOpen }: { week: WeekSummary | null; simple: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "my-1 flex w-full items-center gap-4 border-y border-o-line py-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70",
        week ? "min-h-[4.75rem]" : "min-h-14",
        !simple && "lg:hidden",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[1.0625rem] font-medium">{t("Your prayers")}</span>
        {week ? <span className="block text-sm text-o-muted tabular-nums">{countOf(week)}</span> : null}
      </span>
      {week ? <WeekDots small week={week.days} getDone={week.getDone} getPaused={week.getPaused} /> : null}
      <ChevronRight className="h-4 w-4 shrink-0 text-o-muted" />
    </button>
  );
}

/** The same on a wide screen, which has the room for larger dots. */
export function PrayersColumn({ week, onOpen }: { week: WeekSummary | null; onOpen: () => void }) {
  return (
    <section className="hidden lg:block" aria-labelledby="today-week">
      <h2 id="today-week" className="text-[1.375rem] font-medium tracking-tight">
        {week ? t("This week") : t("Your prayers")}
      </h2>
      <button
        type="button"
        onClick={onOpen}
        className="-mx-3 mt-1 block w-full max-w-80 rounded-xl px-3 pt-2 pb-2 text-start outline-none transition hover:bg-o-surface-2/60 focus-visible:ring-2 focus-visible:ring-o-accent"
      >
        {week ? <WeekDots week={week.days} getDone={week.getDone} getPaused={week.getPaused} /> : null}
        <span className={cn("flex items-center gap-1 text-[0.9375rem] text-o-muted", week ? "mt-3" : "min-h-7")}>
          {t("See your prayers")}
          <ChevronRight className="h-4 w-4" />
        </span>
      </button>
    </section>
  );
}

/** The summary of the week by itself, where someone gave it a place of its own. The way to Your prayers stays above it. */
export function WeekCard({ week }: { week: WeekSummary }) {
  return (
    <Panel className="px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-xs font-medium tracking-[0.12em] text-o-faint uppercase">{t("This week")}</h2>
        <p className="text-sm text-o-muted tabular-nums">{countOf(week)}</p>
      </div>
      <div className="mt-3">
        <WeekDots week={week.days} getDone={week.getDone} getPaused={week.getPaused} />
      </div>
    </Panel>
  );
}

/**
 * The optional cards, after everything that needs attention. In Orbit's own composition the summary of the week stands
 * with the way to Your prayers, and the other two follow here; in an order of someone's own all three are together.
 */
export function OptionalCards({ information, simple, parts }: { information: Information; simple: boolean; parts: Record<TodayModule, ReactNode> }) {
  if (!information.order) {
    return (
      <>
        {parts.reminder}
        {parts.insights}
      </>
    );
  }
  const shown = orderOf(information).filter((module) => parts[module]);
  if (shown.length === 0) return null;
  return (
    <section aria-label={t("Information on Today")} data-arranged={shown.join(" ")} className={cn("grid grid-cols-1 gap-4", !simple && "lg:gap-10")}>
      {shown.map((module) => (
        <div key={module} className="empty:hidden">
          {parts[module]}
        </div>
      ))}
    </section>
  );
}
