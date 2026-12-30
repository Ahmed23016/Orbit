/**
 * What Today says at a moment: the prayer it is time for ("Now"), what is coming ("Next") and the
 * day's five prayers in a row. Pure, so tests can walk through whole days, journeys and nights.
 */
import { t } from "@/lib/i18n";
import { isRamadan } from "./events";
import { getPrayerWindows } from "./insights";
import { getFastState } from "./ramadan";
import { prayerEnd } from "./record";
import {
  FARD_KEYS,
  dayKey,
  getPrayerDay,
  getPrayerTimeline,
  isValidTime,
  prayerLabel,
  shiftDay,
  type FardKey,
  type PrayerCalculator,
  type PrayerKey,
  type PrayerMoment,
} from "./schedule";
import type { RamadanSettings } from "./settings";
import type { PrayerQuality } from "./trackerStats";
import { getHijriParts } from "./time";
import type { HijriMethodKey, PrayerSet } from "./types";

const MINUTE = 60000;
/** From here on an unmarked prayer counts down, and suggestions step aside. */
export const URGENT_MINUTES = 15;
/** The duʿāʾ of breaking the fast stays this long after Maghrib; then the count to suhoor starts. */
const IFTAR_MS = 60 * MINUTE;

type Clock = (time: Date) => string;

export type NowStatus = {
  /** Null between sunrise and Dhuhr, when there is no prayer to mark. */
  prayer: FardKey | null;
  name: string;
  /** Until when, or that its best time has passed. */
  text: string;
  /** Advice about the best time, or a word of urgency. */
  note?: string;
  late?: boolean;
  /**
   * Minutes to the real end of the prayer. For Isha that is Fajr, never midnight (which only ends its
   * best time); a traveller who may combine has until the end of the later prayer.
   */
  minutesLeft: number | null;
};

export function nowStatus({
  now,
  prayerDay,
  current,
  next,
  calc,
  clock,
  combining = false,
}: {
  now: Date;
  prayerDay: Date;
  current: PrayerMoment;
  next: PrayerMoment;
  calc: PrayerCalculator;
  clock: Clock;
  combining?: boolean;
}): NowStatus {
  const at = now.getTime();
  const { key } = current;
  if (key === "sunrise") {
    const opens = new Date(current.time.getTime() + 15 * MINUTE);
    const zenith = new Date(next.time.getTime() - 10 * MINUTE);
    // Sunrise isn't a prayer: say when prayer opens again instead. Just before Dhuhr the sun is at its zenith.
    const [name, text] =
      at < opens.getTime()
        ? [t("Sunrise"), t("· no prayer until {time}", { time: clock(opens) })]
        : at < zenith.getTime()
          ? [t("Ḍuḥā time"), t("· until {time}", { time: clock(zenith) })]
          : [t("Zenith"), t("· no prayer until {time}", { time: clock(next.time) })];
    return { prayer: null, name, text, minutesLeft: null };
  }

  const windows = getPrayerWindows(prayerDay, calc);
  const end = prayerEnd(prayerDay, key, calc, combining).getTime();
  const status = {
    prayer: key,
    name: prayerLabel(key, prayerDay),
    minutesLeft: Number.isFinite(end) ? Math.max(0, Math.ceil((end - at) / MINUTE)) : null,
  };
  if (key === "isha") {
    return at < windows.isha.getTime()
      ? { ...status, text: t("until midnight, {time}", { time: clock(windows.isha) }), note: t("Valid until Fajr; best before midnight.") }
      : { ...status, text: t("· past midnight"), note: t("Pray it before Fajr ({time}).", { time: clock(next.time) }), late: true };
  }
  const text = t("until {time}", { time: clock(windows[key]) });
  if (key === "asr") {
    const yellowing = new Date(windows.asr.getTime() - 20 * MINUTE);
    return at < yellowing.getTime()
      ? { ...status, text, note: t("Best before the sun yellows, around {time}.", { time: clock(yellowing) }) }
      : { ...status, text, note: t("The sun is yellowing: pray it now."), late: true };
  }
  return { ...status, text };
}

/** Whether an unmarked prayer is about to run out. */
export const isUrgent = (status: NowStatus, settled: boolean) =>
  !settled && status.minutesLeft !== null && status.minutesLeft <= URGENT_MINUTES;

export type FastMoment = { kind: "iftar" | "imsak" | "suhoor"; target: Date; suhoorEnds: Date } | { kind: "dua" };

/** In Ramadan: the time that matters now, iftar while fasting and the end of suhoor at night. */
export function fastMoment({
  now,
  today,
  calc,
  ramadan,
  hijriMethod,
  hijriAdjustment,
  getPaused = () => [],
  maghribPrayed = false,
}: {
  now: Date;
  today: Date;
  calc: PrayerCalculator;
  ramadan: RamadanSettings;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  /** Someone whose prayers are paused isn't fasting, as far as anyone knows. */
  getPaused?: (day: Date) => FardKey[];
  /** Whoever prayed Maghrib broke the fast before it. */
  maghribPrayed?: boolean;
}): FastMoment | null {
  if (!ramadan.enabled) return null;
  const inRamadan = (day: Date) => isRamadan(getHijriParts(day, hijriMethod, hijriAdjustment));
  const at = now.getTime();
  const maghrib = calc(today).maghrib.getTime();
  const fastingDay = inRamadan(today);
  if (!fastingDay && !(inRamadan(shiftDay(today, 1)) && at >= maghrib)) return null;
  const state = getFastState(now, today, calc, ramadan.imsakMinutes, !fastingDay);
  if (!state) return null;
  const daytime: FardKey[] = ["fajr", "dhuhr", "asr"];
  const pausedOn = (day: Date) => getPaused(day).some((prayer) => daytime.includes(prayer));
  if (state.fasting) return pausedOn(today) ? null : { kind: "iftar", target: state.iftar, suhoorEnds: state.suhoorEnds };
  if (fastingDay && !maghribPrayed && at >= maghrib && at < maghrib + IFTAR_MS) return pausedOn(today) ? null : { kind: "dua" };
  // After the last fast there is no suhoor to count to.
  if (!inRamadan(state.fastDay) || pausedOn(state.fastDay)) return null;
  return ramadan.imsakMinutes > 0 && at < state.imsak.getTime()
    ? { kind: "imsak", target: state.imsak, suhoorEnds: state.suhoorEnds }
    : { kind: "suhoor", target: state.suhoorEnds, suhoorEnds: state.suhoorEnds };
}

export type Ahead = {
  kind: "prayer" | "iftar" | "imsak" | "suhoor";
  /** The big word in the sky. */
  name: string;
  target: Date;
  /** What stands before the countdown, when it isn't just "in". */
  before?: string;
  /** What stands after it: the time, and for a fast the prayer it goes with. */
  after: string;
  /** About the fast, when something else is the big word. */
  aside?: string;
};

/**
 * What the sky says. On a fasting day that is iftar from Asr on, and after midnight the end of suhoor,
 * always together with the prayer it is the same moment as.
 */
export function aheadOf({
  next,
  nextDay,
  fast,
  beforeFajr,
  clock,
}: {
  next: PrayerMoment;
  nextDay: Date;
  fast: FastMoment | null;
  /** After midnight, before today's Fajr. */
  beforeFajr: boolean;
  clock: Clock;
}): Ahead {
  const time = clock(next.time);
  if (fast?.kind === "iftar" && next.key === "maghrib") {
    return { kind: "iftar", name: t("Iftar"), target: fast.target, after: t(", at Maghrib, {time}", { time: clock(fast.target) }) };
  }
  if ((fast?.kind === "imsak" || fast?.kind === "suhoor") && beforeFajr && next.key === "fajr") {
    return fast.kind === "imsak"
      ? {
          kind: "imsak",
          name: t("Imsak"),
          target: fast.target,
          after: t(", at {time}", { time: clock(fast.target) }),
          aside: t("Suhoor ends at Fajr, {time}", { time: clock(fast.suhoorEnds) }),
        }
      : { kind: "suhoor", name: t("Suhoor"), target: fast.target, before: t("ends in"), after: t(", at Fajr, {time}", { time: clock(fast.target) }) };
  }
  const aside =
    fast?.kind === "iftar"
      ? t("Iftar {time}", { time: clock(fast.target) })
      : fast?.kind === "imsak"
        ? t("Imsak {time}", { time: clock(fast.target) })
        : fast?.kind === "suhoor"
          ? t("Suhoor ends {time}", { time: clock(fast.target) })
          : undefined;
  return {
    kind: "prayer",
    name: prayerLabel(next.key, nextDay),
    target: next.time,
    before: next.key === "sunrise" ? t("Fajr ends in") : undefined,
    after: t(", at {time}", { time }),
    aside,
  };
}

/** "open": its time began and nothing is recorded. "missed": you said it wasn't prayed. */
export type RowState = "done" | "paused" | "open" | "missed" | "coming";

/** How a prayer stands. A mark always counts, also one inside a pause. */
export function prayerState({ done, started, paused, saidNo }: { done: boolean; started: boolean; paused: boolean; saidNo: boolean }): RowState {
  return done ? "done" : !started ? "coming" : paused ? "paused" : saidNo ? "missed" : "open";
}

/** The same in words, for whoever listens to the screen. `quality` says how it was prayed. */
export function stateText(state: RowState, quality: PrayerQuality = "ontime"): string {
  if (state === "done") return quality === "jamaah" ? t("prayed in jamāʿah") : quality === "late" ? t("prayed late") : t("prayed");
  if (state === "missed") return t("not prayed");
  if (state === "paused") return t("paused");
  return state === "open" ? t("not marked") : t("still to come");
}

export type RowCell = { key: FardKey; time: Date; state: RowState; now: boolean; next: boolean };

/** The five prayers of the day you are in (until Fajr that is still yesterday), in time order. */
export function dayRow({
  now,
  prayerDay,
  calc,
  current,
  next,
  done,
  paused,
  missed = [],
}: {
  now: Date;
  prayerDay: Date;
  calc: PrayerCalculator;
  current: PrayerMoment;
  next: PrayerMoment;
  done: FardKey[];
  paused: FardKey[];
  missed?: FardKey[];
}): RowCell[] {
  const times = calc(prayerDay);
  return FARD_KEYS.map((key) => {
    const time = times[key];
    const started = isValidTime(time) && time.getTime() <= now.getTime();
    return {
      key,
      time,
      state: prayerState({ done: done.includes(key), started, paused: paused.includes(key), saidNo: missed.includes(key) }),
      now: current.key === key && current.time.getTime() === time.getTime(),
      next: next.key === key && next.time.getTime() === time.getTime(),
    };
  });
}

export type TimesList = {
  /** The day the list shows, which is also the day its marks are written to. */
  day: Date;
  times: PrayerSet;
  /** The row that comes next, when it is in this list. */
  next?: PrayerKey;
  /** Left out when the whole list is still to come. */
  now?: Date;
  /** Whether prayers can be marked in it. A day that hasn't begun has nothing to mark. */
  marks: boolean;
  /** The coming day, when the list still shows the one you are in. */
  upcoming: { day: Date; times: PrayerSet } | null;
};

/**
 * Which day the list of times on Today shows. Under the horizon it moves on to tomorrow at Isha, because the
 * row above it keeps the day you are in. A list that is itself the first thing on the screen (`stays`: the
 * timetable and Simple mode) keeps that day until Fajr, so tonight's Isha can still be marked in it.
 */
export function timesList({ stays, now, today, calc }: { stays: boolean; now: Date; today: Date; calc: PrayerCalculator }): TimesList {
  const { next, times, day, rolledOver } = getPrayerTimeline(now, today, calc);
  if (!stays) return { day, times, next: next.key, now: rolledOver ? undefined : now, marks: !rolledOver, upcoming: null };
  const prayerDay = getPrayerDay(now, today, calc);
  const own = calc(prayerDay);
  return {
    day: prayerDay,
    times: own,
    // After Isha the next prayer is another day's, though this list has one by that name.
    next: next.time.getTime() === own[next.key].getTime() ? next.key : undefined,
    now,
    marks: true,
    upcoming: dayKey(prayerDay) === dayKey(day) ? null : { day, times },
  };
}

export type SkyLayout = {
  /** Room for the large name and the weekday. */
  roomy: boolean;
  /** Whether the sun's path fits between the writing and the horizon. */
  path: boolean;
  ground: number;
  up: number;
  down: number;
  /** Where the sky's colours end. Below the horizon when the writing comes near it, so white words never stand on the pale part. */
  fade: number;
};

/** White is readable on every sky down to this part of its height. */
export const READABLE_SKY = 0.7;

/** Below this much room the path would be a squashed line, so the sky stays empty instead. */
const LEAST_PATH = 58;

/**
 * Divides the sky. The writing keeps its place; the path takes what is left under it, and leaves
 * when that is too little. `words` is where the writing ends, with the space under it, `rem` the size of the text in pixels.
 */
export function skyLayout({ height, words, rem, wide, tablet = false }: { height: number; words: number; rem: number; wide: boolean; tablet?: boolean }): SkyLayout {
  const roomy = wide || height > 20.5 * rem;
  // A tablet has the width for a real arc, so it may rise higher than on a phone.
  const [ground, down, highest, margin] = wide ? [104, 56, 280, -110] : tablet ? [84, 44, Math.max(215, height * 0.5), 16] : [46, 24, 215, 4];
  const room = height - ground - words - margin;
  const layout =
    room >= LEAST_PATH
      ? { roomy, path: true, ground, up: Math.min(room, highest), down }
      : { roomy, path: false, ground: 14, up: 60, down: 12 };
  return { ...layout, fade: Math.max(height - layout.ground, (words - 12) / READABLE_SKY) };
}

/**
 * Whether a suggestion fits on the first screen (`beside`: the times stand next to it, not under it). The sky gives way first and then the suggestion, which
 * waits below; what you do now and the times of the day never do.
 */
export const lineFits = ({ screen, words, current, row, rem, beside = false }: { screen: number; words: number; current: number; row: number; rem: number; beside?: boolean }) =>
  screen - words - 14 - current - (beside ? 0 : row) >= 3.5 * rem;

/** Which prayer's point on the path is meant by a tap, if any is near enough. */
export function pointAt(points: Array<{ key: PrayerKey; x: number; y: number }>, x: number, y: number, reach = 26): PrayerKey | null {
  const near = points
    .map((point) => ({ key: point.key, away: Math.hypot(point.x - x, point.y - y) }))
    .filter((point) => point.away <= reach)
    .sort((a, b) => a.away - b.away);
  return near[0]?.key ?? null;
}
