import { Check } from "lucide-react";

import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { HorizonScene } from "@/components/orbit/HorizonScene";
import { SAMPLE, SAMPLE_NOW } from "@/components/orbit/HorizonPicker";
import { t } from "@/lib/i18n";
import { PICTURE_SKY } from "@/lib/orbit/horizon";
import type { TodayLayout } from "@/lib/orbit/settings";
import { cn } from "@/lib/utils";

const LAYOUTS: Array<{ key: TodayLayout; name: string; about: string }> = [
  { key: "horizon", name: "Horizon", about: "The sun's path, with the five times side by side." },
  { key: "timetable", name: "Timetable", about: "A low sky, with the times in a list." },
];

/** The five prayers on the arc of the day, in a picture of 120 by 76. */
const ARC = [8, 34, 60, 86, 112].map((x) => ({ x, y: 14 + ((x - 60) / 52) ** 2 * 42 }));

/** A small drawing of each screen in the colours of now. It says nothing about real times. */
function Drawing({ layout, look }: { layout: TodayLayout; look: HorizonLook }) {
  const path = layout === "horizon";
  const height = path ? 76 : 34;
  const horizon = path ? 56 : 27;
  return (
    <span aria-hidden="true" className="block overflow-hidden rounded-xl bg-o-bg ring-1 ring-o-line">
      <span className={cn("relative block [&_svg]:h-full [&_svg]:w-full", path ? "h-[4.75rem]" : "h-[2.125rem]")}>
        <HorizonScene bare style={look.style} tokens={look.tokens} dark={look.dark} now={SAMPLE_NOW} sky={PICTURE_SKY} times={SAMPLE} width={120} height={height} horizon={horizon} up={path ? 44 : 20} down={8} scale={0.42} />
        {path ? (
          <svg viewBox="0 0 120 76" preserveAspectRatio="none" className={cn("absolute inset-0", look.style === "plain" ? "text-o-text" : "text-white")}>
            <path d="M8 56 Q60 -28 112 56" fill="none" stroke="currentColor" strokeOpacity="0.75" vectorEffect="non-scaling-stroke" />
          </svg>
        ) : null}
        {path
          ? ARC.map(({ x, y }) => (
              <span
                key={x}
                className={cn("absolute h-[5px] w-[5px] -translate-1/2 rounded-full", look.style === "plain" ? "bg-o-text" : "bg-white")}
                style={{ left: `${(x / 120) * 100}%`, top: `${(y / 76) * 100}%` }}
              />
            ))
          : null}
      </span>
      {path ? (
        <span className="grid h-[3.25rem] grid-cols-5 items-center gap-1 px-2">
          {ARC.map(({ x }, index) => (
            <span key={x} className={cn("grid justify-items-center gap-1 rounded py-1.5", index === 2 && "bg-o-surface-2")}>
              <span className="h-[3px] w-3/5 rounded-full bg-o-faint/60" />
              <span className={cn("h-1 w-4/5 rounded-full", index === 3 ? "bg-o-accent" : "bg-o-muted")} />
            </span>
          ))}
        </span>
      ) : (
        <span className="grid h-[5.875rem] content-evenly px-2.5">
          {ARC.map(({ x }, index) => (
            <span key={x} className={cn("-mx-1 flex items-center justify-between rounded px-1 py-1", index === 2 && "bg-o-surface-2")}>
              <span className={cn("h-1 rounded-full bg-o-muted", ["w-1/4", "w-1/3", "w-1/5", "w-2/5", "w-1/4"][index])} />
              <span className={cn("h-1 w-1/5 rounded-full", index === 3 ? "bg-o-accent" : "bg-o-muted")} />
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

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
              <Drawing layout={key} look={look} />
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
