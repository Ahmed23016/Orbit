import { lazy, Suspense, useMemo } from "react";
import { MapPin } from "lucide-react";

import { CurrentDetail } from "@/components/orbit/CurrentDetail";
import { DayInsights } from "@/components/orbit/DayInsights";
import { DayPrayers } from "@/components/orbit/DayPrayers";
import { DayRow } from "@/components/orbit/DayRow";
import { HorizonHero } from "@/components/orbit/HorizonHero";
import { HorizonToday } from "@/components/orbit/HorizonToday";
import { NowBlock } from "@/components/orbit/NowBlock";
import { Fold } from "@/components/orbit/primitives";
import type { TrackerActions } from "@/components/orbit/PrayersView";
import { TodayDate } from "@/components/orbit/TodayDate";
import { OptionalCards, PrayersColumn, PrayersEntry, WeekCard, type WeekSummary } from "@/components/orbit/TodayInformation";
import { t } from "@/lib/i18n";
import type { Appearance } from "@/lib/orbit/appearance";
import type { Information } from "@/lib/orbit/information";
import { paletteFor, paletteVars } from "@/lib/orbit/palettes";
import { SAMPLE_MOMENT, SAMPLE_PLACE, SAMPLE_TODAY as TODAY, SAMPLE_ZONE as ZONE, sampleCalc as calc, sampleLaterAsr, sampleWeek, type PreviewScene } from "@/lib/orbit/sampleDay";
import { dayKey, FARD_KEYS, getPrayerDay, getPrayerTimeline, shiftDay, type FardKey } from "@/lib/orbit/schedule";
import type { TodayLayout } from "@/lib/orbit/settings";
import { formatClock, formatDay, getHijriParts } from "@/lib/orbit/time";
import { aheadOf, dayRow, nowStatus, timesList } from "@/lib/orbit/todayState";
import { cn } from "@/lib/utils";

const DailyReminderCard = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.DailyReminderCard })));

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

/** What stands below the times, in the places it has on Today. Each part is marked, so the editor can bring it into view. */
function SampleInformation({ information, done, tracked, simple, hour12, day }: { information: Information; done: FardKey[]; tracked: boolean; simple: boolean; hour12: boolean; day: Date }) {
  const { days, marks } = sampleWeek(done);
  const week: WeekSummary | null =
    tracked && information.week
      ? { days, marked: marks.flat().length, getDone: (on) => marks[days.findIndex((other) => dayKey(other) === dayKey(on))] ?? [] }
      : null;
  const above = information.order ? null : week;
  return (
    <div data-sample-information className={cn("orbit-page grid grid-cols-1 gap-4 pt-1 pb-6", !simple && "lg:gap-10")}>
      {tracked ? (
        <div data-module={above ? "week" : undefined}>
          <PrayersEntry week={above} simple={simple} onOpen={nothing} />
          {simple ? null : <PrayersColumn week={above} onOpen={nothing} />}
        </div>
      ) : null}
      <OptionalCards
        information={information}
        simple={simple}
        parts={{
          week: week ? (
            <div data-module="week">
              <WeekCard week={week} />
            </div>
          ) : null,
          reminder: information.reminder ? (
            <div data-module="reminder">
              <Suspense fallback={null}>
                <DailyReminderCard day={TODAY} onOpenNames={nothing} />
              </Suspense>
            </div>
          ) : null,
          insights: information.insights ? (
            <div data-module="insights">
              <DayInsights day={day} calc={calc} altAsrCalc={sampleLaterAsr} madhabLabel="Standard" altMadhabLabel="Hanafi" timeZone={ZONE} hour12={hour12} />
            </div>
          ) : null,
        }}
      />
    </div>
  );
}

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
  information,
}: {
  appearance: Appearance;
  /** The theme that shows in this scene. */
  dark: boolean;
  scene: PreviewScene;
  layout: TodayLayout;
  simple: boolean;
  tracked: boolean;
  hour12: boolean;
  /** With it, what stands below the times shows too, in its place. */
  information?: Information;
}) {
  const tokens = paletteFor(appearance.palette)[dark ? "dark" : "light"];
  const look = useMemo(() => ({ style: appearance.horizon, tokens, dark }), [appearance.horizon, tokens, dark]);
  const { now, done } = SAMPLE_MOMENT[scene];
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
  const sky = { look, now, times: calc(TODAY), day: TODAY, ...SAMPLE_PLACE, header, onOpenSky: nothing };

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
      {information ? <SampleInformation information={information} done={done} tracked={tracked} simple={simple} hour12={hour12} day={day} /> : null}
    </div>
  );
}
