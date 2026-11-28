import { useMemo } from "react";
import { BookOpen, Check, ChevronRight, Moon, MoonStar, PartyPopper, Sparkles, UtensilsCrossed } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Panel } from "@/components/orbit/primitives";
import { useStoredState, vibrate } from "@/hooks/orbit/useStoredState";
import { getIslamicEvents, isRamadan, isWhiteDay } from "@/lib/orbit/events";
import { dayKey, isSameDay, shiftDay, type PrayerCalculator } from "@/lib/orbit/schedule";
import { getFastState, isOddLastTenNight } from "@/lib/orbit/ramadan";
import type { RamadanSettings } from "@/lib/orbit/settings";
import { getCrescentWatch } from "@/lib/orbit/sighting";
import { formatClock, formatCountdown, getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";

type DayBannersProps = {
  now: Date;
  today: Date;
  calc: PrayerCalculator;
  timeZone: string;
  hour12: boolean;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  latitude: number;
  longitude: number;
  ramadan: RamadanSettings;
  onOpenSky: () => void;
};

type Banner = { key: string; icon: LucideIcon; title: string; body: string; strong?: boolean };

type FastStore = { kept: string[] };

function RamadanCard({
  now,
  today,
  calc,
  timeZone,
  hour12,
  hijriMethod,
  hijriAdjustment,
  ramadan,
  ramadanDay,
}: Pick<DayBannersProps, "now" | "today" | "calc" | "timeZone" | "hour12" | "hijriMethod" | "hijriAdjustment"> & {
  ramadan: RamadanSettings;
  ramadanDay: number | null;
}) {
  const [fasts, setFasts] = useStoredState<FastStore>("orbit:fasts", { kept: [] });
  const state = getFastState(now, today, calc, ramadan.imsakMinutes, ramadanDay === null);
  if (!state) return null;

  const nowMs = now.getTime();
  const todayTimes = calc(today);
  const fastHijri = getHijriParts(state.fastDay, hijriMethod, hijriAdjustment);
  const complete = !isRamadan(fastHijri);
  const hijri = getHijriParts(today, hijriMethod, hijriAdjustment);
  const afterIftar = ramadanDay !== null && nowMs >= todayTimes.maghrib.getTime();
  const sinceIftar = nowMs - todayTimes.maghrib.getTime();

  // The fast that can be marked: today's, from Fajr until midnight.
  const markDay = ramadanDay !== null && (state.fasting || afterIftar) ? today : null;
  const markKey = markDay ? dayKey(markDay) : null;
  const ramadanYear = complete ? hijri.year : fastHijri.year;
  const keptThisYear = fasts.kept.filter((key) => key.startsWith(`${ramadanYear}:`)).length;
  const marked = markKey ? fasts.kept.includes(`${ramadanYear}:${markKey}`) : false;
  const toggleFast = () => {
    if (!markKey) return;
    const entry = `${ramadanYear}:${markKey}`;
    vibrate(marked ? 8 : [12, 40, 18]);
    setFasts({
      kept: marked ? fasts.kept.filter((key) => key !== entry) : [...fasts.kept, entry].slice(-400),
    });
  };

  const oddNight = ramadanDay !== null && isOddLastTenNight(ramadanDay);
  const title = ramadanDay === null ? "Ramadan starts tomorrow" : `Ramadan ${hijri.year} · day ${ramadanDay}`;
  const useImsak = ramadan.imsakMinutes > 0;
  const target = state.fasting
    ? state.iftar
    : useImsak && nowMs < state.imsak.getTime()
      ? state.imsak
      : state.suhoorEnds;
  const headline = state.fasting ? "Iftar" : target === state.imsak ? "Imsak" : "Suhoor ends";
  const fastLength = `${Math.floor(state.lengthMinutes / 60)}h ${state.lengthMinutes % 60}m fast`;
  const showDua = afterIftar && sinceIftar < 3600000;

  return (
    <Panel className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-5 pt-4 text-xs font-medium tracking-[0.12em] text-o-faint uppercase">
        <span className="flex min-w-0 items-center gap-2">
          <MoonStar className="h-3.5 w-3.5 shrink-0 text-o-accent" />
          <span className="truncate">{title}</span>
        </span>
        {ramadanDay !== null ? (
          <span className="shrink-0 tracking-normal normal-case tabular-nums">
            {keptThisYear} {keptThisYear === 1 ? "fast" : "fasts"} kept
          </span>
        ) : null}
      </div>

      {complete ? (
        <div className="px-5 pt-3">
          <div className="text-xl font-semibold">Ramadan complete</div>
          <p className="mt-1 text-sm text-o-muted">
            May Allah accept your fasts. Eid al-Fitr is tomorrow; give zakāt al-fiṭr before the Eid prayer.
          </p>
        </div>
      ) : (
        <>
          <div className="px-5 pt-3">
            <div className="text-sm text-o-muted">
              {headline} at{" "}
              <span className="font-medium text-o-text tabular-nums">{formatClock(target, timeZone, hour12)}</span>
            </div>
            <div className="mt-1 text-[34px] leading-none font-semibold tracking-tight tabular-nums">
              {formatCountdown(target, now)}
            </div>
          </div>

          <div className="px-5 pt-4">
            <div className="relative h-2 overflow-hidden rounded-full bg-o-surface-2">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-o-accent transition-[width] duration-1000"
                style={{ width: `${Math.round(state.progress * 1000) / 10}%` }}
              />
            </div>
            <div className="mt-2 grid grid-cols-3 text-xs text-o-faint tabular-nums">
              <span>
                {useImsak ? "Imsak" : "Fajr"}{" "}
                <span className="text-o-muted">
                  {formatClock(useImsak ? state.imsak : state.suhoorEnds, timeZone, hour12)}
                </span>
              </span>
              <span className="text-center">{fastLength}</span>
              <span className="text-right">
                Iftar <span className="text-o-muted">{formatClock(state.iftar, timeZone, hour12)}</span>
              </span>
            </div>
          </div>
        </>
      )}

      {oddNight || showDua || markDay ? (
        <div className="mt-4 grid gap-2 border-t border-o-line p-3">
          {oddNight ? (
            <div className="flex items-center gap-2.5 rounded-2xl bg-o-accent-soft px-3.5 py-2.5 text-sm">
              <Sparkles className="h-4 w-4 shrink-0 text-o-accent" />
              <span>Tonight is night {(ramadanDay ?? 0) + 1}, an odd night of the last ten: seek Laylat al-Qadr.</span>
            </div>
          ) : null}
          {showDua ? (
            <div className="rounded-2xl bg-o-surface-2 px-3.5 py-2.5">
              <div dir="rtl" lang="ar" className="font-arabic text-lg leading-relaxed">
                ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ
              </div>
              <div className="mt-1 text-xs text-o-muted">
                “The thirst is gone, the veins are moistened, and the reward is certain, if Allah wills.” · Abū Dāwūd
              </div>
            </div>
          ) : null}
          {markDay ? (
            <button
              type="button"
              onClick={toggleFast}
              aria-pressed={marked}
              className={cn(
                "flex h-11 items-center justify-center gap-2 rounded-2xl text-sm font-medium transition active:scale-[0.98]",
                marked ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-text"
              )}
            >
              <Check className="h-4 w-4" />
              {marked ? "Fast kept today" : state.fasting ? "I am fasting today" : "I fasted today"}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="h-5" />
      )}
    </Panel>
  );
}

function CrescentBanner({
  now,
  today,
  calc,
  timeZone,
  hour12,
  latitude,
  longitude,
  onOpenSky,
}: DayBannersProps) {
  const todayKey = dayKey(today);
  // Recomputed at most every ten minutes.
  const tenMinutes = Math.floor(now.getTime() / 600000);
  const tonight = useMemo(() => {
    const watch = getCrescentWatch(new Date(tenMinutes * 600000), calc, latitude, longitude, timeZone);
    return watch.evenings.find((evening) => isSameDay(evening.day, today)) ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayKey, tenMinutes, calc, latitude, longitude, timeZone]);

  if (!tonight || tonight.forecast.verdict === "impossible" || now.getTime() > tonight.sunset.getTime() + 2 * 3600000) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onOpenSky}
      className="flex items-center gap-3.5 rounded-3xl border border-o-line bg-o-surface p-4 text-left transition active:scale-[0.99]"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-o-accent-soft text-o-accent">
        <Moon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">Crescent watch tonight · {tonight.forecast.title}</span>
        <span className="mt-0.5 block text-sm text-o-muted">
          Look low in the west after Maghrib ({formatClock(tonight.sunset, timeZone, hour12)}).
        </span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-o-faint" />
    </button>
  );
}

export function DayBanners(props: DayBannersProps) {
  const { today, hijriMethod, hijriAdjustment } = props;
  const hijri = getHijriParts(today, hijriMethod, hijriAdjustment);
  const hijriTomorrow = getHijriParts(shiftDay(today, 1), hijriMethod, hijriAdjustment);
  const banners: Banner[] = [];

  for (const event of getIslamicEvents(hijri)) {
    banners.push({
      key: `today-${event.name}`,
      icon: event.kind === "eid" ? PartyPopper : Sparkles,
      title: event.kind === "eid" ? `${event.name} Mubarak` : event.name,
      body: event.note ?? "Today",
      strong: true,
    });
  }

  for (const event of getIslamicEvents(hijriTomorrow)) {
    if (event.name === "Ramadan begins") continue;
    // The Ramadan card already announces the night of the 21st.
    if (event.name === "Last ten nights" && props.ramadan.enabled) continue;
    banners.push({
      key: `tomorrow-${event.name}`,
      icon: Sparkles,
      title: `Tomorrow: ${event.name}`,
      body: event.note ?? "Prepare tonight.",
    });
  }

  if (today.getDay() === 5) {
    banners.push({
      key: "jumuah",
      icon: BookOpen,
      title: "Jumuʿah Mubarak",
      body: "A good day to read Sūrat al-Kahf and send salawat.",
    });
  }

  if (isWhiteDay(hijri)) {
    banners.push({
      key: "white-day",
      icon: UtensilsCrossed,
      title: `White day · ${hijri.day} ${hijri.monthName}`,
      body: "Voluntary fasting on the 13th–15th is recommended.",
    });
  }

  const ramadanTomorrow = !isRamadan(hijri) && isRamadan(hijriTomorrow);

  return (
    <>
      <CrescentBanner {...props} />

      {props.ramadan.enabled && (isRamadan(hijri) || ramadanTomorrow) ? (
        <RamadanCard {...props} ramadanDay={ramadanTomorrow ? null : hijri.day} />
      ) : null}

      {banners.slice(0, 2).map(({ key, icon: Icon, title, body, strong }) => (
        <Panel key={key} className="flex items-center gap-3.5 p-4">
          <span
            className={cn(
              "grid h-10 w-10 shrink-0 place-items-center rounded-2xl",
              strong ? "bg-o-accent text-o-on-accent" : "bg-o-accent-soft text-o-accent"
            )}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold">{title}</div>
            <div className="mt-0.5 text-sm text-o-muted">{body}</div>
          </div>
        </Panel>
      ))}
    </>
  );
}
