import { lazy, Suspense, useEffect, useRef } from "react";
import { ChevronRight } from "lucide-react";

import { AdhkarList } from "@/components/orbit/AdhkarList";
import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { QadaCounter } from "@/components/orbit/QadaCounter";
import { QuietHero, type Setting } from "@/components/orbit/QuietHero";
import { TasbihCounter } from "@/components/orbit/TasbihCounter";
import type { ToolKey, ToolsContext } from "@/components/orbit/Tools";
import { useWide } from "@/hooks/orbit/useScene";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { t } from "@/lib/i18n";
import type { AdhkarSession } from "@/lib/orbit/adhkar";
import { EMPTY_QADA, type QadaStore } from "@/lib/orbit/qada";
import { FARD_KEYS } from "@/lib/orbit/schedule";
import { appToday } from "@/lib/orbit/time";
import { cn } from "@/lib/utils";
import { useBackHandler } from "@/services/native";

const DuaList = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.DuaList })));
const ToolsHub = lazy(() => import("@/components/orbit/Tools").then((m) => ({ default: m.ToolsHub })));
const NamesList = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.NamesList })));

export type PracticeSection = "tasbih" | "adhkar" | "duas" | "names" | "qada" | "more";

const SECTIONS: Array<{ key: PracticeSection; title: string }> = [
  { key: "tasbih", title: "Tasbīḥ" },
  { key: "adhkar", title: "Morning and evening" },
  { key: "duas", title: "Duʿāʾs" },
  { key: "names", title: "The 99 Names" },
  { key: "qada", title: "Qaḍāʾ" },
  { key: "more", title: "Tools" },
];

/**
 * Worship. On a phone the tasbīḥ comes first with the other sections listed below it, each opening as
 * its own page; on a wide screen the list stays at the side.
 */
export function PracticeView({
  look,
  onSkyAtTop,
  setting,
  section,
  onSectionChange,
  adhkarSession,
  tools,
  initialTool,
  simple = false,
  tasbihStart,
}: {
  look: HorizonLook;
  onSkyAtTop?: (atTop: boolean) => void;
  setting: Setting;
  section: PracticeSection;
  onSectionChange: (section: PracticeSection) => void;
  adhkarSession: AdhkarSession;
  tools?: ToolsContext;
  /** Opens this tool straight away. */
  initialTool?: ToolKey | null;
  /** Simple mode hides the tools. */
  simple?: boolean;
  /** Changes when Today starts the after-prayer sequence, so it begins from the first step. */
  tasbihStart?: number;
}) {
  const wide = useWide();
  const [favourites] = useStoredState<string[]>("orbit:dua-favourites", []);
  const [learned] = useStoredState<number[]>("orbit:names-learned", []);
  const [qada] = useStoredState<QadaStore>("orbit:qada", EMPTY_QADA);
  const owed = FARD_KEYS.reduce((sum, key) => sum + (qada.owed[key] ?? 0), 0);
  const isHome = section === "tasbih";
  useBackHandler(isHome || wide ? null : () => onSectionChange("tasbih"));

  // Another section starts at its top; the first one keeps the scroll position it was opened with.
  const shown = useRef(section);
  useEffect(() => {
    if (shown.current === section) return;
    shown.current = section;
    window.scrollTo({ top: 0 });
  }, [section]);

  const values: Record<PracticeSection, string> = {
    tasbih: t("After prayer and free"),
    adhkar: adhkarSession === "morning" ? t("Morning") : t("Evening"),
    duas: favourites.length ? t("By occasion, and your favourites") : t("By occasion"),
    names: t("{n}/99 learned", { n: learned.length }),
    qada: owed > 0 ? t("{n} left", { n: owed }) : t("Nothing left"),
    more: t("Zakāt, eclipses, mosques"),
  };
  const sections = SECTIONS.filter(({ key }) => !(simple && key === "more" && section !== "more"));
  const title = t(SECTIONS.find(({ key }) => key === section)!.title);

  const content = (
    <Suspense fallback={null}>
      {section === "adhkar" ? <AdhkarList key={adhkarSession} initialSession={adhkarSession} /> : null}
      {section === "duas" ? <DuaList /> : null}
      {section === "names" ? <NamesList today={appToday()} /> : null}
      {section === "qada" ? (
        <QadaCounter hijriMethod={setting.hijriMethod} hijriAdjustment={setting.hijriAdjustment} />
      ) : null}
      {section === "more" && tools ? <ToolsHub {...tools} initialTool={initialTool} /> : null}
    </Suspense>
  );

  return (
    <div className="orbit-fade flex flex-col lg:grid lg:min-h-dvh lg:ps-[max(0px,calc(50%-44rem))] lg:grid-cols-[minmax(20rem,30rem)_1fr]">
      <div className="min-w-0 lg:order-2">
        {isHome ? (
          <TasbihCounter look={look} onSkyAtTop={onSkyAtTop} setting={setting} startToken={tasbihStart} />
        ) : wide ? (
          <div className="orbit-flat max-w-[46rem] pt-[6.75rem] pe-11">
            <h1 className="mb-6 text-[2.75rem] leading-none font-medium tracking-[-0.03em]">{title}</h1>
            {content}
          </div>
        ) : (
          <>
            <QuietHero
              look={look}
              onSkyAtTop={onSkyAtTop}
              setting={setting}
              title={title}
              back={{ label: t("Worship"), onClick: () => onSectionChange("tasbih") }}
            />
            <div className="orbit-page orbit-flat pt-2">{content}</div>
          </>
        )}
      </div>

      {isHome || wide ? (
        <nav aria-label={t("Worship")} className="px-[1.375rem] pt-6 lg:order-1 lg:ps-11 lg:pt-[6.75rem]">
          <ul>
            {sections.map(({ key, title: name }) => {
              const active = key === section;
              return (
                <li key={key} className={cn("border-b border-o-line lg:border-0", key === "tasbih" && "max-lg:hidden")}>
                  <button
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => onSectionChange(key)}
                    className="flex min-h-14 w-full items-center justify-between gap-4 text-start outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70 lg:block lg:py-3"
                  >
                    <span
                      className={cn("block text-base font-medium lg:text-[1.1875rem]", active && "lg:text-o-accent")}
                    >
                      {t(name)}
                    </span>
                    <span className="flex items-center gap-2 text-[0.9375rem] text-o-muted">
                      <span className="text-end tabular-nums lg:text-start">{values[key]}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 lg:hidden rtl:rotate-180" />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
