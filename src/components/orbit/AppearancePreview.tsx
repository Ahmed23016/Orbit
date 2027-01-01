import { useMemo } from "react";
import { MapPin } from "lucide-react";

import { CurrentDetail } from "@/components/orbit/CurrentDetail";
import { DayPrayers } from "@/components/orbit/DayPrayers";
import { DayRow } from "@/components/orbit/DayRow";
import { HorizonHero } from "@/components/orbit/HorizonHero";
import { HorizonToday } from "@/components/orbit/HorizonToday";
import { NowBlock } from "@/components/orbit/NowBlock";
import { Fold } from "@/components/orbit/primitives";
import type { TrackerActions } from "@/components/orbit/PrayersView";
import { TodayDate } from "@/components/orbit/TodayDate";
import { t } from "@/lib/i18n";
import type { Appearance } from "@/lib/orbit/appearance";
import { paletteFor, paletteVars } from "@/lib/orbit/palettes";
import { FARD_KEYS, getPrayerDay, getPrayerTimeline, shiftDay, type FardKey } from "@/lib/orbit/schedule";
import type { TodayLayout } from "@/lib/orbit/settings";
import { formatClock, formatDay, getHijriParts } from "@/lib/orbit/time";
import { aheadOf, dayRow, nowStatus, timesList } from "@/lib/orbit/todayState";
import type { PrayerSet } from "@/lib/orbit/types";

export type PreviewScene = "day" | "night";

// An ordinary Tuesday at no place in particular, with the times of late September. Nothing of the person's own is in it.
const ZONE = "UTC";
const TODAY = new Date(2026, 8, 29, 12);
const at = (day: Date, hour: number, minute: number) => new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute));
const calc = (day: Date) =>
  ({
    fajr: at(day, 5, 40),
    sunrise: at(day, 7, 15),
    dhuhr: at(day, 13, 25),
    asr: at(day, 16, 35),
    maghrib: at(day, 19, 20),
    isha: at(day, 20, 50),
  }) as PrayerSet;
const MOMENT: Record<PreviewScene, { now: Date; done: FardKey[] }> = {
  day: { now: at(TODAY, 13, 50), done: ["fajr"] },
  night: { now: at(TODAY, 21, 10), done: ["fajr", "dhuhr", "asr", "maghrib"] },
};

const nothing = () => {};
const sampleTracker = (enabled: boolean, done: FardKey[]): TrackerActions & { enabled: boolean } => ({
  enabled,
  getDone: () => (enabled ? done : []),
  toggle: nothing,
  mark: nothing,
  unmark: nothing,
  notPrayed: nothing,
  saidNo: () => false,
  getQuality: () => "ontime",
  setQuality: nothing,
  getSunnah: () => [],
  toggleSunnah: nothing,
  getPaused: () => [],
  first: null,
  pauses: [],
  savePauses: nothing,
  resume: nothing,
  combining: false,
});

/**
 * Today with sample times in a chosen look. It is drawn with the parts and the rules of the real screen,
 * but nothing in it can be reached or runs: no records, storage, timers or place. Its colours stay inside it.
 */
export function AppearancePreview({
  appearance,
  dark,
  scene,
  layout,
  simple,
  tracked,
  hour12,
}: {
  appearance: Appearance;
  /** The theme that shows in this scene. */
  dark: boolean;
  scene: PreviewScene;
  layout: TodayLayout;
  simple: boolean;
  tracked: boolean;
  hour12: boolean;
}) {
  const tokens = paletteFor(appearance.palette)[dark ? "dark" : "light"];
  const look = useMemo(() => ({ style: appearance.horizon, tokens, dark }), [appearance.horizon, tokens, dark]);
  const { now, done } = MOMENT[scene];
  const tracker = sampleTracker(tracked, done);
  const clock = (time: Date) => formatClock(time, ZONE, hour12);
  const { current, next, day, rolledOver } = getPrayerTimeline(now, TODAY, calc);
  const prayerDay = getPrayerDay(now, TODAY, calc);
  const status = nowStatus({ now, prayerDay, current, next, calc, clock });
  const ahead = aheadOf({ next, nextDay: day, fast: null, beforeFajr: false, clock });
  const row = dayRow({ now, prayerDay, calc, current, next, done: tracker.getDone(prayerDay), paused: [] });
  const list = timesList({ stays: true, now, today: TODAY, calc });
  const timetable = !simple && layout === "timetable";
  const afterMaghrib = now >= calc(TODAY).maghrib;
  const header = (
    <div data-sample-extra className="flex min-h-11 items-start justify-between gap-2 lg:justify-end lg:gap-6">
      <p className="flex min-h-10 max-w-[62%] shrink-0 items-center gap-1.5 text-[0.9375rem]">
        <MapPin className="h-3.5 w-3.5 shrink-0" />
        <span>{t("Example place")}</span>
      </p>
      <TodayDate hijri={getHijriParts(afterMaghrib ? shiftDay(TODAY, 1) : TODAY, "ummalqura", 0)} day={TODAY} afterMaghrib={afterMaghrib} />
    </div>
  );
  const detail = <CurrentDetail status={status} done={false} paused={false} tracked={tracked} onPress={nothing} />;
  const now_ = { status, prayerDay, tracker, urgent: false, afterPrayer: null, onStartTasbih: nothing };
  const sky = { look, now, times: calc(TODAY), day: TODAY, latitude: 50, longitude: 0, header, onOpenSky: nothing };

  return (
    <div inert aria-hidden="true" data-preview={simple ? "simple" : layout} style={{ ...paletteVars(tokens), colorScheme: dark ? "dark" : "light" }} className="bg-o-bg text-o-text select-none">
      {simple || timetable ? (
        <>
          <HorizonHero {...sky} still next={next} nextDay={day} rolledOver={rolledOver} timeZone={ZONE} hour12={hour12} ahead={timetable ? ahead : undefined} />
          <div className="orbit-page pt-3 pb-4 lg:pt-6">
            <DayPrayers
              times={list.times}
              day={list.day}
              timeZone={ZONE}
              hour12={hour12}
              next={list.next}
              now={list.now}
              under={{ key: current.key, content: timetable ? <NowBlock {...now_} detail={detail} /> : detail, button: tracked }}
              prayed={tracked ? { done, onToggle: nothing } : undefined}
            />
            {timetable && list.upcoming ? (
              <div className="mt-2 border-t border-o-line">
                <Fold title={`${t("Tomorrow")}${t(", ")}${formatDay(list.upcoming.day, { weekday: "long", day: "numeric", month: "long" })}`} open={false} onToggle={nothing}>
                  {null}
                </Fold>
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <HorizonToday
          {...sky}
          sample
          clock={clock}
          ahead={ahead}
          tomorrow={rolledOver}
          aside=""
          marks={tracked ? Object.fromEntries(FARD_KEYS.map((key, index) => [key, row[index].state])) : undefined}
          pointLabel={() => ""}
          onPoint={nothing}
          onNotice={nothing}
          onLineFits={nothing}
          quiet={false}
          line={null}
          current={<NowBlock {...now_} />}
          row={<DayRow cells={row} day={prayerDay} clock={clock} label={formatDay(prayerDay, { weekday: "long" })} onToggle={tracked ? nothing : undefined} onDetails={nothing} />}
          foot={
            <p className="flex min-h-11 items-center text-[0.9375rem] text-o-muted tabular-nums">
              {t("Sunrise")} {clock(calc(day).sunrise)}
              {rolledOver ? t(" · tomorrow") : ""}
            </p>
          }
        />
      )}
    </div>
  );
}
