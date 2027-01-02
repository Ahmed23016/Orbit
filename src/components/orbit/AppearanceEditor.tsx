import { useState } from "react";

import { AppearancePreview } from "@/components/orbit/AppearancePreview";
import { CombinationPicker } from "@/components/orbit/CombinationPicker";
import { HorizonPicker } from "@/components/orbit/HorizonPicker";
import { LookEditor } from "@/components/orbit/LookEditor";
import { PalettePicker } from "@/components/orbit/PalettePicker";
import { Segmented } from "@/components/orbit/primitives";
import { t } from "@/lib/i18n";
import { appearanceNames, appearanceOf, changesIn, DEFAULT_APPEARANCE, THEMES, type Appearance } from "@/lib/orbit/appearance";
import type { SaveConfirmed } from "@/lib/orbit/confirmedSave";
import type { PreviewScene } from "@/lib/orbit/sampleDay";
import { layoutFor, type AppSettings } from "@/lib/orbit/settings";

/** The theme, the colours and the horizon, chosen together under a sample of Today. */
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
  const change = (patch: Partial<Appearance>) => setDraft((last) => ({ ...last, ...patch }));

  // With Auto the phone decides, so each moment shows in the theme that goes with it.
  const showsDark = draft.theme === "system" ? scene === "night" : draft.theme === "dark";
  const simple = settings.simpleMode;
  const layout = layoutFor(settings.todayLayout);
  const names = appearanceNames(draft).map((name) => t(name));
  const [, palette, horizon] = names;

  return (
    <LookEditor
      title={t("Appearance")}
      changes={changesIn(base, draft)}
      summary={names.join(t(", "))}
      said={t("Appearance changed")}
      isDefault={Object.keys(changesIn(DEFAULT_APPEARANCE, draft)).length === 0}
      onDefaults={() => change(DEFAULT_APPEARANCE)}
      onSave={onSave}
      onClose={onClose}
      sampleNote={t("Example times")}
      sampleText={t("A sample of {screen}: {look}.", {
        screen: simple ? t("Simple mode") : layout === "timetable" ? t("Timetable") : t("Horizon"),
        look: [palette, horizon, t(showsDark ? "Dark" : "Light")].join(t(", ")),
      })}
      sample={
        <AppearancePreview
          appearance={draft}
          dark={showsDark}
          scene={scene}
          layout={layout}
          simple={simple}
          tracked={settings.showTracker}
          hour12={settings.timeFormat === "12h"}
        />
      }
      scene={scene}
      onScene={setScene}
    >
      <CombinationPicker value={draft} dark={showsDark} scene={scene} layout={simple ? "timetable" : layout} onChange={change} />
      <div className="border-t border-o-line py-3">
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
    </LookEditor>
  );
}
