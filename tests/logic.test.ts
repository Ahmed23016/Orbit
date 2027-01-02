// Logic checks for Orbit's prayer, calendar and astronomy code. Run with:
//   npm test
import { contrastRatio } from "../src/lib/orbit/palettes";
import { getDayCurve, getLand, landHeightAt, LABEL_PLACES, getLandRing, bearingX, altitudeHeight, horizonFor, HORIZONS, inkOn, skyAt, skyColorAt, sunInSight } from "../src/lib/orbit/horizon";
import { FARD_KEYS as FARD, createPrayerCalculator, dayKey, getPrayerTimeline, getPrayerDay, getNightTimes, shiftDay, PRAYER_KEYS, isValidTime } from "../src/lib/orbit/schedule";
import { getDateInTimeZone, formatClock, getHijriParts, formatHijri } from "../src/lib/orbit/time";
import { getUpcomingEvents } from "../src/lib/orbit/events";
import { getJamaahTime } from "../src/lib/orbit/jamaah";
import { DEFAULT_JAMAAH_SETTINGS, DEFAULT_PRAYER_ADJUSTMENT_SETTINGS } from "../src/lib/orbit/settings";
import { getSunnahTimes, getPrayerWindows, getMoonInsights } from "../src/lib/orbit/insights";
import { forecastCrescent, getCrescentWatch } from "../src/lib/orbit/sighting";
import { qiblaDirection, distanceToMakkahKm } from "../src/lib/orbit/astronomy";
import { getSeason } from "../src/lib/orbit/seasons";
import { getFastState, getRamadanCalendar, isOddLastTenNight } from "../src/lib/orbit/ramadan";
import { normalizeSettings } from "../src/lib/orbit/settings";
import { BACKUP_KEYS, NOT_BACKED_UP, parseBackup, summarizeBackup } from "../src/services/backup";
import { AHADITH, AYAT, DUA_GROUPS, NAME_DETAILS, NAMES, nameFor, reminderFor } from "../src/lib/orbit/knowledge";
import { mergeStored } from "../src/hooks/orbit/useStoredState";
import { nextHijriOccurrence, sunnahFastReason, buildDayReminders } from "../src/lib/orbit/reminders";
import { flightPrayers, greatCirclePoint, nextKaabaTransits, qiblaSunMoments, skyMomentNow, upcomingEclipses, zakatDue } from "../src/lib/orbit/tools";
import { qadaPlan } from "../src/lib/orbit/trackerStats";
import { EMPTY_QADA, addMissedPrayers, ramadanDaysOf, unmarkedPrayers, unmarkedRamadanFasts } from "../src/lib/orbit/qada";
import type { FardKey } from "../src/lib/orbit/schedule";
import { combinedWith, isPrayerOver, markPrayers, prayerStart, putBackOnQada, takeOffQada, unmarkPrayers } from "../src/lib/orbit/record";
import { prune } from "../src/hooks/orbit/usePrayerTracker";
import { appToday, setAppTimeZone } from "../src/lib/orbit/time";
import { parseTimetable, withTimetable } from "../src/lib/orbit/timetable";
import { buildCalendar, icsEscape } from "../src/lib/orbit/ics";
import { resolveTimeZone } from "../src/lib/orbit/location";
import { setShowMeanings, showEnglishMeanings, tn } from "../src/lib/i18n";
import { AR_PLURALS } from "../src/lib/i18n-ar";

import { readFileSync, readdirSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { AR } from "../src/lib/i18n-ar";
import { ensureLanguage, setLanguage, t as translate } from "../src/lib/i18n";
import { getTrackerStats, heatWeeks } from "../src/lib/orbit/trackerStats";
import { countGroups, daysSince, daysWithoutRecords, firstRecord, leastLogged, markedOf, sortPrayers, type PrayerGroup } from "../src/lib/orbit/prayerGroups";
import { pausedOn, type Pause } from "../src/lib/orbit/pause";
import { recommendMethod } from "../src/lib/orbit/constants";
import { getCombinedWindows, getTravelInfo } from "../src/lib/orbit/insights";
import { DEFAULT_SETTINGS, elevationMinutes, inQuietHours } from "../src/lib/orbit/settings";
import { matchKnownCities } from "../src/lib/orbit/location";
import { JUMUAH_GUIDE, PRAYER_GUIDE, guideFor } from "../src/lib/orbit/prayerGuide";
import { sunPosition } from "../src/lib/orbit/celestial";

let failures = 0;
let passes = 0;
function check(name: string, ok: boolean, detail = "") {
  if (ok) passes += 1;
  else {
    failures += 1;
    console.log(`FAIL  ${name}${detail ? "  — " + detail : ""}`);
  }
}

const places = [
  { name: "Amsterdam", lat: 52.37, lng: 4.9, tz: "Europe/Amsterdam" },
  { name: "Makkah", lat: 21.42, lng: 39.83, tz: "Asia/Riyadh" },
  { name: "Tromsø", lat: 69.65, lng: 18.96, tz: "Europe/Oslo" },
  { name: "Sydney", lat: -33.87, lng: 151.21, tz: "Australia/Sydney" },
  { name: "New York", lat: 40.71, lng: -74.0, tz: "America/New_York" },
];

// 1. Timeline invariants, every 7 minutes for 52 days spread over a year, in every place.
for (const place of places) {
  const calc = createPrayerCalculator(place.lat, place.lng, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  let bad = 0;
  let example = "";
  for (let week = 0; week < 52; week += 1) {
    const start = Date.UTC(2026, 0, 3) + week * 7 * 86400000;
    for (let m = 0; m < 24 * 60; m += 7) {
      const now = new Date(start + m * 60000);
      const today = getDateInTimeZone(now, place.tz);
      const t = getPrayerTimeline(now, today, calc);
      const problems: string[] = [];
      if (!isValidTime(t.next.time)) problems.push("next invalid");
      else if (t.next.time.getTime() <= now.getTime()) problems.push("next not in future");
      if (isValidTime(t.current.time) && t.current.time.getTime() > now.getTime()) problems.push("current in future");
      if (isValidTime(t.next.time) && t.next.time.getTime() - now.getTime() > 30 * 3600000) problems.push("next > 30h away");
      const pd = getPrayerDay(now, today, calc);
      if (Math.abs(pd.getTime() - today.getTime()) > 1.5 * 86400000) problems.push("prayer day off");
      if (problems.length) {
        bad += 1;
        if (!example) example = `${now.toISOString()} ${problems.join(", ")} (current ${t.current.key}, next ${t.next.key})`;
      }
    }
  }
  check(`timeline invariants · ${place.name}`, bad === 0, `${bad} bad moments, e.g. ${example}`);
}

// 2. Daily order: Fajr < Sunrise < Dhuhr < Asr < Maghrib < Isha, for every day of 2026.
for (const place of places) {
  const calc = createPrayerCalculator(place.lat, place.lng, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  let bad = 0;
  let example = "";
  for (let d = 0; d < 365; d += 1) {
    const day = new Date(2026, 0, 1 + d, 12);
    const times = calc(day);
    const values = PRAYER_KEYS.map((k) => times[k].getTime());
    const invalid = values.some((v) => Number.isNaN(v));
    const ordered = values.every((v, i) => i === 0 || v > values[i - 1]);
    if (invalid || !ordered) {
      bad += 1;
      if (!example) example = `${day.toDateString()} ${PRAYER_KEYS.map((k) => k + " " + formatClock(times[k], place.tz)).join(" ")}`;
    }
  }
  check(`valid & ordered all year · ${place.name}`, bad === 0, `${bad} days, e.g. ${example}`);
}

// 3. Isha rollover and before-Fajr behaviour (Amsterdam, 15 Oct 2026).
{
  const tz = "Europe/Amsterdam";
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const evening = new Date("2026-10-15T21:00:00+02:00");
  const t = getPrayerTimeline(evening, getDateInTimeZone(evening, tz), calc);
  check("after Isha → tomorrow, next Fajr", t.rolledOver && t.next.key === "fajr" && t.current.key === "isha" && t.day.getDate() === 16);
  const early = new Date("2026-10-15T03:00:00+02:00");
  const e = getPrayerTimeline(early, getDateInTimeZone(early, tz), calc);
  check("before Fajr → current Isha (yesterday), next Fajr today", !e.rolledOver && e.next.key === "fajr" && e.current.key === "isha" && e.current.time.getTime() < early.getTime());
  check("before Fajr → prayer day is yesterday", getPrayerDay(early, getDateInTimeZone(early, tz), calc).getDate() === 14);
}

// 4. Fine-tune offsets move exactly the right prayer.
{
  const base = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const tuned = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto", { fajr: 2, sunrise: 0, dhuhr: 0, asr: -3, maghrib: 0, isha: 5 });
  const day = new Date(2026, 9, 15, 12);
  const a = base(day);
  const b = tuned(day);
  const diff = (k: (typeof PRAYER_KEYS)[number]) => Math.round((b[k].getTime() - a[k].getTime()) / 60000);
  check("fine-tune: Fajr +2, Asr −3, Isha +5, others 0", diff("fajr") === 2 && diff("asr") === -3 && diff("isha") === 5 && diff("dhuhr") === 0 && diff("maghrib") === 0, PRAYER_KEYS.map((k) => `${k} ${diff(k)}`).join(" "));
}

// 5. High latitude: Amsterdam in June must not collapse Fajr and Isha together.
{
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const t = calc(new Date(2026, 5, 21, 12));
  const gap = (t.fajr.getTime() - t.isha.getTime()) / 60000;
  check("Amsterdam June: Fajr and Isha are distinct", Math.abs(gap) > 60, `fajr ${formatClock(t.fajr, "Europe/Amsterdam")} isha ${formatClock(t.isha, "Europe/Amsterdam")}`);
}

// 6. Daylight-saving change (Amsterdam, clocks go back 25 Oct 2026): Maghrib shifts about an hour on the clock.
{
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const before = formatClock(calc(new Date(2026, 9, 24, 12)).maghrib, "Europe/Amsterdam");
  const after = formatClock(calc(new Date(2026, 9, 25, 12)).maghrib, "Europe/Amsterdam");
  const [bh, bm] = before.split(":").map(Number);
  const [ah, am] = after.split(":").map(Number);
  const delta = (bh * 60 + bm) - (ah * 60 + am);
  check("DST: Maghrib jumps ~1h earlier on the clock", delta >= 60 && delta <= 64, `${before} → ${after}`);
}

// 7. Jamāʿah: offset, fixed time, and Jumuʿah on Friday.
{
  const tz = "Europe/Amsterdam";
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const settings = { ...DEFAULT_JAMAAH_SETTINGS, enabled: true };
  const thursday = new Date(2026, 9, 15, 12);
  const friday = new Date(2026, 9, 16, 12);
  const dhuhrThu = getJamaahTime("dhuhr", thursday, calc(thursday).dhuhr, settings, tz);
  const dhuhrFri = getJamaahTime("dhuhr", friday, calc(friday).dhuhr, settings, tz);
  check("jamāʿah offset: Dhuhr + 15 min", dhuhrThu !== null && Math.round((dhuhrThu.getTime() - calc(thursday).dhuhr.getTime()) / 60000) === 15);
  check("jamāʿah Friday uses Jumuʿah 13:30", dhuhrFri !== null && formatClock(dhuhrFri, tz) === "13:30", dhuhrFri ? formatClock(dhuhrFri, tz) : "null");
  check("jamāʿah disabled → null", getJamaahTime("fajr", thursday, calc(thursday).fajr, DEFAULT_JAMAAH_SETTINGS, tz) === null);
}

// 8. Hijri calendar & events (Umm al-Qura).
{
  const hijri = getHijriParts(new Date(2026, 9, 15, 12), "ummalqura", 0);
  check("15 Oct 2026 = 4 Jumada al-Ula 1448", hijri.day === 4 && hijri.month === 5 && hijri.year === 1448, formatHijri(hijri));
  const events = getUpcomingEvents(new Date(2026, 9, 15, 12), "ummalqura", 0, 5);
  const ramadan = events.find((e) => e.name === "Ramadan begins");
  check("Ramadan 1448 begins 8 Feb 2027", !!ramadan && ramadan.date.getFullYear() === 2027 && ramadan.date.getMonth() === 1 && ramadan.date.getDate() === 8, ramadan?.date.toDateString());
  const eid = events.find((e) => e.name === "Eid al-Fitr");
  check("Eid al-Fitr 1448 on 9 Mar 2027", !!eid && eid.date.getMonth() === 2 && eid.date.getDate() === 9, eid?.date.toDateString());
  check("+1 adjustment shifts the Hijri date by a day", getHijriParts(new Date(2026, 9, 15, 12), "ummalqura", 1).day === 5);
  // The season goes by the Hijri date in the header: from Maghrib on the 26th that is the 27th.
  const on = (day: number, month: number, night: boolean) => getSeason({ day, month, year: 1448, monthName: "" }, night)?.kind ?? null;
  check("season: Ramadan night 27 on evening of 26th", on(27, 9, true) === "qadr");
  check("season: night 27 is over by day, and an even night isn't one", on(27, 9, false) === null && on(28, 9, true) === null && on(19, 9, true) === null);
  check("season: ʿArafah is a day, Eid begins at Maghrib", on(9, 12, false) === "arafah" && on(9, 12, true) === null && on(10, 12, true) === "eid" && on(1, 10, true) === "eid" && on(14, 12, false) === null);
  check("season: none in Jumada", getSeason(hijri, false) === null);
}

// 9. Night & sunnah times are well-ordered.
{
  const tz = "Europe/Amsterdam";
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const day = new Date(2026, 9, 15, 12);
  const t = calc(day);
  const night = getNightTimes(day, calc);
  const nextFajr = calc(shiftDay(day, 1)).fajr;
  check("Maghrib < midnight < last third < next Fajr", t.maghrib < night.midnight && night.midnight < night.lastThird && night.lastThird < nextFajr);
  const sunnah = getSunnahTimes(day, calc);
  check("Duha: after sunrise, ends before Dhuhr", sunnah.duha.start > t.sunrise && sunnah.duha.end < t.dhuhr && sunnah.duhaBest > sunnah.duha.start && sunnah.duhaBest < sunnah.duha.end);
  const w = getPrayerWindows(day, calc);
  check("windows: Fajr ends at sunrise, Isha at midnight", w.fajr.getTime() === t.sunrise.getTime() && w.isha.getTime() === night.midnight.getTime());
  void tz;
}

// 10. Qibla bearings and distances (reference: adhan / published values).
for (const [name, lat, lng, bearing, km] of [
  ["Amsterdam", 52.37, 4.9, 125.59, 4553],
  ["New York", 40.71, -74.0, 58.49, 10300],
  ["Sydney", -33.87, 151.21, 277.5, 13236],
  ["Jakarta", -6.2, 106.85, 295.15, 7920],
] as const) {
  const b = qiblaDirection(lat, lng);
  const d = distanceToMakkahKm(lat, lng);
  check(`qibla ${name} ≈ ${bearing}°`, Math.abs(b - bearing) < 0.2, b.toFixed(2));
  check(`distance ${name} ≈ ${km} km`, Math.abs(d - km) / km < 0.01, `${d}`);
}

// 11. Moon & crescent.
{
  const m = getMoonInsights(new Date(2026, 9, 15, 12));
  check("next full moon 26 Oct 2026", m.nextFull.getUTCMonth() === 9 && m.nextFull.getUTCDate() === 26, m.nextFull.toISOString());
  check("next new moon 9 Nov 2026", m.nextNew.getUTCMonth() === 10 && m.nextNew.getUTCDate() === 9, m.nextNew.toISOString());
  check("15 Oct: waxing crescent", m.phaseName === "Waxing Crescent", m.phaseName);
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const watch = getCrescentWatch(new Date("2027-02-05T12:00:00Z"), calc, 52.37, 4.9, "Europe/Amsterdam");
  check("crescent watch around 6 Feb 2027", watch.evenings.length === 3 && watch.conjunction.getUTCDate() === 6 && watch.conjunction.getUTCMonth() === 1);
  check("evening of conjunction not visible", watch.evenings[0].forecast.verdict === "impossible" || watch.evenings[0].forecast.verdict === "unlikely");
  check("evening after: visible with aid or better", ["likely", "easy", "optics"].includes(watch.evenings[1].forecast.verdict), watch.evenings[1].forecast.verdict);
  const invalid = forecastCrescent(new Date(NaN), 52.37, 4.9);
  check("forecast handles invalid sunset", invalid === null);
}

// Ramadan mode.
{
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const ramadan = getRamadanCalendar(new Date(2026, 10, 28, 12), calc, "ummalqura", 0, 10);
  check("next Ramadan is found", ramadan !== null);
  if (ramadan) {
    const first = ramadan.days[0];
    check(
      "Ramadan 1448 starts 8 Feb 2027 (Umm al-Qura)",
      ramadan.year === 1448 && first.day.getMonth() === 1 && first.day.getDate() === 8,
      first.day.toDateString()
    );
    check("Ramadan has 29 or 30 days", ramadan.days.length === 29 || ramadan.days.length === 30, String(ramadan.days.length));
    check("days are numbered 1..n", ramadan.days.every((entry, index) => entry.number === index + 1));
    check("imsak is 10 min before Fajr", ramadan.days.every((entry) => entry.fajr.getTime() - entry.imsak.getTime() === 600000));
    check("iftar after Fajr every day", ramadan.days.every((entry) => entry.iftar.getTime() > entry.fajr.getTime()));
    const inside = getRamadanCalendar(shiftDay(first.day, 10), calc, "ummalqura", 0, 10);
    check("inside Ramadan returns the same month", inside !== null && inside.days[0].day.getTime() === first.day.getTime());

    const fastDay = shiftDay(first.day, 3);
    const times = calc(fastDay);
    const midday = getFastState(new Date(times.dhuhr.getTime()), fastDay, calc, 10);
    check("fasting at Dhuhr", Boolean(midday?.fasting) && midday!.progress > 0.2 && midday!.progress < 0.8);
    const evening = getFastState(new Date(times.maghrib.getTime() + 3600000), fastDay, calc, 10);
    check(
      "after iftar the card moves to tomorrow",
      Boolean(evening && !evening.fasting && evening.fastDay.getDate() === shiftDay(fastDay, 1).getDate())
    );
    const night = getFastState(new Date(times.fajr.getTime() - 3600000), fastDay, calc, 10);
    check("before Fajr it is the same day's fast", Boolean(night && !night.fasting && night.fastDay.getDate() === fastDay.getDate()));
    const eve = getFastState(new Date(times.dhuhr.getTime()), shiftDay(first.day, -1), calc, 10, true);
    check("eve of Ramadan points at the first fast", Boolean(eve && eve.fastDay.getDate() === first.day.getDate()));
  }
  check(
    "odd nights of the last ten",
    [20, 22, 24, 26, 28].every(isOddLastTenNight) && ![19, 21, 29, 10].some(isOddLastTenNight)
  );
  check("old settings get Ramadan defaults", normalizeSettings({ theme: "dark" }).ramadan.imsakMinutes === 10);
}

// Backup files.
{
  const good = JSON.stringify({
    app: "orbit",
    version: 1,
    createdAt: "2026-11-28T12:00:00.000Z",
    data: {
      "orbit:tracker": { "2026-11-27": ["fajr", "isha"] },
      "orbit:places": { places: [{}, {}], counted: [] },
      "orbit:unknown": { x: 1 },
    },
  });
  const parsed = parseBackup(good);
  const summary = summarizeBackup(parsed);
  check("backup: counts prayers and places", summary.prayersLogged === 2 && summary.places === 2 && !summary.hasSettings);
  check("backup: unknown keys are dropped", !("orbit:unknown" in parsed.data));
  const rejects = (text: string) => {
    try {
      parseBackup(text);
      return false;
    } catch {
      return true;
    }
  };
  check("backup: rejects non-JSON", rejects("hello"));
  check("backup: rejects other apps", rejects(JSON.stringify({ app: "other", version: 1, data: {} })));
  check("backup: rejects newer versions", rejects(JSON.stringify({ app: "orbit", version: 2, data: {} })));
}

// ---------- Onboarding, travel ----------
{
  check("onboarding: fresh install is not onboarded", DEFAULT_SETTINGS.onboarded === false && normalizeSettings(null).onboarded === false);
  check("onboarding: existing users skip it", normalizeSettings({ prayerMethod: "egyptian" }).onboarded === true);
  check("onboarding: finished stays finished", normalizeSettings({ onboarded: true }).onboarded === true);
  check("onboarding: new settings get defaults", normalizeSettings({}).travel.thresholdKm === 80 && normalizeSettings({}).jumuah.enabled);
  check("method: Makkah → Umm al-Qura", recommendMethod("Asia/Riyadh") === "umm");
  check("method: Istanbul → Turkey", recommendMethod("Europe/Istanbul") === "turkey");
  check("method: Karachi → Karachi", recommendMethod("Asia/Karachi") === "karachi");
  check("method: New York → Moonsighting", recommendMethod("America/New_York") === "moonsighting");
  check("method: Amsterdam → MWL", recommendMethod("Europe/Amsterdam") === "mwl");
  check("method: unknown → MWL", recommendMethod("") === "mwl");

  const amsterdam = { latitude: 52.37, longitude: 4.9 };
  check("travel: no home, no card", getTravelInfo(null, amsterdam, 80) === null);
  check("travel: at home is not travelling", getTravelInfo(amsterdam, { latitude: 52.4, longitude: 4.95 }, 80)?.traveling === false);
  const rotterdam = getTravelInfo(amsterdam, { latitude: 51.92, longitude: 4.48 }, 80);
  check("travel: Rotterdam (~57 km) is not travel", rotterdam !== null && !rotterdam.traveling && rotterdam.distanceKm > 50 && rotterdam.distanceKm < 65, String(rotterdam?.distanceKm));
  const london = getTravelInfo(amsterdam, { latitude: 51.51, longitude: -0.13 }, 80);
  check("travel: London (~357 km) is travel", london !== null && london.traveling && Math.abs(london.distanceKm - 357) < 10, String(london?.distanceKm));

  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const day = new Date(2026, 10, 29, 12);
  const times = calc(day);
  const windows = getCombinedWindows(day, calc);
  check("jamʿ: Dhuhr+Asr runs from Dhuhr to Maghrib", +windows.dhuhrAsr.start === +times.dhuhr && +windows.dhuhrAsr.end === +times.maghrib);
  check("jamʿ: Maghrib+Isha ends after Isha", +windows.maghribIsha.start === +times.maghrib && windows.maghribIsha.end > times.isha);
}

// ---------- Tracker stats ----------
{
  const all = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
  const today = new Date(2026, 10, 29, 12);
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  // Logging started 10 days ago; full days except 4 days ago (no Asr); today only Fajr so far.
  const log: Record<string, string[]> = {};
  for (let i = 1; i <= 9; i += 1) log[key(shiftDay(today, -i))] = i === 4 ? ["fajr", "dhuhr", "maghrib", "isha"] : [...all];
  log[key(today)] = ["fajr"];
  const stats = getTrackerStats((d) => (log[key(d)] ?? []) as never, today);
  check("stats: current streak runs to yesterday while today is open", stats.currentStreak === 3, String(stats.currentStreak));
  check("stats: best streak", stats.bestStreak === 5, String(stats.bestStreak));
  check("stats: Fajr streak includes today", stats.fajrStreak === 10, String(stats.fajrStreak));
  check("stats: only days since logging began count", stats.days === 10, String(stats.days));
  check("stats: full days", stats.fullDays === 8, String(stats.fullDays));
  // Seen after today's Isha is over: 50 prayers, of which one Asr and today's other four weren't marked.
  const calcS = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const first = firstRecord(log as never, {}, []);
  const ten = Array.from({ length: 10 }, (_, i) => shiftDay(today, i - 9));
  const sorted = sortPrayers(ten, { getDone: (d) => (log[key(d)] ?? []) as never, getPaused: () => [], saidNo: () => false, first, combining: false }, calcS(shiftDay(today, 1)).fajr, calcS);
  check("stats: totals", countGroups(sorted).marked === 45 && countGroups(sorted).notMarked === 5 && sorted.length === 50, JSON.stringify(countGroups(sorted)));
  check("stats: Asr is missing most, but one time more is no pattern", markedOf(sorted, "asr").marked === 8 && markedOf(sorted, "dhuhr").marked === 9 && leastLogged(sorted) === null);
  const empty = getTrackerStats(() => [], today);
  check("stats: empty log", empty.days === 0 && empty.currentStreak === 0 && empty.late === 0);
}

// ---------- Arabic UI ----------
{
  const dirs = ["src/components/orbit", "src/lib/orbit", "src/services", "src"];
  const files = dirs.flatMap((dir) =>
    readdirSync(dir)
      .filter((file) => /\.(ts|tsx)$/.test(file))
      .map((file) => `${dir}/${file}`)
  );
  // index.css turns arrows around; an icon that turns itself as well points the wrong way.
  const twice = files.filter((file) => /(Chevron|Arrow)(Left|Right)\b[^>]*rtl:/.test(readFileSync(file, "utf8")));
  check("arabic: arrows turn around once", twice.length === 0, twice.join(", "));
  const missing = new Set<string>();
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/\b(?:t|tr)\("((?:[^"\\]|\\.)*)"/g)) {
      const key = JSON.parse(`"${match[1]}"`);
      if (!(key in AR)) missing.add(key);
    }
  }
  check("arabic: every t() string has a translation", missing.size === 0, [...missing].slice(0, 5).join(" | "));
  check("arabic: placeholders survive", Object.entries(AR).every(([en, ar]) => (en.match(/\{\w+\}/g) ?? []).every((p) => ar.includes(p))));
  await ensureLanguage("ar");
  setLanguage("ar");
  check("arabic: t() translates and fills", translate("{prayer} in {time}", { prayer: "الفجر", time: "5د" }) === "الفجر بعد 5د");
  check("arabic: unknown text falls back to English", translate("Something new") === "Something new");
  setLanguage("en");
  check("english: t() is identity", translate("Prayer tracker") === "Prayer tracker");
}

// ---------- 1.2: history, places, timetable, calendar, plurals ----------
{
  // A1: old history survives saving; only empty days go.
  const log = { "2024-1-5": ["fajr"], "2026-11-28": ["fajr", "isha"], "2026-11-27": [] } as never;
  const kept = prune(log);
  check("history: old days are kept", "2024-1-5" in kept && "2026-11-28" in kept && !("2026-11-27" in kept));

  // A2: daily counters follow the selected place's calendar.
  const instant = new Date(Date.UTC(2026, 10, 29, 12, 0)); // noon UTC, already 30 Nov in Kiribati
  setAppTimeZone("Pacific/Kiritimati");
  check("app day: follows the selected place", appToday(instant).getDate() === 30, String(appToday(instant)));
  setAppTimeZone("America/Los_Angeles");
  check("app day: behind UTC too", appToday(instant).getDate() === 29);
  setAppTimeZone(undefined);

  // B5: offline time zones.
  check("time zone: Amsterdam", (await resolveTimeZone(52.37, 4.9)) === "Europe/Amsterdam");
  check("time zone: Makkah", (await resolveTimeZone(21.42, 39.83)) === "Asia/Riyadh");
  check("time zone: New York", (await resolveTimeZone(40.71, -74.0)) === "America/New_York");

  // B9: mosque timetable.
  const csv = [
    "Date,Fajr,Shuruq,Dhuhr,Asr,Maghrib,Isha",
    "2026-12-01,06:30,08:30,12:35,14:10,16:30,18:15",
    "02/12/2026;06:31;08:31;12:35;14:10;16:29;18:15",
    "not a row",
    "2026-12-03,06:32,,12:36,14:10,16:29,18:14",
  ].join("\n");
  const parsed = parseTimetable(csv);
  check("timetable: both date formats", parsed.days === 3 && "2026-12-1" in parsed.rows && "2026-12-2" in parsed.rows, String(parsed.days));
  check("timetable: bad lines reported", parsed.errors.length === 1, JSON.stringify(parsed.errors));
  check("timetable: missing cell skipped, row kept", parsed.rows["2026-12-3"].sunrise === undefined && parsed.rows["2026-12-3"].fajr === "06:32");
  const base = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const mosque = withTimetable(base, { name: "Test", enabled: true, rows: parsed.rows }, "Europe/Amsterdam");
  const dec1 = new Date(2026, 11, 1, 12);
  const fajr = mosque(dec1).fajr;
  check("timetable: overrides on covered days", formatClock(fajr, "Europe/Amsterdam") === "06:30", formatClock(fajr, "Europe/Amsterdam"));
  check("timetable: keeps calculated times elsewhere", +mosque(new Date(2026, 11, 10, 12)).fajr === +base(new Date(2026, 11, 10, 12)).fajr);
  check("timetable: off means calculated", withTimetable(base, { name: "x", enabled: false, rows: parsed.rows }, "Europe/Amsterdam") === base);

  // B8: calendar export.
  const ics = buildCalendar({ calc: base, from: dec1, days: 3, locationLabel: "Amsterdam, NL", hijriMethod: "ummalqura", hijriAdjustment: 0, now: dec1 });
  const icsLines = ics.split("\r\n");
  check("ics: calendar wrapper and CRLF", icsLines[0] === "BEGIN:VCALENDAR" && ics.endsWith("END:VCALENDAR\r\n"));
  check("ics: 15 prayer events for 3 days", (ics.match(/BEGIN:VEVENT/g) ?? []).length >= 15 && (ics.match(/UID:orbit-2026/g) ?? []).length === 15);
  check("ics: lines at most 75 octets", icsLines.every((line) => new TextEncoder().encode(line).length <= 75));
  check("ics: UTC times", /DTSTART:\d{8}T\d{6}Z/.test(ics));
  check("ics: escapes text", icsEscape("a,b;c\\d") === "a\\,b\\;c\\\\d" && ics.includes("Amsterdam\\, NL"));

  // B1: richer stats.
  const today = new Date(2026, 10, 29, 12);
  const k = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const full = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const history: Record<string, string[]> = { [k(today)]: full, [k(shiftDay(today, -1))]: full };
  const rich = getTrackerStats((d) => (history[k(d)] ?? []) as never, today, {
    getQuality: (d, p) => (p === "fajr" ? "jamaah" : p === "asr" && k(d) === k(today) ? "late" : "ontime"),
    getSunnah: (d) => (k(d) === k(today) ? ["witr", "duha"] : ["fajr2"]),
  });
  check("stats: marked late", rich.late === 1, String(rich.late));
  check("stats: jamāʿah count", rich.jamaah === 2, String(rich.jamaah));
  check("stats: sunnah this week", rich.sunnahWeek === 8, String(rich.sunnahWeek));

  // C1: Arabic plurals.
  check("plural: English", tn("{n} place", "{n} places", 1) === "1 place" && tn("{n} place", "{n} places", 3) === "3 places");
  await ensureLanguage("ar");
  setLanguage("ar");
  const forms = [0, 1, 2, 3, 11, 100].map((n) => tn("{n} place", "{n} places", n));
  check("plural: Arabic six forms", forms.join("|") === "لا أماكن|مكان واحد|مكانان|3 أماكن|11 مكانًا|100 مكان", forms.join("|"));
  setLanguage("en");
  const missingPlurals = new Set<string>();
  for (const dir of ["src/components/orbit", "src/lib/orbit", "src"]) {
    for (const file of readdirSync(dir).filter((f) => /\.tsx?$/.test(f))) {
      for (const match of readFileSync(`${dir}/${file}`, "utf8").matchAll(/\btn\("(?:[^"\\]|\\.)*",\s*"((?:[^"\\]|\\.)*)"/g)) {
        if (!(JSON.parse(`"${match[1]}"`) in AR_PLURALS)) missingPlurals.add(match[1]);
      }
    }
  }
  // Orbit knows what was marked, not what was said.
  const claims = ["Said", "{n} of {total} said", "Morning, complete", "Evening, complete", "The morning adhkār are complete", "The evening adhkār are complete", "The after-prayer adhkār are complete."];
  check("adhkār: no text of Orbit says that something was said", claims.every((key) => !(key in AR)), claims.filter((key) => key in AR).join(" | "));
  check("plural: every tn() has Arabic forms", missingPlurals.size === 0, [...missingPlurals].join(" | "));
}

// ---------- 1.3 UX settings ----------
{
  const fresh = normalizeSettings({ prayerMethod: "mwl" });
  check("ux: Today cards on by default", fresh.todayCards.reminder && fresh.todayCards.insights && fresh.showMeanings);
  check("ux: partial Today-cards patch keeps the rest", normalizeSettings({ todayCards: { insights: false } as never }).todayCards.reminder === true);
  setShowMeanings(false);
  check("ux: meanings always shown in English", showEnglishMeanings() === true);
  await ensureLanguage("ar");
  setLanguage("ar");
  check("ux: meanings can be hidden in Arabic", showEnglishMeanings() === false);
  setShowMeanings(true);
  check("ux: and shown again", showEnglishMeanings() === true);
  setLanguage("en");
}

// ---------- 1.4 ----------
{
  const night = { start: "23:00", end: "05:00" };
  check("quiet: crosses midnight", inQuietHours("23:30", night) && inQuietHours("04:59", night) && !inQuietHours("05:00", night) && !inQuietHours("12:30", night));
  const day = { start: "09:00", end: "17:00" };
  check("quiet: same-day window", inQuietHours("12:30", day) && !inQuietHours("08:59", day) && !inQuietHours("17:00", day));
  check("quiet: empty window never mutes", !inQuietHours("10:00", { start: "10:00", end: "10:00" }));
  check("elevation: none means no shift", elevationMinutes(0, 52) === 0);
  check("elevation: 100 m in Amsterdam ≈ 2 min", elevationMinutes(100, 52.37) === 2, String(elevationMinutes(100, 52.37)));
  check("elevation: 1000 m at the equator ≈ 4 min", elevationMinutes(1000, 0) === 4, String(elevationMinutes(1000, 0)));
  const am = matchKnownCities("am").map((c) => c.name);
  check("cities: name prefixes come first", am[0].startsWith("Am") && am.includes("Amsterdam") && am.includes("Amman"), am.join(","));
  check("cities: by country too", matchKnownCities("netherl").length >= 4);
  check("cities: too short means none", matchKnownCities("a").length === 0);
}

// ---------- 1.5 features ----------
{
  const hijri = (month: number, day: number) => ({ year: 1448, month, day, monthName: "" }) as never;
  check("fast: Monday", sunnahFastReason(new Date(2026, 10, 30, 12), hijri(6, 20)) === "Monday");
  check("fast: white day beats weekday", sunnahFastReason(new Date(2026, 10, 30, 12), hijri(6, 14))?.startsWith("A white day") === true);
  check("fast: Arafah", sunnahFastReason(new Date(2027, 4, 15, 12), hijri(12, 9)) === "The Day of Arafah");
  check("fast: none in Ramadan or on Eid", sunnahFastReason(new Date(2026, 10, 30, 12), hijri(9, 14)) === null && sunnahFastReason(new Date(2026, 10, 30, 12), hijri(10, 1)) === null);
  check("fast: none on the days of tashrīq", sunnahFastReason(new Date(2026, 10, 30, 12), hijri(12, 13)) === null);

  const ramadan = nextHijriOccurrence(9, 1, new Date(2026, 10, 29, 12), "ummalqura", 0);
  check("hijri date: 1 Ramadan 1448 is 8 Feb 2027", ramadan !== null && ramadan.getFullYear() === 2027 && ramadan.getMonth() === 1 && ramadan.getDate() === 8, String(ramadan));

  const calcA = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const reminders = buildDayReminders({ calc: calcA, hijriMethod: "ummalqura", hijriAdjustment: 0, fasting: true, hawl: null });
  const sunday = reminders(new Date(2026, 10, 29, 12)); // Monday follows
  check("reminders: evening before a Monday fast", sunday.some((r) => r.key === "fast") && sunday[0].at > calcA(new Date(2026, 10, 29, 12)).isha);

  const z = zakatDue({ cash: 10000, gold: 0, investments: 2000, owedToYou: 0, debts: 2000, pricePerGram: 1, basis: "silver" });
  check("zakāt: 2.5 % of net above the niṣāb", z.net === 10000 && z.reaches && z.due === 250);
  check("zakāt: below the niṣāb is nothing", zakatDue({ cash: 500, gold: 0, investments: 0, owedToYou: 0, debts: 0, pricePerGram: 1, basis: "silver" }).due === 0);
  check("zakāt: gold niṣāb is 85 g", zakatDue({ cash: 0, gold: 0, investments: 0, owedToYou: 0, debts: 0, pricePerGram: 100, basis: "gold" }).nisab === 8500);

  const plan = qadaPlan(100, 5, new Date(2026, 10, 29, 12));
  check("qaḍāʾ: 100 at 5 a day is 20 days", plan.days === 20 && plan.finish.getDate() === 18 && plan.finish.getMonth() === 11);

  const eclipses = upcomingEclipses(52.37, 4.9, new Date(2026, 10, 29));
  check("eclipse: 2 Aug 2027 solar eclipse seen from Amsterdam", eclipses.some((e) => e.kind === "solar" && e.peak.toISOString().startsWith("2027-08-02")));
  check("eclipse: 31 Dec 2028 total lunar eclipse", eclipses.some((e) => e.kind === "lunar" && e.type === "total" && e.peak.toISOString().startsWith("2028-12-31")));

  const mid = greatCirclePoint(0, 0, 0, 90, 0.5);
  check("great circle: midpoint on the equator", Math.abs(mid.latitude) < 1e-9 && Math.abs(mid.longitude - 45) < 1e-9);
  const flight = flightPrayers({
    from: { latitude: 52.31, longitude: 4.76 },
    to: { latitude: 25.25, longitude: 55.36 },
    depart: new Date(Date.UTC(2026, 11, 1, 13, 0)),
    minutes: 390,
  });
  check("flight: Amsterdam–Dubai afternoon has Asr, Maghrib, Isha", flight.events.map((e) => e.key).join(",") === "asr,maghrib,isha", flight.events.map((e) => e.key).join(","));
  check("flight: distance ≈ 5,170 km", Math.abs(flight.distanceKm - 5170) < 60, String(flight.distanceKm));

  check("sky moment: nothing in daylight", skyMomentNow(new Date(Date.UTC(2026, 10, 29, 12)), 52.37, 4.9, 180) === null);
}

// ---------- Rasd al-Qibla, simple mode ----------
{
  const transits = nextKaabaTransits(new Date(Date.UTC(2027, 0, 1)), 2);
  const iso = transits.map((x) => x.time.toISOString());
  check("kaʿbah: two transits in 2027", transits.length === 2, iso.join(","));
  check("kaʿbah: late May", iso[0]?.startsWith("2027-05-27") || iso[0]?.startsWith("2027-05-28"), iso[0]);
  check("kaʿbah: mid July", iso[1]?.startsWith("2027-07-15") || iso[1]?.startsWith("2027-07-16"), iso[1]);
  check("kaʿbah: near Makkah noon", transits.every((x) => x.time.getUTCHours() === 9 && x.altitude > 89.4), iso.join(","));

  // Amsterdam: Qibla ≈ 120° (ESE). In June the sun crosses it mid-morning; in winter it rises south of it.
  const amsterdam = qiblaSunMoments(new Date(2027, 5, 15, 12), 52.37, 4.9);
  const facing = amsterdam.find((m) => m.kind === "facing");
  check("qibla sun: Amsterdam has a facing moment", facing !== undefined, JSON.stringify(amsterdam));
  if (facing) {
    const sun = sunPosition(facing.time, 52.37, 4.9);
    check("qibla sun: azimuth matches the Qibla", Math.abs(sun.azimuth - qiblaDirection(52.37, 4.9)) < 1, String(sun.azimuth));
    check("qibla sun: sun is up", facing.altitude > 5);
    check("qibla sun: mid-morning", facing.time.getUTCHours() >= 5 && facing.time.getUTCHours() <= 10, facing.time.toISOString());
  }
  check("qibla sun: none in an Amsterdam winter (sun rises south of the Qibla)", qiblaSunMoments(new Date(2026, 11, 21, 12), 52.37, 4.9).every((m) => m.kind !== "facing"));

  {
    // A Sunday in June: a Monday fast, the Qibla-sun moment and an eclipse tomorrow all compete.
    const sunday = new Date(2027, 5, 13, 12);
    const monday = shiftDay(sunday, 1);
    const busy = buildDayReminders({
      calc: createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto"),
      hijriMethod: "ummalqura",
      hijriAdjustment: 0,
      fasting: true,
      hawl: null,
      eclipseDays: new Map([[`${monday.getFullYear()}-${monday.getMonth() + 1}-${monday.getDate()}`, "Partial solar eclipse"]]),
      qiblaSun: { latitude: 52.37, longitude: 4.9, timeZone: "Europe/Amsterdam", hour12: false },
    })(sunday);
    check("reminders: the eclipse keeps its place over daily ones", busy.slice(0, 2).some((r) => r.key === "eclipse"), busy.map((r) => r.key).join(","));
    check("reminders: the daily Qibla-sun alert comes last", busy[busy.length - 1]?.key === "qibla-sun", busy.map((r) => r.key).join(","));
  }

  check("simple mode: fresh install is simple", DEFAULT_SETTINGS.simpleMode === true && DEFAULT_SETTINGS.todayCards.insights === false);
  const old = normalizeSettings({ prayerMethod: "mwl" } as never);
  check("simple mode: existing users keep everything", old.simpleMode === false && old.todayCards.insights === true && old.todayCards.reminder === true);
  const chose = normalizeSettings({ simpleMode: true, todayCards: { reminder: false, insights: false } } as never);
  check("simple mode: a saved choice is kept", chose.simpleMode === true && chose.todayCards.insights === false);
}

// ---------- Backup covers every stored key ----------
{
  const listed = new Set<string>([...BACKUP_KEYS, ...NOT_BACKED_UP]);
  const used = new Set<string>();
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(`${dir}/${entry.name}`) : /\.(ts|tsx)$/.test(entry.name) ? [`${dir}/${entry.name}`] : []
    );
  for (const file of walk("src")) {
    for (const match of readFileSync(file, "utf8").matchAll(/"(orbit:[a-z-]+)"/g)) used.add(match[1]);
  }
  const unlisted = [...used].filter((key) => !listed.has(key));
  check("backup: every stored key is backed up or deliberately skipped", unlisted.length === 0, unlisted.join(", "));
}

// ---------- Qaḍāʾ links ----------
{
  const calcQ = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const today = new Date(2026, 10, 29, 12);
  const now = new Date(2026, 10, 29, 15, 0); // after Asr began, before Maghrib
  const log: Record<string, string[]> = {
    [dayKey(shiftDay(today, -2))]: ["fajr", "dhuhr", "asr", "maghrib"], // Isha unmarked
    [dayKey(shiftDay(today, -1))]: [], // the whole day forgotten
    [dayKey(today)]: ["fajr"], // Dhuhr over, Asr still running
  };
  const getDone = (day: Date) => (log[dayKey(day)] ?? []) as never[];
  const missed = unmarkedPrayers(getDone, today, now, calcQ, []);
  check(
    "qaḍāʾ: unmarked Isha two days ago, all of the forgotten yesterday, and today's Dhuhr",
    missed.map((m) => m.prayer).join(",") === "isha,fajr,dhuhr,asr,maghrib,isha,dhuhr",
    missed.map((m) => m.key).join(",")
  );
  const added = addMissedPrayers(EMPTY_QADA, missed);
  check("qaḍāʾ: added prayers count up", added.owed.isha === 2 && added.owed.dhuhr === 2);
  check("qaḍāʾ: added prayers aren't offered again", unmarkedPrayers(getDone, today, now, calcQ, added.fromTracker).length === 0);

  // Ramadan 1447 ran 18 Feb – 19 Mar 2026 (Umm al-Qura).
  const shawwal = new Date(2026, 3, 1, 12);
  const days = ramadanDaysOf(1447, shawwal, "ummalqura", 0);
  check("ramadan: 1447 has 29 or 30 days", days.length === 29 || days.length === 30, String(days.length));
  const kept = days.slice(0, days.length - 3).map((key) => `1447:${key}`);
  const offer = unmarkedRamadanFasts(shawwal, kept, [], "ummalqura", 0);
  check("ramadan: three unmarked fasts are offered", offer?.days === 3 && offer.year === 1447, JSON.stringify(offer));
  check("ramadan: no offer once the year is settled", unmarkedRamadanFasts(shawwal, kept, [1447], "ummalqura", 0) === null);
  check("ramadan: no offer if the fast tracker wasn't used", unmarkedRamadanFasts(shawwal, [], [], "ummalqura", 0) === null);
}

// ---------- Human slips: forgot, noticed late, tapped wrong, changed my mind ----------
{
  const calcR = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const day = new Date(2026, 11, 22, 12);
  const next = shiftDay(day, 1);
  const t0 = calcR(day);
  const at = (date: Date, minutes: number) => new Date(date.getTime() + minutes * 60000);
  const midnight = getPrayerWindows(day, calcR).isha;

  // Forgot Dhuhr: whenever it is noticed, the same thing is written down.
  const fajrOnly = { done: ["fajr"] as FardKey[], q: {}, n: [] };
  const marked = markPrayers(fajrOnly, EMPTY_QADA, day, ["dhuhr"]);
  check("slips: marking later is not praying late", marked.record.q.dhuhr === undefined && marked.record.done.join() === "fajr,dhuhr");
  const answered = markPrayers(fajrOnly, EMPTY_QADA, day, ["dhuhr"], "late");
  check("slips: late is saved when the person says so", answered.record.q.dhuhr === "late");
  check("slips: changed my mind, it was on time", markPrayers(answered.record, EMPTY_QADA, day, ["dhuhr"], "ontime").record.q.dhuhr === undefined);
  check("slips: marking again keeps jamāʿah", markPrayers({ done: ["asr"], q: { asr: "jamaah" }, n: [] }, EMPTY_QADA, day, ["asr", "fajr"]).record.q.asr === "jamaah");

  check("slips: Dhuhr is over once Asr begins", !isPrayerOver(day, "dhuhr", at(t0.asr, -1), calcR) && isPrayerOver(day, "dhuhr", t0.asr, calcR));
  check("slips: Fajr is over at sunrise", isPrayerOver(day, "fajr", at(t0.sunrise, 1), calcR));
  check("slips: Isha after midnight is still in time", !isPrayerOver(day, "isha", at(midnight, 60), calcR));
  check("slips: Isha is over at Fajr", isPrayerOver(day, "isha", calcR(next).fajr, calcR));

  // What is still asked, at each moment someone might notice.
  const F: FardKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const before = { [dayKey(shiftDay(day, -1))]: F };
  const asks = (log: Record<string, FardKey[]>, prayerDay: Date, now: Date, days = 2) =>
    unmarkedPrayers((d) => log[dayKey(d)] ?? [], prayerDay, now, calcR, [], days).map((slot) => slot.key.replace(/^.*:/, "")).join();
  const noDhuhr = F.filter((key) => key !== "dhuhr");
  const moments: Array<[string, FardKey[], Date, Date]> = [
    ["in Asr", ["fajr"], day, at(t0.asr, 30)],
    ["in Maghrib", ["fajr", "asr"], day, at(t0.maghrib, 30)],
    ["after Isha", ["fajr", "asr", "maghrib"], day, at(t0.isha, 60)],
    ["after midnight", noDhuhr, day, at(midnight, 60)],
    ["the next morning", noDhuhr, next, at(calcR(next).fajr, 30)],
  ];
  for (const [name, done, prayerDay, now] of moments) {
    const asked = asks({ ...before, [dayKey(day)]: done }, prayerDay, now);
    check(`slips: forgotten Dhuhr is asked about ${name}`, asked === "dhuhr", asked);
  }
  check("slips: a prayer still running isn't asked about", asks({ ...before, [dayKey(day)]: ["fajr"] }, day, at(t0.dhuhr, 30)) === "");
  check("slips: a wholly forgotten day is asked about", asks(before, next, at(calcR(next).fajr, 5)) === F.join());
  check("slips: someone who never used the tracker isn't asked", asks({}, day, at(t0.isha, 60)) === "");
  check("slips: Today doesn't ask someone who stopped marking days ago", asks({ [dayKey(shiftDay(day, -5))]: F }, day, at(t0.isha, 60)) === "");

  // Added to qaḍāʾ, then remembered: the debt goes away again, once.
  const slot = unmarkedPrayers((d) => (d < day ? F : ["fajr"]), day, at(t0.asr, 5), calcR, []);
  const owing = addMissedPrayers({ ...EMPTY_QADA, owed: { ...EMPTY_QADA.owed, dhuhr: 4 } }, slot);
  const remembered = markPrayers(fajrOnly, owing, day, ["dhuhr"]);
  check("slips: a prayer remembered after adding it to qaḍāʾ leaves qaḍāʾ", owing.owed.dhuhr === 5 && remembered.qada.owed.dhuhr === 4 && remembered.returned.join() === "dhuhr");
  const again = markPrayers(unmarkPrayers(remembered.record, ["dhuhr"]), remembered.qada, day, ["dhuhr"]);
  check("slips: marking twice takes it off only once", again.qada.owed.dhuhr === 4);
  check("slips: marking other prayers leaves qaḍāʾ alone", markPrayers(fajrOnly, owing, day, ["asr"]).qada === owing);

  // Taking marks away, and the answer "not prayed".
  const full = { done: F, q: { fajr: "jamaah" as const, asr: "late" as const }, n: [] };
  const cleared = unmarkPrayers(full, F);
  check("slips: clearing leaves no stale late or jamāʿah", cleared.done.length === 0 && Object.keys(cleared.q).length === 0);
  check("slips: the day before clearing is untouched, so Undo restores all of it", full.done.length === 5 && full.q.fajr === "jamaah");
  const no = unmarkPrayers(fajrOnly, ["dhuhr"], true);
  check("slips: not prayed is remembered as an answer", no.n.join() === "dhuhr" && !no.done.includes("dhuhr"));
  const yes = markPrayers(no, EMPTY_QADA, day, ["dhuhr"]);
  check("slips: and can still change to prayed", yes.record.n.length === 0 && yes.record.done.includes("dhuhr"));
}

// ---------- Qaḍāʾ: once something was made up, Orbit can't know which prayer that was ----------
{
  const { askedByPause, releasePaused } = await import("../src/lib/orbit/pause");
  const dayX = new Date(2026, 11, 20, 12);
  const dayY = new Date(2026, 11, 21, 12);
  const slot = (day: Date, prayer: FardKey) => ({ day, prayer, key: `${dayKey(day)}:${prayer}` });
  const none = { done: [] as FardKey[], q: {}, n: [] as FardKey[] };
  const two = addMissedPrayers(EMPTY_QADA, [slot(dayX, "fajr"), slot(dayY, "fajr")]);
  const one = { ...two, owed: { ...two.owed, fajr: 1 }, madeUp: 1 };
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

  const marked = markPrayers(none, one, dayX, ["fajr"]);
  check("qaḍāʾ made up: marking a prayer doesn't lower the counter by itself", marked.record.done.join() === "fajr" && same(marked.qada, one), JSON.stringify(marked.qada));
  const pauseX = { from: { day: dayKey(dayX), prayer: "fajr" as const }, until: { day: dayKey(dayX), prayer: "dhuhr" as const } };
  check("qaḍāʾ made up: a pause entered later doesn't lower the counter by itself", same(releasePaused(one, [pauseX]), one), JSON.stringify(releasePaused(one, [pauseX])));
  const keyX = `${dayKey(dayX)}:fajr`;
  check("qaḍāʾ made up: both ask about that prayer", marked.asked.join() === keyX && marked.returned.length === 0 && askedByPause(one, [], [pauseX]).join() === keyX);

  // Nothing made up yet: it comes off by itself, and nothing is asked.
  const plain = markPrayers(none, two, dayX, ["fajr"]);
  check("qaḍāʾ: nothing made up yet, a marked prayer comes off", plain.qada.owed.fajr === 1 && !plain.qada.fromTracker.includes(keyX) && plain.returned.join() === "fajr" && plain.asked.length === 0);
  check("qaḍāʾ: nothing made up yet, a paused prayer comes off", same(releasePaused(two, [pauseX]), plain.qada) && askedByPause(two, [], [pauseX]).length === 0);

  // Taking it off: once, never below 0, and Undo brings back exactly what was there.
  const three = { ...two, owed: { ...two.owed, fajr: 2 }, madeUp: 1 };
  const off = takeOffQada(three, marked.asked);
  check("qaḍāʾ take off: lowers that prayer once", off.owed.fajr === 1 && off.fromTracker.join() === `${dayKey(dayY)}:fajr` && off.madeUp === 1);
  check("qaḍāʾ take off: not twice", takeOffQada(off, marked.asked) === off);
  const empty = { ...one, owed: { ...one.owed, fajr: 0 } };
  check("qaḍāʾ take off: never below 0, and Undo leaves it at 0", takeOffQada(empty, [keyX]).owed.fajr === 0 && same(putBackOnQada(takeOffQada(empty, [keyX]), empty), empty));
  check("qaḍāʾ take off: Undo restores everything", same(putBackOnQada(off, three), three));
  check("qaḍāʾ take off: Undo keeps a fast changed since", putBackOnQada({ ...off, fastsOwed: 3 }, three).fastsOwed === 3);
  const later = { ...three, owed: { ...three.owed, fajr: 7, asr: 2 }, madeUp: 4 };
  const newest = takeOffQada(later, marked.asked);
  check("qaḍāʾ take off: works on the counter as it is now", newest.owed.fajr === 6 && newest.owed.asr === 2 && newest.madeUp === 4);

  // What is asked, in Arabic: the pronoun follows how many are asked about.
  const forms = (key: string) => [1, 2, 3, 11].map((n) => { const all = AR_PLURALS[key] ?? {}; return all[new Intl.PluralRules("ar").select(n)] ?? all.other; });
  check("qaḍāʾ question: Arabic for 1, 2, 3 and 11", same(forms("Did you already make them up?"), ["هل سبق أن قضيتها؟", "هل سبق أن قضيتهما؟", "هل سبق أن قضيتها؟", "هل سبق أن قضيتها؟"]) && same(forms("No, take them off"), ["لا، احذفها من القضاء", "لا، احذفهما من القضاء", "لا، احذفها من القضاء", "لا، احذفها من القضاء"]));
  const unused = ["Take them off", "They are still on your qaḍāʾ.", "{n} of them are still on your qaḍāʾ.", "{n} prayers in this pause are still on your qaḍāʾ.", "of 35 this week", "of {total}, the rest paused"];
  check("qaḍāʾ question and week total: the old texts are gone", unused.every((key) => !(key in AR_PLURALS) && !(key in AR)));

  // Marked, unmarked, marked again: asked again while it is on the list, never after it was taken off.
  const unmarkedAgain = unmarkPrayers(marked.record, ["fajr"]);
  check("qaḍāʾ made up: unmarking leaves the counter, marking again asks again", same(unmarkedAgain, none) && markPrayers(unmarkedAgain, marked.qada, dayX, ["fajr"]).asked.join() === keyX);
  const afterOff = markPrayers(unmarkedAgain, off, dayX, ["fajr"]);
  check("qaḍāʾ made up: once taken off, marking again asks nothing", afterOff.asked.length === 0 && afterOff.returned.length === 0 && afterOff.qada === off);
  check("qaḍāʾ made up: changing how it was prayed doesn't ask again", markPrayers(marked.record, one, dayX, ["fajr"], "late").asked.length === 0);
  const late = markPrayers(none, one, dayX, ["fajr"], "late");
  check("qaḍāʾ made up: answered as late, it still asks", late.record.q.fajr === "late" && late.asked.join() === keyX && late.qada === one);

  // Several at once, of different kinds, and one that was never added.
  const mixed = { ...addMissedPrayers(EMPTY_QADA, [slot(dayX, "fajr"), slot(dayX, "asr"), slot(dayY, "asr")]), madeUp: 2 };
  const many = markPrayers(none, mixed, dayX, ["fajr", "dhuhr", "asr"]);
  const manyOff = takeOffQada(mixed, many.asked);
  check("qaḍāʾ made up: several at once are one question", many.added.length === 3 && many.asked.join() === `${keyX},${dayKey(dayX)}:asr` && many.qada === mixed);
  check("qaḍāʾ take off: each kind is lowered once", manyOff.owed.fajr === 0 && manyOff.owed.asr === 1 && manyOff.owed.dhuhr === 0 && manyOff.fromTracker.join() === `${dayKey(dayY)}:asr`);
  const never = markPrayers(none, one, dayX, ["isha"]);
  check("qaḍāʾ made up: a prayer that was never added asks nothing", never.asked.length === 0 && never.qada === one);

  // Pauses: only the one that was entered or changed is asked about.
  const pauseY = { from: { day: dayKey(dayY), prayer: "fajr" as const }, until: null };
  check("qaḍāʾ made up: an older pause isn't asked about again", askedByPause(one, [pauseX], [pauseX, pauseY]).join() === `${dayKey(dayY)}:fajr` && askedByPause(one, [pauseX, pauseY], [pauseX]).length === 0);
  check("qaḍāʾ made up: a changed pause is asked about", askedByPause(one, [pauseY], [{ ...pauseY, until: { day: dayKey(dayY), prayer: "dhuhr" as const } }]).join() === `${dayKey(dayY)}:fajr`);

  // A backup from before these fields existed.
  const old = mergeStored(EMPTY_QADA, { owed: { fajr: 3, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 } });
  const fromOld = markPrayers(none, old, dayX, ["fajr"]);
  check("qaḍāʾ: an older backup loads, and nothing counts as made up", old.owed.fajr === 3 && fromOld.qada === old && fromOld.asked.length === 0 && releasePaused(old, [pauseX]) === old);
  const oldAdded = mergeStored(EMPTY_QADA, { owed: two.owed, fromTracker: two.fromTracker });
  check("qaḍāʾ: an older backup without madeUp takes a marked prayer off", markPrayers(none, oldAdded, dayX, ["fajr"]).qada.owed.fajr === 1 && releasePaused(oldAdded, [pauseX]).owed.fajr === 1);
  const text = JSON.stringify({ app: "orbit", version: 1, data: { "orbit:qada": { owed: two.owed, fastsOwed: 2 } } });
  const restored = mergeStored(EMPTY_QADA, parseBackup(text).data["orbit:qada"]);
  check("qaḍāʾ: an older backup file loads, with nothing made up", restored.owed.fajr === 2 && restored.fastsOwed === 2 && restored.madeUp === 0 && restored.fromTracker.length === 0 && markPrayers(none, restored, dayX, ["fajr"]).asked.length === 0);
}

// ---------- Right now: one thing that fits the moment ----------
{
  const { momentsNow } = await import("../src/lib/orbit/rightNow");
  const { setAppDayStart, setAppTimeZone, worshipDay } = await import("../src/lib/orbit/time");
  const calcR = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const at = (date: Date, minutes: number) => new Date(date.getTime() + minutes * 60000);
  const ids = (now: Date, today: Date, extra: Partial<Parameters<typeof momentsNow>[0]> = {}) =>
    momentsNow({ now, today, calc: calcR, hijriMethod: "ummalqura", hijriAdjustment: 0, jumuah: true, weeklyFasts: false, done: [], hidden: [], ...extra })
      .map((moment) => moment.id)
      .join();
  const hijriDay = (date: Date) => getHijriParts(date, "ummalqura", 0);
  // A plain Wednesday, away from the white days.
  let plain = new Date(2026, 10, 1, 12);
  while (plain.getDay() !== 3 || hijriDay(plain).day < 17 || hijriDay(plain).day > 28) plain = shiftDay(plain, 1);
  const t = calcR(plain);
  check("now: morning adhkār from Fajr to Dhuhr", ids(at(t.fajr, 1), plain) === "morning" && ids(at(t.dhuhr, -1), plain) === "morning" && ids(at(t.dhuhr, 1), plain) === "");
  check("now: evening adhkār from Asr", ids(at(t.asr, 1), plain) === "evening" && ids(at(t.isha, 1), plain) === "evening");
  check("now: nothing once it is said", ids(at(t.asr, 1), plain, { done: ["evening"] }) === "");
  check("now: nothing once it is put away", ids(at(t.asr, 1), plain, { hidden: ["evening"] }) === "");
  const midnight = getPrayerWindows(plain, calcR).isha;
  check("now: the evening ends at the middle of the night", ids(at(midnight, -1), plain) === "evening" && !ids(at(midnight, 1), midnight.getDate() === plain.getDate() ? plain : shiftDay(plain, 1)).includes("evening"));
  check("now: Thursday's fast only for people who want the weekly ones", ids(at(t.isha, 1), plain, { weeklyFasts: true }) === "fast,evening");
  check("now: what is half done stays in front", ids(at(t.isha, 1), plain, { weeklyFasts: true, begun: ["evening"] }) === "evening,fast");
  check("now: before Isha the evening adhkār come first", ids(at(t.maghrib, 1), plain, { weeklyFasts: true }) === "evening,fast");
  const thursday = shiftDay(plain, 1);
  const suhoor = momentsNow({ now: at(calcR(thursday).fajr, -60), today: thursday, calc: calcR, hijriMethod: "ummalqura", hijriAdjustment: 0, jumuah: true, weeklyFasts: true, done: [], hidden: [] });
  check("now: before Fajr the fast is today's", suhoor[0]?.id === "fast" && dayKey(suhoor[0].fastDay!) === dayKey(thursday) && +suhoor[0].until === +calcR(thursday).fajr);
  const friday = shiftDay(plain, 2);
  const f = calcR(friday);
  check("now: al-Kahf on Friday after the morning adhkār", ids(at(f.sunrise, 1), friday) === "morning,kahf" && ids(at(f.dhuhr, 1), friday) === "kahf");
  check("now: Friday's last hour comes before everything", ids(at(f.maghrib, -30), friday) === "last-hour,evening,kahf" && !ids(at(f.maghrib, 1), friday).includes("kahf"));
  check("now: no Friday sunnahs when they are switched off", ids(at(f.maghrib, -30), friday, { jumuah: false }) === "evening");
  let white = plain;
  while (hijriDay(white).day !== 12) white = shiftDay(white, 1);
  const w = calcR(white);
  check("now: a white day is announced the evening before", ids(at(w.isha, 1), white).startsWith("fast") && !ids(at(w.asr, 1), white).includes("fast"));
  const fifteenth = shiftDay(white, 3);
  check("now: not after the last one", !ids(at(calcR(fifteenth).isha, 1), fifteenth).includes("fast"));
  let ramadan = new Date(2027, 1, 1, 12);
  while (hijriDay(ramadan).month !== 9 || hijriDay(ramadan).day !== 13) ramadan = shiftDay(ramadan, 1);
  check("now: no sunnah fast in Ramadan", !ids(at(calcR(ramadan).isha, 1), ramadan, { weeklyFasts: true }).includes("fast"));

  // Evening adhkār begun before midnight are still there after it.
  setAppTimeZone("Europe/Amsterdam");
  setAppDayStart((day) => calcR(day).fajr);
  const late = new Date("2026-12-22T23:55:00+01:00");
  const past = new Date("2026-12-23T00:20:00+01:00");
  check("counters: midnight doesn't cut the evening off", dayKey(worshipDay(late)) === dayKey(worshipDay(past)));
  check("counters: a new day from Fajr", dayKey(worshipDay(at(calcR(new Date(2026, 11, 23, 12)).fajr, 1))) === dayKey(new Date(2026, 11, 23, 12)));
  setAppDayStart(undefined);
  setAppTimeZone(undefined);
}

// ---------- Pronunciation: the same consonants as the Arabic ----------
{
  const { adhkarFor } = await import("../src/lib/orbit/adhkar");
  const { adhkarLatin, DUA_LATIN, IFTAR_DUA } = await import("../src/lib/orbit/pronunciation");
  const LETTERS: Record<string, string> = { ب: "b", ت: "t", ث: "θ", ج: "j", ح: "ḥ", خ: "χ", د: "d", ذ: "ð", ر: "r", ز: "z", س: "s", ش: "š", ص: "ṣ", ض: "ḍ", ط: "ṭ", ظ: "ẓ", ع: "ʿ", غ: "ġ", ف: "f", ق: "q", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", و: "w", ي: "y" };
  const fromArabic = (text: string) => {
    const units = [...text.replace(/\(.*?\)/g, "").matchAll(/([\u0621-\u064A\u0671])([\u064B-\u0652\u0670]*)|(،|\.|\u06DD|\u06D6|\u06D7|\u06DA|\n)/g)];
    let out = "";
    units.forEach(([, letter, marks = ""], index) => {
      if (!letter) return;
      const next = units[index + 1];
      // The alif that carries a final -an is silent.
      const after = next?.[1] === "ا" && !next[2] && /[\u064B]/.test(marks) ? units[index + 2] : next;
      const stop = !after || !after[1];
      const vowel = /[\u064B-\u0650]/.test(marks);
      const doubled = marks.includes("\u0651");
      let sound = LETTERS[letter] ?? "";
      if (letter === "ة") sound = stop ? "h" : "t";
      // و and ي are consonants with a vowel of their own, or closing an "aw" / "ay".
      if ((letter === "و" || letter === "ي") && !vowel && !doubled) {
        const before = units[index - 1]?.[2] ?? "";
        if (!(marks.includes("\u0652") && before.includes("\u064E"))) sound = "";
      }
      // An unmarked lām or nūn melts into a doubled letter after it.
      if ((letter === "ل" || letter === "ن") && !marks && next?.[2]?.includes("\u0651")) sound = "";
      out += doubled ? sound + sound : sound;
      if (/[\u064B-\u064D]/.test(marks) && !stop) out += "n";
    });
    return out;
  };
  const fromLatin = (text: string) =>
    text
      .toLowerCase()
      .replace(/\(.*?\)/g, "")
      .replace(/kh/g, "χ").replace(/dh/g, "ð").replace(/sh/g, "š").replace(/th/g, "θ").replace(/gh/g, "ġ")
      .replace(/[^bcdfghjklmnpqrstvwxyzḥṣḍṭẓʿχðšθġ]/g, "");
  const compare = (id: string, arabic: string, latin: string | undefined) => {
    const [a, b] = [fromArabic(arabic), fromLatin(latin ?? "")];
    let from = 0;
    while (from < a.length && a[from] === b[from]) from += 1;
    check(`pronunciation: ${id}`, a === b, `Arabic …${a.slice(Math.max(0, from - 6), from + 8)} / Latin …${b.slice(Math.max(0, from - 6), from + 8)}`);
  };
  for (const session of ["morning", "evening"] as const) {
    for (const item of adhkarFor(session)) compare(`${item.id} (${session})`, item.arabic, adhkarLatin(item.id, session));
  }
  for (const group of DUA_GROUPS) for (const dua of group.duas) compare(dua.id, dua.arabic, DUA_LATIN[dua.id]);
  compare("iftar", IFTAR_DUA.arabic, IFTAR_DUA.latin);
}

// ---------- Fair records: pauses, travel, Jumuʿah, yesterday's fast ----------
{
  const { isValidPause, latestPause, pausedOn, releasePaused } = await import("../src/lib/orbit/pause");
  const { recordFast } = await import("../src/lib/orbit/ramadan");
  const { prayerLabel, setAttendsJumuah } = await import("../src/lib/orbit/schedule");
  const calcR = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const ALL: FardKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const day = new Date(2026, 11, 22, 12);
  const at = (date: Date, minutes: number) => new Date(date.getTime() + minutes * 60000);
  const point = (back: number, prayer: FardKey) => ({ day: dayKey(shiftDay(day, -back)), prayer });
  // From Asr six days ago until Dhuhr yesterday.
  const pause = { from: point(6, "asr"), until: point(1, "dhuhr") };
  const paused = (date: Date) => pausedOn([pause], date);
  check("pause: covers its first prayer, not the one prayed again", paused(shiftDay(day, -6)).join() === "asr,maghrib,isha" && paused(shiftDay(day, -1)).join() === "fajr" && paused(day).length === 0);
  check("pause: whole days in between", paused(shiftDay(day, -3)).length === 5);
  check("pause: runs on while it isn't ended", pausedOn([{ ...pause, until: null }], day).length === 5);
  check("pause: over a new year", pausedOn([{ from: { day: "2026-12-31", prayer: "isha" }, until: { day: "2027-1-1", prayer: "dhuhr" } }], new Date(2027, 0, 1, 12)).join() === "fajr");
  check("pause: the end comes after the start", isValidPause(pause) && !isValidPause({ from: pause.until, until: pause.from }) && !isValidPause({ from: pause.from, until: pause.from }));
  check("pause: the latest one is offered", latestPause([pause, { from: point(40, "fajr"), until: point(35, "fajr") }]) === pause);

  // A full record around the pause.
  const log = (date: Date): FardKey[] => (date > day ? [] : ALL.filter((prayer) => !paused(date).includes(prayer)));
  const noon = at(calcR(day).isha, 10);
  const asked = (getPaused?: typeof paused) => unmarkedPrayers(log, day, noon, calcR, [], 7, { getPaused }).length;
  check("pause: nothing is asked about it", asked(paused) === 0 && asked() > 0);
  const resumed = (date: Date) => (date >= shiftDay(day, -1) ? [] : log(date));
  check("pause: a prayer forgotten right after it is still asked", unmarkedPrayers(resumed, day, noon, calcR, [], 2, { getPaused: paused }).some((slot) => slot.prayer === "dhuhr"));

  const start = shiftDay(day, -20);
  const history = (date: Date) => (date < start ? [] : log(date));
  const stats = getTrackerStats(history, day, { getPaused: paused });
  // 21 days, 4 of them fully paused.
  check("pause: the streak carries over it", stats.currentStreak === 17 && stats.bestStreak === 17, `${stats.currentStreak} / ${stats.bestStreak}`);
  const month = sortPrayers(
    Array.from({ length: 21 }, (_, i) => shiftDay(start, i)),
    { getDone: history, getPaused: paused, saidNo: () => false, first: { day: dayKey(start), prayer: "fajr" }, combining: false },
    calcR(shiftDay(day, 1)).fajr,
    calcR
  );
  check("pause: doesn't lower the figures", ALL.every((prayer) => markedOf(month, prayer).marked === markedOf(month, prayer).total && markedOf(month, prayer).total > 0) && leastLogged(month) === null);
  check("pause: without it the same record is broken", getTrackerStats(history, day).currentStreak < 3);
  const broken = getTrackerStats((date) => (dayKey(date) === dayKey(shiftDay(day, -8)) ? [] : history(date)), day, { getPaused: paused });
  check("pause: a day missed outside it still breaks the streak", broken.currentStreak === 4, String(broken.currentStreak));

  // Entered afterwards: what was already added to qaḍāʾ comes off again.
  const owed = addMissedPrayers(EMPTY_QADA, unmarkedPrayers(log, day, noon, calcR, []));
  const total = (store: typeof EMPTY_QADA) => ALL.reduce((sum, prayer) => sum + store.owed[prayer], 0);
  const released = releasePaused(owed, [pause]);
  check("pause: entered later, it takes its prayers off qaḍāʾ", total(owed) > 0 && total(released) === 0 && released.fromTracker.length === 0);
  check("pause: leaves other qaḍāʾ alone", total(releasePaused({ ...owed, owed: { ...owed.owed, fajr: owed.owed.fajr + 7 } }, [pause])) === 7);

  // Travelling: Dhuhr can be prayed with Asr, so it isn't over when Asr begins.
  const t = calcR(day);
  check("travel: Dhuhr lasts until Asr is over", !isPrayerOver(day, "dhuhr", at(t.asr, 5), calcR, true) && isPrayerOver(day, "dhuhr", at(t.maghrib, 1), calcR, true));
  check("travel: Asr can be prayed with Dhuhr, Isha with Maghrib", prayerStart(day, "asr", calcR, true).getTime() === t.dhuhr.getTime() && prayerStart(day, "isha", calcR, true).getTime() === t.maghrib.getTime());
  check("travel: at home each has its own start", FARD.every((key) => prayerStart(day, key, calcR).getTime() === t[key].getTime()) && prayerStart(day, "maghrib", calcR, true).getTime() === t.maghrib.getTime());
  check("travel: Maghrib lasts as long as Isha", !isPrayerOver(day, "maghrib", at(t.isha, 5), calcR, true));
  check("travel: either of the two offers the other", combinedWith("asr") === "dhuhr" && combinedWith("maghrib") === "isha" && combinedWith("fajr") === undefined);
  check("travel: Fajr and Asr stay as they are", isPrayerOver(day, "fajr", at(t.sunrise, 1), calcR, true) && isPrayerOver(day, "asr", at(t.maghrib, 1), calcR, true));
  const travelling = (combining: boolean) => unmarkedPrayers((date) => (date < day ? ALL : ["fajr"]), day, at(t.asr, 5), calcR, [], 1, { combining }).length;
  check("travel: a combined prayer isn't asked about too early", travelling(true) === 0 && travelling(false) === 1);

  const friday = new Date(2026, 11, 25, 12);
  const jumuah = prayerLabel("dhuhr", friday);
  setAttendsJumuah(false);
  check("jumuʿah: Dhuhr for people who don't attend", prayerLabel("dhuhr", friday) === prayerLabel("dhuhr", day) && jumuah !== prayerLabel("dhuhr", friday));
  setAttendsJumuah(true);

  const entry = "1448:2027-2-15";
  const no = recordFast({ kept: [] }, entry, false);
  const yes = recordFast(no, entry, true);
  check("fast: an answer can be changed and taken back", no.missed!.length === 1 && yes.kept.length === 1 && yes.missed!.length === 0 && recordFast(yes, entry, null).kept.length === 0);
  const shawwal = new Date(2026, 3, 1, 12);
  const year = getHijriParts(shawwal, "ummalqura", 0).year;
  check("fast: only \"no\" answers still count as using the tracker", unmarkedRamadanFasts(shawwal, [], [], "ummalqura", 0, [`${year}:2026-3-1`])!.days >= 29);
}

// ---------- Each prayer in one group: the week and the last 30 days ----------
{
  const calcG = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const ALL: FardKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const day = new Date(2026, 11, 22, 12); // a Tuesday in Amsterdam
  const back = (days: number) => dayKey(shiftDay(day, -days));
  const but = (...left: FardKey[]) => ALL.filter((prayer) => !left.includes(prayer));
  const at = (date: Date, minutes = 0) => new Date(date.getTime() + minutes * 60000);
  const times = calcG(day);
  const morning = at(times.fajr, 45);
  type Log = Record<string, FardKey[]>;
  type Detail = Parameters<typeof firstRecord>[1];
  const fullDays = (from: number, to: number): Log => Object.fromEntries(Array.from({ length: from - to + 1 }, (_, i) => [back(to + i), ALL]));
  const sort = ({ log = {}, detail = {}, pauses = [], now = morning, days = 7, end, combining = false }: { log?: Log; detail?: Detail; pauses?: Pause[]; now?: Date; days?: number; end?: Date; combining?: boolean }) => {
    const last = end ?? getPrayerDay(now, getDateInTimeZone(now, "Europe/Amsterdam"), calcG);
    return sortPrayers(
      Array.from({ length: days }, (_, i) => shiftDay(last, i - days + 1)),
      {
        getDone: (d) => log[dayKey(d)] ?? [],
        getPaused: (d) => pausedOn(pauses, d),
        saidNo: (d, prayer) => detail[dayKey(d)]?.n?.includes(prayer) ?? false,
        first: firstRecord(log, detail, pauses),
        combining,
      },
      now,
      calcG
    );
  };
  const expect = (name: string, prayers: ReturnType<typeof sort>, wanted: Partial<Record<PrayerGroup, number>>) => {
    const counts = countGroups(prayers);
    const all = { marked: 0, paused: 0, notPrayed: 0, coming: 0, noRecord: 0, notMarked: 0, ...wanted };
    const sum = Object.values(counts).reduce((a, b) => a + b, 0);
    check(`groups: ${name}`, JSON.stringify(counts) === JSON.stringify(all) && sum === prayers.length, JSON.stringify(counts));
  };
  const groupOf = (prayers: ReturnType<typeof sort>, days: number, prayer: FardKey) => prayers.find((item) => item.key === `${back(days)}:${prayer}`)?.group;

  // The morning it was about: "24 of 33, the rest paused".
  const mixed = {
    log: { ...fullDays(40, 1), [back(5)]: but("dhuhr", "asr"), [back(4)]: but("dhuhr"), [back(3)]: but("isha"), [back(2)]: but("maghrib", "isha"), [back(1)]: but("fajr"), [back(0)]: ["fajr"] } as Log,
    detail: { [back(3)]: { n: ["isha"] } } as Detail,
    pauses: [{ from: { day: back(2), prayer: "maghrib" }, until: { day: back(1), prayer: "fajr" } }] as Pause[],
  };
  expect("24 marked, 4 not marked, 1 not prayed, 2 paused, 4 still to come", sort(mixed), { marked: 24, notMarked: 4, notPrayed: 1, paused: 2, coming: 4 });
  expect("a full week", sort({ log: fullDays(30, 0), now: at(times.isha, 30) }), { marked: 35 });
  expect("an empty week says nothing about 31 prayers", sort({ now: at(times.dhuhr, -5) }), { noRecord: 31, coming: 4 });
  check("groups: an empty week has no record and no days to judge", firstRecord({}, {}, []) === null && firstRecord({ [back(1)]: [] }, {}, []) === null && daysSince(null, day) === 0);
  expect("an earlier week", sort({ ...mixed, end: shiftDay(day, -7) }), { marked: 35 });

  // Starting.
  const firstMorning = sort({ log: { [back(0)]: ["fajr"] } });
  expect("the first morning after Fajr", firstMorning, { marked: 1, coming: 4, noRecord: 30 });
  check("groups: a new user isn't shown 0 of something for what hasn't come", ALL.slice(1).every((prayer) => markedOf(firstMorning, prayer).total === 0) && markedOf(firstMorning, "fajr").total === 1);
  const atMaghrib = sort({ log: { [back(1)]: ["maghrib"] } });
  expect("started at Maghrib yesterday", atMaghrib, { marked: 1, notMarked: 1, coming: 5, noRecord: 28 });
  check("groups: what came before the first record isn't missing", ALL.slice(0, 3).every((prayer) => groupOf(atMaghrib, 1, prayer) === "noRecord") && groupOf(atMaghrib, 1, "isha") === "notMarked");
  check("groups: the day someone began isn't a day without records", daysWithoutRecords(atMaghrib) === 5, String(daysWithoutRecords(atMaghrib)));
  check("groups: the period starts with the first record", daysSince(firstRecord({ [back(1)]: ["maghrib"] }, {}, []), day) === 2);
  check("groups: a day key is read as a date, not as text", firstRecord({ "2026-10-2": ["fajr"], "2026-9-30": ["isha"] }, {}, [])?.day === "2026-9-30");

  // Every prayer marked for a month.
  const month = sort({ log: { ...fullDays(45, 1), [back(0)]: ["fajr"] }, days: 30 });
  check("groups: a month without a gap is full for every prayer", markedOf(month, "fajr").marked === 30 && markedOf(month, "fajr").total === 30 && ALL.slice(1).every((prayer) => markedOf(month, prayer).marked === 29 && markedOf(month, prayer).total === 29));

  // Ten days without Orbit.
  const gap = sort({ log: { ...fullDays(30, 11), [back(0)]: ["fajr"] }, days: 11 });
  expect("a gap of ten days: three not marked, seven without a record", gap, { marked: 1, coming: 4, notMarked: 15, noRecord: 35 });
  check("groups: the gap is seven days without records", daysWithoutRecords(gap) === 7);

  // Only answers, nothing marked.
  const answers = { detail: { [back(3)]: { n: ["isha"] }, [back(1)]: { n: ["fajr", "asr"] } } as Detail };
  expect("only \"not prayed\" answers still count as use", sort(answers), { notPrayed: 3, notMarked: 8, coming: 5, noRecord: 19 });
  check("groups: and they start the period", daysSince(firstRecord({}, answers.detail, []), day) === 4);

  // Pauses.
  const whole: Pause[] = [{ from: { day: back(6), prayer: "fajr" }, until: null }];
  expect("a full pause, also for what is still to come", sort({ log: fullDays(20, 7), pauses: whole }), { paused: 35 });
  const marked = sort({ log: { ...fullDays(20, 7), [back(2)]: ["asr"] }, pauses: whole });
  expect("a mark inside a pause wins", marked, { marked: 1, paused: 34 });
  expect("a partial pause", sort({ log: { ...fullDays(20, 1), [back(3)]: ["fajr", "dhuhr"], [back(0)]: ["fajr"] }, pauses: [{ from: { day: back(3), prayer: "asr" }, until: { day: back(2), prayer: "fajr" } }] }), { marked: 28, paused: 3, coming: 4 });
  check("groups: a month in a pause has a total of 0", markedOf(sort({ log: fullDays(20, 7), pauses: whole }), "fajr").total === 0);

  // The moment.
  const upToNow = { log: fullDays(20, 1) };
  const states = (now: Date, combining = false) => {
    const prayers = sort({ ...upToNow, now, combining });
    return prayers.slice(-5).map(({ group }) => group).join();
  };
  const night = sort({ log: { ...fullDays(20, 1), [back(1)]: but("isha") }, now: new Date("2026-12-22T01:00:00+01:00") });
  check("groups: at 01:00 it is still yesterday, and its Isha is still to come", night.at(-1)!.key === `${back(1)}:isha` && night.at(-1)!.group === "coming");
  check("groups: a minute before Fajr too", dayKey(sort({ ...upToNow, now: at(times.fajr, -1) }).at(-1)!.day) === back(1));
  const dawn = sort({ log: { ...fullDays(20, 1), [back(1)]: but("isha") }, now: times.fajr });
  check("groups: exactly at Fajr the day begins and last night's Isha is over", groupOf(dawn, 1, "isha") === "notMarked" && groupOf(dawn, 0, "fajr") === "coming");
  check("groups: during its time a prayer is still to come", states(at(times.dhuhr, 10)) === "notMarked,coming,coming,coming,coming");
  check("groups: a second before its end too", states(new Date(times.asr.getTime() - 1000)) === "notMarked,coming,coming,coming,coming");
  check("groups: exactly when it ends it isn't", states(times.asr) === "notMarked,notMarked,coming,coming,coming");
  check("groups: travelling, Dhuhr lasts as long as Asr", states(at(times.asr, 5), true) === "notMarked,coming,coming,coming,coming" && states(times.maghrib, true) === "notMarked,notMarked,notMarked,coming,coming");
  check("groups: travelling, Maghrib lasts as long as Isha", states(at(times.isha, 5), true).endsWith("coming,coming") && states(at(times.isha, 5)).endsWith("notMarked,coming"));

  // Put right later: the week and the 30 days read the same record.
  const forgot = { done: but("dhuhr"), q: {}, n: [] as FardKey[] };
  const later = markPrayers(forgot, EMPTY_QADA, shiftDay(day, -3), ["dhuhr"]).record;
  const withDay = (done: FardKey[]) => ({ log: { ...fullDays(40, 1), [back(3)]: done, [back(0)]: ["fajr"] } as Log });
  const figures = (done: FardKey[]) => [countGroups(sort(withDay(done))).marked, markedOf(sort({ ...withDay(done), days: 30 }), "dhuhr").marked].join();
  check("groups: marked three days later is marked, not late", later.q.dhuhr === undefined && groupOf(sort(withDay(later.done)), 3, "dhuhr") === "marked");
  check("groups: a correction changes the week and the 30 days together", figures(forgot.done) === "30,28" && figures(later.done) === "31,29", `${figures(forgot.done)} / ${figures(later.done)}`);
  const taken = unmarkPrayers(later, ["dhuhr"], true);
  check("groups: taken back as not prayed, it is an answer", groupOf(sort({ ...withDay(taken.done), detail: { [back(3)]: { n: taken.n } } }), 3, "dhuhr") === "notPrayed");

  // An old backup has no details and no pauses.
  const old = parseBackup(JSON.stringify({ app: "orbit", version: 1, data: { "orbit:tracker": { ...fullDays(10, 1), [back(0)]: ["fajr"] } } }));
  expect("an old backup without details", sort({ log: old.data["orbit:tracker"] as Log, detail: (old.data["orbit:tracker-detail"] ?? {}) as Detail, pauses: (old.data["orbit:pauses"] ?? []) as Pause[] }), { marked: 31, coming: 4 });

  // The prayer that is logged least.
  const without = (...gaps: number[]) => sort({ log: { ...fullDays(45, 1), ...Object.fromEntries(gaps.map((n) => [back(n), but("dhuhr")])), [back(0)]: ["fajr"] }, days: 30 });
  check("least: one forgotten tap names no prayer", leastLogged(without(4)) === null && leastLogged(without(4, 9)) === null);
  check("least: a clear pattern does", leastLogged(without(4, 9, 15)) === "dhuhr");
  const alsoAsr = sort({ log: { ...fullDays(45, 1), ...Object.fromEntries([4, 9, 15].map((n) => [back(n), but("dhuhr")])), [back(20)]: but("asr") }, days: 30 });
  check("least: it has to be missing three times more than every other", leastLogged(alsoAsr) === null);
  const said = sort({ log: { ...fullDays(45, 1), ...Object.fromEntries([4, 9, 15].map((n) => [back(n), but("asr")])) }, detail: { [back(4)]: { n: ["asr"] } }, days: 30 });
  check("least: an answer \"not prayed\" counts as missing too", leastLogged(said) === "asr");

  // Today asks what it asked before: an answer alone doesn't make it ask about other prayers.
  check("groups: Today's question is left as it was", unmarkedPrayers(() => [], day, at(times.isha, 30), calcG, [], 2).length === 0);

  // Far north, where the sun doesn't set or rise: nothing of an earlier day stays "to come".
  const north = createPrayerCalculator(69.65, 18.96, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  for (const date of [new Date(2026, 5, 21, 12), new Date(2026, 11, 21, 12)]) {
    const week = Array.from({ length: 6 }, (_, i) => shiftDay(date, i - 6));
    const counts = countGroups(sortPrayers(week, { getDone: () => [], getPaused: () => [], saidNo: () => false, first: null, combining: false }, north(date).fajr, north));
    check(`groups: earlier days are over in Tromsø, ${dayKey(date)}`, counts.coming === 0, JSON.stringify(counts));
  }
}

// ---------- No dead ends: zakāt year, fasts on any day, older gaps ----------
{
  const { completedHawl, isFastForbidden } = await import("../src/lib/orbit/reminders");
  const { fastKindOn, markFast } = await import("../src/lib/orbit/ramadan");
  const { makeUpFast } = await import("../src/lib/orbit/qada");
  const { getJamaahTime } = await import("../src/lib/orbit/jamaah");
  const { setAttendsJumuah } = await import("../src/lib/orbit/schedule");
  const today = new Date(2026, 11, 24, 12);
  const hijri = (day: Date) => getHijriParts(day, "ummalqura", 0);
  const hawlOn = (day: Date, since?: string) => ({ month: hijri(day).month, day: hijri(day).day, since });
  const completed = (hawl: ReturnType<typeof hawlOn> | null, settled: number[] = []) => completedHawl(hawl, today, "ummalqura", 0, settled);
  const lastWeek = shiftDay(today, -7);
  check("zakāt: a missed day still shows a week later", completed(hawlOn(lastWeek))?.date.getTime() === lastWeek.getTime());
  check("zakāt: also on the day itself", completed(hawlOn(today))?.date.getTime() === today.getTime());
  check("zakāt: taken care of, it is gone for that year", completed(hawlOn(lastWeek), [hijri(lastWeek).year]) === null);
  check("zakāt: last year's answer doesn't cover this year", completed(hawlOn(lastWeek), [hijri(lastWeek).year - 1]) !== null);
  check("zakāt: starting today completes nothing yet", completed(hawlOn(today, "2026-12-24")) === null && completed(hawlOn(lastWeek, "2026-12-17")) === null);
  const lunarYearAgo = shiftDay(today, -354);
  const since = `${lunarYearAgo.getFullYear()}-${String(lunarYearAgo.getMonth() + 1).padStart(2, "0")}-${String(lunarYearAgo.getDate()).padStart(2, "0")}`;
  check("zakāt: a start one lunar year back is complete", completed(hawlOn(lunarYearAgo, since)) !== null);
  check("zakāt: not before its day, nor without one", completed(hawlOn(shiftDay(today, 5))) === null && completed(null) === null);
  // A 30th falls on the 29th in a short month: the year may not be skipped.
  let short = today;
  while (!(hijri(short).day === 29 && hijri(shiftDay(short, 1)).day === 1)) short = shiftDay(short, -1);
  check("zakāt: a 30th in a month of 29 days", completedHawl({ month: hijri(short).month, day: 30 }, short, "ummalqura", 0, [])?.date.getTime() === short.getTime());

  const empty = { kept: [] as string[] };
  const madeUp = markFast(empty, "2026-12-24", "qada");
  check("fasts: a day holds one mark, which can be replaced or removed", fastKindOn(madeUp, "2026-12-24") === "qada" && markFast(madeUp, "2026-12-24", "sunnah").kept.join() === "sunnah:2026-12-24" && markFast(madeUp, "2026-12-24", null).kept.length === 0);
  const owing = { ...EMPTY_QADA, fastsOwed: 2 };
  const one = makeUpFast(owing, 1);
  check("fasts: making one up counts it off, taking it back returns it", one.fastsOwed === 1 && one.fastsMadeUp === 1 && makeUpFast(one, -1).fastsOwed === 2 && makeUpFast(one, -1).fastsMadeUp === 0);
  check("fasts: a made-up fast isn't counted as a Ramadan one", unmarkedRamadanFasts(new Date(2026, 3, 1, 12), madeUp.kept, [], "ummalqura", 0) === null);
  const on = (month: number, day: number) => isFastForbidden({ month, day } as ReturnType<typeof hijri>);
  check("fasts: not on the Eids and tashrīq", on(10, 1) && on(12, 10) && on(12, 13) && !on(10, 2) && !on(12, 9) && !on(12, 14));

  // Tracker used daily, with one prayer forgotten three weeks ago.
  const calcN = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const gap = dayKey(shiftDay(today, -21));
  const five: FardKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const used = (day: Date): FardKey[] => (day > today || day < shiftDay(today, -60) ? [] : dayKey(day) === gap ? five.slice(1) : five);
  const open = (days: number) => unmarkedPrayers(used, today, new Date(calcN(today).isha.getTime() + 60000), calcN, [], days);
  check("older gaps: a prayer from three weeks ago is still found", open(7).length === 0 && open(35).map((slot) => slot.key).join() === `${gap}:fajr`);

  const kept = parseBackup(JSON.stringify({ app: "orbit", version: 1, data: { "orbit:tasbih-volume": false, "orbit:tasbih-own": [{ id: "own-1", text: "x", target: 7 }] } }));
  check("backup: on/off preferences come back too", kept.data["orbit:tasbih-volume"] === false && Array.isArray(kept.data["orbit:tasbih-own"]));

  const friday = new Date(2026, 11, 25, 12);
  const mosque = { ...DEFAULT_SETTINGS.jamaah, enabled: true };
  const at = () => getJamaahTime("dhuhr", friday, calcN(friday).dhuhr, mosque, "Europe/Amsterdam")!.getTime();
  const withJumuah = at();
  setAttendsJumuah(false);
  check("jamāʿah: someone praying Dhuhr on Friday gets its time, not Jumuʿah's", at() !== withJumuah);
  setAttendsJumuah(true);
}

// ---------- Alerts that stay calm ----------
{
  const { planAlerts, silentWindow, outsideQuiet, isOrbitAlert } = await import("../src/lib/orbit/alertPlan");
  type Input = Parameters<typeof planAlerts>[0];
  const tz = "Europe/Amsterdam";
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const base = normalizeSettings({} as never);
  const on = { ...base.notifications, enabled: true };
  const input = (today: Date, patch: Partial<Input> = {}): Input => ({
    calc, today, now: new Date(calc(today).fajr.getTime() - 3 * 3600000), settings: on, timeZone: tz, hour12: false, locationLabel: "Amsterdam", ...patch,
  });
  const at = (alert?: { at: Date }) => (alert ? formatClock(alert.at, tz) : "none");
  const winter = new Date(2026, 11, 24, 12);
  const june = new Date(2026, 5, 18, 12); // a Thursday, no Ramadan
  const fasting = new Date(2027, 1, 20, 12); // Ramadan 1448
  const nothing = () => ({ done: [], paused: [] });
  const marked = (prayers: FardKey[], paused: FardKey[] = []) => (day: Date) => (dayKey(day) === dayKey(winter) ? { done: prayers, paused } : { done: [], paused: [] });
  const ofDay = (patch: Partial<Input>, day = winter) => planAlerts(input(day, patch), 0, 1);

  // Iftar and Maghrib
  const ramadan = { ...base.ramadan, enabled: true, iftarAlert: true, suhoorReminder: true };
  const sunset = calc(fasting).maghrib.getTime();
  const atSunset = (patch: Partial<Input>) => ofDay({ ramadan, ...patch }, fasting).filter((alert) => alert.at.getTime() === sunset);
  check("alerts: iftar and Maghrib are one", atSunset({}).length === 1 && atSunset({})[0].title === "Iftar and Maghrib" && atSunset({})[0].actions === true);
  check("alerts: the iftar text is in it", atSunset({})[0].body.includes("Dhahabaẓ-ẓamaʾu"));
  check("alerts: iftar alone when Maghrib's alert is off or earlier", atSunset({ settings: { ...on, maghrib: false } })[0].kind === "iftar" && atSunset({ settings: { ...on, minutesBefore: 10 } })[0].kind === "iftar" && atSunset({ settings: { ...on, enabled: false } })[0].kind === "iftar");
  check("alerts: iftar keeps a sound when prayer alerts are silent", atSunset({ settings: { ...on, sound: "silent" } })[0].sound === "chime");
  check("alerts: no iftar outside Ramadan", ofDay({ ramadan }).every((alert) => alert.kind === "prayer"));

  // Marked prayers
  const jamaah = { ...base.jamaah, enabled: true };
  const withJamaah = { settings: { ...on, jamaahMinutes: 10 }, jamaah };
  const about = (list: ReturnType<typeof planAlerts>, prayer: string) => list.filter((alert) => alert.extra?.prayer === prayer).map((alert) => alert.kind).join();
  check("alerts: before the jamāʿah too", about(ofDay({ ...withJamaah, record: nothing }), "asr") === "jamaah,prayer");
  check("alerts: a marked prayer doesn't ring any more", about(ofDay({ ...withJamaah, record: marked(["dhuhr", "asr"]) }), "asr") === "" && about(ofDay({ ...withJamaah, record: marked(["dhuhr", "asr"]) }), "isha") === "jamaah,prayer");
  check("alerts: nothing about the jamāʿah or marking in a pause", about(ofDay({ settings: { ...on, jamaahMinutes: 10, lastCall: 30 }, jamaah, record: marked([], ["asr"]) }), "asr") === "prayer");
  check("alerts: marking today leaves tomorrow alone", about(planAlerts(input(winter, { record: marked(["asr"]) }), 1, 2), "asr") === "prayer");

  // Not marked yet
  const late = { settings: { ...on, lastCall: 30 }, record: nothing };
  const calls = (patch: Partial<Input>, day = winter) => ofDay({ ...late, ...patch }, day).filter((alert) => alert.kind === "last-call");
  const minutesTo = (alert: { at: Date }, end: Date) => Math.round((end.getTime() - alert.at.getTime()) / 60000);
  const night = getPrayerWindows(winter, calc);
  check("last call: one for each prayer, before its time ends", calls({}).length === 5 && FARD.every((key, index) => minutesTo(calls({})[index], night[key]) === 30), calls({}).map(at).join(" "));
  check("last call: off unless asked for, and needs the tracker", calls({ settings: on }).length === 0 && calls({ record: undefined }).length === 0);
  check("last call: not for a marked prayer", calls({ record: marked(["fajr", "dhuhr"]) }).map((alert) => alert.extra?.prayer).join() === "asr,maghrib,isha");
  check("last call: only today and tomorrow", planAlerts(input(winter, late), 0, 10).filter((alert) => alert.kind === "last-call").length === 10);
  const both = calls({ settings: { ...on, lastCall: 30, minutesBefore: 30 } });
  check("last call: never together with the next prayer's alert", minutesTo(both[1], night.dhuhr) === 35, at(both[1]));
  const joined = calls({ combining: true });
  check("last call: joined prayers on a journey share one", joined.map((alert) => `${alert.extra?.also ?? ""}+${alert.extra?.prayer}`).join() === "+fajr,dhuhr+asr,maghrib+isha" && minutesTo(joined[1], night.asr) === 30);
  const left = calls({ combining: true, record: marked(["fajr", "asr", "maghrib", "isha"]) });
  check("last call: one of two left lasts as long as the later one", left.length === 1 && left[0].extra?.prayer === "dhuhr" && minutesTo(left[0], night.asr) === 30);
  const afterMidnight = new Date(2026, 5, 19, 0, 15);
  const isha = planAlerts({ ...input(new Date(2026, 5, 19, 12)), now: new Date(calc(june).isha.getTime() - 5 * 60000), settings: on }, -1, 21);
  check("alerts: last evening's Isha still comes when the date has changed", isha.some((alert) => alert.extra?.prayer === "isha" && alert.at.getTime() === calc(june).isha.getTime()), String(afterMidnight));

  // Quiet hours
  const quietHours = { enabled: true, start: "23:00", end: "05:00", keepFajr: true };
  const summer = ofDay({ adhkarReminders: true, quietHours, settings: { ...on, enabled: false } }, june);
  check("quiet hours: morning adhkār wait until they end", at(summer.find((alert) => alert.extra?.session === "morning")) === "05:00", summer.map(at).join(" "));
  const fast = buildDayReminders({ calc, hijriMethod: "ummalqura", hijriAdjustment: 0, fasting: true, hawl: null });
  const sunday = new Date(2026, 5, 21, 12);
  const evening = (quiet?: typeof quietHours) => ofDay({ dayReminders: fast, quietHours: quiet, settings: { ...on, enabled: false } }, sunday);
  check("quiet hours: tomorrow's fast is announced before they begin", evening().length === 1 && at(evening(quietHours)[0]) === "22:55" && evening(quietHours)[0].at.getTime() < evening()[0].at.getTime(), `${at(evening()[0])} ${at(evening(quietHours)[0])}`);
  const wide = { ...quietHours, start: "00:01", end: "23:59", keepFajr: false };
  check("quiet hours: only suhoor still comes", ofDay({ ...withJamaah, ramadan, adhkarReminders: true, quietHours: wide }, fasting).map((alert) => alert.kind).join() === "suhoor");
  check("quiet hours: outside them nothing changes", outsideQuiet(calc(winter).dhuhr, quietHours, tz, "skip") === undefined || +outsideQuiet(calc(winter).dhuhr, quietHours, tz, "skip")! === +calc(winter).dhuhr);

  // Every alert its own id, in Orbit's range
  const all = planAlerts(input(fasting, { ...withJamaah, settings: { ...on, jamaahMinutes: 10, lastCall: 30 }, record: nothing, ramadan, adhkarReminders: true, kahfReminder: true, dayReminders: fast, now: new Date(2027, 1, 19, 1) }), -1, 21);
  check("alerts: ids are unique and Orbit's own", new Set(all.map((alert) => alert.id)).size === all.length && all.every((alert) => isOrbitAlert(alert.id) && alert.id >= 10000), String(all.length));

  // Silence
  const adhan = new Date(2026, 11, 24, 12, 45);
  const from = (jamaahAt: Date | null) => (silentWindow(adhan, jamaahAt, 20).start - adhan.getTime()) / 60000;
  check("silence: starts after the adhan alert, or with the jamāʿah", from(null) === 1 && from(adhan) === 1 && from(new Date(adhan.getTime() + 15 * 60000)) === 15 && silentWindow(adhan, null, 20).end === adhan.getTime() + 20 * 60000);
}

// ---------- Regional methods against the times the authorities publish (2.7.1) ----------
{
  const { calculationMethods, isMethod } = await import("../src/lib/orbit/constants");
  const { AR } = await import("../src/lib/i18n-ar");
  const KEYS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const;
  // Place, latitude, longitude, day, and that day's official fajr, sunrise, dhuhr, asr, maghrib, isha.
  type Row = [string, number, number, string, string];
  const official: Array<{ method: "jakim" | "tunisia" | "morocco"; zone: string; within: number; rows: Row[] }> = [
    // e-solat.gov.my, zones WLY01, PNG01 and SBH07
    { method: "jakim", zone: "Asia/Kuala_Lumpur", within: 2, rows: [
      ["KL", 3.139, 101.687, "2026-2-25", "06:17 07:24 13:29 16:45 19:29 20:39"],
      ["KL", 3.139, 101.687, "2026-6-25", "05:53 07:06 13:19 16:44 19:28 20:43"],
      ["KL", 3.139, 101.687, "2026-9-25", "05:55 07:01 13:08 16:15 19:10 20:19"],
      ["KL", 3.139, 101.687, "2026-12-25", "06:03 07:14 13:16 16:39 19:13 20:28"],
      ["Penang", 5.414, 100.329, "2026-2-25", "06:23 07:30 13:34 16:51 19:33 20:43"],
      ["Penang", 5.414, 100.329, "2026-6-25", "05:53 07:07 13:23 16:50 19:36 20:52"],
      ["Penang", 5.414, 100.329, "2026-9-25", "06:00 07:06 13:13 16:22 19:14 20:23"],
      ["Penang", 5.414, 100.329, "2026-12-25", "06:10 07:22 13:21 16:43 19:14 20:29"],
      ["KotaKinabalu", 5.98, 116.073, "2026-2-25", "05:20 06:29 12:31 15:48 18:30 19:39"],
      ["KotaKinabalu", 5.98, 116.073, "2026-6-25", "04:50 06:05 12:20 15:47 18:33 19:49"],
      ["KotaKinabalu", 5.98, 116.073, "2026-9-25", "04:57 06:05 12:10 15:20 18:12 19:21"],
      ["KotaKinabalu", 5.98, 116.073, "2026-12-25", "05:08 06:22 12:18 15:39 18:10 19:25"],
    ] },
    // meteo.tn (National Institute of Meteorology), Bizerte
    { method: "tunisia", zone: "Africa/Tunis", within: 2, rows: [
      ["Bizerte", 37.276, 9.873, "2026-2-15", "05:41 - 12:42 15:35 18:03 19:28"],
      ["Bizerte", 37.276, 9.873, "2026-3-21", "04:55 - 12:35 15:55 18:36 20:01"],
      ["Bizerte", 37.276, 9.873, "2026-6-21", "03:05 - 12:29 16:15 19:47 21:39"],
      ["Bizerte", 37.276, 9.873, "2026-9-22", "04:40 - 12:20 15:41 18:20 19:46"],
      ["Bizerte", 37.276, 9.873, "2026-1-10", "06:01 - 12:35 15:02 17:25 18:55"],
      ["Bizerte", 37.276, 9.873, "2026-3-10", "05:12 - 12:38 15:50 18:26 19:50"],
      ["Bizerte", 37.276, 9.873, "2026-5-10", "03:34 - 12:24 16:06 19:21 21:01"],
      ["Bizerte", 37.276, 9.873, "2026-7-10", "03:17 - 12:33 16:18 19:46 21:34"],
      ["Bizerte", 37.276, 9.873, "2026-8-10", "03:53 - 12:33 16:13 19:22 20:58"],
      ["Bizerte", 37.276, 9.873, "2026-10-10", "04:56 - 12:15 15:22 17:54 19:18"],
      ["Bizerte", 37.276, 9.873, "2026-11-10", "05:24 - 12:11 14:53 17:17 18:44"],
      ["Bizerte", 37.276, 9.873, "2026-12-25", "05:58 - 12:27 14:51 17:12 18:43"],
    ] },
    // habous.gov.ma, December 2026 (Morocco is on GMT since September 2026; older time zone data isn't)
    { method: "morocco", zone: "UTC", within: 1, rows: [
      ["Rabat", 34.02, -6.84, "2026-12-1", "05:41 07:11 12:21 15:00 17:22 18:42"],
      ["Rabat", 34.02, -6.84, "2026-12-5", "05:44 07:15 12:23 15:00 17:22 18:42"],
      ["Rabat", 34.02, -6.84, "2026-12-10", "05:47 07:19 12:25 15:00 17:22 18:43"],
      ["Casablanca", 33.573, -7.59, "2026-12-1", "05:43 07:13 12:25 15:04 17:27 18:45"],
    ] },
  ];
  const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
  for (const { method, zone, within, rows } of official) {
    const off = rows.flatMap(([place, latitude, longitude, day, times]) => {
      const [year, month, date] = day.split("-").map(Number);
      const calc = createPrayerCalculator(latitude, longitude, method, "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto")(new Date(year, month - 1, date, 12));
      return times.split(" ").flatMap((clock, index) => {
        const difference = clock === "-" ? 0 : minutes(formatClock(calc[KEYS[index]], zone)) - minutes(clock);
        return Math.abs(difference) > within ? [`${place} ${day} ${KEYS[index]} ${difference}`] : [];
      });
    });
    check(`method: ${method} is within ${within} min of the official times`, off.length === 0, off.join(", "));
  }

  // Umm al-Qura: Isha two hours after Maghrib in Ramadan
  const gap = (day: Date, adjustments = DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, method: "umm" | "qatar" = "umm", hijri?: { method: "ummalqura"; adjustment: number }) => {
    const times = createPrayerCalculator(21.39, 39.86, method, "shafi", adjustments, "auto", undefined, hijri)(day);
    return Math.round((times.isha.getTime() - times.maghrib.getTime()) / 60000);
  };
  const [before, first, last, after] = [new Date(2027, 1, 7, 12), new Date(2027, 1, 8, 12), new Date(2027, 2, 8, 12), new Date(2027, 2, 9, 12)];
  check("method: Umm al-Qura's Isha is later in Ramadan only", [before, first, last, after].map((day) => gap(day)).join() === "90,120,120,90", [before, first, last, after].map((day) => gap(day)).join());
  check("method: Ramadan follows the chosen Hijri date", gap(before, undefined, "umm", { method: "ummalqura", adjustment: 1 }) === 120 && gap(last, undefined, "umm", { method: "ummalqura", adjustment: 1 }) === 90);
  check("method: own numbers and other methods have no Ramadan rule", gap(first, { ...DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, enabled: true, useIshaInterval: true, ishaInterval: 90 }) === 90 && gap(first, undefined, "qatar") === 90);

  // Suggestions, and settings of an older or newer version
  const suggested = { "Asia/Kuala_Lumpur": "jakim", "Asia/Kuching": "jakim", "Asia/Singapore": "singapore", "Asia/Jakarta": "singapore", "Africa/Casablanca": "morocco", "Africa/Tunis": "tunisia", "Africa/Algiers": "algeria", "Africa/Cairo": "egyptian", "Asia/Kuwait": "umm", "Europe/Paris": "mwl" };
  check("method: suggested for its country", Object.entries(suggested).every(([zone, method]) => recommendMethod(zone) === method));
  check("method: everyone keeps the one they have", ["mwl", "egyptian", "karachi", "umm", "dubai", "qatar", "singapore", "turkey", "tehran", "moonsighting"].every((method) => normalizeSettings({ prayerMethod: method } as never).prayerMethod === method));
  check("method: an unknown one from a newer backup doesn't leave the app without times", normalizeSettings({ prayerMethod: "later" } as never).prayerMethod === "mwl" && !isMethod("toString"));
  check("method: names and notes are in Arabic", Object.values(calculationMethods).every(({ label, note }) => (!note || note in AR) && label in AR));
}

// ---------- Alerts for months, without opening Orbit (2.7.1) ----------
{
  const plan = await import("../src/lib/orbit/alertPlan");
  const { planAlerts, fitAlerts, alertRoom, keepGoingAt, isOrbitAlert, isLeftover, alertSoundFile, MAX_ALERT_DAYS } = plan;
  type Input = Parameters<typeof planAlerts>[0];
  const base = normalizeSettings({} as never);
  const on = { ...base.notifications, enabled: true };
  const places = [
    ["Amsterdam", 52.37, 4.9, "Europe/Amsterdam"],
    ["Jakarta", -6.2, 106.85, "Asia/Jakarta"],
    ["New York", 40.71, -74.01, "America/New_York"],
    ["Riyadh", 24.71, 46.68, "Asia/Riyadh"],
  ] as const;
  // From here day 22 to 60 crosses the clock change in Europe and in America.
  const today = new Date(2027, 1, 20, 12);
  const now = new Date(2027, 1, 20, 1);
  const make = (place: (typeof places)[number], patch: Partial<Input> = {}): Input => ({
    calc: createPrayerCalculator(place[1], place[2], "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto"),
    today, now, settings: on, timeZone: place[3], hour12: false, locationLabel: place[0], ...patch,
  });

  for (const place of places) {
    const input = make(place);
    const { planned, rest } = fitAlerts(planAlerts(input, -1, MAX_ALERT_DAYS), alertRoom("android"));
    let wrong = 0;
    let seen = 0;
    for (let offset = 22; offset < MAX_ALERT_DAYS; offset += 1) {
      const day = shiftDay(today, offset);
      for (const key of FARD) {
        const alert = planned.find(({ extra }) => extra?.day === dayKey(day) && extra.prayer === key);
        seen += alert ? 1 : 0;
        const right = alert && alert.at.getTime() === input.calc(day)[key].getTime() && alert.body.includes(formatClock(input.calc(day)[key], place[3]));
        if (!right || !alert.actions || alert.sound !== on[key === "fajr" ? "fajrSound" : "sound"]) wrong += 1;
      }
    }
    check(`alerts: day 22 to 60 at the right moment, with sound and buttons (${place[0]})`, wrong === 0 && seen === 5 * (MAX_ALERT_DAYS - 22) && rest.length === 0, `${wrong} wrong of ${seen}`);
  }

  // Everything switched on, all of Ramadan in it: within the phone's limits, and no gap or double at the seam.
  const full = make(places[0], {
    settings: { ...on, jamaahMinutes: 10, lastCall: 30 }, jamaah: { ...base.jamaah, enabled: true }, record: () => ({ done: [], paused: [] }),
    adhkarReminders: true, kahfReminder: true, ramadan: { ...base.ramadan, enabled: true, iftarAlert: true, suhoorReminder: true },
  });
  const everything = planAlerts(full, -1, MAX_ALERT_DAYS);
  check("alerts: two months have no id twice", new Set(everything.map(({ id }) => id)).size === everything.length && everything.every(({ id }) => isOrbitAlert(id)), String(everything.length));
  for (const platform of ["android", "ios"]) {
    const { planned, rest } = fitAlerts(everything, alertRoom(platform));
    const last = planned.at(-1)!.at;
    check(`alerts: the phone's limit is respected and nothing is lost after it (${platform})`,
      planned.length <= (platform === "ios" ? 62 : 440) && planned.length + rest.length === everything.length && rest.every(({ at }) => at > last), `${planned.length}+${rest.length}`);
    const ask = keepGoingAt(last, today, now, full.calc);
    check(`alerts: "open Orbit" comes before the phone's own list ends (${platform})`, ask !== null && last.getTime() - ask.getTime() >= 20 * 3600000 && last.getTime() - ask.getTime() < 45 * 3600000, String(ask));
  }
  const plain = fitAlerts(planAlerts(make(places[0]), -1, MAX_ALERT_DAYS), alertRoom("ios")).planned;
  check("alerts: only the five prayers last twelve days on an iPhone", (plain.at(-1)!.at.getTime() - now.getTime()) / 86400000 > 11.5);
  check("alerts: nothing to keep going without alerts", keepGoingAt(undefined, today, now, full.calc) === null);

  // The same alert keeps its id the next day, so it can stay planned.
  const tomorrow = planAlerts({ ...make(places[0]), today: shiftDay(today, 1) }, -1, MAX_ALERT_DAYS);
  const ids = new Map(planAlerts(make(places[0]), -1, MAX_ALERT_DAYS).map(({ id, at }) => [at.getTime(), id]));
  check("alerts: an alert has the same id a day later", tomorrow.filter(({ at }) => ids.has(at.getTime())).every(({ id, at }) => ids.get(at.getTime()) === id));
  check("alerts: those of an older version are recognised, others are not", [7001, 7990, 7999, 8000, 8999].every(isOrbitAlert) && ![0, 1, 6999, 9000, 9999, 12048, 71001].some(isOrbitAlert));
  const idOn = (offset: number) => tomorrow.find(({ extra }) => extra?.day === dayKey(shiftDay(today, offset)))!.id;
  check("alerts: only those from before yesterday are tidied away", !isLeftover(idOn(5), shiftDay(today, 5)) && !isLeftover(idOn(5), shiftDay(today, 6)) && isLeftover(idOn(5), shiftDay(today, 7)) && !isLeftover(7990, today));

  // Sounds
  const files = (platform: string) => (["chime", "default", "silent"] as const).map((sound) => alertSoundFile({ kind: "prayer", sound }, platform) ?? "-").join();
  check("alert sound: iOS gets a name for the phone's own sound", files("ios") === "orbit_chime.wav,default,-", files("ios"));
  check("alert sound: on Android the channel decides", files("android") === "orbit_chime.wav,-,-", files("android"));
  check("alert sound: reminders are heard on iOS", alertSoundFile({ kind: "adhkar" }, "ios") === "default" && alertSoundFile({ kind: "suhoor" }, "ios") === "orbit_chime.wav" && alertSoundFile({ kind: "adhkar" }, "android") === undefined);

  // The phones' own projects
  const { readFileSync, existsSync } = await import("node:fs");
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const xcode = read("ios/App/App.xcodeproj/project.pbxproj");
  const sounds = Object.values(plan.SOUND_FILES).filter((file) => file !== null);
  check("alert sound: every file is in the Android and the Xcode project", sounds.length === 4 && sounds.every((file) =>
    existsSync(new URL(`../android/app/src/main/res/raw/${file}`, import.meta.url)) && existsSync(new URL(`../public/sounds/${file}`, import.meta.url)) &&
    xcode.includes(`${file} in Resources */ = {isa = PBXBuildFile`) && xcode.includes(`path = ../../../public/sounds/${file};`)));
  const config = read("capacitor.config.ts");
  const includes = config.slice(config.indexOf("includePlugins"), config.indexOf("]", config.indexOf("includePlugins")));
  const plugins = Object.keys(JSON.parse(read("package.json")).dependencies).filter((name) => name.startsWith("@capacitor/") && !/\/(core|android|ios)$/.test(name));
  check("android: every plugin but the background runner", plugins.length > 5 && plugins.every((name) => includes.includes(`"${name}"`) === (name !== "@capacitor/background-runner")), plugins.join());
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  check("android: no cloud backup, no location in the background", manifest.includes('allowBackup="false"') && manifest.includes("data_extraction_rules") && !manifest.includes("ACCESS_BACKGROUND_LOCATION"));
}

// ---------- Right times everywhere, and records that aren't lost ----------
{
  const { adoptPlaces, elsewhere, madeHere, settingsHere, untuned } = await import("../src/lib/orbit/localTuning");
  const { mergeSettings } = await import("../src/lib/orbit/settings");
  const { timetableEnded, timetableFits } = await import("../src/lib/orbit/timetable");
  const place = (label: string, latitude: number, longitude: number, timeZone: string) => ({ label, latitude, longitude, timeZone });
  const amsterdam = place("Amsterdam", 52.37, 4.9, "Europe/Amsterdam");
  const haarlem = place("Haarlem", 52.38, 4.64, "Europe/Amsterdam");
  const dubai = place("Dubai", 25.2, 55.27, "Asia/Dubai");
  const calcFor = (at: typeof dubai) => createPrayerCalculator(at.latitude, at.longitude, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const day = new Date(2026, 11, 24, 12);
  const at = (rows: string, date = "2026-12-24") => parseTimetable(`date,fajr,sunrise,dhuhr,asr,maghrib,isha\n${date},${rows}`);
  const row = (parsed: ReturnType<typeof at>) => Object.values(parsed.rows).map((times) => Object.values(times).join(" ")).join("|");

  const full = "06:40 08:48 12:45 14:20 16:31 18:35";
  check("timetable: 12-hour times without pm", row(at("6:40,8:48,12:45,2:20,4:31,6:35")) === full, row(at("6:40,8:48,12:45,2:20,4:31,6:35")));
  check("timetable: with am and pm", row(at("6:40 am,8:48 AM,12:45 pm,2:20 p.m.,4:31pm,6:35 pm")) === full);
  check("timetable: Dhuhr at 1", row(at("6:40,8:48,1:15,2:30,4:31,6:35")).includes("13:15 14:30"));
  check("timetable: 24-hour stays as it is", row(at(full.replaceAll(" ", ","))) === full);
  const wrong = at("06:40,08:48,12:45,04:20,16:31,18:35");
  check("timetable: a time out of order is refused, not guessed", wrong.days === 0 && wrong.errors[0]?.problem === "order" && wrong.errors[0].line === 2);
  const summer = at("3:20,5:18,13:45,18:10,22:05,00:20", "2026-06-21");
  const june = new Date(2026, 5, 21, 12);
  const late = withTimetable(calcFor(amsterdam), { name: "", enabled: true, rows: summer.rows }, "Europe/Amsterdam")(june).isha;
  check("timetable: Isha after midnight belongs to the evening before", formatClock(late, "Europe/Amsterdam") === "00:20" && late.getTime() > calcFor(amsterdam)(june).maghrib.getTime());
  check("timetable: also in 12-hour time", row(at("3:20,5:18,1:45,6:10,10:05,12:20", "2026-06-21")).endsWith("22:05 24:20"));
  // Imported by an earlier version, which stored the afternoon as night.
  const older = { name: "Old", enabled: true, rows: { "2026-12-24": { fajr: "06:40", sunrise: "08:48", dhuhr: "12:45", asr: "02:20", maghrib: "04:31", isha: "06:35" } } };
  check("timetable: one imported earlier is read right too", formatClock(withTimetable(calcFor(amsterdam), older, "Europe/Amsterdam")(day).asr, "Europe/Amsterdam") === "14:20");

  const rows = at(full.replaceAll(" ", ",")).rows;
  const timetable = { name: "Mosque", enabled: true, rows };
  check("timetable: fits its own city, not Dubai", timetableFits(rows, calcFor(amsterdam), amsterdam.timeZone) && !timetableFits(rows, calcFor(dubai), dubai.timeZone));
  check("timetable: ends the day after its last", timetableEnded(timetable, day) === null && timetableEnded(timetable, shiftDay(day, 1)) !== null && timetableEnded({ ...timetable, enabled: false }, shiftDay(day, 1)) === null);

  let mine = DEFAULT_SETTINGS;
  const set = (patch: Parameters<typeof madeHere>[1], here: typeof dubai) => (mine = mergeSettings(mine, madeHere(mine, patch, here)));
  set({ timetable }, amsterdam);
  set({ jamaah: { enabled: true, mosqueName: "Al Kabir" } }, amsterdam);
  set({ timeOffsets: { fajr: 5 } }, amsterdam);
  set({ elevation: 100 }, amsterdam);
  const away = settingsHere(mine, dubai);
  check("places: nothing made for Amsterdam counts in Dubai", away.timetable === null && !away.jamaah.enabled && away.jamaah.mosqueName === "" && away.timeOffsets.fajr === 0 && away.elevation === 0);
  check("places: the times there are the calculated ones", +withTimetable(calcFor(dubai), away.timetable, dubai.timeZone)(day).fajr === +calcFor(dubai)(day).fajr);
  check("places: a town nearby still counts, and so does coming back", settingsHere(mine, haarlem) === mine && settingsHere(mine, amsterdam).timetable === timetable);
  check("places: other settings stay", settingsHere(mergeSettings(mine, { madhab: "hanafi" }), dubai).madhab === "hanafi");
  const before = mine;
  set({ timeOffsets: { isha: 2 } }, haarlem);
  check("places: a change nearby keeps the place", mine.madeFor.timeOffsets === amsterdam && mine.timeOffsets.fajr === 5);
  mine = before;
  set({ jamaah: { mosqueName: "Jumeirah" } }, dubai);
  check("places: a mosque chosen in Dubai doesn't take Amsterdam's times", mine.jamaah.mosqueName === "Jumeirah" && !mine.jamaah.enabled && mine.madeFor.jamaah === dubai && mine.madeFor.timetable === amsterdam);
  mine = mergeSettings(mine, { jamaah: before.jamaah, madeFor: { jamaah: before.madeFor.jamaah } });
  check("places: undo brings Amsterdam's back", settingsHere(mine, amsterdam).jamaah.enabled && !settingsHere(mine, dubai).jamaah.enabled);
  set({ timetable: { ...timetable, enabled: false } }, dubai);
  check("places: switching the timetable off isn't moving it", mine.madeFor.timetable === amsterdam);
  mine = mergeSettings(before, { ...untuned("elevation"), madeFor: { elevation: dubai } });
  check("places: cleared for here is empty", !elsewhere(mine, dubai).includes("elevation") && mine.elevation === 0);

  // Settings saved before places were remembered.
  const legacy = { ...DEFAULT_SETTINGS, timetable, timeOffsets: { ...DEFAULT_SETTINGS.timeOffsets, fajr: 5 } };
  const adopted = (settings: typeof legacy, here: typeof dubai) => mergeSettings(settings, adoptPlaces(settings, here, calcFor) ?? {});
  check("update at home: everything keeps working", settingsHere(adopted(legacy, amsterdam), amsterdam).timetable === timetable && adopted(legacy, amsterdam).madeFor.timeOffsets === amsterdam);
  check("update while in Dubai: the timetable isn't taken for Dubai's", settingsHere(adopted(legacy, dubai), dubai).timetable === null);
  const withRecent = { ...legacy, recentLocations: [dubai, amsterdam] };
  check("update while in Dubai: a known place it fits is found", adopted(withRecent, dubai).madeFor.timetable === amsterdam);
  check("update: asked only once", adoptPlaces(adopted(legacy, dubai), amsterdam, calcFor) === null && adoptPlaces(DEFAULT_SETTINGS, dubai, calcFor) === null);
}

// ---------- Content in Arabic ----------
{
  const { ADHKAR } = await import("../src/lib/orbit/adhkar");
  const { PRAYER_GUIDE, JUMUAH_GUIDE } = await import("../src/lib/orbit/prayerGuide");
  const { AR_NAME_MEANINGS } = await import("../src/lib/i18n-ar");
  const content: string[] = [];
  for (const item of ADHKAR) content.push(item.title, ...(item.virtue ? [item.virtue] : []));
  for (const group of DUA_GROUPS) {
    content.push(group.title);
    for (const dua of group.duas) content.push(dua.title, ...(dua.note ? [dua.note] : []));
  }
  for (const guide of [...Object.values(PRAYER_GUIDE), JUMUAH_GUIDE]) {
    content.push(guide.window, ...guide.notes, ...(guide.rakahs?.note ? [guide.rakahs.note] : []));
  }
  const untranslated = content.filter((text) => !(text in AR));
  check("arabic: every adhkār, duʿāʾ and prayer-guide text is translated", untranslated.length === 0, untranslated.slice(0, 3).join(" | "));
  check("arabic: a gloss for each of the 99 Names", AR_NAME_MEANINGS.length === 99 && NAMES.length === 99);
}

// ---------- Where every text comes from ----------
{
  const { ADHKAR } = await import("../src/lib/orbit/adhkar");
  const { PRAYER_GUIDE, JUMUAH_GUIDE } = await import("../src/lib/orbit/prayerGuide");
  const { IFTAR_DUA } = await import("../src/lib/orbit/pronunciation");
  const { GRADERS, GRADES, GRADINGS, gradingOf, gradingText } = await import("../src/lib/orbit/gradings");
  const sources = [
    ...ADHKAR.map((item) => item.source),
    ...AHADITH.map((item) => item.source),
    ...AYAT.map((item) => item.source),
    ...DUA_GROUPS.flatMap((group) => group.duas.map((dua) => dua.source)),
    ...[...Object.values(PRAYER_GUIDE), JUMUAH_GUIDE].map((guide) => guide.virtue.source),
    IFTAR_DUA.source,
  ];
  check("sources: each has a number to look up", sources.every((source) => /\d/.test(source)), sources.filter((source) => !/\d/.test(source)).join(" | "));
  // A narration outside al-Bukhārī and Muslim says who graded it.
  const book = /Abū Dāwūd|at-Tirmidhī|an-Nasāʾī|Ibn Mājah|al-Ḥākim|Aḥmad|al-Adab/;
  const ungraded = sources.filter((source) => book.test(source) && !/(al-Bukhārī|Muslim) \d/.test(source) && !gradingOf(source));
  check("sources: every narration outside al-Bukhārī and Muslim has a named grading", ungraded.length === 0, ungraded.join(" | "));
  check("sources: al-Bukhārī and Muslim need none", gradingOf("al-Bukhārī 6306") === null && gradingOf("al-Baqarah 2:255") === null && gradingOf("Muslim 2709, at-Tirmidhī 3604") === null);
  const virtue = (id: string) => ADHKAR.find((item) => item.id === id)!;
  check("sources: where scholars differ, all are named", gradingText(virtue("radina").source) === "Scholars differ. al-Albānī: ḍaʿīf (weak); Bashshār ʿAwwād Maʿrūf: ḥasan (good); Zubayr ʿAlī Zaʾī: ḥasan (good)", gradingText(virtue("radina").source) ?? "");
  check("sources: ḥasbiyallāh is given to the Companion who said it", /Abū ad-Dardāʾ/.test(virtue("hasbiya").virtue ?? "") && gradingOf(virtue("hasbiya").source)?.verdict === "differ");
  check("sources: one all call weak says so", gradingOf("Abū Dāwūd 5096")?.verdict === "weak");
  check("sources: one all accept names one scholar", gradingText("Abū Dāwūd 5088, at-Tirmidhī 3388") === "al-Albānī: ṣaḥīḥ (authentic)");
  check("sources: graders and grades are in Arabic too", [...Object.values(GRADERS), ...Object.values(GRADES)].every((text) => text in AR));
  check("sources: no grading is left empty", Object.values(GRADINGS).every((grading) => Object.keys(grading).length > 0));
  // Brought in line with the cited narration in 2.7.1; docs/RELIGIOUS-CONTENT.md lists what still differs.
  const dua = (id: string) => DUA_GROUPS.flatMap((group) => group.duas).find((item) => item.id === id)?.arabic ?? "";
  check("sources: duʿāʾs follow the cited wording", dua("enter-home").includes("وَعَلَى اللَّهِ رَبِّنَا") && dua("leave-home").includes("عَلَى اللَّهِ، لَا حَوْلَ") && dua("anxiety").includes("وَالْجُبْنِ وَالْبُخْلِ"));
  // "Fear Allah": the object takes a fatḥah.
  check("sources: at-Tirmidhī 1987 is vowelled correctly", AHADITH.some((item) => item.arabic.startsWith("اتَّقِ اللَّهَ حَيْثُمَا")));
}

// ---------- When the compass can't be trusted ----------
{
  const { compassProblem } = await import("../src/lib/orbit/compass");
  check("compass: an iPhone's small error is fine", compassProblem(10, null) === null && compassProblem(15, null) === null);
  check("compass: an iPhone's large error is told in degrees", JSON.stringify(compassProblem(25.4, null)) === '{"kind":"calibrate","degrees":25}');
  // Negative means "not calibrated" on iPhones, not "very accurate".
  check("compass: an uncalibrated iPhone is not called accurate", compassProblem(-1, null)?.kind === "calibrate");
  check("compass: Android's unreliable and low ask for a figure-eight", [0, 1].every((status) => compassProblem(null, { status, field: 48 })?.kind === "calibrate"));
  check("compass: Android's medium and high are fine, from the equator to the poles", [2, 3].every((status) => [23, 48, 66].every((field) => compassProblem(null, { status, field }) === null)));
  check("compass: a magnet nearby is told apart", compassProblem(null, { status: 3, field: 180 })?.kind === "metal" && compassProblem(null, { status: 3, field: 6 })?.kind === "metal");
  check("compass: a website on Android claims nothing", compassProblem(null, null) === null);
}

// ---------- Alert settings and reviews ----------
{
  const stored = normalizeSettings({ notifications: { enabled: true, minutesBefore: 10 } } as never);
  check("alerts: per-prayer times default to the global one", Object.values(stored.notifications.perPrayer).every((value) => value === null) && stored.notifications.jamaahMinutes === 0);
  const custom = normalizeSettings({ notifications: { perPrayer: { fajr: 0 } } } as never);
  check("alerts: a per-prayer time keeps the others", custom.notifications.perPrayer.fajr === 0 && custom.notifications.perPrayer.isha === null);

  const { summarizePeriod } = await import("../src/lib/orbit/trackerStats");
  const days = [new Date(2026, 10, 27, 12), new Date(2026, 10, 28, 12), new Date(2026, 10, 29, 12)];
  const done: Record<number, string[]> = { 27: ["fajr", "dhuhr", "asr", "maghrib", "isha"], 28: ["fajr"] };
  const summary = summarizePeriod(
    days,
    (day) => (done[day.getDate()] ?? []) as never[],
    (day, prayer) => (day.getDate() === 27 && prayer === "isha" ? "jamaah" : "ontime"),
    (day) => (day.getDate() === 29 ? (["witr"] as never[]) : [])
  );
  check("review: totals over a period", summary.prayed === 6 && summary.fullDays === 1 && summary.jamaah === 1 && summary.sunnah === 1 && summary.loggedDays === 3, JSON.stringify(summary));
}

// ---------- Colour palettes ----------
{
  const { PALETTES, contrastRatio } = await import("../src/lib/orbit/palettes");
  const blend = (rgba: string, base: string) => {
    const [r, g, b, a] = (rgba.match(/[\d.]+/g) ?? []).map(Number);
    const channel = (index: number) => parseInt(base.slice(1 + index * 2, 3 + index * 2), 16);
    return `#${[r, g, b].map((c, index) => Math.round(c * a + channel(index) * (1 - a)).toString(16).padStart(2, "0")).join("")}`;
  };
  const failures: string[] = [];
  for (const palette of PALETTES) {
    for (const mode of ["light", "dark"] as const) {
      const tokens = palette[mode];
      for (const fg of ["text", "muted", "faint", "accent", "danger"] as const) {
        for (const bg of ["bg", "surface", "surface2"] as const) {
          if (contrastRatio(tokens[fg], tokens[bg]) < 4.5) failures.push(`${palette.key} ${mode} ${fg}/${bg}`);
        }
      }
      if (contrastRatio(tokens.accent, blend(tokens.accentSoft, tokens.surface)) < 4.5) failures.push(`${palette.key} ${mode} accent/soft`);
      if (contrastRatio(tokens.onAccent, tokens.accent) < 4.5) failures.push(`${palette.key} ${mode} on-accent`);
    }
  }
  check("palettes: every text colour is readable (WCAG AA) on every surface", failures.length === 0, failures.join(", "));
  // The message at the bottom is in the page's colours turned round, so the accent can't be read on it.
  check("palettes: Undo has the message's own colour", !/text-o-(?!bg\b)/.test(readFileSync("src/components/orbit/Toast.tsx", "utf8")));
  check("palettes: six, each with its own key", new Set(PALETTES.map((p) => p.key)).size === 6);
  check("palettes: existing users keep Sand", normalizeSettings({ theme: "dark" } as never).palette === "sand");
}

// ---------- Stored state ----------
{
  check("stored: arrays stay arrays", Array.isArray(mergeStored<number[]>([], [3, 5])) && mergeStored<number[]>([], [3, 5]).length === 2);
  check("stored: empty array is kept", Array.isArray(mergeStored<number[]>([1], [])));
  check("stored: objects gain new default fields", JSON.stringify(mergeStored({ a: 1, b: 2 }, { a: 5 })) === JSON.stringify({ a: 5, b: 2 }));
  check("stored: wrong shape falls back", Array.isArray(mergeStored<number[]>([], { 0: 1 })) && mergeStored({ a: 1 }, [1]).a === 1);
}

// ---------- Knowledge content ----------
{
  check("names: exactly 99", NAMES.length === 99, String(NAMES.length));
  check("names: no duplicates", new Set(NAMES.map((n) => n.name)).size === 99 && new Set(NAMES.map((n) => n.arabic)).size === 99);
  check("names: first and last", NAMES[0].name === "ar-Raḥmān" && NAMES[98].name === "aṣ-Ṣabūr");
  const arabicOnly = /^[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\s]+$/;
  check("names: Arabic is Arabic script", NAMES.every((n) => arabicOnly.test(n.arabic)));
  check("names: every Name is explained", NAME_DETAILS.length === 99 && NAME_DETAILS.every((d) => d.root && d.about.length > 40 && d.live), String(NAME_DETAILS.length));
  check("names: roots are Arabic letters", NAME_DETAILS.every((d) => /^[؀-ۿ ·]+$/.test(d.root)));

  const day = new Date(2026, 10, 29, 12);
  const next = new Date(2026, 10, 30, 12);
  check("reminder: stable within a day", reminderFor(day) === reminderFor(new Date(2026, 10, 29, 23, 59)));
  check("reminder: alternates āyah and ḥadīth", reminderFor(day).kind !== reminderFor(next).kind);
  const seen = new Set<string>();
  for (let i = 0; i < 2 * Math.max(AYAT.length, AHADITH.length); i += 1) {
    seen.add(reminderFor(new Date(2026, 0, 1 + i, 12)).source);
  }
  check("reminder: cycles through every entry", seen.size === AYAT.length + AHADITH.length, `${seen.size}`);
  check("reminder: every entry has text and source", [...AYAT, ...AHADITH].every((r) => r.arabic && r.meaning && r.source));
  check("name of the day: consecutive days advance by one", (nameFor(next).index - nameFor(day).index + 99) % 99 === 1);

  const ids = DUA_GROUPS.flatMap((g) => g.duas.map((d) => d.id));
  check("duas: unique ids", new Set(ids).size === ids.length);
  check("duas: every entry complete", DUA_GROUPS.every((g) => g.duas.every((d) => d.title && d.arabic && d.meaning && d.source)));

  check(
    "guide: farḍ rakʿahs are 2/4/4/3/4",
    PRAYER_GUIDE.fajr.rakahs?.fard === 2 &&
      PRAYER_GUIDE.dhuhr.rakahs?.fard === 4 &&
      PRAYER_GUIDE.asr.rakahs?.fard === 4 &&
      PRAYER_GUIDE.maghrib.rakahs?.fard === 3 &&
      PRAYER_GUIDE.isha.rakahs?.fard === 4
  );
  check("guide: sunrise is not a prayer", PRAYER_GUIDE.sunrise.rakahs === undefined);
  check(
    "guide: Friday Dhuhr is Jumuʿah",
    guideFor("dhuhr", new Date(2026, 10, 27, 12)) === JUMUAH_GUIDE && guideFor("dhuhr", day) === PRAYER_GUIDE.dhuhr
  );
}

// Today's horizon: readable at every minute, and the sun's path agrees with the times.
{
  const day = (month: number, date: number) => new Date(2026, month - 1, date, 12);
  const places: Array<[string, number, number]> = [["Amsterdam", 52.37, 4.9], ["Makkah", 21.42, 39.83], ["Cape Town", -33.92, 18.42], ["Oslo", 59.91, 10.75]];
  const dates = [day(3, 20), day(6, 21), day(9, 22), day(12, 23)];
  let heading = 21;
  let label = 21;
  let offHorizon = 0;
  let offScreen = 0;
  let notMirrored = 0;
  let jump = 0;
  for (const [, latitude, longitude] of places) {
    const calc = createPrayerCalculator(latitude, longitude, "mwl", "shafi");
    for (const date of dates) {
      const times = calc(date);
      const box = { width: 375, horizon: 420, up: 142, down: 36 };
      let last: string[] | null = null;
      for (let minute = 0; minute < 1440; minute += 5) {
        const now = new Date(times.dhuhr.getTime() + (minute - 720) * 60000);
        const { colors } = skyAt(now, latitude, longitude);
        for (let y = 0; y <= 0.46; y += 0.02) heading = Math.min(heading, contrastRatio("#ffffff", skyColorAt(colors, y)));
        for (let y = 0.4; y <= 1; y += 0.02) {
          const background = skyColorAt(colors, y);
          label = Math.min(label, contrastRatio(inkOn(background), background));
        }
        const channel = (hex: string, index: number) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
        if (last) colors.forEach((color, at) => [0, 1, 2].forEach((c) => (jump = Math.max(jump, Math.abs(channel(color, c) - channel(last![at], c))))));
        last = colors;
        const curve = getDayCurve(now, times, box);
        const mirrored = getDayCurve(now, times, { ...box, rtl: true });
        if (!curve || !mirrored) { offScreen += 1; continue; }
        for (const edge of [times.sunrise, times.maghrib]) if (Math.abs(curve.y(edge.getTime()) - box.horizon) > 0.01) offHorizon += 1;
        const x = curve.x(now.getTime());
        if (x < 5 || x > 370) offScreen += 1;
        if (Math.abs(x + mirrored.x(now.getTime()) - 375) > 0.01) notMirrored += 1;
      }
    }
  }
  check("horizon: the prayer's name is readable on every sky", heading >= 4.5, heading.toFixed(2));
  check("horizon: labels are readable at every height", label >= 4.4, label.toFixed(2));
  check("horizon: the path crosses the horizon at sunrise and Maghrib", offHorizon === 0, `${offHorizon}`);
  check("horizon: now is always on screen", offScreen === 0, `${offScreen}`);
  check("horizon: Arabic mirrors the path", notMirrored === 0, `${notMirrored}`);
  check("horizon: the sky never jumps in colour", jump <= 24, `${jump}`);
  const amsterdam = createPrayerCalculator(52.37, 4.9, "mwl", "shafi")(day(12, 23));
  check("horizon: no path when the sun doesn't rise", getDayCurve(new Date(), { ...amsterdam, sunrise: new Date(NaN) }, { width: 375, horizon: 420, up: 142, down: 36 }) === null);
  check("horizon: an unknown saved style falls back to Clear", horizonFor("city") === "clear" && horizonFor(undefined) === "clear");
  check("horizon: settings from before it existed get the first style", normalizeSettings({ palette: "sage" }).horizon === "clear");
  // The land in front must be tall enough to sit behind Maghrib's name, and the same every time.
  for (const { key } of HORIZONS) {
    const land = getLand(key, 375, 420);
    const ok = land.every((layer) => !/NaN/.test(layer.path + (layer.shade ?? "")) && layer.top < 142) && JSON.stringify(land) === JSON.stringify(getLand(key, 375, 420));
    check(`horizon: ${key} land is well formed`, ok);
    if (land.length) check(`horizon: ${key} covers Maghrib's name`, land[land.length - 1].edge.every(([, height]) => height > 14), "front");
    check(`horizon: ${key} land height`, land.length ? Math.abs(Math.max(...Array.from({ length: 376 }, (_, x) => landHeightAt(land, x))) - Math.max(...land.map((l) => l.top))) < 1.5 : landHeightAt(land, 100) === 0);
  }
}

// The sky follows the real sun: the same for every method, never black by day, and without jumps.
{
  const MIN = 60000;
  const white = "#ffffff";
  const channel = (hex: string, index: number) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  // With the prayer times (UTC) of the 21st of March, June, September and December: the sky may never change them.
  const spots: Array<[string, number, number, string[]]> = [
    ["Arnhem", 51.98, 5.91, ["03:56 05:37 11:45 15:03 17:51 19:32", "02:14 03:16 11:39 16:02 20:00 21:02", "03:40 05:21 11:30 14:47 17:37 19:18", "05:36 07:42 11:35 13:11 15:27 17:26"]],
    ["Makkah", 21.42, 39.83, ["02:10 03:24 09:29 12:53 15:32 16:42", "01:14 02:39 09:23 12:42 16:06 17:26", "01:55 03:09 09:15 12:38 15:18 16:28", "02:34 03:54 09:20 12:23 14:44 15:59"]],
    ["Cape Town", -33.92, 18.42, ["03:27 04:50 10:54 14:19 16:56 18:15", "04:22 05:51 10:49 13:27 15:45 17:09", "03:14 04:37 10:40 14:06 16:42 18:00", "01:47 03:32 10:45 14:30 17:57 19:35"]],
    ["Tromsø", 69.65, 18.96, ["03:01 04:39 10:52 13:41 17:06 18:44", "22:52 23:05 10:52 15:37 21:57 22:10", "02:41 04:20 10:38 13:24 16:52 18:31", "06:00 08:55 10:43 10:56 12:30 15:25"]],
  ];
  const night = skyAt(new Date("2026-12-21T00:00:00Z"), 51.98, 5.91).colors;
  const minuteAt = (start: number, minute: number) => new Date(start + minute * MIN);
  const zone = process.env.TZ;
  for (const [name, latitude, longitude, expected] of spots) {
    const calc = createPrayerCalculator(latitude, longitude, "mwl", "shafi");
    let jump = 0;
    let words = 21;
    let label = 21;
    const black: string[] = [];
    const hidden = new Set<number>();
    const times: string[] = [];
    for (const month of [2, 5, 8, 11]) {
      const start = Date.UTC(2026, month, 21);
      let last: string[] | null = null;
      for (let minute = 0; minute <= 1440; minute += 5) {
        const now = minuteAt(start, minute);
        const { altitude } = sunPosition(now, latitude, longitude);
        const sky = skyAt(now, latitude, longitude);
        // The sun's edge shows from about 0.8° below the horizon. By then the horizon is bright and the stars are gone.
        if (altitude > -0.833 && (contrastRatio(sky.colors[3], "#000000") < 7 || contrastRatio(sky.colors[0], night[0]) < 1.1 || sky.night > 0.05)) black.push(now.toISOString());
        for (let y = 0; y <= 0.7; y += 0.02) words = Math.min(words, contrastRatio(white, skyColorAt(sky.colors, y)));
        for (let y = 0.4; y <= 1; y += 0.02) label = Math.min(label, contrastRatio(inkOn(skyColorAt(sky.colors, y)), skyColorAt(sky.colors, y)));
        if (last) sky.colors.forEach((color, at) => [0, 1, 2].forEach((c) => (jump = Math.max(jump, Math.abs(channel(color, c) - channel(last![at], c))))));
        last = sky.colors;
      }
      const set = calc(new Date(2026, month, 21, 12));
      times.push(PRAYER_KEYS.map((key) => set[key].toISOString().slice(11, 16)).join(" "));
      for (let at = +set.sunrise; at <= +set.maghrib; at += 5 * MIN) if (!sunInSight(skyAt(new Date(at), latitude, longitude))) hidden.add(month);
    }
    check(`light, ${name}: never black while the sun is up`, black.length === 0, black.slice(0, 3).join());
    check(`light, ${name}: no jumps`, jump <= 24, `${jump}`);
    check(`light, ${name}: white words are readable`, words >= 4.5, words.toFixed(2));
    check(`light, ${name}: labels are readable`, label >= 4.4, label.toFixed(2));
    check(`light, ${name}: the prayer times are what they were`, times.join() === expected.join(), times.join());
    check(`light, ${name}: the sun is only left out where it stays down`, [...hidden].join() === (name === "Tromsø" ? "11" : ""), [...hidden].join());
    const skies = ["Pacific/Auckland", "America/Los_Angeles", "UTC"].map((phone) => {
      process.env.TZ = phone;
      // Read back on the phone's own clock, as the app does.
      const now = new Date(2026, 5, 21, 23, 10);
      const same = new Date("2026-06-21T21:10:00Z");
      return [now.getTimezoneOffset(), JSON.stringify(skyAt(same, latitude, longitude))] as const;
    });
    check(`light, ${name}: the phone's time zone doesn't matter`, new Set(skies.map(([offset]) => offset)).size === 3 && new Set(skies.map(([, sky]) => sky)).size === 1);
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }

  const arnhem = skyAt(new Date("2026-06-21T21:10:00Z"), 51.98, 5.91);
  check("light: dusk remains in Arnhem in June at 23:10", contrastRatio(arnhem.colors[3], night[3]) > 2 && arnhem.night < 0.5, JSON.stringify(arnhem));
  const midnightSun = skyAt(new Date("2026-06-21T22:20:00Z"), 69.65, 18.96);
  check("light: Tromsø's midnight sun gives daylight without stars", midnightSun.altitude > 0 && midnightSun.night === 0, JSON.stringify(midnightSun));
  const polar = Array.from({ length: 289 }, (_, index) => skyAt(minuteAt(Date.UTC(2026, 11, 21), index * 5), 69.65, 18.96));
  check("light: polar night has twilight at midday and a dark night", Math.max(...polar.map((sky) => contrastRatio(sky.colors[3], night[3]))) > 4 && polar.some((sky) => sky.night === 1));
  const at = (iso: string) => skyAt(new Date(iso), 51.98, 5.91);
  // Both about 5° below the horizon: the morning is cooler than the evening.
  const [dawn, dusk] = [at("2026-03-21T05:09:00Z"), at("2026-03-21T18:19:00Z")];
  check("light: dawn is not dusk", Math.abs(dawn.altitude - dusk.altitude) < 0.6 && channel(dawn.colors[2], 2) - channel(dusk.colors[2], 2) > 15, `${dawn.altitude} ${dusk.altitude} ${dawn.colors[2]} ${dusk.colors[2]}`);
  check("light: one sky for a whole minute", JSON.stringify(at("2026-03-21T05:09:00Z")) === JSON.stringify(at("2026-03-21T05:09:59Z")));
  check("light: an unknown place gives a night sky, not broken colours", skyAt(new Date(), NaN, NaN).colors.join() === night.join());
}

// The names on a computer's sky (a phone has them in the row below): apart, on the screen and readable.
{
  const { skyLayout } = await import("../src/lib/orbit/todayState");
  const names: Array<[string, number, number]> = [["Amsterdam", 52.37, 4.9], ["Makkah", 21.42, 39.83], ["Cape Town", -33.92, 18.42], ["Oslo", 59.91, 10.75], ["Singapore", 1.35, 103.82], ["Reykjavik", 64.15, -21.94]];
  const overlaps = new Set<string>();
  const outside = new Set<string>();
  let ink = 21;
  for (const [name, latitude, longitude] of names) {
    for (const madhab of ["shafi", "hanafi"] as const) {
      const calc = createPrayerCalculator(latitude, longitude, "mwl", madhab);
      for (let month = 0; month < 12; month += 1) {
        const times = calc(new Date(2026, month, 21, 12));
        for (const [width, height] of [[1024, 520], [1440, 700]]) {
          const { ground, up, down } = skyLayout({ height, words: 330, rem: 16, wide: true });
          const horizon = height - ground;
          const curve = getDayCurve(times.dhuhr, times, { width, horizon, up, down });
          if (!curve) continue;
          for (const size of [15, 18.75]) {
            const boxes = FARD.map((key) => {
              const place = LABEL_PLACES[key];
              const wide = key.length * size * 0.6;
              const x = curve.x(times[key].getTime()) + place.dx;
              const y = curve.y(times[key].getTime()) + place.dy;
              const left = place.anchor === "start" ? x : place.anchor === "end" ? x - wide : x - wide / 2;
              return { key, left, right: left + wide, top: y - size * 0.75, bottom: y };
            });
            for (const box of boxes) {
              const id = `${name} ${month + 1} ${box.key} ${width}/${size}`;
              if (box.left < 0 || box.right > width || box.bottom > height) outside.add(id);
              for (const other of boxes) if (other.key > box.key && box.left < other.right && other.left < box.right && box.top < other.bottom && other.top < box.bottom) overlaps.add(`${id}+${other.key}`);
            }
          }
          for (let minute = 0; minute < 1440; minute += 15) {
            const { colors } = skyAt(new Date(times.dhuhr.getTime() + (minute - 720) * 60000), latitude, longitude);
            for (const key of ["dhuhr", "asr", "maghrib"] as const) {
              const behind = skyColorAt(colors, (curve.y(times[key].getTime()) + LABEL_PLACES[key].dy - 4) / horizon);
              ink = Math.min(ink, contrastRatio(inkOn(behind), behind));
            }
          }
        }
      }
    }
  }
  check("sky names: none covers another", overlaps.size === 0, `${overlaps.size}: ${[...overlaps].slice(0, 6).join(", ")}`);
  check("sky names: all on the screen", outside.size === 0, `${outside.size}: ${[...outside].slice(0, 6).join(", ")}`);
  check("sky names: readable on every sky", ink >= 4, ink.toFixed(2));
}

// ---------- Today in 2.8: what is now, what is next, and how the sky is divided ----------
{
  const { nowStatus, isUrgent, fastMoment, aheadOf, dayRow, skyLayout, lineFits, pointAt, prayerState, stateText, READABLE_SKY } = await import("../src/lib/orbit/todayState");
  const MIN = 60000;
  const setup = (name: string, options: { ramadan?: boolean; imsak?: number } = {}) => {
    const place = places.find((item) => item.name === name)!;
    const calc = createPrayerCalculator(place.lat, place.lng, "mwl", "shafi");
    const clock = (time: Date) => formatClock(time, place.tz);
    const ramadan = { ...DEFAULT_SETTINGS.ramadan, enabled: options.ramadan ?? true, imsakMinutes: options.imsak ?? 0 };
    const look = (now: Date, done: FardKey[] = [], extra: { combining?: boolean; paused?: (day: Date) => FardKey[] } = {}) => {
      const today = getDateInTimeZone(now, place.tz);
      const line = getPrayerTimeline(now, today, calc);
      const prayerDay = getPrayerDay(now, today, calc);
      const status = nowStatus({ now, prayerDay, ...line, calc, clock, combining: extra.combining });
      const fast = fastMoment({ now, today, calc, ramadan, hijriMethod: "ummalqura", hijriAdjustment: 0, getPaused: extra.paused });
      const ahead = aheadOf({ next: line.next, nextDay: line.day, fast, beforeFajr: +now < +calc(today).fajr, clock });
      const row = dayRow({ now, prayerDay, calc, ...line, done, paused: extra.paused?.(prayerDay) ?? [] });
      return { status, fast, ahead, row, line, prayerDay, today };
    };
    return { calc, clock, look };
  };

  // Every ten minutes for days in five places: one prayer is now, the next is later, the row is in time order.
  const odd = new Set<string>();
  for (const place of places) {
    const { look } = setup(place.name);
    for (const start of [new Date(Date.UTC(2026, 11, 23)), new Date(Date.UTC(2027, 1, 20)), new Date(Date.UTC(2027, 5, 20))]) {
      for (let minute = 0; minute < 2 * 1440; minute += 10) {
        const now = new Date(+start + minute * MIN);
        const { status, ahead, row, line } = look(now);
        const id = `${place.name} ${now.toISOString().slice(0, 16)}`;
        if (row.filter((cell) => cell.now).length !== (status.prayer ? 1 : 0)) odd.add(`${id} now`);
        if (row.filter((cell) => cell.next).length > 1 || row.some((cell) => cell.now && cell.next)) odd.add(`${id} next`);
        if (row.some((cell, index) => index > 0 && +cell.time < +row[index - 1].time)) odd.add(`${id} order`);
        if (+ahead.target <= +now || +ahead.target > +line.next.time) odd.add(`${id} target`);
        if (row.some((cell) => (cell.state === "coming") !== (+cell.time > +now))) odd.add(`${id} state`);
        if (status.minutesLeft !== null && status.minutesLeft < 0) odd.add(`${id} left`);
      }
    }
  }
  check("today: now, next and the row agree at every moment", odd.size === 0, `${odd.size}: ${[...odd].slice(0, 5).join(", ")}`);

  const ams = setup("Amsterdam");
  const day = new Date(2026, 11, 23, 12);
  const times = ams.calc(day);
  const windows = getPrayerWindows(day, ams.calc);
  const after = (time: Date, minutes: number) => new Date(+time + minutes * MIN);

  // Deadlines: only the real end counts down.
  const beforeMidnight = ams.look(after(windows.isha, -5));
  check("isha: never counts down to midnight", !isUrgent(beforeMidnight.status, false) && beforeMidnight.status.minutesLeft! > 60 && /midnight/.test(beforeMidnight.status.text) && /Valid until Fajr/.test(beforeMidnight.status.note!));
  const pastMidnight = ams.look(after(windows.isha, 5));
  check("isha: past midnight says until Fajr", pastMidnight.status.late === true && /before Fajr/.test(pastMidnight.status.note!) && !isUrgent(pastMidnight.status, false));
  const nearFajr = ams.look(after(ams.calc(shiftDay(day, 1)).fajr, -10));
  check("isha: counts down to Fajr", isUrgent(nearFajr.status, false) && nearFajr.status.minutesLeft === 10);
  check("asr: urgent near Maghrib, not once it is marked", isUrgent(ams.look(after(times.maghrib, -12)).status, false) && !isUrgent(ams.look(after(times.maghrib, -12)).status, true));
  check("asr: advice before the sun yellows", /yellows/.test(ams.look(after(times.asr, 5)).status.note!));
  check("traveller: Dhuhr isn't urgent when it may be joined with Asr", isUrgent(ams.look(after(times.asr, -10)).status, false) && !isUrgent(ams.look(after(times.asr, -10), [], { combining: true }).status, false));
  check("traveller: Asr still is, it is the later one", isUrgent(ams.look(after(times.maghrib, -10), [], { combining: true }).status, false));
  check("after sunrise there is no prayer to mark", [5, 60].every((minutes) => ams.look(after(times.sunrise, minutes)).status.prayer === null) && ams.look(after(times.dhuhr, -5)).status.name === "Zenith");

  // The row keeps the day until Fajr, so tonight's Isha can be marked late at night.
  const late = ams.look(after(ams.calc(shiftDay(day, 1)).fajr, -60), ["fajr", "dhuhr", "asr", "maghrib"]);
  check("row: after midnight it is still yesterday's, with Isha open", dayKey(late.prayerDay) === "2026-12-23" && late.row[4].now && late.row[4].state === "open" && late.row.slice(0, 4).every((cell) => cell.state === "done"));
  check("row: tonight, tomorrow's Fajr isn't shown as this morning's", !ams.look(after(times.isha, 30)).row.some((cell) => cell.next) && ams.look(after(times.isha, 30)).line.rolledOver);
  check("row: paused prayers aren't open", ams.look(after(times.asr, 5), [], { paused: () => ["fajr", "dhuhr", "asr"] }).row.slice(0, 3).every((cell) => cell.state === "paused"));

  // Ramadan: iftar and Maghrib, suhoor and Fajr are named together.
  const fasting = new Date(2027, 1, 20, 12);
  const r = ams.calc(fasting);
  const noon = ams.look(after(r.dhuhr, 10));
  check("ramadan: by day the time of iftar, without taking over", noon.ahead.kind === "prayer" && noon.ahead.name === "Asr" && noon.ahead.aside === `Iftar ${ams.clock(r.maghrib)}`);
  const soon = ams.look(after(r.maghrib, -30));
  check("ramadan: from Asr the sky says iftar, at Maghrib", soon.ahead.name === "Iftar" && +soon.ahead.target === +r.maghrib && soon.ahead.after === `, at Maghrib, ${ams.clock(r.maghrib)}`);
  check("ramadan: then the duʿāʾ, for an hour", ams.look(after(r.maghrib, 5)).fast?.kind === "dua" && ams.look(after(r.maghrib, 65)).fast?.kind === "suhoor" && ams.look(after(r.maghrib, 5)).ahead.name === "Isha");
  const evening = ams.look(after(r.isha, 20));
  const nextFajr = ams.calc(shiftDay(fasting, 1)).fajr;
  check("ramadan: in the evening Fajr, and when suhoor ends", evening.ahead.name === "Fajr" && evening.ahead.aside === `Suhoor ends ${ams.clock(nextFajr)}`);
  const suhoor = ams.look(after(nextFajr, -40));
  check("ramadan: after midnight suhoor, ending at Fajr", suhoor.ahead.name === "Suhoor" && suhoor.ahead.before === "ends in" && suhoor.ahead.after === `, at Fajr, ${ams.clock(nextFajr)}`);
  const careful = setup("Amsterdam", { imsak: 10 });
  const imsak = careful.look(after(nextFajr, -40));
  check("ramadan: imsak first, and still when suhoor really ends", imsak.ahead.name === "Imsak" && +imsak.ahead.target === +nextFajr - 10 * MIN && imsak.ahead.aside === `Suhoor ends at Fajr, ${ams.clock(nextFajr)}`);
  check("ramadan: between imsak and Fajr suhoor hasn't ended", careful.look(after(nextFajr, -5)).ahead.name === "Suhoor");
  const everything = () => ["fajr", "dhuhr", "asr", "maghrib", "isha"] as FardKey[];
  check("ramadan: a pause doesn't assume a fast", ams.look(after(r.maghrib, -30), [], { paused: everything }).ahead.name === "Maghrib" && ams.look(after(nextFajr, -40), [], { paused: everything }).ahead.name === "Fajr");
  check("ramadan: a pause that begins with Maghrib keeps the day's iftar", ams.look(after(r.maghrib, -30), [], { paused: (on) => (dayKey(on) === dayKey(fasting) ? ["maghrib", "isha"] : everything()) }).ahead.name === "Iftar");
  check("ramadan: switched off, nothing about fasting", setup("Amsterdam", { ramadan: false }).look(after(r.maghrib, -30)).ahead.name === "Maghrib");
  check("outside ramadan nothing about fasting", ams.look(after(times.maghrib, -30)).fast === null);

  check("ramadan: whoever prayed Maghrib has broken the fast", fastMoment({ now: after(r.maghrib, 5), today: fasting, calc: ams.calc, ramadan: { ...DEFAULT_SETTINGS.ramadan, enabled: true, imsakMinutes: 0 }, hijriMethod: "ummalqura", hijriAdjustment: 0, maghribPrayed: true })?.kind === "suhoor");

  // Every state of a prayer is told apart, and a mark counts wherever it is.
  const state = (done: boolean, started: boolean, paused: boolean, saidNo: boolean) => prayerState({ done, started, paused, saidNo });
  check("states: marked, coming, paused, not prayed, nothing recorded", [state(true, true, true, false), state(false, false, true, false), state(false, true, true, true), state(false, true, false, true), state(false, true, false, false)].join() === "done,coming,paused,missed,open");
  check("states: each has its own words", new Set([stateText("done"), stateText("done", "jamaah"), stateText("done", "late"), stateText("open"), stateText("missed"), stateText("paused"), stateText("coming")]).size === 7);

  // Which reminder comes first.
  const { orderReminders } = await import("../src/lib/orbit/reminderOrder");
  type Item = Parameters<typeof orderReminders>[0][number];
  const calm = { now: times.asr, busy: false, beforeFajr: false, isha: false, prayed: null };
  const records: Item[] = [{ id: "fasted" }, { id: "open" }];
  const news: Item = { id: "new" };
  const until = (id: Item["id"], end: Date, begun = false): Item => ({ id, until: end, begun });
  const ids = (list: Item[], situation: Partial<typeof calm> = {}) => orderReminders(list, { ...calm, ...situation }).order.map((item) => item.id).join();
  const top = (list: Item[], situation: Partial<typeof calm> = {}) => orderReminders(list, { ...calm, ...situation }).first?.id ?? null;
  const evening2 = until("evening", windows.isha);
  const lastHour = until("last-hour", times.maghrib);
  const kahf = until("kahf", times.maghrib);
  check("reminders: Friday's last hour before records, adhkār and news", ids([...records, evening2, lastHour, kahf, news], { now: after(times.maghrib, -50) }) === "last-hour,kahf,fasted,open,evening,new", ids([...records, evening2, lastHour, kahf, news], { now: after(times.maghrib, -50) }));
  check("reminders: the duʿāʾ of iftar before everything", ids([news, ...records, { id: "dua" }, evening2]).startsWith("dua"));
  check("reminders: after Asr its adhkār, before Asr is prayed the records", top([...records, evening2], { prayed: "asr" }) === "evening" && top([...records, evening2]) === "fasted" && top([...records, evening2], { prayed: "maghrib" }) === "fasted");
  check("reminders: what was begun is finished first", top([...records, until("evening", windows.isha, true)]) === "evening");
  check("reminders: what ends sooner comes first", ids([evening2, kahf], { now: times.asr }) === "kahf,evening");
  check("reminders: at night the fast to prepare for", top([evening2, until("fast", after(times.isha, 600))], { now: times.isha, isha: true }) === "fast");
  check("reminders: nothing while a prayer runs out, but it still waits below", top([lastHour, ...records], { busy: true }) === null && ids([lastHour, ...records], { busy: true }).split(",").length === 3);
  check("reminders: before Fajr only what belongs to the night", top([...records, news], { beforeFajr: true, isha: true }) === null && top([...records, until("fast", after(times.isha, 600))], { beforeFajr: true, isha: true }) === "fast");
  check("reminders: news waits for everything", top([news]) === "new" && top([news, evening2]) === "evening");

  // The sky gives way, the writing never does.
  const wrong: string[] = [];
  for (const rem of [16, 18, 20, 32]) {
    for (let height = 180; height <= 900; height += 7) {
      for (const words of [90, 130, 190, 240]) {
        const s = skyLayout({ height, words, rem, wide: false });
        const top = height - s.ground - s.up;
        if (s.path && (top < words + 4 || s.up < 58 || s.up > 215)) wrong.push(`${height}/${words}`);
        if (s.path && !skyLayout({ height: height + 40, words, rem, wide: false }).path) wrong.push(`${height} flips`);
      }
    }
  }
  check("sky: the path never runs through the writing", wrong.length === 0, wrong.slice(0, 5).join(", "));
  check("sky: large text gives up the large name sooner", skyLayout({ height: 380, words: 150, rem: 16, wide: false }).roomy && !skyLayout({ height: 380, words: 150, rem: 20, wide: false }).roomy);

  // White words on the sky: readable at every hour of the year, wherever the writing ends.
  let faint = 21;
  for (const place of places) {
    const calc = createPrayerCalculator(place.lat, place.lng, "mwl", "shafi");
    for (let month = 0; month < 12; month += 1) {
      const set = calc(new Date(2026, month, 21, 12));
      for (let minute = -720; minute < 720; minute += 15) {
        const { colors } = skyAt(new Date(+set.dhuhr + minute * MIN), place.lat, place.lng);
        for (const depth of [0, 0.35, READABLE_SKY]) faint = Math.min(faint, contrastRatio("#ffffff", skyColorAt(colors, depth)));
      }
    }
  }
  check("sky: white words are readable at every hour", faint >= 4.5, faint.toFixed(2));
  check("sky: the pale part begins under the words", [200, 260, 420].every((height) => [150, 215, 290].every((words) => (words - 24) / skyLayout({ height, words, rem: 20, wide: false }).fade <= READABLE_SKY + 0.001)));
  check("sky: a suggestion waits below when it would push the times away", !lineFits({ screen: 529, words: 216, current: 165, row: 100, rem: 20 }) && lineFits({ screen: 742, words: 220, current: 100, row: 82, rem: 16 }));
  check("sky: next to the times a suggestion takes no height from them", lineFits({ screen: 420, words: 200, current: 100, row: 100, rem: 16, beside: true }) && !lineFits({ screen: 420, words: 200, current: 100, row: 100, rem: 16 }));
  check("sky: a tablet's arc is higher than a phone's", skyLayout({ height: 760, words: 210, rem: 16, wide: false, tablet: true }).up > skyLayout({ height: 760, words: 210, rem: 16, wide: false }).up);

  // Points: the nearest within reach, nothing elsewhere.
  const points = [{ key: "maghrib" as const, x: 250, y: 300 }, { key: "isha" as const, x: 268, y: 310 }];
  check("points: the nearest of two close ones", pointAt(points, 256, 302) === "maghrib" && pointAt(points, 266, 309) === "isha");
  check("points: the open sky is no prayer", pointAt(points, 100, 100) === null);
}

// ---------- Alerts someone can check: what stands in the way, and trying one ----------
{
  const health = await import("../src/lib/orbit/alertHealth");
  const { findProblems, channelsInUse, prayerChannel, testStep, otherRemindersOn, NO_TEST } = health;
  const { nextPrayerAlert, isOrbitAlert, alertSoundFile } = await import("../src/lib/orbit/alertPlan");
  const base = normalizeSettings({} as never);
  const on = { ...base.notifications, enabled: true };
  const fine = { on: true, sound: true, name: null };
  const channels = { orbit_prayer_chime: fine, orbit_prayer_dawn: fine, orbit_prayer_own: fine, orbit_prayer_own_fajr: fine, orbit_prayer_silent: { ...fine, sound: false } };
  const phone = { allowed: true, exact: true, restricted: false, muted: false, dnd: false, channels, failed: false };
  type Phone = Parameters<typeof findProblems>[0];
  const kinds = (patch: Partial<Phone>, alerts = on, others = false) => findProblems({ ...phone, ...patch }, alerts, others).map(({ kind }) => kind).join();
  const chime = (patch: Partial<typeof fine>) => ({ channels: { ...channels, orbit_prayer_chime: { ...fine, ...patch } } });

  check("checks: nothing in the way", kinds({}) === "");
  check("checks: blocked comes alone, for the rest can't be judged", kinds({ allowed: false, restricted: true, exact: false }) === "blocked");
  check("checks: the most serious first", kinds({ failed: true, restricted: true, exact: false, channels: { ...channels, orbit_prayer_chime: { ...fine, on: false }, orbit_prayer_dawn: { ...fine, sound: false } } }) === "failed,off,battery,mute,late");
  check("checks: one kind of alert off or without sound in Android", kinds(chime({ on: false })) === "off" && kinds(chime({ sound: false })) === "mute");
  check("checks: the problem leads to the right kind of alert", JSON.stringify(findProblems({ ...phone, ...chime({ sound: false }) }, on)) === '[{"kind":"mute","channel":"orbit_prayer_chime"}]');
  check("checks: silence chosen in Orbit is no fault", kinds({}, { ...on, sound: "silent" }) === "");
  check("checks: a sound that isn't used is no fault", kinds(chime({ on: false }), { ...on, sound: "own" }) === "" && kinds(chime({ on: false }), { ...on, dhuhr: false, asr: false, maghrib: false, isha: false }) === "");
  check("checks: a phone on silent for now is no headline", kinds({ muted: true, dnd: true }) === "");
  check("checks: what a phone doesn't tell isn't called a fault", kinds({ exact: null, restricted: null, muted: null, dnd: null, channels: {} }) === "");
  check("checks: with everything off nothing is asked", kinds({ allowed: false }, { ...on, enabled: false }) === "");
  check("checks: another reminder also has to come through", kinds({ allowed: false }, { ...on, enabled: false }, true) === "blocked" && kinds({ restricted: true, ...chime({ on: false }) }, { ...on, enabled: false }, true) === "battery");

  check("own sound: Fajr has its own, the others share one", prayerChannel("own") === "orbit_prayer_own" && prayerChannel("own", true) === "orbit_prayer_own_fajr" && prayerChannel("dawn", true) === "orbit_prayer_dawn");
  check("own sound: both are watched", channelsInUse({ ...on, sound: "own", fajrSound: "own" }).map(({ id }) => id).join() === "orbit_prayer_own,orbit_prayer_own_fajr" && channelsInUse({ ...on, sound: "dawn", fajrSound: "dawn" }).length === 1);
  check("own sound: a backup restored on an iPhone still rings", alertSoundFile({ kind: "prayer", sound: "own" }, "ios") === "default" && alertSoundFile({ kind: "prayer", sound: "own" }, "android") === undefined);
  check("own sound: kept in settings and backups", normalizeSettings({ notifications: { ...on, sound: "own", fajrSound: "own" } } as never).notifications.fajrSound === "own");

  const at = Date.UTC(2026, 11, 27, 20);
  const test = { at, later: false, answer: null };
  const minute = 60000;
  check("trying: coming, then asked, also hours later", testStep(NO_TEST, at) === "idle" && testStep(test, at - 5000) === "coming" && testStep(test, at) === "ask" && testStep(test, at + 9 * 60 * minute) === "ask");
  check("trying: after an hour, with the phone left alone", testStep({ ...test, later: true }, at - 59 * minute) === "waiting" && testStep({ ...test, later: true }, at + minute) === "ask");
  check("trying: an answer counts for a day", testStep({ ...test, answer: "nothing" }, at + 60 * minute) === "nothing" && testStep({ ...test, answer: "yes" }, at + 25 * 60 * minute) === "idle");
  check("trying: a clock set back doesn't keep someone waiting", testStep(test, at - 5 * 60 * minute) === "idle");
  const source = readFileSync("src/services/alertCheck.ts", "utf8");
  const testId = Number(/TEST_ID = (\d+)/.exec(source)?.[1]);
  check("trying: planning the alerts again leaves the test alone", testId > 0 && !isOrbitAlert(testId));

  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const today = new Date(2026, 11, 27, 12);
  const times = calc(today);
  type Input = Parameters<typeof nextPrayerAlert>[0];
  const next = (now: Date, patch: Partial<Input> = {}) =>
    nextPrayerAlert({ calc, today, now, settings: on, timeZone: "Europe/Amsterdam", hour12: false, locationLabel: "Amsterdam", ...patch } as Input);
  const before = (key: "asr" | "isha", minutes: number) => new Date(times[key].getTime() - minutes * minute);
  check("next alert: the coming prayer", next(before("asr", 30))?.extra?.prayer === "asr" && next(before("asr", 30))?.at.getTime() === times.asr.getTime());
  check("next alert: with time before, and past it the one after", next(before("asr", 30), { settings: { ...on, minutesBefore: 15 } })?.at.getTime() === before("asr", 15).getTime() && next(before("asr", 10), { settings: { ...on, minutesBefore: 15 } })?.extra?.prayer === "maghrib");
  check("next alert: a prayer that is off is passed over", next(before("asr", 30), { settings: { ...on, asr: false } })?.extra?.prayer === "maghrib");
  check("next alert: after Isha it is tomorrow's Fajr", next(new Date(times.isha.getTime() + minute))?.extra?.prayer === "fajr");
  check("next alert: none when every prayer is off", next(before("asr", 30), { settings: { ...on, fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false } }) === null);

  const ramadan = { ...base.ramadan, suhoorReminder: true, iftarAlert: true };
  check("other reminders: Ramadan's count only while it is on", otherRemindersOn({ ...base, ramadan: { ...ramadan, enabled: false } }) === 0 && otherRemindersOn({ ...base, fastingReminders: true, ramadan: { ...ramadan, enabled: true } }) === 3);
}

// ---------- Settings search: every setting is found, the way people type it ----------
{
  const { searchSettings, SETTINGS_GROUPS, OTHER_PLACES, plainLetters } = await import("../src/lib/orbit/settingsSearch");
  const same = (text: string) => text;
  const arabic = (text: string) => (AR as Record<string, string>)[text] ?? text;
  const find = (query: string, translate = same, android = true) => searchSettings(query, translate, android).map((match) => match.entry.name);
  const labels = ["SettingsView", "AlertsPage", "ExtraSettings", "LocationSettings"].flatMap((file) => {
    const source = readFileSync(`src/components/orbit/${file}.tsx`, "utf8");
    return [...source.matchAll(/(?:<Row\s+label=\{|<Disclosure\s+title=\{|<SectionLabel>\{|\{\.\.\.fold\("\w+"\)\}\s+title=\{)t\("([^"]+)"\)|\{row\("([^"]+)"/g)].map((match) => match[1] ?? match[2]);
  });
  // Shown only when something is damaged; a notice on Today leads there.
  const lost = [...new Set(labels)].filter((label) => label !== "Damaged records" && find(plainLetters(label)).length === 0);
  check("search: every setting on the screens is found", labels.length > 40 && lost.length === 0, `${labels.length} labels, lost: ${lost.join(", ")}`);
  const typed = ["quiet", "simple", "elevation", "countdown", "fast", "insight", "tips", "sound", "vibrat", "jumuah", "jamaah", "adhkar", "Jamāʿah", "dark", "12 hour", "wallpaper", "backup", "iqamah", "quiet hours", "QUIET"];
  check("search: words people type", typed.every((word) => find(word).length > 0), typed.filter((word) => find(word).length === 0).join(", "));
  check("search: Arabic with and without hamza and vowel signs", ["الأذكار", "الاذكار", "اللغة", "اللغه", "رمضان"].every((word) => find(word, arabic).length > 0), ["الأذكار", "الاذكار", "اللغة", "اللغه", "رمضان"].filter((word) => !find(word, arabic).length).join(", "));
  check("search: the name comes before a related word", find("simple")[0] === "Simple mode" && find("sound")[0] === "Sound");
  check("search: nonsense and blanks find nothing", find("xyzzy").length === 0 && find("  ").length === 0 && find("ʿ").length === 0);
  check("search: what a phone doesn't have isn't offered", !find("widget", same, false).length && find("widget").length === 1);
  const lostWords = ["period", "menstruation", "pause", "qada", "qaḍāʾ", "privacy", "delete", "battery", "permission", "fajr too early", "isha too late", "notifications not working", "history"];
  check("search: what people look for when something is wrong", lostWords.every((word) => find(word, same, false).length > 0), lostWords.filter((word) => !find(word, same, false).length).join(", "));
  const fold = (query: string) => searchSettings(query, same, true)[0]?.entry.fold;
  check("search: alert settings open their own row", fold("suhoor") === "other" && fold("kahf") === "other" && fold("adhan sound") === "sound" && fold("quiet hours") === "quiet" && fold("exact alarm") === "checks", [fold("suhoor"), fold("kahf"), fold("adhan sound"), fold("quiet hours"), fold("exact alarm")].join());
  check("search: the tracker is with the look of Today", searchSettings("prayer tracker", same, true)[0]?.page === "appearance");
  const page = (query: string, translate = same) => searchSettings(query, translate, true)[0]?.page;
  check("search: a pause and qaḍāʾ lead to their own screens", page("menstruation") === "pause" && page("pause") === "pause" && page("qada") === "qada" && page("fajr too early") === "prayer" && page("حيض", arabic) === "pause" && page("قضاء", arabic) === "qada");
  const untranslated = [...SETTINGS_GROUPS.flatMap((group) => [group.title, ...group.entries.map((entry) => entry.name)]), ...OTHER_PLACES.flatMap(({ title, entry }) => [title, entry.name])].filter((name) => !(name in AR));
  check("search: every result has Arabic", untranslated.length === 0, untranslated.join(", "));
}

// ---------- Searching duʿāʾs the way people type ----------
{
  const { searchDuas, DUA_WORDS } = await import("../src/lib/orbit/duaSearch");
  const arabic = (text: string) => (AR as Record<string, string>)[text] ?? text;
  const found = (query: string, translate = (text: string) => text) => searchDuas(query, translate).flatMap((group) => group.duas.map((dua) => dua.id));
  const has = (query: string, id: string, translate?: (text: string) => string) => found(query, translate).includes(id);
  const cases: Array<[string, string]> = [["wudu", "wudu"], ["wuḍūʾ", "wudu"], ["Wudhu", "wudu"], ["anger", "anger"], ["angry", "anger"], ["after prayer", "after-salam"], ["sleeping", "sleep"], ["bathroom", "toilet-in"], ["debt", "anxiety"], ["masjid", "mosque-in"], ["sick", "sick"], ["rain", "rain"], ["travel", "travel"], ["نوم", "sleep"], ["النوم", "sleep"], ["سفر", "travel"], ["غضب", "anger"], ["وضوء", "wudu"], ["رب", "repent"], ["ghufranaka", "toilet-out"]];
  const wrong = cases.filter(([query, id]) => !has(query, id) || !has(query, id, arabic));
  check("duʿāʾs: found without accents, in other words and in Arabic", wrong.length === 0, wrong.map(([query]) => query).join(", "));
  check("duʿāʾs: a short search doesn't bring everything", found("anger").length === 1 && found("sleep").length < 4 && found("rain").length === 1, `${found("anger")} / ${found("sleep")} / ${found("rain")}`);
  check("duʿāʾs: nonsense finds nothing, an empty search shows all", found("xyzzy").length === 0 && found("istikhara").length === 0 && found("  ").length === DUA_GROUPS.flatMap((group) => group.duas).length);
  const ids = DUA_GROUPS.flatMap((group) => group.duas.map((dua) => dua.id));
  check("duʿāʾs: every one has words to be found by", ids.every((id) => id in DUA_WORDS) && Object.keys(DUA_WORDS).every((id) => ids.includes(id)));
}

// ---------- Counting adhkār, and putting a slip right ----------
{
  const { countDhikr, countsOn, resetCounts } = await import("../src/lib/orbit/adhkarCount");
  const items = [{ id: "a", repeat: 1 }, { id: "b", repeat: 3 }];
  const at = { session: "morning" as const, items, day: "2026-12-25" };
  type State = Pick<ReturnType<typeof countDhikr>, "store" | "log">;
  const start: State = { store: { day: "2026-12-24", counts: { "morning:a": 1, "evening:b": 2 } }, log: { morning: ["2026-12-24"], evening: [] } };
  const say = (state: State, ...steps: Array<[string, 1 | -1]>) => steps.reduce<State>((now, [id, by]) => countDhikr(now.store, now.log, at, id, by), state);
  const one = say(start, ["b", 1]);
  check("adhkār: a new day starts from nothing", one.store.day === at.day && one.store.counts["morning:b"] === 1 && one.store.counts["morning:a"] === undefined);
  check("adhkār: a tap too many can be taken back", say(one, ["b", 1], ["b", -1]).store.counts["morning:b"] === 1);
  check("adhkār: never below none or past the number", say(start, ["a", -1]).store.counts["morning:a"] === 0 && say(start, ["a", 1], ["a", 1]).store.counts["morning:a"] === 1);
  const all = say(start, ["a", 1], ["b", 1], ["b", 1], ["b", 1]);
  check("adhkār: the last one completes the session", all.log.morning.join() === "2026-12-24,2026-12-25");
  const back = say(all, ["b", -1]);
  check("adhkār: taking back the last one means it wasn't finished", back.log.morning.join() === "2026-12-24" && back.store.counts["morning:b"] === 2);
  check("adhkār: and finishing it again counts once", say(back, ["b", 1]).log.morning.join() === "2026-12-24,2026-12-25");
  const evening = countDhikr(all.store, all.log, { ...at, session: "evening" }, "b", 1);
  const reset = resetCounts(evening.store, at);
  // The alert, Today, the card on Worship and the list go by the same rule.
  const { sessionsDone } = await import("../src/lib/orbit/adhkarCount");
  const { adhkarFor } = await import("../src/lib/orbit/adhkar");
  const real = { session: "morning" as const, items: adhkarFor("morning"), day: at.day };
  const full: State = real.items.reduce<State>((now, item) => countDhikr(now.store, now.log, real, item.id, item.repeat), { store: { day: "", counts: {} }, log: { morning: [], evening: [] } });
  const less = countDhikr(full.store, full.log, real, real.items[3].id, -1);
  check("adhkār: finished, the alert isn't needed; one taken back, it is", sessionsDone(full.store, full.log, at.day).join() === "morning" && sessionsDone(less.store, less.log, at.day).length === 0);
  check("adhkār: starting a finished one again leaves that day finished", sessionsDone(resetCounts(full.store, real), full.log, at.day).join() === "morning" && sessionsDone(full.store, full.log, "2026-12-26").length === 0);
  check("adhkār: a damaged or missing record only means the alert comes", sessionsDone(null, null, at.day).length === 0 && sessionsDone({ day: at.day }, { morning: "x" as never }, at.day).length === 0);
  const held = countDhikr(start.store, start.log, at, "b", 5);
  check("adhkār: several at once stop at the number, and go back together", held.store.counts["morning:b"] === 3 && countDhikr(held.store, held.log, at, "b", -3).store.counts["morning:b"] === 0);
  // What 2.11.0 saved opens as it was: same keys, same meaning.
  const old = { day: at.day, counts: { "morning:a": 1, "morning:b": 2 } };
  check("adhkār: what 2.11.0 saved goes on where it was", countDhikr(old, { morning: ["2026-12-24"], evening: [] }, at, "b", 1).log.morning.join() === "2026-12-24,2026-12-25");
  check("adhkār: starting again leaves the other session alone", Object.keys(reset.counts).join() === "evening:b" && countsOn(reset, "2026-12-26")["evening:b"] === undefined);
}

// ---------- Extra taps after a finished dhikr: held, never counted for the next one ----------
{
  const { press, finishedAt, takeHeld, readsSlowly, OPEN_GUARD, RUN_GAP, READING } = await import("../src/lib/orbit/stepGuard");
  const { AFTER_TARGETS, AFTER_STEPS, countOn, countBack } = await import("../src/lib/orbit/tasbihSession");
  const { adhkarFor } = await import("../src/lib/orbit/adhkar");
  // The steps after the prayer with the real numbers: once is a text, the others are short.
  const slowAt = (step: number) => AFTER_TARGETS[step] === 1;
  type Run = { step: number; count: number; counted: number; shown: number; guard: typeof OPEN_GUARD };
  const begin = (step = 0, count = 0): Run => ({ step, count, counted: 0, shown: 0, guard: OPEN_GUARD });
  const tapAt = (run: Run, at: number, began = at): Run => {
    if (run.step >= AFTER_STEPS) return run;
    const after = press(run.guard, { at, began, slow: slowAt(run.step) });
    if (!after.counts) return { ...run, guard: after.guard, shown: run.shown + 1 };
    const next = countOn(run);
    return { ...run, ...next, counted: run.counted + 1, guard: next.step === run.step ? after.guard : finishedAt(at) };
  };
  const taps = (run: Run, times: number[]) => times.reduce((now, at) => tapAt(now, at), run);
  const beat = (n: number, every: number, from = 0) => Array.from({ length: n }, (_, index) => from + index * every);

  const leaks: string[] = [];
  for (let step = 0; step < AFTER_STEPS - 1; step += 1) {
    for (const gap of [50, 80, 120, 200, 300]) {
      for (const extra of [1, 2, 3, 5, 10]) {
        const run = taps(begin(step, AFTER_TARGETS[step] - 1), [0, ...beat(extra, gap, gap)]);
        if (run.step !== step + 1 || run.count !== 0 || run.guard.held !== extra) leaks.push(`${step} ${gap} ms x${extra}`);
      }
    }
  }
  check("extra taps: after every step, at any speed, the next stays at 0 and they are shown", leaks.length === 0, leaks.join(", "));

  const steady = [400, 500, 700, 1000].map((every) => taps(begin(2), beat(99, every)));
  check("extra taps: counting on steadily loses nothing", steady.every((run) => run.step === 5 && run.count === 0 && run.shown === 0 && run.counted === 99));
  const fast = taps(begin(2), beat(99, 250));
  check("extra taps: counting on faster than that is shown, not lost", fast.counted === 33 && fast.step === 3 && fast.guard.held === 66);

  // Any rhythm: every tap is either counted or shown as held, until the last step is finished.
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let lost = 0;
  for (let round = 0; round < 1000; round += 1) {
    let run = begin(Math.floor(random() * 6));
    let at = 0;
    for (let given = 1; given <= 120; given += 1) {
      at += random() < 0.2 ? random() * 3000 : 5 + random() * 600;
      const before = run;
      run = tapAt(run, at);
      if (before.step >= AFTER_STEPS) break;
      if (run.counted + run.shown !== given) lost += 1;
    }
  }
  check("extra taps: 1,000 rhythms, and no tap disappears", lost === 0, String(lost));
  check("extra taps: twenty quick presses of a volume key all count", taps(begin(2), beat(20, 5)).count === 20);

  const ended = taps(begin(0, 2), [1000]);
  check("extra taps: a finger that went down on the finished one doesn't count for the next", tapAt(ended, 4000, 900).count === 0 && tapAt(ended, 4000, 900).guard.held === 1 && tapAt(ended, 4000, 3950).step === 2);
  const reading = finishedAt(0);
  check("extra taps: a text isn't read within a second", !press(reading, { at: READING - 1, slow: true }).counts && press(reading, { at: READING, slow: true }).counts && press(reading, { at: RUN_GAP, slow: false }).counts);
  const onScreen = finishedAt(0, 650);
  check("extra taps: while the finished one is still shown, a tap isn't for the next", !press(onScreen, { at: 600, slow: false }).counts && press(onScreen, { at: 660, slow: false }).counts);
  check("extra taps: nothing is held when nothing was finished", press(OPEN_GUARD, { at: 0, slow: true }).counts);
  const resumed = taps(begin(2, 32), [0, 100, 200, 900, 1000, 1100]);
  check("extra taps: after a pause every tap counts again, and the held ones stay on offer", resumed.count === 3 && resumed.guard.held === 2);

  const some = takeHeld({ ...OPEN_GUARD, held: 40 }, 33);
  check("extra taps: counting them never goes past the number to say", some.taken === 33 && some.guard.held === 7 && takeHeld(OPEN_GUARD, 33).taken === 0);
  check("extra taps: counting them can be taken back in one go", JSON.stringify(countBack(countOn({ step: 3, count: 1 }, 4), 4)) === '{"step":3,"count":1}');
  check("extra taps: also when they finished the step", JSON.stringify(countBack(countOn({ step: 3, count: 29 }, 4), 4)) === '{"step":3,"count":29}' && JSON.stringify(countOn({ step: 3, count: 29 }, 4)) === '{"step":4,"count":0}');
  check("after the prayer: one back over the end of a step, and never before the first", JSON.stringify(countBack({ step: 3, count: 0 })) === '{"step":2,"count":32}' && JSON.stringify(countBack({ step: 0, count: 0 })) === '{"step":0,"count":0}' && JSON.stringify(countBack({ step: 7, count: 0 })) === '{"step":6,"count":0}');
  check("after the prayer: three, once, three times 33, once, once", AFTER_TARGETS.join() === "3,1,33,33,33,1,1" && AFTER_STEPS === 7);
  const quick = adhkarFor("morning").filter((item) => !readsSlowly(item.repeat, item.arabic)).map(({ id }) => id);
  check("reading: only the short one said a hundred times follows on at once", quick.join() === "subhan100", quick.join());
}

// ---------- Undo takes back only its own, and held taps stay with their step ----------
{
  const { openRun, runAt, heldHere, tapAfter, countHeldTaps, oneBack, undoBatch } = await import("../src/lib/orbit/afterTaps");
  const { AFTER_TARGETS, AFTER_STEPS, freshTasbih, inMode, undoStartOver, withAfterPlace, tally, untally } = await import("../src/lib/orbit/tasbihSession");
  type Run = ReturnType<typeof openRun>;
  const day = "2027-1-2";
  let clock = 0;
  const tap = (run: Run, gap = 1400) => tapAfter(run, { at: (clock += gap), slow: AFTER_TARGETS[run.place.step] === 1 }).run;
  const many = (run: Run, n: number, gap = 1400) => Array.from({ length: n }).reduce<Run>((now) => tap(now, gap), run);
  const where = (run: Run) => `${run.place.step}:${run.place.count} held ${heldHere(run)}`;
  const at = (step: number, count: number) => openRun(day, { step, count });
  // The first 33 finished and three more: three are held for the next step.
  const three = many(tap(at(2, 32)), 3, 100);
  const counted = countHeldTaps(three, clock).run;
  check("undo: three held taps are counted", where(three) === "3:0 held 3" && where(counted) === "3:3 held 0");
  const straight = undoBatch(counted);
  check("undo: and taken back", where(straight.run) === "3:0 held 3" && straight.by === -3);

  const less = undoBatch(oneBack(counted).run);
  check("undo: one taken back by hand, then Undo: the two that are left, never the finished 33", where(less.run) === "3:0 held 2" && less.by === -2);
  const none = oneBack(oneBack(oneBack(counted).run).run).run;
  check("undo: all three taken back by hand: nothing is offered any more", none.batch === null && where(none) === "3:0 held 0" && undoBatch(none).by === 0);
  const later = many(counted, 2);
  check("undo: what was counted afterwards stays", where(undoBatch(later).run) === "3:2 held 3" && undoBatch(later).by === -3);
  const mixed = oneBack(oneBack(oneBack(later).run).run).run;
  check("undo: back by hand takes the newest first", where(mixed) === "3:2 held 0" && where(undoBatch(mixed).run) === "3:0 held 2" && undoBatch(mixed).by === -2);

  const over = many(tap(at(3, 32)), 35, 100);
  const filled = countHeldTaps(over, clock).run;
  check("undo: counting them can finish the step; the rest is held for the one after", where(filled) === "5:0 held 2" && filled.batch?.left === 33);
  check("undo: that is taken back across the border", where(undoBatch(filled).run) === "4:0 held 35" && undoBatch(filled).by === -33);
  check("undo: also after one back over the border", where(oneBack(filled).run) === "4:32 held 0" && where(undoBatch(oneBack(filled).run).run) === "4:0 held 34" && undoBatch(oneBack(filled).run).by === -32);
  const onward = tap(filled);
  check("undo: once the next step has a count of its own, it isn't offered", onward.batch === null && undoBatch(onward).by === 0 && onward.place.step === 6);
  const byHand = many(counted, 30);
  check("undo: finished by hand after it, those thirty stay", where(byHand) === "4:0 held 0" && where(undoBatch(byHand).run) === "3:30 held 3");

  // Held taps belong to the step they ran on into.
  const back = oneBack(three).run;
  check("held: back over the border they aren't offered for the step before", where(back) === "2:32 held 0" && countHeldTaps(back, clock).by === 0);
  const again = tap(back);
  check("held: finished again, they are there again", where(again) === "3:0 held 3" && where(many(again, 1, 100)) === "3:0 held 4");
  check("held: they stay on offer while the step goes on, and don't follow into the next", where(many(three, 32)) === "3:32 held 3" && where(many(three, 33)) === "4:0 held 0");
  check("held: at the end nothing is held or counted", where(many(many(tap(at(6, 0)), 1, 50), 3)) === "7:0 held 0");
  const moved = [runAt(counted, day, { step: 5, count: 0 }), runAt(counted, day, { step: 0, count: 0 }), runAt(three, day, { step: 4, count: 0 }), runAt(three, "2027-1-3", { step: 3, count: 0 }), runAt(null, day, { step: 3, count: 0 })];
  check("held: another step, started over or a new day: nothing held and no Undo", moved.every((run) => run.batch === null && heldHere(run) === 0) && runAt(counted, day, { step: 3, count: 3 }) === counted);

  // Any order of taps, back, counting held ones and Undo, next to a list of every single count.
  let seed = 23;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = [0, 0, 0, 0, 0, 0, 0].map((_, step) => AFTER_TARGETS.slice(0, step).reduce((sum, n) => sum + n, 0));
  const wrong: string[] = [];
  let undone = 0;
  for (let round = 0; round < 1000; round += 1) {
    let run = at(0, 0);
    let list: number[] = [];
    let total = 0;
    for (let move = 1; move <= 150; move += 1) {
      const which = random();
      const before = run;
      if (which < 0.8) {
        const after = tapAfter(run, { at: (clock += random() < 0.3 ? 2000 : 30 + random() * 400), slow: AFTER_TARGETS[run.place.step] === 1 });
        ({ run } = after);
        total += after.by;
        if (after.by) list.push(0);
      } else if (which < 0.88) {
        const after = oneBack(run);
        ({ run } = after);
        total += after.by;
        list.pop();
      } else if (which < 0.95) {
        const after = countHeldTaps(run, clock);
        ({ run } = after);
        total += after.by;
        list.push(...Array.from({ length: after.by }, () => move));
      } else if (run.batch) {
        const last = Math.max(...list);
        const after = undoBatch(run);
        ({ run } = after);
        total += after.by;
        list = list.filter((tag) => tag !== last);
        undone += 1;
        if (heldHere(run) < -after.by) wrong.push(`${round}.${move} not held again`);
      }
      const place = (start[run.place.step] ?? 102 + 3) + run.place.count;
      if (place !== list.length || total !== list.length) wrong.push(`${round}.${move} ${JSON.stringify(before.place)} ${place} ${total} ${list.length}`);
      if (run.place.step >= AFTER_STEPS) break;
    }
  }
  check("undo: 1,000 random orders, and it never takes one that isn't its own", wrong.length === 0 && undone > 500, `${undone} ${wrong.slice(0, 3).join(" | ")}`);

  // The day's total.
  const stats = { day, today: 54, total: 504 };
  check("undo: the day's total follows", JSON.stringify(untally(stats, day, 2)) === `{"day":"${day}","today":52,"total":502}` && JSON.stringify(tally(stats, day, -1)) === `{"day":"${day}","today":53,"total":503}`);
  const morning = tally(stats, "2027-1-3", 1);
  check("undo: after Fajr it leaves the new day's count alone", JSON.stringify(untally(morning, day, 3)) === '{"day":"2027-1-3","today":1,"total":502}');

  // Undo after starting over.
  const base = { ...freshTasbih(day), step: 3, count: 20, other: { step: 0, count: 57 }, afterAt: 1000 };
  const place = (session: typeof base | ReturnType<typeof inMode>, mode: "after" | "free") => (({ step, count }) => `${step}:${count}`)(inMode(session, mode));
  const cleared = { ...base, step: 0, count: 2, afterAt: 2000 };
  check("start over: Undo brings the place back, with the moment it was at", place(undoStartOver(base, cleared), "after") === "3:20" && undoStartOver(base, cleared).afterAt === 1000);
  check("start over: the same step counted on since is added", place(undoStartOver({ ...base, step: 0, count: 1 }, { ...cleared, count: 1 }), "after") === "0:2");
  const ownOpen = { ...inMode(cleared, "free"), count: 60 };
  const restored = undoStartOver(base, ownOpen);
  check("start over: Undo while the other count is open leaves that one open and as it is", restored.mode === "free" && place(restored, "free") === "0:60" && place(restored, "after") === "3:20");
  const free = { ...inMode(base, "free"), freePhrase: "tahlil" };
  check("start over: a count of your own gets back what it was, and what came since", place(undoStartOver(free, { ...free, count: 4 }), "free") === "0:61");
  const other = undoStartOver(free, { ...free, count: 4, freePhrase: "hamd" });
  check("start over: another dhikr's count isn't added to it", place(other, "free") === "0:57" && other.freePhrase === "tahlil");
  const next = { ...freshTasbih("2027-1-3"), count: 2 };
  check("start over: an Undo of yesterday doesn't touch the new day", undoStartOver(base, next) === next);
  check("undo: from another page it changes only the steps after the prayer", (() => { const now = withAfterPlace(ownOpen, { step: 3, count: 0 }); return now.mode === "free" && place(now, "free") === "0:60" && place(now, "after") === "3:0"; })());

  // Reading the adhkār one at a time.
  const { backFrom } = await import("../src/lib/orbit/adhkarTrail");
  const trail = [{ id: "a", index: 0, n: 1, held: false }, { id: "b", index: 1, n: 3, held: true }];
  const whole = backFrom(trail, null)!;
  check("reading: Undo takes back what was counted in one go, and holds it again", whole.id === "b" && whole.n === 3 && whole.hold === 3 && whole.trail.length === 1);
  const single = backFrom(trail, null, true)!;
  check("reading: volume down takes back one of them, and Undo then the two that are left", single.n === 1 && single.hold === 0 && backFrom(single.trail, null)!.n === 2 && backFrom(single.trail, null)!.hold === 2);
  check("reading: nothing counted here: one of what stands there, or nothing", backFrom([], { id: "c", index: 2, n: 1, held: false })?.id === "c" && backFrom([], null) === null);

  const { undoReset, resetCounts, countDhikr } = await import("../src/lib/orbit/adhkarCount");
  const set = { session: "morning" as const, items: [{ id: "a", repeat: 1 }, { id: "b", repeat: 3 }], day };
  const said = { day, counts: { "morning:a": 1, "morning:b": 1, "evening:a": 1 } };
  const log = { morning: [] as string[], evening: [] as string[] };
  const fresh = resetCounts(said, set);
  const since = { day, counts: { ...fresh.counts, "morning:b": 1, "evening:b": 2 } };
  const merged = undoReset(since, log, set, said);
  check("adhkār: Undo after starting again adds what was counted since and leaves the evening alone", JSON.stringify(Object.entries(merged.store.counts).sort()) === '[["evening:a",1],["evening:b",2],["morning:a",1],["morning:b",2]]' && merged.log === log);
  check("adhkār: when the two together finish it, that day is logged", undoReset({ day, counts: { "morning:b": 2 } }, log, set, said).log.morning.join() === day);
  const tomorrow = countDhikr(fresh, log, { ...set, day: "2027-1-3" }, "b", 1).store;
  check("adhkār: an Undo of yesterday doesn't touch the new day", undoReset(tomorrow, log, set, said).store === tomorrow);
}

// ---------- Adhkār one at a time: where someone is ----------
{
  const { saidOf, leftOf, placeToOpen, placeAfter, isNewVisit, NEW_VISIT, arabicSize, ARABIC_SIZES } = await import("../src/lib/orbit/adhkarPlace");
  const { adhkarFor } = await import("../src/lib/orbit/adhkar");
  const items = [{ id: "a", repeat: 1 }, { id: "b", repeat: 3 }, { id: "c", repeat: 1 }, { id: "d", repeat: 100 }];
  const open = (...said: number[]) => placeToOpen(items, said);
  check("reading: opens at the first one when nothing was said", open(0, 0, 0, 0) === 0);
  check("reading: stopped in the middle of one, it opens there", open(1, 2, 0, 0) === 1);
  check("reading: stopped between two, it opens at the next", open(1, 3, 0, 0) === 2);
  check("reading: one that was skipped doesn't pull someone back", open(1, 0, 1, 0) === 3 && open(0, 0, 0, 64) === 3);
  check("reading: only skipped ones left: the end, which names them", open(1, 0, 1, 100) === items.length && leftOf(items, [1, 0, 1, 100]).join() === "1");
  check("reading: all said is the end", open(1, 3, 1, 100) === items.length && leftOf(items, [1, 3, 1, 100]).length === 0);
  check("reading: after one it goes on to what isn't finished", placeAfter(items, [1, 0, 0, 0], 0) === 1 && placeAfter(items, [0, 3, 1, 5], 0) === 3);
  check("reading: a skipped one said later isn't followed by what was said already", placeAfter(items, [1, 2, 1, 100], 1) === items.length);
  check("reading: morning and evening are kept apart", saidOf({ "morning:a": 1, "evening:b": 2 }, "evening", items).join() === "0,2,0,0");
  // Every place someone can stop at, in the real sets: it opens there again.
  const lost: string[] = [];
  for (const session of ["morning", "evening"] as const) {
    const set = adhkarFor(session);
    for (let index = 0; index < set.length; index += 1) {
      for (const count of new Set([0, 1, set[index].repeat - 1])) {
        if (count >= set[index].repeat) continue;
        const said = set.map(({ repeat }, other) => (other < index ? repeat : other === index ? count : 0));
        if (placeToOpen(set, said) !== index) lost.push(`${session} ${set[index].id} ${count}`);
      }
    }
  }
  check("reading: stopping anywhere opens there again", lost.length === 0, lost.join(", "));
  check("reading: a phone call isn't a new visit, the evening is", !isNewVisit(0, NEW_VISIT - 1) && isNewVisit(0, NEW_VISIT));
  check("reading: a damaged size still shows text", arabicSize(NaN) === ARABIC_SIZES[0] && arabicSize(99) === ARABIC_SIZES[3] && arabicSize(-2) === ARABIC_SIZES[0] && arabicSize(undefined as never) === ARABIC_SIZES[0]);
}

// ---------- Worship: what fits now ----------
{
  const { worshipNow, AFTER_FOR } = await import("../src/lib/orbit/worshipNow");
  const { afterState, freshTasbih, inMode, AFTER_STEPS } = await import("../src/lib/orbit/tasbihSession");
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS);
  const today = new Date(2026, 11, 28, 12);
  const times = calc(today);
  const min = 60000;
  const none = { begun: false, done: false };
  const done = { begun: true, done: true };
  const idle = { ...none, at: 0 };
  type Input = Parameters<typeof worshipNow>[0];
  const at = (time: number, more: Partial<Input> = {}, day = today) => {
    const now = worshipNow({ now: new Date(time), today: day, calc, hijriMethod: "umalqura", hijriAdjustment: 0, marked: null, after: idle, adhkar: { morning: none, evening: none }, ...more } as Input);
    return now.kind === "after" ? `after ${now.prayer}` : now.kind === "adhkar" ? now.session : `quiet ${now.complete ?? "-"} ${now.evening ? "asr" : "-"}`;
  };
  const dhuhr = times.dhuhr.getTime();
  const asr = times.asr.getTime();
  check("worship: the morning's until Dhuhr, the evening's from Asr", at(times.fajr.getTime() + min) === "morning" && at(dhuhr - min) === "morning" && at(asr) === "evening");
  check("worship: what was missed isn't mentioned", at(dhuhr + min) === "quiet - asr");
  check("worship: complete is said once, without something to do", at(dhuhr - min, { adhkar: { morning: done, evening: none } }) === "quiet morning asr" && at(asr + min, { adhkar: { morning: none, evening: done } }) === "quiet evening -");
  check("worship: before Fajr nothing is asked", at(times.fajr.getTime() - 30 * min) === "quiet - -");
  const marked = { prayer: "dhuhr" as const, at: dhuhr + 20 * min };
  check("worship: a prayer just marked comes first", at(marked.at + min, { marked }) === "after dhuhr" && at(asr + 6 * min, { marked: { prayer: "asr", at: asr + 5 * min } }) === "after asr");
  check("worship: but not for hours", at(marked.at + AFTER_FOR, { marked }) === "quiet - asr");
  check("worship: begun, it stays a while after the last step", at(marked.at + AFTER_FOR + min, { marked, after: { begun: true, done: false, at: marked.at + 25 * min } }) === "after dhuhr");
  check("worship: said is said", at(marked.at + min, { marked, after: { ...done, at: marked.at } }) === "quiet - asr");

  // Two counts, each with its own place.
  const day = "2026-12-28";
  const after = { ...freshTasbih(day), step: 3, count: 12, afterAt: 1000 };
  const free = { ...inMode(after, "free"), count: 40 };
  check("tasbīḥ: a count of your own starts at none and leaves the steps alone", inMode(after, "free").count === 0 && inMode(after, "free").step === 0 && inMode(free, "after").step === 3 && inMode(free, "after").count === 12);
  check("tasbīḥ: and the other way around", inMode(inMode(free, "after"), "free").count === 40 && inMode(free, "free") === free);
  check("tasbīḥ: the steps are known also while the other is open", afterState(free, day, 500).step === 3 && afterState(free, day, 500).begun);
  check("tasbīḥ: the steps after an earlier prayer aren't this one's", !afterState({ ...after, step: AFTER_STEPS, count: 0 }, day, 2000).done && afterState({ ...after, step: AFTER_STEPS, count: 0 }, day, 1000).done);
  check("tasbīḥ: yesterday's don't count, nor a count from before 2.11", !afterState(after, "2026-12-29", 0).begun && !afterState({ ...after, afterAt: undefined }, day, 1).begun);
}

// ---------- Worship: one search ----------
{
  const { searchWorship } = await import("../src/lib/orbit/worshipSearch");
  const { adhkarFor } = await import("../src/lib/orbit/adhkar");
  const { AR } = await import("../src/lib/i18n-ar");
  const same = (text: string) => text;
  const arabic = (text: string) => AR[text] ?? text;
  const find = (query: string, translate = same, now: "morning" | "evening" = "morning") => searchWorship(query, translate, now);
  check("worship search: nothing typed is no search", find("") === null && find("  ") === null);
  check("worship search: only signs finds nothing", find("ʿ")?.duas.length === 0 && find("ʿ")?.parts.length === 0);
  const parts: Array<[string, string]> = [["zakat", "more"], ["eclipse", "more"], ["kaza", "qada"], ["qada", "qada"], ["99", "names"], ["counter", "tasbih"], ["salah", "after"], ["Morning", "adhkar"]];
  const missed = parts.filter(([query, part]) => !find(query)?.parts.includes(part as never)).map(([query]) => query);
  check("worship search: finds the parts by other words", missed.length === 0, missed.join(", "));
  check("worship search: and in Arabic", find("زكاة", arabic)?.parts.includes("more") === true && find("القضاء", arabic)?.parts.includes("qada") === true && (find("النوم", arabic)?.duas.length ?? 0) > 0);
  const kursi = find("kursi");
  check("worship search: a dhikr in both sets shows once, in the one of this time", kursi?.adhkar.filter((hit) => hit.id === "kursi").length === 1 && kursi.adhkar[0].session === "morning" && find("kursi", same, "evening")?.adhkar[0].session === "evening");
  const wrong = (["morning", "evening"] as const).flatMap((session) => adhkarFor(session).filter((item) => { const hit = find(item.title, same, session)?.adhkar.find((other) => other.id === item.id); return !hit || adhkarFor(hit.session)[hit.place].id !== item.id; }).map(({ id }) => id));
  check("worship search: every dhikr is found by its name and opens at its place", wrong.length === 0, wrong.join(", "));
  check("worship search: duʿāʾs as in their own search", (find("anger")?.duas.length ?? 0) > 0 && (find("wudu")?.duas.length ?? 0) > 0 && find("xyzzy")?.duas.length === 0);
}

// ---------- Is the Qibla for where the phone is? ----------
{
  const { comparePlaces, qiblaPlace } = await import("../src/lib/orbit/placeCheck");
  const amsterdam = { latitude: 52.37, longitude: 4.9 };
  const from = (latitude: number, longitude: number) => qiblaPlace({ latitude, longitude }, amsterdam, false);
  const off = (latitude: number, longitude: number) => Math.round(comparePlaces({ latitude, longitude }, amsterdam).degrees);
  check("qibla place: how far off an old place is", off(41.01, 28.98) === 26 && off(40.42, -3.7) === 22 && off(59.91, 10.75) === 13, `${off(41.01, 28.98)} ${off(40.42, -3.7)} ${off(59.91, 10.75)}`);
  check("qibla place: at home and nearby nothing is said", from(52.37, 4.9).kind === "here" && from(52.09, 5.12).kind === "here");
  check("qibla place: elsewhere it is, with the difference", from(41.01, 28.98).kind === "away" && from(51.5, -0.12).kind === "away");
  // 30 km is nothing in Europe, but not next to Makkah.
  check("qibla place: close to Makkah a short way already counts", qiblaPlace({ latitude: 21.42, longitude: 40.0 }, { latitude: 21.27, longitude: 39.83 }, false).kind === "away");
  check("qibla place: without a location it says what it can't know", qiblaPlace(null, amsterdam, false).kind === "unsure" && qiblaPlace(null, amsterdam, true).kind === "zone");
  check("qibla place: knowing the place counts more than the time zone", qiblaPlace(amsterdam, amsterdam, true).kind === "here");
}

// ---------- Only a rounded position leaves the phone ----------
{
  const { reverseGeocode } = await import("../src/lib/orbit/location");
  const { fetch: realFetch, window: realWindow } = globalThis as { fetch: typeof fetch; window: unknown };
  let asked = "";
  Object.assign(globalThis, {
    window: globalThis,
    fetch: async (url: string) => {
      asked = String(url);
      return new Response(JSON.stringify({ address: { city: "Amsterdam" } }));
    },
  });
  const name = await reverseGeocode(52.373456, 4.894567);
  Object.assign(globalThis, { fetch: realFetch, window: realWindow });
  const sent = new URL(asked).searchParams;
  check("location: the place name is asked with a rounded position", name === "Amsterdam" && sent.get("lat") === "52.37" && sent.get("lon") === "4.89", asked);
}

// ---------- Undo for places and timetables ----------
{
  const { withPlace } = await import("../src/hooks/orbit/usePrayedPlaces");
  const { madeHere, settingsHere } = await import("../src/lib/orbit/localTuning");
  const { mergeSettings } = await import("../src/lib/orbit/settings");
  const place = (label: string, latitude: number, firstAt: string, lastAt: string, prayers: number) => ({ label, latitude, longitude: 4.9, qibla: 125, distanceKm: 4000, firstAt, lastAt, prayers });
  const utrecht = place("Utrecht", 52.09, "2026-01-01", "2026-12-01", 7);
  const paris = place("Paris", 48.85, "2026-02-01", "2026-12-10", 3);
  check("undo: a prayed place comes back where it was", JSON.stringify(withPlace([paris], utrecht)) === JSON.stringify([paris, utrecht]));
  const again = withPlace([place("Utrecht", 52.1, "2026-12-24", "2026-12-24", 1), paris], utrecht);
  check("undo: a prayer marked there meanwhile isn't lost or doubled", again.length === 2 && again[0].prayers === 8 && again[0].firstAt === "2026-01-01" && again[0].lastAt === "2026-12-24");

  const [amsterdam, london] = [{ label: "Amsterdam", latitude: 52.37, longitude: 4.9, timeZone: "Europe/Amsterdam" }, { label: "London", latitude: 51.5, longitude: -0.12, timeZone: "Europe/London" }];
  const timetable = { name: "Mosque", enabled: true, rows: { "2026-12-24": { fajr: "06:40" } } };
  const withTable = normalizeSettings({ timetable, madeFor: { timetable: amsterdam } } as never);
  const removed = mergeSettings(withTable, madeHere(withTable, { timetable: null }, amsterdam));
  const before = { timetable: withTable.timetable, madeFor: { timetable: withTable.madeFor.timetable } };
  // Undone from London: the timetable still belongs to Amsterdam.
  const undone = mergeSettings(removed, madeHere(removed, before, london));
  check("undo: a removed timetable comes back, with its mosque", removed.timetable === null && settingsHere(undone, amsterdam).timetable?.name === "Mosque" && settingsHere(undone, london).timetable === null);
}

// ---------- Backups: undoing a restore, and the reminder ----------
{
  const { addCopy, daysToBackUp, NO_BACKUP, prayersNotIn } = await import("../src/lib/orbit/backupRules");
  check("restore: says what the backup doesn't have", prayersNotIn({ "2026-12-1": ["fajr", "asr"], "2026-12-2": ["isha"] }, { "2026-12-1": ["fajr"] }) === 2 && prayersNotIn({ "2026-12-1": ["fajr"] }, undefined) === 1 && prayersNotIn(null, {}) === 0);
  const copy = (id: string, tracker: string) => ({ id, at: "2026-12-24T12:00:00.000Z", kind: "restore" as const, prayers: 0, data: { "orbit:tracker": tracker, "orbit:qada": null } });
  const three = [copy("4", "d"), copy("3", "c"), copy("2", "b"), copy("1", "a")].reduceRight((list, item) => addCopy(list, item), [] as ReturnType<typeof addCopy>);
  check("restore: keeps the last three", three.map((item) => item.id).join() === "4,3,2");
  check("restore: the same state twice is one copy", addCopy(three, copy("5", "b")).map((item) => item.id).join() === "5,4,3");

  // The whole way through storage: wrong file, undo, and undo of the undo.
  const { restoreBackup, putBackCopy } = await import("../src/services/backup");
  const store = new Map<string, string>();
  let full = "";
  let reloads = 0;
  let room = Infinity;
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      const used = [...store].reduce((sum, [other, text]) => sum + (other === key || other.endsWith("orbit:errors") ? 0 : text.length), 0);
      if (used + value.length > room) throw new Error("full");
      if (full && key.endsWith(full)) throw new Error("full");
      store.set(key, value);
    },
    removeItem: (key: string) => void store.delete(key),
  };
  const { window: realWindow } = globalThis as { window: unknown };
  Object.assign(globalThis, { window: { localStorage, location: { reload: () => (reloads += 1) } } });
  const at = (key: string) => store.get(`CapacitorStorage.${key}`) ?? null;
  const put = (key: string, value: unknown) => store.set(`CapacitorStorage.${key}`, JSON.stringify(value));
  type Copies = ReturnType<typeof addCopy>;
  const copies = () => JSON.parse(at("orbit:before-restore") ?? "[]") as Copies;
  put("orbit:tracker", { "2026-12-23": ["fajr", "dhuhr"] });
  put("orbit:pauses", [{ from: { day: "2026-12-1", prayer: "fajr" }, until: null }]);
  put("orbit:settings", { onboarded: true, language: "ar" });
  store.set("CapacitorStorage.orbit:qada", '{"cut');
  const mine = ["orbit:tracker", "orbit:pauses", "orbit:settings", "orbit:qada"].map(at).join("|");
  const old = parseBackup(JSON.stringify({ app: "orbit", version: 1, createdAt: "2026-06-01T10:00:00.000Z", data: { "orbit:tracker": { "2026-5-31": ["isha"] } } }));

  await restoreBackup(old);
  check("restore: the backup takes the place of the records", at("orbit:tracker") === '{"2026-5-31":["isha"]}' && at("orbit:pauses") === null && at("orbit:qada") === null && reloads === 1);
  check("restore: without settings in it, the settings stay", at("orbit:settings")?.includes('"ar"') === true);
  check("restore: the last backup is the one restored", JSON.parse(at("orbit:last-backup")!).at === "2026-06-01T10:00:00.000Z");
  check("restore: what was here is kept", copies().length === 1 && copies()[0].prayers === 2 && !copies()[0].seen);

  // A prayer marked before noticing it was the wrong file isn't lost by going back.
  put("orbit:tracker", { "2026-5-31": ["isha"], "2026-12-24": ["fajr"] });
  await putBackCopy(copies()[0]);
  check("undo restore: everything as it was, also what couldn't be read", ["orbit:tracker", "orbit:pauses", "orbit:settings", "orbit:qada"].map(at).join("|") === mine && at("orbit:last-backup") === null);
  check("undo restore: can itself be undone", copies().length === 1 && copies()[0].kind === "undo" && copies()[0].data["orbit:tracker"]?.includes("2026-12-24") === true);

  // Storage full halfway: back to how it was.
  const failed = async (task: Promise<void>) => task.then(() => false, () => true);
  const records = () => JSON.stringify([...store].filter(([key]) => !key.endsWith("orbit:errors")).sort());
  const before = records();
  full = "orbit:last-backup";
  check("restore: stopped halfway, nothing has changed", (await failed(restoreBackup(old))) && records() === before);
  full = "orbit:before-restore";
  check("restore: no copy, no restore", (await failed(restoreBackup(old))) && ["orbit:tracker", "orbit:pauses", "orbit:settings", "orbit:qada"].map(at).join("|") === mine);
  full = "";
  // Room for the copy, but not for the records of a much larger backup besides it.
  const large = { ...old, data: { ...old.data, "orbit:places": { places: [], counted: Array.from({ length: 500 }, (_, index) => `2026-1-1:${index}`) } } };
  room = JSON.parse(before).reduce((sum: number, [, text]: string[]) => sum + text.length, 0) + 1200;
  check("restore: storage full, nothing has changed", (await failed(restoreBackup(large))) && records() === before);
  room = Infinity;
  store.clear();
  put("orbit:settings", { onboarded: false });
  await restoreBackup(old);
  check("restore: a new phone has nothing to go back to", copies().length === 0 && at("orbit:tracker") !== null);

  // The information on Today goes along in a backup, with the look and everything else.
  const { createBackup } = await import("../src/services/backup");
  const { getSettings, saveSettings } = await import("../src/services/settingsStorage");
  const { informationOf } = await import("../src/lib/orbit/information");
  const { mergeSettings } = await import("../src/lib/orbit/settings");
  store.clear();
  const kept = {
    "orbit:tracker": { "2026-12-23": ["fajr", "dhuhr"] },
    "orbit:qada": { counts: { fajr: 3 } },
    "orbit:pauses": [{ from: { day: "2026-12-1", prayer: "fajr" }, until: { day: "2026-12-5", prayer: "asr" } }],
    "orbit:adhkar-log": { morning: ["2026-12-22"], evening: [] },
  };
  for (const [key, value] of Object.entries(kept)) put(key, value);
  const chosen = mergeSettings(normalizeSettings({ language: "ar", todayLayout: "timetable", palette: "sage", horizon: "plain" } as never), { todayCards: { week: false, lookUp: true, order: ["insights", "week", "reminder"] } });
  check("backup: the information is written with the settings", (await saveSettings(chosen)) === "saved");
  const file = parseBackup(JSON.stringify(await createBackup()));
  const all = () => Object.keys(kept).map(at).join("|");
  const records1 = all();
  store.clear();
  put("orbit:settings", { onboarded: true, simpleMode: false, todayCards: { reminder: false, insights: false } });
  put("orbit:tracker", { "2026-12-30": ["isha"] });
  const here = at("orbit:settings");
  await restoreBackup(file);
  check("backup: restored with its order, its look and all records", isDeepStrictEqual(await getSettings(), chosen) && all() === records1);
  await putBackCopy(copies()[0]);
  check("backup: undoing that brings back what was here", at("orbit:settings") === here && at("orbit:tracker") === '{"2026-12-30":["isha"]}' && informationOf((await getSettings()).todayCards).order === null);
  // From before the week could be hidden, and from before there were cards at all.
  for (const [name, cards, shows] of [["2.11", { reminder: false, insights: true }, [true, false, true]], ["an early version", undefined, [true, true, true]]] as const) {
    await restoreBackup(parseBackup(JSON.stringify({ app: "orbit", version: 1, createdAt: "2026-06-01T10:00:00.000Z", data: { "orbit:settings": { onboarded: true, language: "ar", palette: "clay", ...(cards ? { todayCards: cards } : {}) }, "orbit:tracker": kept["orbit:tracker"] } })));
    const read = await getSettings();
    const { week, reminder, insights, order } = informationOf(read.todayCards);
    check(`backup: one of ${name} restores as it looked`, JSON.stringify([week, reminder, insights]) === JSON.stringify(shows) && order === null && read.palette === "clay" && read.language === "ar" && at("orbit:tracker") === JSON.stringify(kept["orbit:tracker"]));
  }
  Object.assign(globalThis, { window: realWindow });

  const now = new Date(2026, 11, 24, 12);
  const daysAgo = (n: number) => shiftDay(now, -n);
  const log = (from: number, to: number) => Object.fromEntries(Array.from({ length: from - to }, (_, index) => [dayKey(daysAgo(from - index)), ["fajr"]]));
  const made = (n: number, later: number | null = null) => ({ at: daysAgo(n).toISOString(), later: later === null ? null : daysAgo(later).toISOString() });
  check("backup reminder: not in the first weeks", daysToBackUp(log(40, 0), NO_BACKUP, now) === 0);
  check("backup reminder: after two months of prayers", daysToBackUp(log(61, 0), NO_BACKUP, now) === 61);
  check("backup reminder: not for a few marks long ago", daysToBackUp(log(300, 290), NO_BACKUP, now) === 0);
  check("backup reminder: counts from the last backup", daysToBackUp(log(400, 0), made(20), now) === 0 && daysToBackUp(log(400, 0), made(70), now) === 69);
  check("backup reminder: Not now lasts half a year", daysToBackUp(log(400, 0), { at: null, later: daysAgo(100).toISOString() }, now) === 0 && daysToBackUp(log(400, 0), { at: null, later: daysAgo(181).toISOString() }, now) === 400);
  check("backup reminder: empty days and a broken date don't count", daysToBackUp({ ...Object.fromEntries(Object.keys(log(90, 0)).map((key) => [key, []])) }, NO_BACKUP, now) === 0 && daysToBackUp(log(61, 0), { at: "?", later: null }, now) === 61);
}

// ---------- "Remind in 10 min" on an early alert ----------
{
  const { planAlerts, snoozedTitle } = await import("../src/lib/orbit/alertPlan");
  const start = new Date(2026, 11, 24, 14, 15);
  const at = (minutes: number) => new Date(start.getTime() + minutes * 60000);
  check("snooze: counts again from when it comes back", snoozedTitle("Asr in 15 min", "Asr", 15, start, at(-5)) === "Asr in 5 min");
  check("snooze: once it has begun, says so", snoozedTitle("Asr in 5 min", "Asr", 5, start, at(5)) === "It's time for Asr" && snoozedTitle("Asr in 10 min", "Asr", 10, start, at(0)) === "It's time for Asr");
  check("snooze: other alerts keep their title", snoozedTitle("Asr isn't marked yet", "Asr", undefined, start, at(90)) === "Asr isn't marked yet");
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS);
  const day = new Date(2026, 11, 24, 12);
  const plan = (minutesBefore: number) => planAlerts({ calc, today: day, now: new Date(2026, 11, 24, 1), settings: { ...DEFAULT_SETTINGS.notifications, enabled: true, minutesBefore }, timeZone: "Europe/Amsterdam", hour12: false, locationLabel: "Amsterdam" }, 0, 1).filter((alert) => alert.kind === "prayer");
  check("snooze: an early alert knows how early it is", plan(15).length === 5 && plan(15).every((alert) => alert.extra?.lead === 15) && plan(0).every((alert) => alert.extra?.lead === undefined));
}

// ---------- Buttons are easy to hit ----------
{
  const small: string[] = [];
  for (const file of readdirSync("src/components/orbit").filter((name) => name.endsWith(".tsx"))) {
    // Git on Windows writes \r\n, and the end of the opening tag is found by its line end.
    const source = readFileSync(`src/components/orbit/${file}`, "utf8").replace(/\r\n/g, "\n");
    for (const match of source.matchAll(/<button\b[\s\S]*?<\/button>/g)) {
      // The button's own classes: up to the end of its opening tag.
      const own = match[0].slice(0, match[0].search(/\n\s*>|[^=]>(?=[\n{<])/) + 1 || undefined);
      if (/["\s](?:min-)?h-(?:5|6|7|8|9|10)["\s]/.test(own) && !own.includes("orbit-touch")) small.push(`${file}: ${own.match(/["\s]((?:min-)?h-\d+)["\s]/)?.[1]}`);
    }
  }
  // A cell of the twelve-week overview: twelve of them side by side, and the day can be opened elsewhere.
  check("touch: buttons lower than 44 px answer around themselves", small.filter((item) => item !== "PrayersView.tsx: h-7").length === 0, small.join(", "));
}

// ---------- Looking around: the Qibla screen's view ----------
{
  const view = { width: 400, center: 350, span: 90 };
  check("outlook: ahead is in the middle", bearingX(350, view) === 200);
  check("outlook: across north, clockwise is to the right", bearingX(10, view) > 200 && bearingX(330, view) < 200);
  check("outlook: the edges are half the span away", Math.abs(bearingX(35, view) - 400) < 1e-6);
  for (const { key } of HORIZONS) {
    for (const width of [750, 1500]) {
      const land = getLandRing(key, width, 340);
      const step = land.map((layer) => Math.abs(layer.edge[0][1] - layer.edge[layer.edge.length - 1][1]));
      check(`outlook: ${key} land closes at ${width}px`, step.every((height) => height < 1.5), step.join());
      check(`outlook: ${key} land spans ${width}px`, land.every((layer) => Math.abs(layer.edge[layer.edge.length - 1][0] - width) < 3 && !/NaN/.test(layer.path)));
    }
  }
  check("outlook: at the horizon it stands on the land", altitudeHeight(0, 130, 40) === 40);
  check("outlook: overhead it reaches the top", altitudeHeight(90, 130, 40) === 130);
  check("outlook: higher is higher", altitudeHeight(10, 130, 40) < altitudeHeight(20, 130, 40));
}

// ---------- Your prayers: the last weeks ----------
{
  const wednesday = new Date(2026, 11, 23, 12);
  const weeks = heatWeeks(wednesday, 12);
  check("weeks: Monday first", weeks.every((week) => week[0].getDay() === 1 && week.length === 7));
  check("weeks: the last one holds today", weeks[11].some((day) => day.toDateString() === wednesday.toDateString()));
  const before = heatWeeks(wednesday, 12, 1);
  check("weeks: earlier ones join on", Math.round((weeks[0][0].getTime() - before[11][6].getTime()) / 86400000) === 1);
  const sunday = heatWeeks(new Date(2026, 11, 27, 12), 12);
  check("weeks: Sunday ends its week", sunday[11][6].getDate() === 27);
}

// The Calendar's year of daylight, and the beads of the tasbīḥ.
{
  const { getYearLight, dayOfYear, daysInYear } = await import("../src/lib/orbit/yearLight");
  const { beadArc, beadsFor } = await import("../src/lib/orbit/horizon");
  const sunOn = (latitude: number, month: number, day: number) => {
    const index = dayOfYear(new Date(2026, month, day, 12));
    return getYearLight(2026, latitude, 1)[index].sun * 2;
  };
  check("year light: Amsterdam's longest day is about 16h45", Math.abs(sunOn(52.37, 5, 21) - 16.8) < 0.15);
  check("year light: Amsterdam's shortest day is about 7h40", Math.abs(sunOn(52.37, 11, 21) - 7.7) < 0.15);
  check("year light: about twelve hours at the equator, all year", [0, 3, 6, 9].every((month) => Math.abs(sunOn(0, month, 15) - 12.1) < 0.1));
  check("year light: the south has its long days in December", sunOn(-33.9, 11, 21) > 14 && sunOn(-33.9, 5, 21) < 10.2);
  check("year light: midnight sun and polar night", sunOn(78, 5, 21) === 24 && sunOn(78, 11, 21) === 0);
  check("year light: covers the whole year, and darkness comes after sunset", (() => {
    const light = getYearLight(2028, 60);
    return light[0].day === 0 && light[light.length - 1].day === 366 && light.every((entry) => entry.twilight >= entry.sun);
  })());
  check("year light: leap years", daysInYear(2028) === 366 && daysInYear(2026) === 365 && dayOfYear(new Date(2026, 11, 31, 12)) === 364);

  const box = { x: 100, base: 200, top: 50, radius: 80 };
  const arc = beadArc(33, box);
  check("beads: from one horizon over the top to the other", Math.round(arc[0].x) === 20 && Math.round(arc[32].x) === 180 && Math.round(arc[0].y) === 200 && Math.round(arc[16].y) === 50);
  check("beads: mirrored in Arabic", Math.round(beadArc(33, { ...box, rtl: true })[0].x) === 180);
  check("beads: a single one stands at the top", Math.round(beadArc(1, box)[0].y) === 50 && Math.round(beadArc(1, box)[0].x) === 100);
  const same = (a: { beads: number; counted: number }, beads: number, counted: number) => a.beads === beads && a.counted === counted;
  check("beads: one per count up to 33", same(beadsFor(21, 33), 33, 21) && same(beadsFor(3, 10), 10, 3));
  check("beads: 100 fills 33 in proportion", same(beadsFor(0, 100), 33, 0) && same(beadsFor(50, 100), 33, 16) && same(beadsFor(100, 100), 33, 33));
  check("beads: no limit goes round again after 33", same(beadsFor(33, 0), 33, 33) && same(beadsFor(34, 0), 33, 1) && same(beadsFor(0, 0), 33, 0));
}

{
  // ---------- The two layouts of Today ----------
  const { layoutFor, mergeSettings } = await import("../src/lib/orbit/settings");
  const { timesList } = await import("../src/lib/orbit/todayState");
  const { markPrayers, unmarkPrayers } = await import("../src/lib/orbit/record");
  check("layout: from before there was a choice, and one from later, show the horizon", [undefined, null, "", "compact", 3, "toString"].every((value) => layoutFor(value) === "horizon") && layoutFor("timetable") === "timetable");
  check("layout: settings without one get the horizon, in both modes", [true, false].every((simpleMode) => { const s = normalizeSettings({ simpleMode } as never); return s.todayLayout === "horizon" && s.simpleMode === simpleMode; }));
  check("layout: an unknown one from a newer Orbit isn't lost", (normalizeSettings({ todayLayout: "compact" } as never) as { todayLayout: string }).todayLayout === "compact");
  const plain = normalizeSettings({ simpleMode: false, showTracker: true, todayCards: { reminder: false, insights: true, suggestions: false } } as never);
  const switched = mergeSettings(plain, { todayLayout: "timetable" });
  check("layout: choosing one changes nothing else", JSON.stringify({ ...switched, todayLayout: "horizon" }) === JSON.stringify(plain));
  const round = mergeSettings(mergeSettings(switched, { simpleMode: true }), { simpleMode: false });
  check("layout: Simple mode and back keeps it", round.todayLayout === "timetable");
  check("layout: it survives a restart", normalizeSettings(JSON.parse(JSON.stringify(round))).todayLayout === "timetable");

  // A place far from the zone these tests run in, so a mix-up of zones would show.
  for (const [zone, latitude, longitude] of [["Pacific/Auckland", -36.85, 174.76], ["America/Los_Angeles", 34.05, -118.24], ["Europe/Amsterdam", 52.37, 4.9]] as const) {
    const calcAt = createPrayerCalculator(latitude, longitude, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto", DEFAULT_SETTINGS.timeOffsets);
    const day = new Date(2026, 9, 14, 12);
    const tomorrow = shiftDay(day, 1);
    const today = calcAt(day);
    const morrow = calcAt(tomorrow);
    const minute = 60000;
    const see = (at: number, stays: boolean) => {
      const now = new Date(at);
      return timesList({ stays, now, today: getDateInTimeZone(now, zone), calc: calcAt });
    };
    const both = (at: number) => [see(at, true), see(at, false)];
    check(`layout ${zone}: Fajr differs from day to day here`, morrow.fajr.getTime() - today.fajr.getTime() !== 86400000);
    check(`layout ${zone}: just before Isha both show this day`, both(today.isha.getTime() - minute).every((list) => dayKey(list.day) === dayKey(day) && list.next === "isha" && list.marks && !list.upcoming));
    const after = both(today.isha.getTime() + minute);
    check(`layout ${zone}: after Isha the timetable keeps the day, the list under the horizon moves on`, dayKey(after[0].day) === dayKey(day) && dayKey(after[1].day) === dayKey(tomorrow));
    check(`layout ${zone}: tomorrow can be looked at, never marked`, after[0].marks && dayKey(after[0].upcoming!.day) === dayKey(tomorrow) && after[0].upcoming!.times.fajr.getTime() === morrow.fajr.getTime() && !after[1].marks && after[1].now === undefined);
    check(`layout ${zone}: today's Fajr isn't called the next one after Isha`, after[0].next === undefined && after[1].next === "fajr");
    const midnight = new Date(getDateInTimeZone(new Date(morrow.fajr.getTime() - minute), zone));
    check(`layout ${zone}: just before Fajr it is still yesterday's prayer day`, dayKey(midnight) === dayKey(tomorrow) && both(morrow.fajr.getTime() - minute).every((list, index) => dayKey(list.day) === dayKey(index ? tomorrow : day)));
    check(`layout ${zone}: at Fajr the new day begins in both`, both(morrow.fajr.getTime()).every((list) => dayKey(list.day) === dayKey(tomorrow) && list.next === "sunrise" && list.marks && !list.upcoming));
    check(`layout ${zone}: Maghrib doesn't turn the prayer day`, both(today.maghrib.getTime() + minute).every((list) => dayKey(list.day) === dayKey(day) && list.next === "isha"));
    // Isha after midnight, marked in the timetable and taken back.
    const late = new Date(morrow.fajr.getTime() - 30 * minute);
    const list = see(late.getTime(), true);
    const empty = { done: [], q: {}, n: [] };
    const log: Record<string, ReturnType<typeof unmarkPrayers>> = { [dayKey(shiftDay(day, -1))]: { ...empty, done: ["isha"] }, [dayKey(day)]: { ...empty, done: ["maghrib"] }, [dayKey(tomorrow)]: empty };
    const others = () => JSON.stringify([log[dayKey(shiftDay(day, -1))], log[dayKey(tomorrow)]]);
    const before = others();
    log[dayKey(list.day)] = markPrayers(log[dayKey(list.day)], EMPTY_QADA, list.day, ["isha"]).record;
    check(`layout ${zone}: Isha marked after midnight belongs to the evening before`, log[dayKey(day)].done.join() === "maghrib,isha" && others() === before);
    log[dayKey(list.day)] = unmarkPrayers(log[dayKey(list.day)], ["isha"]);
    check(`layout ${zone}: taking it back touches that day only`, log[dayKey(day)].done.join() === "maghrib" && others() === before);
  }

  // ---------- The appearance draft ----------
  const { appearanceOf, changesIn, DEFAULT_APPEARANCE, undoOf, valuesBefore } = await import("../src/lib/orbit/appearance");
  const { confirmedSaver } = await import("../src/lib/orbit/confirmedSave");
  check("appearance: the defaults are Auto, Sand and Clear", JSON.stringify(DEFAULT_APPEARANCE) === JSON.stringify({ theme: "system", palette: "sand", horizon: "clear" }));
  check("appearance: an unknown one is shown as what is on the screen", JSON.stringify(appearanceOf({ theme: "sepia", palette: "later", horizon: "moon" } as never)) === JSON.stringify(DEFAULT_APPEARANCE));
  const base = appearanceOf(plain);
  check("appearance: only what was changed is applied", JSON.stringify(changesIn(base, { ...base, palette: "clay" })) === '{"palette":"clay"}' && Object.keys(changesIn(base, { ...base })).length === 0);

  type Settings = typeof plain;
  const app = (start: Settings) => {
    const state = { live: start, stored: start, writes: 0, answer: "saved" as "saved" | "failed" | "blocked", during: null as null | (() => void) };
    const save = confirmedSaver({
      latest: () => state.live,
      merge: mergeSettings,
      write: async (next) => {
        state.writes += 1;
        const answer = state.answer;
        await Promise.resolve();
        const meanwhile = state.during;
        state.during = null;
        meanwhile?.();
        if (answer === "saved") state.stored = next;
        return answer;
      },
      accept: (next) => {
        state.live = next;
      },
    });
    return { state, save };
  };
  {
    const { state, save } = app(plain);
    check("save: written first, then shown", (await save(() => ({ palette: "clay" }))) === "saved" && state.live.palette === "clay" && state.stored === state.live);
    check("save: nothing to change writes nothing", (await save(() => null)) === "unchanged" && state.writes === 1);
    state.answer = "failed";
    const before = state.live;
    check("save: a failed write changes nothing", (await save(() => ({ palette: "dusk" }))) === "failed" && state.live === before && state.stored === before);
    state.answer = "blocked";
    check("save: neither does storage that may not be written", (await save(() => ({ palette: "dusk" }))) === "blocked" && state.live === before);
    state.answer = "saved";
    check("save: trying again works", (await save(() => ({ palette: "dusk" }))) === "saved" && state.stored.palette === "dusk");
  }
  {
    const { state, save } = app(plain);
    state.during = () => { state.live = mergeSettings(state.live, { language: "ar", todayCards: { insights: false } }); };
    await save(() => ({ palette: "clay", theme: "dark" }));
    check("save: another setting changed meanwhile is kept, also in storage", state.live.language === "ar" && !state.live.todayCards.insights && state.live.palette === "clay" && state.stored === state.live);
  }
  {
    const { state, save } = app(plain);
    const order = await Promise.all([save(() => ({ todayLayout: "timetable" })), save(() => ({ todayLayout: "horizon" })), save(() => ({ todayLayout: "timetable" }))]);
    check("save: quick taps are saved in order and the last one stays", order.every((result) => result === "saved") && state.live.todayLayout === "timetable" && state.stored === state.live);
  }
  {
    const patch = { palette: "clay" as const, theme: "dark" as const };
    const before = valuesBefore(patch, plain);
    const applied = mergeSettings(plain, patch);
    check("undo: puts back only what was changed", JSON.stringify(undoOf(before, patch, mergeSettings(applied, { horizon: "sea", language: "ar" }))) === JSON.stringify({ palette: plain.palette, theme: plain.theme }));
    check("undo: a newer choice stays", JSON.stringify(undoOf(before, patch, mergeSettings(applied, { palette: "ocean" }))) === JSON.stringify({ theme: plain.theme }));
    check("undo: with everything changed since there is nothing to do", undoOf(before, patch, mergeSettings(applied, { palette: "ocean", theme: "light" })) === null);
  }

  // ---------- Information on Today: what shows, and in which order ----------
  const { orderFor, DEFAULT_SETTINGS: FRESH } = await import("../src/lib/orbit/settings");
  const { defaultInformation, informationChanges, informationOf, moveModule, orderOf, shownModules } = await import("../src/lib/orbit/information");
  const { changesAnything, COMBINATIONS } = await import("../src/lib/orbit/appearance");
  const text = (value: unknown) => JSON.stringify(value);
  const infoOf = (cards: unknown) => informationOf(normalizeSettings({ todayCards: cards } as never).todayCards);
  {
    const fresh = informationOf(FRESH.todayCards);
    check("information: a fresh install shows the week and no cards, as before", fresh.week && !fresh.reminder && !fresh.insights && fresh.order === null);
    const old = informationOf(normalizeSettings({ language: "en" } as never).todayCards);
    check("information: someone from before the cards keeps everything", old.week && old.reminder && old.insights && old.order === null);
    const partly = infoOf({ reminder: false, insights: true, lookUp: true, suggestions: false });
    check("information: saved without the week, it shows", partly.week && !partly.reminder && partly.insights && partly.order === null);
    check("information: reading adds nothing to what was saved", isDeepStrictEqual(normalizeSettings({ todayCards: { reminder: false, insights: true, lookUp: true, suggestions: false } } as never).todayCards, { reminder: false, insights: true, lookUp: true, suggestions: false }));
    for (const bad of [null, "no", 7, [], ["week"], true]) {
      const read = normalizeSettings({ palette: "clay", todayCards: bad } as never);
      check(`information: cards saved as ${text(bad)} read as before the cards`, text(read.todayCards) === text({ reminder: true, insights: true }) && read.palette === "clay");
    }
    const odd = normalizeSettings({ todayCards: { reminder: "false", insights: null, week: "no", order: { 0: "week" }, lookUp: true, suggestions: false } } as never).todayCards;
    check("information: values that can't be right are left out, the others stay", text(odd) === text({ reminder: true, insights: true, lookUp: true, suggestions: false }));
  }
  {
    const orders: Array<[unknown, unknown]> = [
      [undefined, null],
      [null, null],
      ["insights", null],
      [[], null],
      [["week", "reminder", "insights"], null],
      [["week"], null],
      [["clock", 4, null], null],
      [["insights"], ["insights", "week", "reminder"]],
      [["insights", "insights", "clock", "reminder"], ["insights", "reminder", "week"]],
      [["reminder", "week", "insights"], ["reminder", "week", "insights"]],
    ];
    const wrong = orders.filter(([saved, read]) => text(orderFor(saved)) !== text(read));
    check("order: made whole, or Orbit's own", wrong.length === 0, text(wrong));
    check("order: reading it twice gives the same", orders.every(([saved]) => text(orderFor(orderFor(saved))) === text(orderFor(saved))));
  }
  {
    const start = informationOf(plain.todayCards);
    const up = moveModule(start, "insights", -1);
    check("order: one place up", text(up.order) === text(["week", "insights", "reminder"]) && start.order === null);
    check("order: nothing beyond either end", moveModule(start, "week", -1) === start && moveModule(start, "insights", 1) === start);
    check("order: moved back is Orbit's own composition again", moveModule(up, "insights", 1).order === null);
    const first = moveModule(up, "insights", -1);
    const hidden = { ...first, week: false, reminder: true };
    check("order: a hidden one keeps its place and can still move", text(shownModules(hidden, true)) === text(["insights", "reminder"]) && text(orderOf(hidden)) === text(["insights", "week", "reminder"]) && text(moveModule(hidden, "week", 1).order) === text(["insights", "reminder", "week"]));
    check("order: shown again it is where it was", text(shownModules({ ...hidden, week: true }, true)) === text(["insights", "week", "reminder"]));
    check("order: without the tracker the week waits in its place", text(shownModules({ ...first, reminder: true }, false)) === text(["insights", "reminder"]) && first.week);
    check("information: hiding alone never arranges", !("order" in informationChanges(start, { ...start, week: false, insights: false })));
    check("information: only what was changed is applied", text(informationChanges(start, { ...start, week: false })) === text({ week: false }) && text(informationChanges(start, start)) === "{}");
    check("information: the defaults are those of the welcome screens, and not arranged", text(defaultInformation({ simpleMode: true })) === text({ week: true, reminder: false, insights: false, order: null }) && text(defaultInformation({ simpleMode: false })) === text({ week: true, reminder: true, insights: true, order: null }));
  }
  {
    const { state, save } = app(plain); // Suggestions off, no reminder, insights on
    const draft = { week: false, order: ["insights", "week", "reminder"] as const };
    const patch = { todayCards: { week: false, order: [...draft.order] } };
    state.answer = "failed";
    const before = state.live;
    check("information: a failed write leaves it as it was", (await save((latest) => (changesAnything(patch, latest) ? patch : null))) === "failed" && state.live === before && state.stored === before);
    state.answer = "saved";
    // Meanwhile Suggestions, which are kept with the cards, and the tracker are switched.
    state.during = () => { state.live = mergeSettings(state.live, { showTracker: false, todayCards: { suggestions: true } }); };
    let was = {};
    const result = await save((latest) => { was = valuesBefore(patch, latest); return changesAnything(patch, latest) ? patch : null; });
    const cards = state.live.todayCards;
    check("information: trying again works and keeps what was switched meanwhile", result === "saved" && cards.week === false && text(cards.order) === text(draft.order) && cards.suggestions === true && !state.live.showTracker && state.stored === state.live);
    check("information: it changes nothing but the cards", text({ ...state.live, todayCards: 0, showTracker: 0 }) === text({ ...plain, todayCards: 0, showTracker: 0 }));
    check("information: applying the same again writes nothing", !changesAnything(patch, state.live));
    const undo = undoOf(was, patch, state.live);
    const undone = mergeSettings(state.live, undo ?? {});
    check("information: undo puts back these fields and leaves Suggestions", text(informationOf(undone.todayCards)) === text(informationOf(plain.todayCards)) && undone.todayCards.suggestions === true);
    check("information: after undo it is saved as from before the choice", text(Object.keys(JSON.parse(text(undone.todayCards))).sort()) === text(["insights", "reminder", "suggestions"]));
    const newer = mergeSettings(state.live, { todayCards: { order: ["reminder", "insights", "week"] } });
    check("information: undo leaves a newer order alone", text(Object.keys(undoOf(was, patch, newer)?.todayCards ?? {})) === text(["week"]));
    check("information: with both changed since there is nothing to undo", undoOf(was, patch, mergeSettings(newer, { todayCards: { week: true } })) === null);
  }
  {
    const arranged = mergeSettings(plain, { simpleMode: true, todayLayout: "timetable", todayCards: { week: false, reminder: true, order: ["insights", "reminder", "week"] } });
    const back = informationChanges(informationOf(arranged.todayCards), defaultInformation(arranged));
    const reset = mergeSettings(arranged, { todayCards: back });
    check("information: the defaults clear the order too", informationOf(reset.todayCards).order === null && informationOf(normalizeSettings(JSON.parse(text(reset))).todayCards).order === null);
    check("information: and nothing else", text({ ...reset, todayCards: 0 }) === text({ ...arranged, todayCards: 0 }) && reset.todayCards.suggestions === false);
    // The defaults differ per mode, but they are only ever for "Use defaults": nothing fills them in by itself.
    for (const week of [true, false]) for (const reminder of [true, false]) for (const insights of [true, false]) for (const order of [null, ["insights", "reminder", "week"] as never]) {
      const mine = mergeSettings(plain, { simpleMode: false, todayCards: { week, reminder, insights, order } });
      let now = mine;
      const kept = [true, false, true, false].every((simpleMode) => {
        now = normalizeSettings(JSON.parse(text(mergeSettings(now, { simpleMode }))));
        const read = informationOf(now.todayCards);
        // Opening the editor and choosing nothing leaves nothing to apply, in either mode.
        return now.simpleMode === simpleMode && text(read) === text(informationOf(mine.todayCards)) && Object.keys(informationChanges(read, read)).length === 0;
      });
      check(`information: Simple mode on and off, with a restart each time, keeps ${[week, reminder, insights, order !== null].join()}`, kept && text({ ...now, todayCards: 0 }) === text({ ...mine, todayCards: 0 }));
    }
    const modes = [{ simpleMode: false }, { todayLayout: "horizon" as const }, { showTracker: false }].reduce((now, patch) => mergeSettings(now, patch), arranged);
    check("information: it outlasts other modes, layouts and the tracker", text(informationOf(modes.todayCards)) === text(informationOf(arranged.todayCards)));
  }
  {
    const { PALETTES } = await import("../src/lib/orbit/palettes");
    check("combinations: three or four, of what Orbit has, each its own", COMBINATIONS.length >= 3 && COMBINATIONS.length <= 4 && COMBINATIONS.every(({ palette, horizon }) => PALETTES.some(({ key }) => key === palette) && HORIZONS.some(({ key }) => key === horizon)) && new Set(COMBINATIONS.map(({ palette }) => palette)).size === COMBINATIONS.length && new Set(COMBINATIONS.map(({ horizon }) => horizon)).size === COMBINATIONS.length);
    const start = mergeSettings(plain, { theme: "dark", palette: "ocean", horizon: "sea" });
    const from = appearanceOf(start);
    for (const choice of COMBINATIONS) {
      const patch = changesIn(from, { ...from, ...choice });
      const next = mergeSettings(start, patch);
      check(`combination ${choice.palette}: sets the colours and the horizon only`, text(Object.keys(patch).sort()) === text(["horizon", "palette"]) && text({ ...next, palette: 0, horizon: 0 }) === text({ ...start, palette: 0, horizon: 0 }));
      check(`combination ${choice.palette}: undo puts both back`, text(appearanceOf(mergeSettings(next, undoOf(valuesBefore(patch, start), patch, next) ?? {}))) === text(from));
    }
  }
}

// ---------- UX2: Back goes back, and the place is kept ----------
{
  const P = await import("../src/lib/orbit/places");
  const { openPage, goBack, choosePart, comeBack, openVisit, openerOf, startPlaces, titleOf, withoutPrayers, PARTS } = P;
  type Places = import("../src/lib/orbit/places").Places;
  type Page = import("../src/lib/orbit/places").Page;
  const { SETTINGS_GROUPS } = await import("../src/lib/orbit/settingsSearch");
  const { PART_TITLES } = await import("../src/lib/orbit/worshipSearch");

  const ams = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const tokyo = createPrayerCalculator(35.68, 139.69, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const dayIn = (calc: typeof ams, zone: string) => (at: number) => dayKey(getPrayerDay(new Date(at), getDateInTimeZone(new Date(at), zone), calc));
  const day = dayIn(ams, "Europe/Amsterdam");
  const noon = Date.parse("2027-01-02T12:00:00+01:00");
  const MIN = 60000;
  const at = (places: Places) => titleOf(openVisit(places).page);
  const open = (places: Places, page: Page, more = {}) => openPage(places, page, noon, more);
  const back = (places: Places | null, wide = false) => (places ? goBack(places, noon, day, wide) : null);
  const menu = (places: Places, part: Page["part"], now = noon) => choosePart(places, part, now, day);
  /** The pages Back comes past, until it leaves the app. */
  const trail = (places: Places, wide = false) => {
    const seen = [at(places)];
    for (let now = back(places, wide); now; now = back(now, wide)) {
      seen.push(at(now));
      if (seen.length > 30) break;
    }
    return seen.join(" < ");
  };
  const says = (name: string, found: unknown, wanted: unknown) => {
    if (found !== wanted) console.log(`  ${name}: "${found}", not "${wanted}"`);
    check(name, found === wanted);
  };
  const start = startPlaces(noon);
  const tool = (key: "mosques" | "zakat"): Page => ({ part: "practice", at: "more", tool: key });
  const mosque: Page = { part: "settings", at: "mosque" };
  const prayers: Page = { part: "today", at: "prayers" };

  // 2.2: every route, one Back at a time.
  says("back: the app opens on Today, and Back leaves it there", trail(start), "Today");
  for (const part of PARTS.slice(1)) says(`back: ${part} by the menu leads to Today`, trail(menu(start, part)), `${at(menu(start, part))} < Today`);
  says("back: Mosques from the Qibla", trail(open(menu(start, "qibla"), tool("mosques"))), "Mosques nearby < Qibla < Today");
  says("back: Mosques from Settings", trail(open(open(menu(start, "settings"), mosque), tool("mosques"))), "Mosques nearby < Mosque < Settings < Today");
  says("back: Mosques from the tools", trail(open(open(menu(start, "practice"), { part: "practice", at: "more" }), tool("mosques"))), "Mosques nearby < Tools < Worship < Today");
  says("back: zakāt from Today", trail(open(start, tool("zakat"))), "Zakāt < Today");
  says("back: Qaḍāʾ from Your prayers", trail(open(open(start, prayers), { part: "practice", at: "qada" })), "Qaḍāʾ < Your prayers < Today");
  says("back: Your prayers from the search in Settings", trail(open(menu(start, "settings"), prayers)), "Your prayers < Settings < Today");
  for (const { key, title } of SETTINGS_GROUPS) {
    says(`back: ${key} from the list`, trail(open(menu(start, "settings"), { part: "settings", at: key })), `${title} < Settings < Today`);
    says(`back: ${key} from Today`, trail(open(start, { part: "settings", at: key })), `${title} < Today`);
  }
  for (const part of Object.keys(PART_TITLES) as Array<keyof typeof PART_TITLES>) {
    says(`back: ${part} from Worship`, trail(open(menu(start, "practice"), { part: "practice", at: part })), `${PART_TITLES[part]} < Worship < Today`);
    says(`back: ${part} from Today`, trail(open(start, { part: "practice", at: part })), `${PART_TITLES[part]} < Today`);
  }
  const round = open(open(open(menu(start, "qibla"), tool("mosques")), mosque), tool("mosques"));
  says("back: there and back again, each page once", trail(round), "Mosques nearby < Mosque < Mosques nearby < Qibla < Today");
  let often = start;
  for (let n = 0; n < 50; n += 1) often = menu(open(often, { part: "settings", at: n % 2 ? "location" : "data" }), "today");
  check("back: what was left by the menu doesn't pile up", often.visits.settings.length === 2);

  // The arrow names what Back leads to.
  const arrows = (places: Places | null) => {
    for (let now = places; now; now = back(now)) {
      const opener = openerOf(now);
      const next = back(now);
      if (opener && (!next || openVisit(next).id !== opener.id)) return false;
    }
    return true;
  };
  check("back: the arrow names the page Back leads to", [round, open(start, tool("zakat")), open(open(start, prayers), { part: "practice", at: "qada" }), open(menu(start, "settings"), prayers), open(start, { part: "practice", at: "adhkar" }, { alert: true })].every(arrows));
  const titles = ["Today", "Your prayers", "Calendar", "Qibla", "Worship", "Settings", ...Object.values(P.TOOL_TITLES), ...Object.values(PART_TITLES), ...SETTINGS_GROUPS.map(({ title }) => title)];
  check("back: every name on an arrow has Arabic", titles.every((title) => title in (AR as Record<string, string>)));

  // A wide screen keeps the list beside the page.
  const beside = open(open(menu(start, "settings"), mosque, { wide: true }), { part: "settings", at: "data" }, { wide: true });
  says("back, wide: pages from the list beside it aren't a trail", trail(beside, true), "Backup & about < Today");
  check("back, wide: and Escape has nothing to close there", openerOf(beside, true) === undefined);
  says("back, wide: Mosques from the Qibla still leads there", trail(open(menu(start, "qibla"), tool("mosques"), { wide: true }), true), "Mosques nearby < Qibla < Today");

  says("back, wide: Your prayers lies over Today there too", trail(open(start, prayers), true), "Your prayers < Today");
  says("back, wide: a tool leads to the list of tools", trail(open(open(menu(start, "practice"), { part: "practice", at: "more" }, { wide: true }), tool("zakat"), { wide: true }), true), "Zakāt < Tools < Today");

  // The menu: what was open stays, with what it remembers.
  const names = open(menu(start, "practice"), { part: "practice", at: "names" });
  openVisit(names).memory.set("y", 1500);
  const away = menu(names, "qibla");
  for (const [minutes, name] of [[1, "1 minute"], [30, "30 minutes"], [180, "3 hours"]] as const) {
    const again = menu(away, "practice", noon + minutes * MIN);
    check(`away ${name}: Worship is where it was left`, openVisit(again).id === openVisit(names).id && openVisit(again).memory.get("y") === 1500);
    check(`away ${name}: the app comes back as it was`, comeBack(names, noon + minutes * MIN, day) === names && comeBack(start, noon + minutes * MIN, day) === start);
  }
  says("menu: the part you are in goes to its first page", trail(menu(names, "practice")), "Worship < Today");
  check("menu: and that begins anew", openVisit(menu(names, "practice")).memory.size === 0 && openVisit(menu(names, "practice")).id !== names.visits.practice[0].id);
  const qibla = menu(start, "qibla");
  openVisit(qibla).memory.set("y", 400);
  check("menu: the compass isn't started again for that", openVisit(menu(qibla, "qibla")).id === openVisit(qibla).id && openVisit(menu(qibla, "qibla")).memory.size === 0);

  // An alert opens its page; the other parts stay, and Back goes to Today.
  const busy = menu(open(open(start, prayers), mosque), "calendar");
  const alert = open(busy, { part: "practice", at: "adhkar", asked: { session: "evening" } }, { alert: true });
  says("alert: Back goes to the first page of Today", trail(alert), "Morning and evening < Today");
  check("alert: the other parts stay", alert.visits.settings === busy.visits.settings && alert.visits.calendar === busy.visits.calendar && alert.visits.today === busy.visits.today);
  says("alert: twice is one page", trail(open(alert, { part: "practice", at: "adhkar" }, { alert: true })), "Morning and evening < Today");
  says("alert: a prayer opens Today itself", at(open(busy, { part: "today", at: "home" }, { alert: true })), "Today");

  // A new prayer day: at Fajr, not at midnight, and only when the page is opened.
  const night = Date.parse("2027-01-02T23:30:00+01:00");
  const late = startPlaces(night);
  openVisit(late).memory.set("y", 700);
  const fresh = (before: Places, after: Places) => openVisit(after).id !== openVisit(before).id && !openVisit(after).memory.has("y");
  for (const [iso, isNew] of [["2027-01-03T00:05:00+01:00", false], ["2027-01-03T06:30:00+01:00", false], ["2027-01-03T06:50:00+01:00", true], ["2027-01-03T09:00:00+01:00", true]] as const) {
    const then = Date.parse(iso);
    check(`new day: the app back at ${iso.slice(11, 16)} ${isNew ? "starts Today at the top" : "is where it was"}`, isNew ? fresh(late, comeBack(late, then, day)) : comeBack(late, then, day) === late);
    const other = { ...late, part: "qibla" as const };
    check(`new day: Today by the menu or by Back at ${iso.slice(11, 16)}`, [choosePart(other, "today", then, day), goBack(other, then, day)!].every((now) => fresh(late, now) === isNew));
  }
  const morning = Date.parse("2027-01-03T09:00:00+01:00");
  const calendar = choosePart(late, "calendar", night, day);
  for (const [key, value] of [["y", 300], ["kept:view", "list"], ["kept:month", new Date(2027, 2, 1, 12)]] as const) openVisit(calendar).memory.set(key, value);
  const nextDay = openVisit(choosePart({ ...calendar, part: "today" }, "calendar", morning, day)).memory;
  check("new day: the Calendar shows today, in the view someone chose", nextDay.size === 1 && nextDay.get("kept:view") === "list");
  const reading = openPage(menu(late, "practice", night), { part: "practice", at: "names" }, night);
  check("new day: other parts stay", comeBack(reading, morning, day) === reading);
  const inPrayers = openPage(late, prayers, night);
  check("new day: Your prayers stays open, and Today behind it is new", comeBack(inPrayers, morning, day) === inPrayers && fresh(late, goBack(inPrayers, morning, day)!));
  const seen = comeBack(late, morning, day);
  check("new day: only once", comeBack(seen, morning + 60 * MIN, day) === seen);

  // Another place: the day is counted there for both moments, so choosing one isn't a new day.
  const there = dayIn(tokyo, "Asia/Tokyo");
  const evening = Date.parse("2027-01-02T22:30:00+01:00");
  check("another place: it is the next day there already", there(evening) !== day(evening));
  const chosen = openPage(startPlaces(evening - 5 * MIN), { part: "settings", at: "location" }, evening);
  check("another place: Today is where it was left, with the new times", openVisit(goBack(chosen, evening + MIN, there)!).id === 1);

  check("tracker off: Your prayers doesn't stay open behind it", withoutPrayers(open(open(start, prayers), mosque)).visits.today.length === 1);
  check("nothing of this is stored", !/Preferences|localStorage|orbit:/.test(["places.ts", "keepPlace.ts"].map((file) => readFileSync(new URL(`../src/lib/orbit/${file}`, import.meta.url), "utf8")).join("")));
}

// ---------- UX3: nothing moves under your finger ----------
{
  const { askedPrayers, keepsAnswers, FOLD_FROM } = await import("../src/lib/orbit/checkIn");
  const { NEW_VISIT } = await import("../src/lib/orbit/adhkarPlace");
  const { markPrayers, unmarkPrayers } = await import("../src/lib/orbit/record");
  const { openPrayers } = await import("../src/lib/orbit/qada");
  const { FARD_KEYS } = await import("../src/lib/orbit/schedule");
  const MIN = 60000;
  type Key = (typeof FARD_KEYS)[number];
  type Rec = Parameters<typeof markPrayers>[0];
  const calc = createPrayerCalculator(52.37, 4.9, "mwl", "shafi", DEFAULT_PRAYER_ADJUSTMENT_SETTINGS, "auto");
  const day = new Date(2027, 0, 2, 12);
  const before = shiftDay(day, -1);
  const slotOf = (on: Date, prayer: Key) => ({ day: on, prayer, key: `${dayKey(on)}:${prayer}` });
  const ask = (records: Record<string, Rec>, prayerDay: Date, now: Date, qada = EMPTY_QADA) =>
    openPrayers(
      { getDone: (on) => records[dayKey(on)]?.done ?? [], getPaused: () => [], saidNo: (on, prayer) => records[dayKey(on)]?.n.includes(prayer) ?? false, combining: false },
      prayerDay, now, calc, qada,
    );
  const none: Rec = { done: [], q: {}, n: [] };
  const all: Rec = { ...none, done: [...FARD_KEYS] };
  const names = (slots: Array<{ key: string }>) => slots.map((slot) => slot.key.split(":")[1]).join();
  const evening = new Date(calc(day).maghrib.getTime() + 20 * MIN);

  // Three prayers, answered in any order: every row keeps its place.
  const open = ask({ [dayKey(before)]: all }, day, evening);
  check("questions: three are open in the evening", names(open) === "fajr,dhuhr,asr", names(open));
  for (const order of [["fajr", "dhuhr", "asr"], ["asr", "fajr", "dhuhr"], ["dhuhr", "asr", "fajr"]] as Key[][]) {
    for (const how of ["ontime", "late", "no"] as const) {
      let record = none;
      const answered: typeof open = [];
      const seen = order.map((prayer) => {
        record = how === "no" ? unmarkPrayers(record, [prayer], true) : markPrayers(record, EMPTY_QADA, day, [prayer], how).record;
        answered.push(slotOf(day, prayer));
        return names(askedPrayers(ask({ [dayKey(before)]: all, [dayKey(day)]: record }, day, evening), answered));
      });
      check(`questions: no row moves, ${how} in the order ${order.join()}`, seen.every((rows) => rows === "fajr,dhuhr,asr"), seen.join(" / "));
      check(`questions: at the next visit nothing is left, ${how} in the order ${order.join()}`, askedPrayers(ask({ [dayKey(before)]: all, [dayKey(day)]: record }, day, evening), []).length === 0);
    }
  }
  const later = new Date(calc(shiftDay(day, 1)).fajr.getTime() - 60 * MIN);
  const one = markPrayers(none, EMPTY_QADA, day, ["dhuhr"], "ontime").record;
  check("questions: after midnight the rows are in the same order", names(askedPrayers(ask({ [dayKey(before)]: all, [dayKey(day)]: one }, day, later), [slotOf(day, "dhuhr")])) === "fajr,dhuhr,asr,maghrib");
  const yesterday = askedPrayers([slotOf(day, "fajr")], [slotOf(before, "isha"), slotOf(before, "asr")]);
  check("questions: yesterday stands above today", yesterday.map((slot) => slot.key).join() === [slotOf(before, "asr"), slotOf(before, "isha"), slotOf(day, "fajr")].map((slot) => slot.key).join());
  check("questions: a prayer is never asked about twice", askedPrayers(open, open).length === 3);
  check("questions: yesterday is one line from three on", FOLD_FROM === 3);

  // When the answers fold.
  check("answers stay while the page is open", keepsAnswers(null, Date.now()));
  check("answers stay after a short look elsewhere", keepsAnswers(0, NEW_VISIT - 1));
  check("answers fold for whoever comes back after ten minutes", !keepsAnswers(0, NEW_VISIT));

  // What is saved is what 2.11.0 saved.
  const mark = (record: Rec, how?: "ontime" | "late") => markPrayers(record, EMPTY_QADA, day, ["asr"], how).record;
  const no = (record: Rec) => unmarkPrayers(record, ["asr"], true);
  const saved = (record: Rec) => JSON.stringify([record.done, record.q, record.n]);
  check("saved: on time", saved(mark(none, "ontime")) === '[["asr"],{},[]]', saved(mark(none, "ontime")));
  check("saved: late", saved(mark(none, "late")) === '[["asr"],{"asr":"late"},[]]', saved(mark(none, "late")));
  check("saved: not prayed", saved(no(none)) === '[[],{},["asr"]]', saved(no(none)));
  check("saved: not prayed, then on time", saved(mark(no(none), "ontime")) === '[["asr"],{},[]]');
  check("saved: late, then on time", saved(mark(mark(none, "late"), "ontime")) === '[["asr"],{},[]]');
  check("saved: late, then not prayed", saved(no(mark(none, "late"))) === '[[],{},["asr"]]');
  const owed = addMissedPrayers(EMPTY_QADA, [slotOf(day, "asr")]);
  check("saved: added to qaḍāʾ", owed.owed.asr === 1 && owed.fromTracker.join() === slotOf(day, "asr").key);
  check("saved: added, then it was prayed after all", markPrayers(no(none), owed, day, ["asr"], "ontime").qada.owed.asr === 0);

  const source = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
  check("questions: no clock takes the answers away", !/setTimeout|setInterval/.test(source("components/orbit/CheckIn.tsx")));
  check("every drag ends when the touch is taken away", ["Knowledge", "TodayView", "MonthView"].every((file) => {
    const text = source(`components/orbit/${file}.tsx`);
    return text.split("onTouchEnd=").length === text.split("onTouchCancel=").length && text.includes("onTouchCancel=");
  }));
  check("nothing of where the page stands is stored", !/Preferences|localStorage|orbit:/.test(source("lib/orbit/standStill.ts") + source("hooks/orbit/useSteady.ts")));
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exitCode = failures ? 1 : 0;
