import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

import { AppearancePreview } from "@/components/orbit/AppearancePreview";
import { LookEditor } from "@/components/orbit/LookEditor";
import { Switch } from "@/components/orbit/primitives";
import { t } from "@/lib/i18n";
import { appearanceOf } from "@/lib/orbit/appearance";
import type { SaveConfirmed } from "@/lib/orbit/confirmedSave";
import { defaultInformation, informationChanges, informationOf, MODULE_TEXT, moveModule, orderOf, shownModules } from "@/lib/orbit/information";
import type { PreviewScene } from "@/lib/orbit/sampleDay";
import { layoutFor, type AppSettings, type TodayModule } from "@/lib/orbit/settings";
import { cn } from "@/lib/utils";

const MOVE = "grid h-11 w-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-o-accent";

/** What optional information Today shows and in which order, chosen under a sample of the Today someone has. */
export function InformationEditor({
  settings,
  dark,
  onSave,
  onClose,
}: {
  settings: AppSettings;
  /** The theme showing now. */
  dark: boolean;
  onSave: SaveConfirmed;
  onClose: () => void;
}) {
  const [base] = useState(() => informationOf(settings.todayCards));
  const [draft, setDraft] = useState(base);
  const [scene, setScene] = useState<PreviewScene>(dark ? "night" : "day");
  const [said, setSaid] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  /** What was changed last: the sample goes there, and after a move so does the focus, which a moved row loses. */
  const last = useRef<{ module: TodayModule; moved?: "up" | "down" } | null>(null);

  const tracked = settings.showTracker;
  const simple = settings.simpleMode;
  const layout = layoutFor(settings.todayLayout);
  const order = orderOf(draft);
  const defaults = defaultInformation(settings);
  const names = shownModules(draft, tracked).map((module) => t(MODULE_TEXT[module].name));
  const shown = names.length > 0 ? names.join(t(", ")) : t("Nothing extra");
  const changes = informationChanges(base, draft);

  useLayoutEffect(() => {
    const moved = last.current?.moved;
    if (moved) list.current?.querySelector<HTMLElement>(`[data-row="${last.current?.module}"] [data-move="${moved}"]`)?.focus({ preventScroll: true });
  }, [draft]);
  useEffect(() => {
    const view = stage.current;
    if (!view) return;
    const at = (selector: string) => [...view.querySelectorAll<HTMLElement>(selector)].find((element) => element.offsetHeight > 0);
    const target = (last.current && at(`[data-module="${last.current.module}"]`)) ?? at("[data-sample-information]");
    // Only the sample scrolls, never the screen around it.
    if (target) view.scrollTop += target.getBoundingClientRect().top - view.getBoundingClientRect().top - 12;
  }, [draft]);

  const move = (module: TodayModule, by: -1 | 1) => {
    const name = t(MODULE_TEXT[module].name);
    const next = moveModule(draft, module, by);
    if (next === draft) {
      setSaid(by < 0 ? t("{name} is already first.", { name }) : t("{name} is already last.", { name }));
      return;
    }
    last.current = { module, moved: by < 0 ? "up" : "down" };
    setDraft(next);
    setSaid(t("{name}, now {n} of {total}.", { name, n: orderOf(next).indexOf(module) + 1, total: order.length }));
  };

  return (
    <LookEditor
      className="orbit-editor-list"
      title={t("Information on Today")}
      changes={Object.keys(changes).length > 0 ? { todayCards: changes } : {}}
      summary={shown}
      said={t("Information on Today changed")}
      isDefault={Object.keys(informationChanges(defaults, draft)).length === 0}
      onDefaults={() => {
        last.current = null;
        setDraft(defaults);
        setSaid(t("Back to the defaults. Not applied yet."));
      }}
      onSave={onSave}
      onClose={onClose}
      sampleNote={t("Example times and records")}
      sampleText={t("A sample of {screen}: {look}.", {
        screen: simple ? t("Simple mode") : layout === "timetable" ? t("Timetable") : t("Horizon"),
        look: shown,
      })}
      sample={
        <AppearancePreview
          appearance={appearanceOf(settings)}
          dark={settings.theme === "system" ? scene === "night" : dark}
          scene={scene}
          layout={layout}
          simple={simple}
          tracked={tracked}
          hour12={settings.timeFormat === "12h"}
          information={draft}
        />
      }
      stage={stage}
      scene={scene}
      onScene={setScene}
    >
      <ul ref={list} className="divide-y divide-o-line">
        {order.map((module, index) => {
          const { name, about } = MODULE_TEXT[module];
          const on = draft[module];
          const where = t("{n} of {total}", { n: index + 1, total: order.length });
          return (
            <li key={module} data-row={module} className="py-3">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-base leading-snug">{t(name)}</div>
                  <div className="mt-0.5 text-[0.8125rem] leading-snug text-o-muted">
                    {module === "week" && !tracked ? t("Shows once the prayer tracker is on.") : t(about)}
                  </div>
                </div>
                <Switch
                  label={t("Show {name}", { name: t(name) })}
                  checked={on}
                  onChange={(next) => {
                    last.current = { module };
                    setSaid("");
                    setDraft((now) => ({ ...now, [module]: next }));
                  }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-[0.8125rem] text-o-muted tabular-nums">
                  {where}
                  {on ? null : `${t(", ")}${t("hidden")}`}
                </span>
                <span className="-me-2 flex">
                  {([-1, 1] as const).map((by) => {
                    const end = by < 0 ? index === 0 : index === order.length - 1;
                    const Icon = by < 0 ? ArrowUp : ArrowDown;
                    return (
                      <button
                        key={by}
                        type="button"
                        data-move={by < 0 ? "up" : "down"}
                        aria-disabled={end}
                        aria-label={by < 0 ? t("Move {name} up", { name: t(name) }) : t("Move {name} down", { name: t(name) })}
                        onClick={() => move(module, by)}
                        className={cn(MOVE, end ? "text-o-muted opacity-40" : "text-o-accent active:bg-o-surface-2")}
                      >
                        <Icon className="h-5 w-5" />
                      </button>
                    );
                  })}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-o-line py-3 text-[0.8125rem] leading-snug text-o-muted">
        {draft.order
          ? t("In your own order, together below the notices.")
          : t("In Orbit's own order, each in its usual place.")}
        {` ${t("Your prayer times, what you recorded and notices always stay.")}`}
        {simple ? ` ${t("Simple mode is on, so the sample shows that. The same choice counts when you turn it off.")}` : null}
      </p>
      <p role="status" className="sr-only">
        {said}
      </p>
    </LookEditor>
  );
}
