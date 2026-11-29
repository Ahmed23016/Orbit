import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, ChevronRight, Luggage, SunMedium, Telescope, Moon, MoonStar, PartyPopper, Sparkles, UtensilsCrossed } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { LiveCountdown, Panel } from "@/components/orbit/primitives";
import { useStoredState, vibrate } from "@/hooks/orbit/useStoredState";
import { getIslamicEvents, isRamadan, isWhiteDay } from "@/lib/orbit/events";
import { getCombinedWindows, type TravelInfo } from "@/lib/orbit/insights";
import { dayKey, isSameDay, shiftDay, type PrayerCalculator } from "@/lib/orbit/schedule";
import { getFastState, isOddLastTenNight } from "@/lib/orbit/ramadan";
import type { JumuahSettings, RamadanSettings } from "@/lib/orbit/settings";
import { getCrescentWatch } from "@/lib/orbit/sighting";
import { formatClock, getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { t, tn } from "@/lib/i18n";
import { getCloudCover } from "@/lib/orbit/location";
import { RamadanFastsOffer } from "@/components/orbit/RamadanFastsOffer";
import { nextKaabaTransits, qiblaSunMoments, skyMomentNow } from "@/lib/orbit/tools";
import { moonPhaseAngle } from "@/lib/orbit/celestial";
import { bearingToCompassPoint, qiblaDirection } from "@/lib/orbit/astronomy";
import { formatDay, getDateInTimeZone } from "@/lib/orbit/time";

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
  jumuah: JumuahSettings;
  /** Congregation time for Jumuʿah, when a mosque is set. */
  jumuahTime?: Date | null;
  /** Set while the traveller's card should show. */
  travel?: { info: TravelInfo; homeLabel: string } | null;
  onOpenSky: () => void;
  /** Opt-in: on clear evenings, suggest looking at the moon (checks cloud cover online). */
  lookUp?: boolean;
  /** Rasd al-Qibla card: whether its daily reminder is on, and how to switch it. */
  qiblaSun?: { reminder: boolean; onToggle: (on: boolean) => void };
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
  const title = ramadanDay === null ? t("Ramadan starts tomorrow") : t("Ramadan {year} · day {day}", { year: hijri.year, day: ramadanDay });
  const useImsak = ramadan.imsakMinutes > 0;
  const target = state.fasting
    ? state.iftar
    : useImsak && nowMs < state.imsak.getTime()
      ? state.imsak
      : state.suhoorEnds;
  const headline = state.fasting ? t("Iftar") : target === state.imsak ? t("Imsak") : t("Suhoor ends");
  const fastLength = t("{h}h {m}m fast", { h: Math.floor(state.lengthMinutes / 60), m: state.lengthMinutes % 60 });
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
            {tn("{n} fast kept", "{n} fasts kept", keptThisYear)}
          </span>
        ) : null}
      </div>

      {complete ? (
        <div className="px-5 pt-3">
          <div className="text-xl font-semibold">{t("Ramadan complete")}</div>
          <p className="mt-1 text-sm text-o-muted">
            {t("May Allah accept your fasts. Eid al-Fitr is tomorrow; give zakāt al-fiṭr before the Eid prayer.")}
          </p>
        </div>
      ) : (
        <>
          <div className="px-5 pt-3">
            <div className="text-sm text-o-muted">
              {headline}{" "}{t("at")}{" "}
              <span className="font-medium text-o-text tabular-nums">{formatClock(target, timeZone, hour12)}</span>
            </div>
            <div className="mt-1 text-[2.125rem] leading-none font-semibold tracking-tight tabular-nums">
              <LiveCountdown target={target} />
            </div>
          </div>

          <div className="px-5 pt-4">
            <div className="relative h-2 overflow-hidden rounded-full bg-o-surface-2">
              <div
                className="absolute inset-y-0 start-0 rounded-full bg-o-accent transition-[width] duration-1000"
                style={{ width: `${Math.round(state.progress * 1000) / 10}%` }}
              />
            </div>
            <div className="mt-2 grid grid-cols-3 text-xs text-o-faint tabular-nums">
              <span>
                {useImsak ? t("Imsak") : t("Fajr")}{" "}
                <span className="text-o-muted">
                  {formatClock(useImsak ? state.imsak : state.suhoorEnds, timeZone, hour12)}
                </span>
              </span>
              <span className="text-center">{fastLength}</span>
              <span className="text-end">
                {t("Iftar")}{" "}<span className="text-o-muted">{formatClock(state.iftar, timeZone, hour12)}</span>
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
              <span>{t("Tonight is night {n}, an odd night of the last ten: seek Laylat al-Qadr.", { n: (ramadanDay ?? 0) + 1 })}</span>
            </div>
          ) : null}
          {showDua ? (
            <div className="rounded-2xl bg-o-surface-2 px-3.5 py-2.5">
              <div dir="rtl" lang="ar" className="font-arabic text-lg leading-relaxed">
                ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ
              </div>
              <div className="mt-1 text-xs text-o-muted">
                {t("“The thirst is gone, the veins are moistened, and the reward is certain, if Allah wills.” · Abū Dāwūd")}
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
              {marked ? t("Fast kept today") : state.fasting ? t("I am fasting today") : t("I fasted today")}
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
      className="flex items-center gap-3.5 rounded-3xl border border-o-line bg-o-surface p-4 text-start transition active:scale-[0.99]"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-o-accent-soft text-o-accent">
        <Moon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] font-semibold">{t("Crescent watch tonight · {verdict}", { verdict: t(tonight.forecast.title) })}</span>
        <span className="mt-0.5 block text-sm text-o-muted">
          {t("Look low in the west after Maghrib ({time}).", { time: formatClock(tonight.sunset, timeZone, hour12) })}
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
      title: event.kind === "eid" ? t("{name} Mubarak", { name: t(event.name) }) : t(event.name),
      body: event.note ? t(event.note) : t("Today"),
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
      title: t("Tomorrow: {name}", { name: t(event.name) }),
      body: t(event.note ?? "Prepare tonight."),
    });
  }

  if (today.getDay() === 5 && !props.jumuah.enabled) {
    banners.push({
      key: "jumuah",
      icon: BookOpen,
      title: t("Jumuʿah Mubarak"),
      body: t("A good day to read Sūrat al-Kahf and send salawat."),
    });
  }

  if (isWhiteDay(hijri)) {
    banners.push({
      key: "white-day",
      icon: UtensilsCrossed,
      title: `${t("White day · sunnah fast")} · ${hijri.day} ${hijri.monthName}`,
      body: t("Voluntary fasting on the 13th–15th is recommended."),
    });
  }

  const ramadanTomorrow = !isRamadan(hijri) && isRamadan(hijriTomorrow);

  return (
    <>
      <CrescentBanner {...props} />

      {props.qiblaSun ? <QiblaSunCard {...props} qiblaSun={props.qiblaSun} /> : null}

      {props.lookUp ? <LookUpCard now={props.now} latitude={props.latitude} longitude={props.longitude} /> : null}

      {props.ramadan.enabled && (isRamadan(hijri) || ramadanTomorrow) ? (
        <RamadanCard {...props} ramadanDay={ramadanTomorrow ? null : hijri.day} />
      ) : null}

      <RamadanFastsOffer seasonal hijriMethod={hijriMethod} hijriAdjustment={hijriAdjustment} />

      {props.travel ? <TravelCard {...props} travel={props.travel} /> : null}

      {props.jumuah.enabled && today.getDay() === 5 ? <JumuahCard {...props} /> : null}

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
            <div className="text-[0.9375rem] font-semibold">{title}</div>
            <div className="mt-0.5 text-sm text-o-muted">{body}</div>
          </div>
        </Panel>
      ))}
    </>
  );
}

/* ---------- Traveller ---------- */

/** Where a stay began: the place (rounded) and the first day seen there. */
type TravelStay = { place: string; since: string };

function TravelCard({
  today,
  calc,
  timeZone,
  hour12,
  latitude,
  longitude,
  travel,
}: DayBannersProps & { travel: NonNullable<DayBannersProps["travel"]> }) {
  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  const windows = getCombinedWindows(today, calc);
  // Count the days of this stay: a new place (about 10 km away or more) starts a new count.
  const [stay, setStay, stayLoaded] = useStoredState<TravelStay>("orbit:travel-stay", { place: "", since: "" });
  const place = `${latitude.toFixed(1)},${longitude.toFixed(1)}`;
  const todayKey = dayKey(today);
  useEffect(() => {
    if (stayLoaded && stay.place !== place) setStay({ place, since: todayKey });
  }, [stayLoaded, stay.place, place, todayKey, setStay]);
  const stayDay = (() => {
    if (stay.place !== place || !stay.since) return 1;
    const [year, month, date] = stay.since.split("-").map(Number);
    return Math.max(1, Math.round((today.getTime() - new Date(year, month - 1, date, 12).getTime()) / 86400000) + 1);
  })();

  return (
    <Panel className="p-4">
      <div className="flex items-center gap-3.5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-o-accent-soft text-o-accent">
          <Luggage className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className="text-[0.9375rem] font-semibold">{t("You're travelling")}</div>
          <div className="mt-0.5 text-sm text-o-muted">
            {t("{km} km from {place}", { km: Math.round(travel.info.distanceKm), place: t(travel.homeLabel) })}
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {(["Dhuhr", "Asr", "Isha"] as const).map((name) => (
          <div key={name} className="rounded-2xl bg-o-surface-2/70 py-2">
            <div className="text-lg font-semibold tabular-nums">2</div>
            <div className="text-[0.6875rem] text-o-muted">{t("{prayer} rakʿahs", { prayer: t(name) })}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-1.5 text-sm">
        <div className="flex justify-between gap-3">
          <span className="text-o-muted">{t("Dhuhr + Asr together")}</span>
          <span className="font-medium tabular-nums">
            {clock(windows.dhuhrAsr.start)} – {clock(windows.dhuhrAsr.end)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-o-muted">{t("Maghrib + Isha together")}</span>
          <span className="font-medium tabular-nums">
            {clock(windows.maghribIsha.start)} – {clock(windows.maghribIsha.end)}
          </span>
        </div>
      </div>
      <div
        className={cn(
          "mt-3 rounded-2xl px-3 py-2 text-xs leading-relaxed",
          stayDay > 4 ? "bg-o-accent-soft text-o-text" : "bg-o-surface-2/70 text-o-muted"
        )}
      >
        <span className="font-semibold">{t("Day {n} of your stay here.", { n: stayDay })}</span>{" "}
        {stayDay > 4
          ? t("Beyond four days, most scholars count you as resident: pray in full again. Others allow shortening for as long as you don't intend to settle.")
          : t("Most scholars allow shortening while the stay is four days or less.")}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-o-muted">
        {t("Shorten the four-rakʿah prayers to two (qaṣr), and you may combine them (jamʿ). Fajr and Maghrib stay as they are. Praying behind a local imam, pray in full with him.")}
      </p>
    </Panel>
  );
}

/* ---------- Jumuʿah ---------- */

type JumuahStore = { day: string; done: string[] };

const JUMUAH_SUNNAHS = [
  { id: "ghusl", label: "Ghusl, clean clothes, perfume" },
  { id: "kahf", label: "Read Sūrat al-Kahf" },
  { id: "salawat", label: "Abundant ṣalawāt on the Prophet ﷺ" },
  { id: "early", label: "Go early to the mosque" },
  { id: "dua", label: "Duʿāʾ in the last hour before Maghrib" },
];

function JumuahCard({ now, today, calc, timeZone, hour12, jumuahTime }: DayBannersProps) {
  const [store, setStore] = useStoredState<JumuahStore>("orbit:jumuah", { day: "", done: [] });
  const key = dayKey(today);
  const done = store.day === key ? store.done : [];
  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  const times = calc(today);
  const lastHour = new Date(times.maghrib.getTime() - 60 * 60000);
  const inLastHour = now >= lastHour && now < times.maghrib;

  const toggle = (id: string) => {
    const has = done.includes(id);
    vibrate(has ? 8 : 12);
    setStore({ day: key, done: has ? done.filter((item) => item !== id) : [...done, id] });
  };

  return (
    <Panel className="overflow-hidden">
      <div className="flex items-center gap-3.5 p-4 pb-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-o-accent text-o-on-accent">
          <BookOpen className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[0.9375rem] font-semibold">{t("Jumuʿah Mubarak")}</div>
          <div className="mt-0.5 text-sm text-o-muted">
            {jumuahTime ? t("Jumuʿah at {time} · ", { time: clock(jumuahTime) }) : ""}
            {done.length}/{JUMUAH_SUNNAHS.length}{" "}{t("sunnahs")}
          </div>
        </div>
      </div>
      {inLastHour ? (
        <div className="mx-4 mb-3 rounded-2xl bg-o-accent-soft px-3 py-2 text-sm text-o-accent">
          {t("The last hour of Friday: a time when duʿāʾ is answered, until {time}.", { time: clock(times.maghrib) })}
        </div>
      ) : null}
      <ul className="border-t border-o-line">
        {JUMUAH_SUNNAHS.map((item) => {
          const isDone = done.includes(item.id);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => toggle(item.id)}
                aria-pressed={isDone}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-start text-sm transition active:bg-o-surface-2"
              >
                <span
                  className={cn(
                    "grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px]",
                    isDone ? "border-o-accent bg-o-accent text-o-on-accent" : "border-o-faint/70 text-transparent"
                  )}
                >
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                <span className={cn(isDone && "text-o-muted line-through")}>{t(item.label)}</span>
                {item.id === "dua" ? (
                  <span className="ms-auto shrink-0 whitespace-nowrap text-xs text-o-faint tabular-nums">
                    {clock(lastHour)}–{clock(times.maghrib)}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* ---------- Look up ---------- */

/** On clear evenings: a gentle nudge to look at the moon (opt-in, Settings → Appearance). */
function LookUpCard({ now, latitude, longitude }: Pick<DayBannersProps, "now" | "latitude" | "longitude">) {
  const moment = skyMomentNow(now, latitude, longitude, moonPhaseAngle(now));
  const [cover, setCover] = useState<number | null>(null);
  const kind = moment?.kind ?? null;
  useEffect(() => {
    if (!kind) return;
    let active = true;
    void getCloudCover(latitude, longitude).then((value) => active && setCover(value));
    return () => {
      active = false;
    };
  }, [kind, latitude, longitude]);
  if (!moment || cover === null || cover > 40) return null;
  const where = t("{deg}° up in the {dir}", { deg: Math.round(moment.altitude), dir: bearingToCompassPoint(moment.azimuth) });
  const title =
    moment.kind === "full" ? t("Full moon tonight") : moment.kind === "crescent" ? t("A young crescent is up") : t("The moon is out");
  return (
    <Panel className="flex items-center gap-3.5 p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-o-accent-soft text-o-accent">
        <Telescope className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <div className="text-[0.9375rem] font-semibold">{title}</div>
        <div className="mt-0.5 text-sm text-o-muted">
          {t("Clear sky ({cover}% cloud). Look {where}.", { cover: Math.round(cover), where })}
        </div>
      </div>
    </Panel>
  );
}

/* ---------- Rasd al-Qibla ---------- */

/**
 * The signature card: today's moment when the sun stands in the Qibla direction here (shadows lie
 * on the Qibla line), and the yearly days when the sun is right over the Kaʿbah. It only shows
 * when the moment is still ahead today, or a Kaʿbah day is near.
 */
function QiblaSunCard({
  now,
  today,
  latitude,
  longitude,
  timeZone,
  hour12,
  qiblaSun,
}: DayBannersProps & { qiblaSun: NonNullable<DayBannersProps["qiblaSun"]> }) {
  const todayKey = dayKey(today);
  const moments = useMemo(() => qiblaSunMoments(today, latitude, longitude), [todayKey, latitude, longitude]); // eslint-disable-line react-hooks/exhaustive-deps
  const transit = useMemo(() => nextKaabaTransits(new Date(), 1)[0], [todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  const qibla = qiblaDirection(latitude, longitude);

  const transitDays = transit ? Math.round((transit.time.getTime() - now.getTime()) / 86400000) : null;
  const transitNow = transit !== undefined && Math.abs(transit.time.getTime() - now.getTime()) < 10 * 60000;
  const upcoming = moments.find((moment) => moment.time.getTime() > now.getTime() - 3 * 60000);
  const happening = upcoming !== undefined && Math.abs(upcoming.time.getTime() - now.getTime()) < 3 * 60000;

  let title: string;
  let body: string;
  if (transitNow) {
    title = t("Right now the sun is over the Kaʿbah");
    body = t("Every shadow in daylight points straight away from Makkah. Stand with your shadow in front of you, then turn around: you are facing the Qibla.");
  } else if (transit && transitDays !== null && transitDays >= 0 && transitDays <= 14) {
    title =
      transitDays === 0
        ? t("The sun is over the Kaʿbah today")
        : tn("The sun is over the Kaʿbah in {n} day", "The sun is over the Kaʿbah in {n} days", transitDays);
    body = t("At {time} ({date}), shadows all over the sunlit world point away from Makkah: the oldest way to find the Qibla.", {
      time: clock(transit.time),
      date: formatDay(getDateInTimeZone(transit.time, timeZone), { weekday: "long", day: "numeric", month: "long" }),
    });
  } else if (upcoming) {
    title = happening ? t("Now: the sun points to the Qibla") : t("The sun points to the Qibla at {time}", { time: clock(upcoming.time) });
    body =
      upcoming.kind === "facing"
        ? t("Face the sun and you face the Qibla ({deg}° {dir}). Any upright pole's shadow points away from Makkah.", {
            deg: Math.round(qibla),
            dir: bearingToCompassPoint(qibla),
          })
        : t("With the sun behind you, you face the Qibla ({deg}° {dir}). Any upright pole's shadow points toward Makkah.", {
            deg: Math.round(qibla),
            dir: bearingToCompassPoint(qibla),
          });
  } else {
    return null;
  }

  return (
    <Panel className={cn("overflow-hidden", (happening || transitNow) && "ring-2 ring-o-accent")}>
      <div className="flex items-start gap-3.5 p-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-o-accent text-o-on-accent">
          <SunMedium className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium tracking-[0.12em] text-o-faint uppercase">{t("Rasd al-Qibla")}</div>
          <div className="mt-0.5 text-[0.9375rem] font-semibold">{title}</div>
          <p className="mt-1 text-sm leading-relaxed text-o-muted">{body}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => qiblaSun.onToggle(!qiblaSun.reminder)}
        aria-pressed={qiblaSun.reminder}
        className="flex w-full items-center justify-between gap-3 border-t border-o-line px-4 py-2.5 text-start text-xs font-medium transition active:bg-o-surface-2"
      >
        <span className="text-o-muted">{t("Remind me each day")}</span>
        <span className={qiblaSun.reminder ? "text-o-accent" : "text-o-faint"}>{qiblaSun.reminder ? t("On") : t("Off")}</span>
      </button>
    </Panel>
  );
}
