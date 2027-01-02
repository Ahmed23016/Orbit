import { Check } from "lucide-react";

import { TodayDrawing } from "@/components/orbit/TodayDrawing";
import { t } from "@/lib/i18n";
import { appearanceNames, COMBINATIONS, type Appearance } from "@/lib/orbit/appearance";
import { skyAt } from "@/lib/orbit/horizon";
import { paletteFor, paletteVars } from "@/lib/orbit/palettes";
import { SAMPLE_MOMENT, SAMPLE_PLACE, SAMPLE_TODAY, sampleCalc, type PreviewScene } from "@/lib/orbit/sampleDay";
import type { TodayLayout } from "@/lib/orbit/settings";
import { cn } from "@/lib/utils";

/** Colours with a horizon that suits them, each drawn with the sky and the moment of the sample. Nothing else changes. */
export function CombinationPicker({
  value,
  dark,
  scene,
  layout,
  onChange,
}: {
  value: Appearance;
  dark: boolean;
  scene: PreviewScene;
  layout: TodayLayout;
  onChange: (patch: Pick<Appearance, "palette" | "horizon">) => void;
}) {
  const { now } = SAMPLE_MOMENT[scene];
  const sky = skyAt(now, SAMPLE_PLACE.latitude, SAMPLE_PLACE.longitude);
  const times = sampleCalc(SAMPLE_TODAY);
  return (
    <div className="@container py-4">
      <div className="text-base">{t("Combinations")}</div>
      <div className="mt-0.5 text-[0.8125rem] leading-snug text-o-muted">{t("Each sets the colours and the horizon, and nothing else. You can still change both below.")}</div>
      <div role="radiogroup" aria-label={t("Combinations")} className="mt-3 grid grid-cols-2 gap-3 @min-[34rem]:grid-cols-4">
        {COMBINATIONS.map(({ palette, horizon }) => {
          const active = value.palette === palette && value.horizon === horizon;
          const tokens = paletteFor(palette)[dark ? "dark" : "light"];
          const [, colours, view] = appearanceNames({ ...value, palette, horizon });
          return (
            <button
              key={`${palette}-${horizon}`}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange({ palette, horizon })}
              className={cn(
                "min-w-0 rounded-2xl border p-1.5 text-start outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-[0.98]",
                active ? "border-o-accent bg-o-accent-soft" : "border-o-line",
              )}
            >
              <span className="relative block" style={{ ...paletteVars(tokens), colorScheme: dark ? "dark" : "light" }}>
                <TodayDrawing layout={layout} look={{ style: horizon, tokens, dark }} now={now} sky={sky} times={times} />
                {active ? (
                  <span className="absolute end-1.5 -bottom-2.5 grid h-6 w-6 place-items-center rounded-full bg-o-accent text-o-on-accent">
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                ) : null}
              </span>
              <span className="mt-2.5 block px-0.5 text-[0.9375rem] leading-snug font-medium">{t(colours)}</span>
              <span className="block px-0.5 pb-0.5 text-[0.8125rem] leading-snug text-o-muted">{t(view)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
