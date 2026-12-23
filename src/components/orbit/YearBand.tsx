import { useId, useMemo } from "react";

import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { isRtl, t } from "@/lib/i18n";
import { formatDay } from "@/lib/orbit/time";
import { dayOfYear, daysInYear, getYearLight, type YearLight } from "@/lib/orbit/yearLight";
import { cn } from "@/lib/utils";

/** The night around the band; also the status bar's colour on the Calendar. */
export const YEAR_NIGHT = "#0f1a2c";

/** The year as a band of daylight: wide in summer, narrow in winter. Tap a month to open it. */
export function YearBand({
  look,
  year,
  month,
  selected,
  latitude,
  width,
  height,
  wide,
  onMonth,
}: {
  look: HorizonLook;
  year: number;
  /** The month in view, 0–11. */
  month: number;
  selected: Date;
  latitude: number;
  width: number;
  height: number;
  wide: boolean;
  onMonth: (month: number) => void;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const plain = look.style === "plain";
  const rtl = isRtl();
  const light = useMemo(() => getYearLight(year, latitude), [year, latitude]);
  const total = daysInYear(year);
  const middle = height / 2;
  const x = (day: number) => (rtl ? 1 - day / total : day / total) * width;
  const reach = (hours: number) => (hours / 12) * (height / 2);
  const outline = (part: "sun" | "twilight", days: YearLight) => {
    const top = days.map((entry) => `${x(entry.day).toFixed(1)} ${(middle - reach(entry[part])).toFixed(1)}`);
    const bottom = [...days]
      .reverse()
      .map((entry) => `${x(entry.day).toFixed(1)} ${(middle + reach(entry[part])).toFixed(1)}`);
    return `M${[...top, ...bottom].join("L")}Z`;
  };
  // The warm edge belongs to the longest days; short winter days stay blue.
  const longest = reach(Math.max(...light.map((entry) => entry.sun)));
  const at = x(dayOfYear(selected) + 0.5);
  const day = plain ? look.tokens.accent : "#41708a";

  return (
    <div className="relative" style={{ height: height + 40 }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="absolute top-0 left-0 block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={`${id}day`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1={middle - longest}
            y2={middle + longest}
          >
            <stop offset="0" stopColor={plain ? day : "#d3ab80"} />
            <stop offset="0.3" stopColor={day} />
            <stop offset="0.7" stopColor={day} />
            <stop offset="1" stopColor={plain ? day : "#d3ab80"} />
          </linearGradient>
          {/* Where the sky never gets fully dark, twilight fills the whole height; it fades out instead of being cut off. */}
          <linearGradient
            id={`${id}dusk`}
            x1="0"
            x2="0"
            y1="0"
            y2="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform={`scale(1 ${height})`}
          >
            {[0, 0.22, 0.78, 1].map((at) => (
              <stop
                key={at}
                offset={at}
                stopColor={plain ? day : "#2b3d5c"}
                stopOpacity={at === 0 || at === 1 ? 0 : plain ? 0.12 : 0.65}
              />
            ))}
          </linearGradient>
        </defs>
        <path d={outline("twilight", light)} fill={`url(#${id}dusk)`} />
        <path d={outline("sun", light)} fill={`url(#${id}day)`} opacity={plain ? 0.28 : 1} />
        <line x1={at} x2={at} y1="0" y2={height} stroke={plain ? look.tokens.text : "#fff"} strokeWidth="1.5" />
        <circle cx={at} cy={middle} r="5" fill={plain ? look.tokens.text : "#fff"} />
      </svg>
      <div className="absolute inset-0 grid grid-cols-12" role="group" aria-label={t("Months")}>
        {Array.from({ length: 12 }, (_, index) => {
          const first = new Date(year, index, 1, 12);
          return (
            <button
              key={index}
              type="button"
              aria-label={formatDay(first, { month: "long", year: "numeric" })}
              aria-current={index === month ? "true" : undefined}
              onClick={() => onMonth(index)}
              className={cn(
                "flex items-end justify-center pb-3 text-[0.8125rem] outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-inset lg:text-[0.9375rem]",
                index === month ? "font-semibold" : "opacity-75 hover:opacity-100",
              )}
            >
              {formatDay(first, { month: wide ? "short" : "narrow" })}
            </button>
          );
        })}
      </div>
    </div>
  );
}
