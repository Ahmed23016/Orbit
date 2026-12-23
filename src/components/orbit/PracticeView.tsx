import { AdhkarList } from "@/components/orbit/AdhkarList";
import { Segmented } from "@/components/orbit/primitives";
import { QadaCounter } from "@/components/orbit/QadaCounter";
import { TasbihCounter } from "@/components/orbit/TasbihCounter";
import type { AdhkarSession } from "@/lib/orbit/adhkar";
import { t } from "@/lib/i18n";
import { appToday } from "@/lib/orbit/time";
import { lazy, Suspense } from "react";
import type { ToolKey, ToolsContext } from "@/components/orbit/Tools";

const DuaList = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.DuaList })));
const ToolsHub = lazy(() => import("@/components/orbit/Tools").then((m) => ({ default: m.ToolsHub })));
const NamesList = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.NamesList })));

export type PracticeSection = "tasbih" | "adhkar" | "duas" | "names" | "qada" | "more";

const INTROS: Record<PracticeSection, string> = {
  tasbih: "Tap the circle to count. Your phone vibrates at each milestone.",
  adhkar: "The morning and evening remembrances, with their sources.",
  duas: "Everyday duʿāʾs for waking, eating, travel, hardship and more.",
  names: "The ninety-nine Names of Allah, one for each day.",
  qada: "Keep track of missed prayers you are making up.",
  more: "Zakāt, eclipses, mosques nearby and prayer in flight.",
};

export function PracticeView({
  section,
  onSectionChange,
  adhkarSession,
  tools,
  initialTool,
  simple = false,
  tasbihStart,
}: {
  section: PracticeSection;
  onSectionChange: (section: PracticeSection) => void;
  adhkarSession: AdhkarSession;
  tools?: ToolsContext;
  /** Opens this tool in More straight away. */
  initialTool?: ToolKey | null;
  /** Simple mode hides the tools hub. */
  simple?: boolean;
  /** Changes when Today starts the after-prayer sequence, so it begins from the first step. */
  tasbihStart?: number;
}) {
  return (
    <div className="orbit-fade grid grid-cols-1 gap-4">
      <header className="pt-1">
        <h1 className="text-[1.625rem] leading-tight font-semibold tracking-tight">{t("Worship")}</h1>
        <p className="mt-0.5 text-sm text-o-muted">{t(INTROS[section])}</p>
      </header>

      <Segmented
        value={section}
        onChange={onSectionChange}
        options={[
          { value: "tasbih", label: t("Tasbīḥ") },
          { value: "adhkar", label: t("Adhkār") },
          { value: "duas", label: t("Duʿāʾ") },
          { value: "names", label: t("Names") },
          { value: "qada", label: t("Qaḍāʾ") },
          ...(simple ? [] : [{ value: "more" as const, label: t("More") }]),
        ]}
      />

      {section === "tasbih" ? <TasbihCounter startToken={tasbihStart} /> : null}
      {section === "adhkar" ? <AdhkarList key={adhkarSession} initialSession={adhkarSession} /> : null}
      <Suspense fallback={null}>
        {section === "duas" ? <DuaList /> : null}
        {section === "names" ? <NamesList today={appToday()} /> : null}
        {section === "more" && tools ? <ToolsHub {...tools} initialTool={initialTool} /> : null}
      </Suspense>
      {section === "qada" ? <QadaCounter hijriMethod={tools?.settings.hijriMethod} hijriAdjustment={tools?.settings.hijriAdjustment} /> : null}
    </div>
  );
}
