import { Check } from "lucide-react";

import { HorizonScene } from "@/components/orbit/HorizonScene";
import { t } from "@/lib/i18n";
import { HORIZONS, PICTURE_SKY, type HorizonKey } from "@/lib/orbit/horizon";
import { paletteFor, type PaletteKey } from "@/lib/orbit/palettes";
import type { PrayerSet } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";

// An evening in fixed times: every picture shows the same light, so only the style differs.
const at = (hour: number, minute = 0) => new Date(2026, 2, 20, hour, minute);
// eslint-disable-next-line react-refresh/only-export-components
export const SAMPLE: PrayerSet = {
  fajr: at(5),
  sunrise: at(6, 30),
  dhuhr: at(12, 40),
  asr: at(16),
  maghrib: at(18, 45),
  isha: at(20, 15),
} as PrayerSet;
// eslint-disable-next-line react-refresh/only-export-components
export const SAMPLE_NOW = at(17, 35);

/** Settings → Appearance: small pictures of each horizon for the top of Today. */
export function HorizonPicker({
  value,
  palette,
  dark,
  onChange,
}: {
  value: HorizonKey;
  palette: PaletteKey;
  dark: boolean;
  onChange: (horizon: HorizonKey) => void;
}) {
  const tokens = paletteFor(palette)[dark ? "dark" : "light"];
  return (
    <div className="@container px-4 py-4">
      <div className="text-base">{t("Horizon")}</div>
      <div className="mt-0.5 text-[0.8125rem] text-o-muted">{t("The view at the top of the screen.")}</div>
      <div className="mt-3 grid grid-cols-3 gap-x-2 gap-y-3 @min-[22rem]:grid-cols-5" role="radiogroup" aria-label={t("Horizon")}>
        {HORIZONS.map(({ key, name }) => {
          const active = key === value;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(key)}
              className="min-w-0 rounded-2xl text-center outline-none transition active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-o-accent"
            >
              <span
                className={cn(
                  "relative mx-auto block h-[4.75rem] w-full max-w-[7.5rem] lg:h-[5.75rem] lg:max-w-none overflow-hidden rounded-xl [&_svg]:h-full [&_svg]:w-full",
                  active ? "ring-2 ring-o-accent ring-offset-2 ring-offset-o-bg" : "ring-1 ring-o-line",
                )}
              >
                <HorizonScene
                  bare
                  style={key}
                  tokens={tokens}
                  dark={dark}
                  now={SAMPLE_NOW}
                  sky={PICTURE_SKY}
                  times={SAMPLE}
                  width={120}
                  height={76}
                  horizon={52}
                  up={44}
                  down={12}
                  scale={0.42}
                />
                {active ? (
                  <span className="absolute end-1.5 bottom-1.5 grid h-5 w-5 place-items-center rounded-full bg-o-accent text-o-on-accent">
                    <Check className="!h-3.5 !w-3.5" strokeWidth={3} />
                  </span>
                ) : null}
              </span>
              <span
                className={cn("mt-1.5 block text-[0.8125rem] leading-snug font-medium", active ? "text-o-text" : "text-o-muted")}
              >
                {t(name)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
