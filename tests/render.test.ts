// Render checks: each main screen renders with default settings, in English and Arabic, without
// throwing. Uses react-dom/server, so no browser is needed. Run with: npm test
import { createElement as h, type ReactElement } from "react";
import { renderToString } from "react-dom/server";

import type { HorizonKey } from "../src/lib/orbit/horizon";

(globalThis as unknown as { __APP_VERSION__: string }).__APP_VERSION__ = "test";

const { ensureLanguage, setLanguage } = await import("../src/lib/i18n");
const { DEFAULT_SETTINGS } = await import("../src/lib/orbit/settings");
const { createPrayerCalculator } = await import("../src/lib/orbit/schedule");
const { locationPresets, calculationMethods, getMethodDetails } = await import("../src/lib/orbit/constants");
const { paletteFor } = await import("../src/lib/orbit/palettes");
const { HORIZONS } = await import("../src/lib/orbit/horizon");
const { TodayView } = await import("../src/components/orbit/TodayView");
const { MonthView } = await import("../src/components/orbit/MonthView");
const { PracticeView } = await import("../src/components/orbit/PracticeView");
const { SettingsView } = await import("../src/components/orbit/SettingsView");
const { PrayerTimesList } = await import("../src/components/orbit/PrayerTimesList");
const { ToolsHub } = await import("../src/components/orbit/Tools");

let failures = 0;
let passes = 0;
function renders(name: string, element: ReactElement, expect?: RegExp) {
  try {
    const html = renderToString(element);
    if (expect && !expect.test(html)) throw new Error(`missing ${expect}`);
    passes += 1;
  } catch (error) {
    failures += 1;
    console.log(`FAIL  ${name}  — ${(error as Error).message.split("\n")[0]}`);
  }
}

const settings = { ...DEFAULT_SETTINGS, onboarded: true };
const place = locationPresets.amsterdam;
const calc = createPrayerCalculator(
  place.latitude,
  place.longitude,
  settings.prayerMethod,
  settings.madhab,
  settings.prayerAdjustments,
  settings.highLatitude,
  settings.timeOffsets
);
const details = getMethodDetails(settings.prayerMethod, settings.prayerAdjustments);
const noop = () => {};
const tracker = {
  enabled: true,
  getDone: () => [],
  toggle: noop,
  getQuality: () => "ontime" as const,
  setQuality: noop,
  getSunnah: () => [],
  toggleSunnah: noop,
};

const look = (style: string, dark = true) => ({ style: style as HorizonKey, dark, tokens: paletteFor(settings.palette)[dark ? "dark" : "light"] });
const todayProps = () => ({
  look: look("clear"),
  latitude: place.latitude,
  longitude: place.longitude,
  jamaah: settings.jamaah,
  ramadan: settings.ramadan,
  jumuah: settings.jumuah,
  travel: settings.travel,
  method: { label: calculationMethods.mwl.label, fajrAngle: details.fajrAngle, ishaAngle: details.ishaAngle, ishaInterval: details.ishaInterval },
  onStartTasbih: noop,
  onOpenNames: noop,
  calc,
  altAsrCalc: calc,
  madhab: settings.madhab,
  timeZone: place.timeZone,
  locationLabel: place.label,
  hijriMethod: settings.hijriMethod,
  hijriAdjustment: settings.hijriAdjustment,
  hour12: false,
  isLocating: false,
  onOpenLocation: noop,
  cards: settings.todayCards,
  showWhatsNew: false,
  tracker,
});

const screens = (): Array<[string, ReactElement, RegExp?]> => [
  [
    "Today",
    h(TodayView, todayProps()),
    /class=/,
  ],
  ...HORIZONS.flatMap(({ key }) =>
    [true, false].map((dark): [string, ReactElement] => [`Today, ${key} ${dark ? "dark" : "light"}`, h(TodayView, { ...todayProps(), look: look(key, dark) })])
  ),
  [
    "Today, everything on (Cape Town)",
    h(TodayView, {
      ...todayProps(),
      latitude: -33.92,
      longitude: 18.42,
      timeZone: "Africa/Johannesburg",
      cards: { reminder: true, insights: true, lookUp: false },
      qiblaSun: { reminder: true, onToggle: noop },
      tracker: { ...tracker, simple: true },
    }),
  ],
  [
    "Calendar",
    h(MonthView, {
      calc,
      timeZone: place.timeZone,
      hijriMethod: settings.hijriMethod,
      hijriAdjustment: settings.hijriAdjustment,
      hour12: false,
      latitude: place.latitude,
      longitude: place.longitude,
      ramadan: settings.ramadan,
      locationLabel: place.label,
    }),
  ],
  ["Worship", h(PracticeView, { section: "tasbih", onSectionChange: noop, adhkarSession: "morning" })],
  [
    "Settings",
    h(SettingsView, {
      settings,
      dark: false,
      location: place,
      onUpdate: noop,
      onReset: noop,
      onPresetChange: noop,
      onCoordsChange: noop,
      onLocateMe: noop,
      isLocating: false,
      locationStatusMessage: "",
      locationErrorMessage: "",
    }),
  ],
  [
    "Tools",
    h(ToolsHub, {
      settings,
      onUpdate: noop,
      latitude: place.latitude,
      longitude: place.longitude,
      timeZone: place.timeZone,
      locationLabel: place.label,
      hour12: false,
      fajrAngle: 18,
      ishaAngle: 17,
    }),
  ],
  ["Prayer list", h(PrayerTimesList, { times: calc(new Date()), day: new Date(), timeZone: place.timeZone, hour12: false, onSelect: noop })],
];

for (const [name, element, expect] of screens()) renders(`${name} (English)`, element, expect);

await ensureLanguage("ar");
setLanguage("ar");
for (const [name, element] of screens()) renders(`${name} (Arabic)`, element);

// In Arabic, with English meanings hidden, no English should show. Words that stay in Latin
// script on purpose (the app's name, map data credits, units) are allowed.
{
  const { setShowMeanings } = await import("../src/lib/i18n");
  const { QiblaGuide } = await import("../src/components/orbit/QiblaGuide");
  const { PrayerSheet } = await import("../src/components/orbit/Knowledge");
  setShowMeanings(false);
  const ALLOWED = new Set(["Orbit", "OpenStreetMap", "Overpass", "Open", "Meteo", "GPS"]);
  const englishIn = (element: ReactElement) => {
    const text = renderToString(element)
      .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&[a-z#0-9]+;/g, " ");
    return [...new Set(text.match(/[A-Za-zḤḥĀāĪīŪūṢṣṬṭẒẓʿʾ]{3,}(?:[\s-][A-Za-zḤḥĀāĪīŪūṢṣṬṭẒẓʿʾ]{2,})*/g) ?? [])].filter(
      (word) => !ALLOWED.has(word)
    );
  };
  const arabicScreens: Array<[string, ReactElement]> = [
    ["Today", h(TodayView, todayProps())],
    ["Adhkār", h(PracticeView, { section: "adhkar", onSectionChange: noop, adhkarSession: "morning" })],
    ["Tasbīḥ", h(PracticeView, { section: "tasbih", onSectionChange: noop, adhkarSession: "morning" })],
    ["Qaḍāʾ", h(PracticeView, { section: "qada", onSectionChange: noop, adhkarSession: "morning" })],
    ["Qibla guide", h(QiblaGuide, { now: new Date(), qibla: 120, latitude: place.latitude, longitude: place.longitude, timeZone: place.timeZone, hour12: false })],
    ...(["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const).map(
      (key) => [`Prayer sheet ${key}`, h(PrayerSheet, { prayer: key, day: new Date(), start: new Date(), timeZone: place.timeZone, hour12: false, onClose: noop })] as [string, ReactElement]
    ),
  ];
  for (const [name, element] of arabicScreens) {
    try {
      const words = englishIn(element);
      if (words.length) throw new Error(words.slice(0, 8).join(" | "));
      passes += 1;
    } catch (error) {
      failures += 1;
      console.log(`FAIL  ${name} shows English in Arabic  — ${(error as Error).message}`);
    }
  }
  setShowMeanings(true);
}
setLanguage("en");

console.log(`\n${passes} renders passed, ${failures} failed`);
process.exitCode = failures ? 1 : 0;
