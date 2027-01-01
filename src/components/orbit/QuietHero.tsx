import { useMemo, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { HorizonScene } from "@/components/orbit/HorizonScene";
import { useNow } from "@/hooks/orbit/useNow";
import { useSize, useSkyAtTop } from "@/hooks/orbit/useScene";
import { t } from "@/lib/i18n";
import { moonPhaseAngle, moonPosition } from "@/lib/orbit/celestial";
import { skyAt } from "@/lib/orbit/horizon";
import { shiftDay, type PrayerCalculator } from "@/lib/orbit/schedule";
import { formatHijri, getDateInTimeZone, getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";

/** Where and when: what every screen's sky needs to know. */
export type Setting = {
  calc: PrayerCalculator;
  timeZone: string;
  latitude: number;
  longitude: number;
  locationLabel: string;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
};

/** "Amsterdam, 14 Rajab 1448 AH", at the top right on a wide screen. After Maghrib the Hijri day is the next one. */
export function PlaceAndDate({ setting, now, className }: { setting: Setting; now: Date; className?: string }) {
  const today = getDateInTimeZone(now, setting.timeZone);
  const day = now.getTime() >= setting.calc(today).maghrib.getTime() ? shiftDay(today, 1) : today;
  return (
    <p className={className}>
      {t(setting.locationLabel)}
      {t(", ")}
      {formatHijri(getHijriParts(day, setting.hijriMethod, setting.hijriAdjustment))}
    </p>
  );
}

/** The top of a screen that isn't about the sky: its title over a low, quiet horizon. */
export function QuietHero({
  look,
  onSkyAtTop,
  setting,
  title,
  back,
  low = false,
  children,
}: {
  look: HorizonLook;
  onSkyAtTop?: (atTop: boolean) => void;
  setting: Setting;
  title: string;
  /** The way back on a phone; a wide screen has the menu. */
  back?: { label: string; onClick: () => void };
  /** A strip of sky, so what is below it fits on the first screen. */
  low?: boolean;
  children?: ReactNode;
}) {
  const [ref, { width, height }] = useSize({ width: 375, height: 220 });
  useSkyAtTop(ref, onSkyAtTop);
  const wide = width >= 1024;
  const now = useNow(30000);
  const { latitude, longitude } = setting;
  const minute = Math.floor(now.getTime() / 60000);
  const moon = useMemo(() => {
    const at = new Date(minute * 60000);
    return { ...moonPosition(at, latitude, longitude), phase: moonPhaseAngle(at) / 360, south: latitude < 0 };
  }, [minute, latitude, longitude]);

  return (
    <section
      ref={ref}
      className={cn("orbit-horizon relative overflow-hidden", look.style === "plain" ? "text-o-text" : "text-white")}
    >
      <HorizonScene
        quiet
        style={look.style}
        tokens={look.tokens}
        dark={look.dark}
        now={now}
        sky={skyAt(now, latitude, longitude)}
        times={setting.calc(getDateInTimeZone(now, setting.timeZone))}
        width={width}
        height={height}
        horizon={height - (wide ? 52 : 34)}
        up={low ? 24 : wide ? 96 : 62}
        down={30}
        scale={wide ? 1.2 : 0.72}
        moon={moon}
      />
      <div className="orbit-page relative">
        <div className={cn("flex min-h-11 items-start justify-between gap-4 text-[0.9375rem]", low && "hidden")}>
          {back ? (
            <button
              type="button"
              onClick={back.onClick}
              className="-ms-2 flex min-h-11 items-center gap-1 rounded-lg pe-3 outline-none focus-visible:ring-2 focus-visible:ring-current active:opacity-70 lg:hidden"
            >
              <ChevronLeft className="h-5 w-5" />
              {back.label}
            </button>
          ) : null}
          <PlaceAndDate setting={setting} now={now} className="ms-auto hidden pt-2 lg:block" />
        </div>
        <h1 className={cn("leading-none font-medium tracking-[-0.03em]", low ? "text-[2.125rem]" : "mt-2 text-[2.5rem] lg:mt-10 lg:text-[4.25rem]")}>
          {title}
        </h1>
        {children}
      </div>
      <div className={low ? "h-[4.5rem]" : "h-[7.25rem] lg:h-[11rem]"} />
    </section>
  );
}
