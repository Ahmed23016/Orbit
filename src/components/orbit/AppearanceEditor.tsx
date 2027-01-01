import { useEffect, useRef, useState } from "react";
import { Moon, Sun, X } from "lucide-react";

import { AppearancePreview, type PreviewScene } from "@/components/orbit/AppearancePreview";
import { changeLook, saveProblem } from "@/components/orbit/changeLook";
import { HorizonPicker } from "@/components/orbit/HorizonPicker";
import { PalettePicker } from "@/components/orbit/PalettePicker";
import { Segmented } from "@/components/orbit/primitives";
import { useModal } from "@/hooks/orbit/useModal";
import { t } from "@/lib/i18n";
import { appearanceNames, appearanceOf, changesIn, DEFAULT_APPEARANCE, THEMES, type Appearance } from "@/lib/orbit/appearance";
import type { SaveConfirmed, SaveResult } from "@/lib/orbit/confirmedSave";
import { layoutFor, type AppSettings } from "@/lib/orbit/settings";
import { cn } from "@/lib/utils";

const BUTTON =
  "min-h-12 flex-1 rounded-xl px-4 text-base font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent focus-visible:ring-offset-2 focus-visible:ring-offset-o-bg active:scale-[0.98]";

/**
 * The theme, the colours and the horizon, chosen together under a sample of Today. Until Apply they are only
 * a draft in here: closing it in any other way leaves Orbit as it was.
 */
export function AppearanceEditor({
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
  const [base] = useState(() => appearanceOf(settings));
  const [draft, setDraft] = useState(base);
  const [scene, setScene] = useState<PreviewScene>(dark ? "night" : "day");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<SaveResult | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const open = useRef(true);
  useModal(dialog, close);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const change = (patch: Partial<Appearance>) => {
    if (saving) return;
    setProblem(null);
    setDraft((last) => ({ ...last, ...patch }));
  };
  const changes = changesIn(base, draft);
  const changed = Object.keys(changes).length > 0;
  const isDefault = Object.keys(changesIn(DEFAULT_APPEARANCE, draft)).length === 0;
  const apply = async () => {
    if (saving || !changed) return;
    setSaving(true);
    setProblem(null);
    // Someone who left while it was being saved is told in a message instead.
    const result = await changeLook(onSave, changes, t("Appearance changed"), (what) => {
      if (open.current) setProblem(what);
      return open.current;
    });
    if (!open.current) return;
    setSaving(false);
    if (result === "saved" || result === "unchanged") onClose();
  };

  // With Auto the phone decides, so each moment shows in the theme that goes with it.
  const showsDark = draft.theme === "system" ? scene === "night" : draft.theme === "dark";
  const simple = settings.simpleMode;
  const layout = layoutFor(settings.todayLayout);
  const [theme, palette, horizon] = appearanceNames(draft).map((name) => t(name));

  return (
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="appearance-title" className="orbit-editor fixed inset-0 z-50 bg-o-bg text-o-text">
      <header className="orbit-editor-head flex min-h-14 items-center gap-2 border-b border-o-line">
        <button
          ref={close}
          type="button"
          onClick={onClose}
          aria-label={t("Close without applying")}
          className="-ms-2.5 grid h-11 w-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70"
        >
          <X className="h-5 w-5" />
        </button>
        <h2 id="appearance-title" className="flex-1 text-[1.0625rem] leading-tight font-medium">
          {t("Appearance")}
        </h2>
        <button
          type="button"
          aria-disabled={isDefault || saving}
          onClick={() => !isDefault && change(DEFAULT_APPEARANCE)}
          className={cn(
            "min-h-11 min-w-0 rounded-lg px-1 text-end text-[0.9375rem] leading-tight font-medium outline-none focus-visible:ring-2 focus-visible:ring-o-accent",
            isDefault ? "text-o-muted" : "text-o-accent active:opacity-70",
          )}
        >
          {t("Use defaults")}
        </button>
      </header>

      <section aria-label={t("Sample preview")} className="orbit-editor-sample @container flex min-h-0 min-w-0 flex-col">
        <div className="flex items-center justify-between gap-x-2 px-[1.375rem] py-1.5">
          <p className="min-w-0 flex-1 text-[0.8125rem] leading-snug text-o-muted">
            <span className="font-medium text-o-text">{t("Sample preview")}</span>
            <span className="block">{t("Example times")}</span>
          </p>
          <Segmented
            label={t("Time of day in the sample")}
            mark
            value={scene}
            onChange={setScene}
            options={[
              { value: "day", label: t("Daytime"), icon: Sun },
              { value: "night", label: t("Night"), icon: Moon },
            ]}
            className="w-[7.25rem] shrink-0 @min-[21rem]:w-44"
          />
        </div>
        <p className="sr-only">
          {t("A sample of {screen}: {look}.", {
            screen: simple ? t("Simple mode") : layout === "timetable" ? t("Timetable") : t("Horizon"),
            look: [palette, horizon, t(showsDark ? "Dark" : "Light")].join(t(", ")),
          })}
        </p>
        <div tabIndex={0} role="group" aria-label={t("Sample, scrolls")} className="orbit-editor-stage min-h-0 flex-1 overflow-y-auto overscroll-contain border-y border-o-line outline-none focus-visible:ring-2 focus-visible:ring-o-accent focus-visible:ring-inset">
          <AppearancePreview
            appearance={draft}
            dark={showsDark}
            scene={scene}
            layout={layout}
            simple={simple}
            tracked={settings.showTracker}
            hour12={settings.timeFormat === "12h"}
          />
        </div>
      </section>

      <div className="orbit-editor-choices orbit-flat min-h-0 min-w-0 overflow-y-auto overscroll-contain" inert={saving}>
        <div className="px-[1.375rem] py-1">
          <div className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <span className="text-base">{t("Theme")}</span>
              <Segmented
                label={t("Theme")}
                mark
                value={draft.theme}
                onChange={(next) => change({ theme: next })}
                options={THEMES.map(({ key, name }) => ({ value: key, label: name }))}
                className="w-64"
              />
            </div>
            {draft.theme === "system" ? <p className="mt-1.5 text-[0.8125rem] leading-snug text-o-muted">{t("Auto follows your device: light or dark.")}</p> : null}
          </div>
          <div className="[&>*]:px-0">
            <PalettePicker dark={showsDark} value={draft.palette} onChange={(next) => change({ palette: next })} />
            <HorizonPicker value={draft.horizon} palette={draft.palette} dark={showsDark} onChange={(next) => change({ horizon: next })} />
          </div>
        </div>
      </div>

      <footer className="orbit-editor-foot border-t border-o-line">
        <p role="alert" className={cn("text-[0.9375rem] leading-snug text-o-danger", problem && "pb-3")}>
          {problem ? `${saveProblem(problem)} ${t("Your choice is still here.")}` : null}
        </p>
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className={cn(BUTTON, "bg-o-surface-2 text-o-text")}>
            {t("Cancel")}
          </button>
          <button
            type="button"
            aria-disabled={!changed || saving}
            onClick={() => void apply()}
            className={cn(BUTTON, changed ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-muted")}
          >
            {saving ? t("Saving…") : problem ? t("Try again") : t("Apply")}
            <span className="sr-only">{changed ? `${t(", ")}${[theme, palette, horizon].join(t(", "))}` : `${t(", ")}${t("nothing changed yet")}`}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
