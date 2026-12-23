import { useState, type ReactNode } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";

import { MoonGlyph } from "@/components/orbit/MoonGlyph";
import { Panel, Segmented } from "@/components/orbit/primitives";
import { formatDaysAway, type UpcomingEvent } from "@/lib/orbit/events";
import { getDayLength, getMoonInsights, getSunnahTimes } from "@/lib/orbit/insights";
import { getNightTimes, shiftDay, type PrayerCalculator } from "@/lib/orbit/schedule";
import { formatClock, formatDay, formatDuration, minuteDiff } from "@/lib/orbit/time";
import { t, tn } from "@/lib/i18n";

type InsightTab = "prayers" | "sun" | "night" | "moon";

type DayInsightsProps = {
  day: Date;
  calc: PrayerCalculator;
  /** Same location and method with the other Asr convention. */
  altAsrCalc: PrayerCalculator;
  madhabLabel: string;
  altMadhabLabel: string;
  timeZone: string;
  hour12: boolean;
  nextEvent?: UpcomingEvent;
};

function InfoRow({
  label,
  hint,
  value,
}: {
  label: ReactNode;
  hint?: ReactNode;
  value: ReactNode;
}) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <div className="text-sm text-o-text">{label}</div>
        {hint ? <div className="mt-0.5 text-xs text-o-faint">{hint}</div> : null}
      </div>
      <div className="shrink-0 text-end text-sm font-medium tabular-nums">{value}</div>
    </div>
  );
}

function Range({ start, end, timeZone, hour12 }: { start: Date; end: Date; timeZone: string; hour12: boolean }) {
  return (
    <>
      {formatClock(start, timeZone, hour12)}
      <span className="text-o-faint"> – </span>
      {formatClock(end, timeZone, hour12)}
    </>
  );
}

export function DayInsights({
  day,
  calc,
  altAsrCalc,
  madhabLabel,
  altMadhabLabel,
  timeZone,
  hour12,
  nextEvent,
}: DayInsightsProps) {
  const [tab, setTab] = useState<InsightTab>("prayers");
  const times = calc(day);
  const sunnah = getSunnahTimes(day, calc);
  const night = getNightTimes(day, calc);
  const nextFajr = calc(shiftDay(day, 1)).fajr;
  const dayLength = getDayLength(day, calc);
  const moon = getMoonInsights(day);
  const clock = (date: Date) => formatClock(date, timeZone, hour12);

  return (
    <Panel className="px-4 pt-4 pb-2">
      <div className="flex items-center justify-between px-1">
        <div className="text-xs font-medium tracking-[0.12em] text-o-faint uppercase">{t("Day insights")}</div>
        <div className="text-xs text-o-faint">
          {formatDay(day, { weekday: "short", day: "numeric", month: "short" })}
        </div>
      </div>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "prayers", label: t("Prayers") },
          { value: "sun", label: t("Sun") },
          { value: "night", label: t("Night") },
          { value: "moon", label: t("Moon") },
        ]}
        className="mt-3"
      />

      <div className="orbit-fade mt-1 divide-y divide-o-line px-1" key={tab}>
        {tab === "prayers" ? (
          <>
            <InfoRow
              label={t("Duha")}
              hint={t("Best around {time}", { time: clock(sunnah.duhaBest) })}
              value={<Range {...sunnah.duha} timeZone={timeZone} hour12={hour12} />}
            />
            <InfoRow
              label={t("Tahajjud")}
              hint={t("Last third of the night")}
              value={<Range {...sunnah.tahajjud} timeZone={timeZone} hour12={hour12} />}
            />
            <InfoRow
              label={t("Asr · {madhab}", { madhab: t(altMadhabLabel) })}
              hint={t("You use {madhab}: {time}", { madhab: t(madhabLabel), time: clock(times.asr) })}
              value={clock(altAsrCalc(day).asr)}
            />
            <div className="py-3">
              <div className="text-sm text-o-text">{t("Avoid voluntary prayer")}</div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {sunnah.forbidden.map((range) => (
                  <div key={range.label} className="rounded-xl bg-o-danger/10 px-2 py-2 text-center">
                    <div className="text-[0.6875rem] font-medium text-o-danger">{range.label}</div>
                    <div className="mt-0.5 text-[0.75rem] font-medium tabular-nums">
                      {clock(range.start)}–{clock(range.end)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : null}

        {tab === "sun" ? (
          <>
            <InfoRow label={t("Sunrise")} value={clock(times.sunrise)} />
            <InfoRow label={t("Solar noon")} hint={t("The sun is at its highest")} value={clock(times.dhuhr)} />
            <InfoRow label={t("Sunset")} value={clock(times.maghrib)} />
            <InfoRow
              label={t("Day length")}
              hint={
                dayLength.change === 0 ? (
                  t("Same as yesterday")
                ) : (
                  <span className="inline-flex items-center gap-1">
                    {dayLength.change > 0 ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {t(dayLength.change > 0 ? "{n} min longer than yesterday" : "{n} min shorter than yesterday", { n: Math.abs(dayLength.change) })}
                  </span>
                )
              }
              value={formatDuration(dayLength.minutes)}
            />
            <InfoRow
              label={t("Fasting length")}
              hint={t("Fajr to Maghrib")}
              value={formatDuration(minuteDiff(times.maghrib, times.fajr))}
            />
          </>
        ) : null}

        {tab === "night" ? (
          <>
            <InfoRow
              label={t("Night length")}
              hint={t("Maghrib to Fajr")}
              value={formatDuration(minuteDiff(nextFajr, times.maghrib))}
            />
            <InfoRow
              label={t("Islamic midnight")}
              hint={t("Preferred end of Isha")}
              value={clock(night.midnight)}
            />
            <InfoRow label={t("Last third begins")} hint={t("Best time for Tahajjud")} value={clock(night.lastThird)} />
            <InfoRow label={t("Next Fajr")} value={clock(nextFajr)} />
          </>
        ) : null}

        {tab === "moon" ? (
          <>
            <div className="flex items-center gap-4 py-3">
              <MoonGlyph phase={moon.phase} />
              <div>
                <div className="text-[0.9375rem] font-semibold">{moon.phaseName}</div>
                <div className="mt-0.5 text-sm text-o-muted">
                  {moon.illumination}{t("% lit ·")}{" "}{tn("{n} day old", "{n} days old", moon.age)}
                </div>
              </div>
            </div>
            <InfoRow
              label={t("Next full moon")}
              hint={formatDay(moon.nextFull, { weekday: "long", day: "numeric", month: "long" })}
              value={formatDaysAway(moon.daysToFull)}
            />
            <InfoRow
              label={t("Next new moon")}
              hint={formatDay(moon.nextNew, { weekday: "long", day: "numeric", month: "long" })}
              value={formatDaysAway(moon.daysToNew)}
            />
            {nextEvent ? (
              <InfoRow
                label={t(nextEvent.name)}
                hint={`${nextEvent.hijri.day} ${nextEvent.hijri.monthName}`}
                value={formatDaysAway(nextEvent.daysAway)}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </Panel>
  );
}
