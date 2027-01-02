import { Check } from "lucide-react";

import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { SAMPLE, SAMPLE_NOW } from "@/components/orbit/HorizonPicker";
import { TodayDrawing } from "@/components/orbit/TodayDrawing";
import { t } from "@/lib/i18n";
import { PICTURE_SKY } from "@/lib/orbit/horizon";
import type { TodayLayout } from "@/lib/orbit/settings";
import { cn } from "@/lib/utils";

const LAYOUTS: Array<{ key: TodayLayout; name: string; about: string }> = [
  { key: "horizon", name: "Horizon", about: "The sun's path, with the five times side by side." },
  { key: "timetable", name: "Timetable", about: "A low sky, with the times in a list." },
];

/** Settings → Appearance: how the full app shows the times on Today. */
export function LayoutPicker({ value, look, onChange }: { value: TodayLayout; look: HorizonLook; onChange: (layout: TodayLayout) => void }) {
  return (
    <div role="radiogroup" aria-label={t("Today layout")} className="grid max-w-lg grid-cols-2 gap-3 px-4 py-4">
      {LAYOUTS.map(({ key, name, about }) => {
        const active = key === value;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(key)}
            className={cn(
              "flex min-w-0 flex-col rounded-2xl border p-2 text-start outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-[0.98]",
              active ? "border-o-accent bg-o-accent-soft" : "border-o-line",
            )}
          >
            <span className="relative block w-full">
              <TodayDrawing layout={key} look={look} now={SAMPLE_NOW} sky={PICTURE_SKY} times={SAMPLE} />
              {active ? (
                <span className="absolute end-1.5 -bottom-2.5 grid h-6 w-6 place-items-center rounded-full bg-o-accent text-o-on-accent">
                  <Check className="h-4 w-4" strokeWidth={3} />
                </span>
              ) : null}
            </span>
            <span className="mt-2.5 block px-0.5 text-base font-medium">{t(name)}</span>
            <span className="mt-0.5 block px-0.5 pb-1 text-[0.8125rem] leading-snug text-o-muted">{t(about)}</span>
          </button>
        );
      })}
    </div>
  );
}
