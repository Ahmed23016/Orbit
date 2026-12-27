import { lazy, Suspense, type ReactNode } from "react";
import { Check, ChevronRight, Search, X } from "lucide-react";

import { t } from "@/lib/i18n";
import type { AdhkarSession } from "@/lib/orbit/adhkar";
import { PART_TITLES, searchWorship, type WorshipPart } from "@/lib/orbit/worshipSearch";
import { cn } from "@/lib/utils";

const DuaHits = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.DuaHits })));

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-o-accent";
const ROW = `flex min-h-14 w-full items-center justify-between gap-4 py-2 text-start active:opacity-70 ${FOCUS}`;

/** What fits this moment. The whole card can be tapped. */
export function NowCard({ title, line, parts, begun, onClick }: { title: string; line: string; /** How far each part is, 0 to 1. */ parts: number[]; begun: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn("block w-full rounded-2xl bg-o-accent-soft p-4 text-start active:opacity-80", FOCUS)}>
      <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <span className="min-w-0">
          <span className="block text-xl font-medium">{title}</span>
          <span className="mt-0.5 block text-[0.9375rem] text-o-muted tabular-nums">{line}</span>
        </span>
        <span className="flex min-h-11 items-center rounded-xl bg-o-accent px-5 text-base font-medium text-o-on-accent">{begun ? t("Continue") : t("Begin")}</span>
      </span>
      {begun ? (
        <span className="mt-4 flex gap-1" aria-hidden>
          {parts.map((part, index) => (
            <span key={index} className="h-1 flex-1 overflow-hidden rounded-full bg-o-line">
              <span className="block h-full rounded-full bg-o-accent" style={{ width: `${part * 100}%` }} />
            </span>
          ))}
        </span>
      ) : null}
    </button>
  );
}

/** When nothing fits now: one line, and nothing to do. */
export function QuietLine({ complete, evening }: { complete: AdhkarSession | null; /** The time of Asr. */ evening: string | null }) {
  if (!complete && !evening) return null;
  return (
    <div className="flex items-start gap-3 py-2">
      {complete ? <Check className="mt-0.5 h-5 w-5 shrink-0 text-o-accent" strokeWidth={2.4} aria-hidden /> : null}
      <p>
        {complete ? (
          <span className="block font-medium">{complete === "morning" ? t("The morning adhkār are complete") : t("The evening adhkār are complete")}</span>
        ) : null}
        {evening ? <span className="block text-[0.9375rem] text-o-muted">{t("The evening adhkār come at Asr, {time}", { time: evening })}</span> : null}
      </p>
    </div>
  );
}

export type PartRow = { part: WorshipPart; value: string; active: boolean };

/** The parts of Worship: a list on a phone, the side menu on a wide screen. */
export function PartList({ rows, onOpen }: { rows: PartRow[]; onOpen: (part: WorshipPart) => void }) {
  return (
    <ul>
      {rows.map(({ part, value, active }) => (
        <li key={part} className="border-b border-o-line lg:border-0">
          <button type="button" aria-current={active ? "page" : undefined} onClick={() => onOpen(part)} className={cn(ROW, "lg:block lg:py-3")}>
            <span className={cn("block text-base font-medium lg:text-[1.1875rem]", active && "lg:text-o-accent")}>{t(PART_TITLES[part])}</span>
            <span className="flex items-center gap-2 text-[0.9375rem] text-o-muted">
              <span className="text-end tabular-nums lg:text-start">{value}</span>
              <ChevronRight className="h-4 w-4 shrink-0 lg:hidden" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The first screen of Worship: what fits now, one search, and on a phone the list. */
export function WorshipHome({
  now,
  query,
  onQuery,
  session,
  rows,
  onOpenPart,
  onOpenAdhkar,
  children,
}: {
  now: ReactNode;
  query: string;
  onQuery: (query: string) => void;
  session: AdhkarSession;
  rows: PartRow[];
  onOpenPart: (part: WorshipPart) => void;
  onOpenAdhkar: (session: AdhkarSession, place: number) => void;
  children?: ReactNode;
}) {
  const hits = searchWorship(query, t, session);
  const found = hits ? rows.filter(({ part }) => hits.parts.includes(part)) : [];
  return (
    <>
      {hits ? null : <div className="mb-4 empty:hidden">{now}</div>}
      <div className="flex min-h-12 items-center rounded-xl bg-o-surface-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 ps-3.5">
          <Search className="h-4 w-4 shrink-0 text-o-muted" aria-hidden />
          <input
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder={t("Adhkār and duʿāʾs")}
            aria-label={t("Search Worship")}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-base outline-none placeholder:text-o-muted"
          />
        </label>
        {query ? (
          <button type="button" aria-label={t("Clear")} onClick={() => onQuery("")} className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl", FOCUS)}>
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      {hits ? (
        <div className="mt-3 pb-6">
          {found.length + hits.adhkar.length + hits.duas.length === 0 ? (
            <p role="status" className="py-3 text-o-muted">
              {t("Nothing found for “{query}”.", { query: query.trim() })}
            </p>
          ) : null}
          <PartList rows={found} onOpen={onOpenPart} />
          <ul>
            {hits.adhkar.map(({ session: when, place, id, title }) => (
              <li key={`${when}:${id}`} className="border-b border-o-line">
                <button type="button" onClick={() => onOpenAdhkar(when, place)} className={ROW}>
                  <span className="text-base font-medium">{t(title)}</span>
                  <span className="flex shrink-0 items-center gap-2 text-[0.9375rem] text-o-muted">
                    {when === "morning" ? t("Morning") : t("Evening")}
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {hits.duas.length ? (
            <Suspense fallback={null}>
              <DuaHits duas={hits.duas} />
            </Suspense>
          ) : null}
        </div>
      ) : (
        children
      )}
    </>
  );
}
