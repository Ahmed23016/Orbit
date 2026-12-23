/**
 * What fits this moment of the day. Today shows one thing at a time instead of a stack of cards:
 * the first that applies, isn't done yet and wasn't put away for today. Pure, so it can be tested.
 */
import { getPrayerWindows } from "./insights";
import { sunnahFastReason } from "./reminders";
import { shiftDay, type PrayerCalculator } from "./schedule";
import { getHijriParts } from "./time";
import type { HijriMethodKey } from "./types";

/** "fasted" is not a moment but a question about yesterday, put away the same way. */
export type HiddenId = MomentId | "fasted";

export type MomentId = "last-hour" | "fast" | "morning" | "evening" | "kahf";

export type Moment = {
  id: MomentId;
  /** When it ends. */
  until: Date;
  /** For a fast: the day it is on, and why. */
  fastDay?: Date;
  reason?: string;
};

export type MomentInput = {
  now: Date;
  today: Date;
  calc: PrayerCalculator;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  /** Friday's sunnahs are switched on. */
  jumuah: boolean;
  /** Also mention the weekly fasts (Monday and Thursday), not only the white days. */
  weeklyFasts: boolean;
  done: MomentId[];
  /** Halfway through: this stays in front until it is finished. */
  begun?: MomentId[];
  hidden: HiddenId[];
};

const HOUR = 3600000;

export function momentsNow(input: MomentInput): Moment[] {
  const { now, today, calc, hijriMethod, hijriAdjustment } = input;
  const at = now.getTime();
  const times = calc(today);
  const beforeFajr = at < times.fajr.getTime();
  const friday = input.jumuah && today.getDay() === 5;
  const moments: Moment[] = [];
  const within = (start: Date | number, end: Date) => at >= Number(start) && at < end.getTime();

  if (friday && within(times.maghrib.getTime() - HOUR, times.maghrib)) {
    moments.push({ id: "last-hour", until: times.maghrib });
  }

  // From Maghrib the coming day's fast; after midnight that day is already today.
  let fast: Moment | null = null;
  if (beforeFajr || at >= times.maghrib.getTime()) {
    const fastDay = beforeFajr ? today : shiftDay(today, 1);
    const hijri = getHijriParts(fastDay, hijriMethod, hijriAdjustment);
    const reason = sunnahFastReason(fastDay, hijri);
    // ʿArafah and ʿĀshūrāʾ have their own announcement on Today.
    const announced = (hijri.month === 12 && hijri.day === 9) || (hijri.month === 1 && (hijri.day === 9 || hijri.day === 10));
    const white = hijri.day >= 13 && hijri.day <= 15;
    if (reason && !announced && (white || input.weeklyFasts)) {
      fast = { id: "fast", until: calc(fastDay).fajr, fastDay, reason };
    }
  }
  // At night the fast comes first: it is the one to prepare for.
  if (fast && (beforeFajr || at >= times.isha.getTime())) moments.push(fast);

  if (within(times.fajr, times.dhuhr)) moments.push({ id: "morning", until: times.dhuhr });

  const eveningDay = beforeFajr ? shiftDay(today, -1) : today;
  const midnight = getPrayerWindows(eveningDay, calc).isha;
  if (within(calc(eveningDay).asr, midnight)) moments.push({ id: "evening", until: midnight });

  if (fast && !moments.includes(fast)) moments.push(fast);

  if (friday && within(times.sunrise, times.maghrib)) moments.push({ id: "kahf", until: times.maghrib });

  const open = moments.filter(({ id }) => !input.done.includes(id) && !input.hidden.includes(id));
  const begun = (moment: Moment) => input.begun?.includes(moment.id) ?? false;
  return [...open.filter(begun), ...open.filter((moment) => !begun(moment))];
}
