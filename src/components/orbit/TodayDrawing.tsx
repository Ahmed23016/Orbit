import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { HorizonScene } from "@/components/orbit/HorizonScene";
import type { SkyState } from "@/lib/orbit/horizon";
import type { TodayLayout } from "@/lib/orbit/settings";
import type { PrayerSet } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";

/** The five prayers on the arc of the day, in a picture of 120 by 76. */
const ARC = [8, 34, 60, 86, 112].map((x) => ({ x, y: 14 + ((x - 60) / 52) ** 2 * 42 }));

/** A small drawing of Today: the real sky in a layout, with the words as lines. It says nothing about real times. */
export function TodayDrawing({ layout, look, now, sky, times }: { layout: TodayLayout; look: HorizonLook; now: Date; sky: SkyState; times: PrayerSet }) {
  const path = layout === "horizon";
  const height = path ? 76 : 34;
  const horizon = path ? 56 : 27;
  return (
    <span aria-hidden="true" className="block overflow-hidden rounded-xl bg-o-bg ring-1 ring-o-line">
      <span className={cn("relative block [&_svg]:h-full [&_svg]:w-full", path ? "h-[4.75rem]" : "h-[2.125rem]")}>
        <HorizonScene bare style={look.style} tokens={look.tokens} dark={look.dark} now={now} sky={sky} times={times} width={120} height={height} horizon={horizon} up={path ? 44 : 20} down={8} scale={0.42} />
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
