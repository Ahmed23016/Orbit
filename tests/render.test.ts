// Render checks: each main screen renders with default settings, in English and Arabic, without
// throwing. Uses react-dom/server, so no browser is needed. Run with: npm test
import { createElement as h, type ReactElement } from "react";
import { renderToString } from "react-dom/server";

import type { FardKey } from "../src/lib/orbit/schedule";
import type { HorizonKey } from "../src/lib/orbit/horizon";

(globalThis as unknown as { __APP_VERSION__: string }).__APP_VERSION__ = "2.11.0";

const { ensureLanguage, setLanguage } = await import("../src/lib/i18n");
const { DEFAULT_SETTINGS } = await import("../src/lib/orbit/settings");
const { createPrayerCalculator } = await import("../src/lib/orbit/schedule");
const { locationPresets, calculationMethods, getMethodDetails } = await import("../src/lib/orbit/constants");
const { paletteFor, PALETTES } = await import("../src/lib/orbit/palettes");
const { HORIZONS } = await import("../src/lib/orbit/horizon");
const { TodayView } = await import("../src/components/orbit/TodayView");
const { AdhkarList } = await import("../src/components/orbit/AdhkarList");
const { CountHeld, HeldTapsSpoken, HeldTapsText } = await import("../src/components/orbit/HeldTaps");
const { AlertsPage } = await import("../src/components/orbit/AlertsPage");
const { PrayersView } = await import("../src/components/orbit/PrayersView");
const { QiblaView } = await import("../src/components/orbit/QiblaView");
const { MonthView } = await import("../src/components/orbit/MonthView");
const { PracticeView } = await import("../src/components/orbit/PracticeView");
const { SettingsView } = await import("../src/components/orbit/SettingsView");
const { AppearanceEditor } = await import("../src/components/orbit/AppearanceEditor");
const { InformationEditor } = await import("../src/components/orbit/InformationEditor");
const { LayoutPicker } = await import("../src/components/orbit/LayoutPicker");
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
const lookOf = (style: HorizonKey, dark: boolean) => ({ style, dark, tokens: paletteFor("teal")[dark ? "dark" : "light"] });
const setting = {
  calc,
  timeZone: place.timeZone,
  latitude: place.latitude,
  longitude: place.longitude,
  locationLabel: place.label,
  hijriMethod: settings.hijriMethod,
  hijriAdjustment: settings.hijriAdjustment,
};
const monthProps = (style: HorizonKey = "mountains", dark = false) => ({
  look: lookOf(style, dark),
  calc,
  timeZone: place.timeZone,
  hijriMethod: settings.hijriMethod,
  hijriAdjustment: settings.hijriAdjustment,
  hour12: false,
  latitude: place.latitude,
  longitude: place.longitude,
  ramadan: settings.ramadan,
  locationLabel: place.label,
  getDone: () => ["fajr" as const],
  onToggle: noop,
});
type Section = "home" | "after" | "tasbih" | "adhkar" | "duas" | "names" | "qada" | "more";
const worshipProps = (section: Section, style: HorizonKey = "mountains", dark = false) => ({
  look: lookOf(style, dark),
  setting,
  section,
  onSectionChange: noop,
  adhkarAsked: section === "adhkar" ? { session: "morning" as const } : null,
  onAskAdhkar: noop,
  adhkarNow: () => "morning" as const,
  onUpdate: noop,
});
const settingsProps = (style: HorizonKey = "mountains", dark = false) => ({
  look: lookOf(style, dark),
  calc,
  settings,
  location: place,
  calcFor: () => calc,
  onUpdate: noop,
  onSave: async () => "saved" as const,
  onReset: noop,
  onPresetChange: noop,
  onCoordsChange: noop,
  onLocateMe: noop,
  onLeaveFor: noop,
  onAlertsAllowed: noop,
  nextAlert: () => null,
  isLocating: false,
  locationStatusMessage: "",
  locationErrorMessage: "",
});
const tracker = {
  enabled: true,
  getDone: () => [],
  toggle: noop,
  mark: noop,
  unmark: noop,
  notPrayed: noop,
  saidNo: () => false,
  getQuality: () => "ontime" as const,
  setQuality: noop,
  getSunnah: () => [],
  toggleSunnah: noop,
  getPaused: () => [] as FardKey[],
  first: null as { day: string; prayer: FardKey } | null,
  pauses: [],
  savePauses: noop,
  resume: noop,
  combining: false,
  onOpen: noop,
};
// A tracker with every kind of day in it: full, partly prayed, late, in congregation and empty.
const busyTracker = {
  ...tracker,
  getDone: (day: Date) => (["fajr", "dhuhr", "asr", "maghrib", "isha"] as const).slice(0, day.getDate() % 6) as FardKey[],
  getQuality: (_day: Date, prayer: FardKey) => (prayer === "dhuhr" ? ("late" as const) : prayer === "asr" ? ("jamaah" as const) : ("ontime" as const)),
  getSunnah: () => ["witr" as const],
  first: { day: "2026-1-1", prayer: "fajr" as const },
  alerts: { isOn: () => false, turnOn: noop },
};

const look = (style: string, dark = true) => ({ style: style as HorizonKey, dark, tokens: paletteFor(settings.palette)[dark ? "dark" : "light"] });
const todayProps = () => ({
  onOpenAdhkar: noop,
  onOpenDuas: noop,
  weeklyFasts: true,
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

const prayersProps = () => ({
  look: look("clear"),
  tracker: busyTracker,
  calc,
  timeZone: place.timeZone,
  latitude: place.latitude,
  longitude: place.longitude,
  locationLabel: place.label,
  hijriMethod: settings.hijriMethod,
  hijriAdjustment: settings.hijriAdjustment,
  onBack: noop,
  onOpenQada: noop,
});
const qiblaProps = () => ({
  look: look("clear"),
  latitude: place.latitude,
  longitude: place.longitude,
  timeZone: place.timeZone,
  locationLabel: place.label,
  here: null as { latitude: number; longitude: number } | null,
  isLocating: false,
  locationError: "",
  onLocate: noop,
  onChoosePlace: noop,
  hour12: false,
  places: [],
  onRemovePlace: noop,
  onOpenMosques: noop,
});

/** Every combination someone can choose, in the sample: its own colours, its layout, and what has to be readable in it. */
const editors = (): Array<[string, ReactElement, RegExp?]> => [
  ...PALETTES.flatMap(({ key: palette }) =>
    HORIZONS.flatMap(({ key: horizon }) =>
      (["light", "dark"] as const).flatMap((theme) =>
        (["horizon", "timetable"] as const).map((todayLayout): [string, ReactElement, RegExp] => {
          const tokens = paletteFor(palette)[theme];
          const times = ["13:25", "16:35", "19:20", "20:50"].join(".*");
          return [
            `Sample, ${palette} ${horizon} ${theme} ${todayLayout}`,
            h(AppearanceEditor, { settings: { ...settings, palette, horizon, theme, todayLayout, simpleMode: false }, dark: theme === "dark", onSave: async () => "saved" as const, onClose: noop }),
            new RegExp(`inert="" aria-hidden="true" data-preview="${todayLayout}" style="--o-bg:${tokens.bg};.*--o-accent:${tokens.accent};.*${times}`, "s"),
          ];
        }),
      ),
    ),
  ),
  // On a small phone these give way (App.css), so the prayer and its time are in view at once. The icons keep their words.
  ...(["timetable", "horizon"] as const).map((todayLayout): [string, ReactElement, RegExp] => [
    `Sample, what gives way where there is little room, ${todayLayout}`,
    h(AppearanceEditor, { settings: { ...settings, simpleMode: false, todayLayout }, dark: true, onSave: async () => "saved" as const, onClose: noop }),
    new RegExp(
      [
        'aria-checked="false"[^>]*><svg[^>]*lucide-sun[^>]*aria-hidden="true"[\\s\\S]*?sr-only">Daytime</span>',
        'aria-checked="true"[^>]*><svg[^>]*lucide-check[\\s\\S]*?lucide-moon[^>]*aria-hidden="true"[\\s\\S]*?sr-only">Night</span>',
        "orbit-editor-stage",
        '<div data-sample-extra="true"[^>]*>[\\s\\S]*?Example place[\\s\\S]*?29 September[\\s\\S]*?</div>',
        todayLayout === "horizon" ? '<p data-sample-extra="true"[^>]*>Tomorrow</p><h1[^>]*>Fajr</h1>' : "<h1[^>]*>Fajr</h1>",
        todayLayout === "horizon" ? "at 05:40" : 'at 05:40<span data-sample-extra="true"> · tomorrow</span>[\\s\\S]*?<div data-ground="true"',
      ].join("[\\s\\S]*?"),
    ),
  ]),
  ["Sample, simple", h(AppearanceEditor, { settings: { ...settings, simpleMode: true, todayLayout: "timetable" as const }, dark: false, onSave: async () => "saved" as const, onClose: noop }), /data-preview="simple"/],
  ["Sample, Auto shows the day light", h(AppearanceEditor, { settings, dark: false, onSave: async () => "saved" as const, onClose: noop }), new RegExp(`--o-bg:${paletteFor("sand").light.bg}`)],
  ["Sample, Auto shows the night dark", h(AppearanceEditor, { settings, dark: true, onSave: async () => "saved" as const, onClose: noop }), new RegExp(`--o-bg:${paletteFor("sand").dark.bg}`)],
];

/** The editor of the information on Today, over each of the screens it can be about. */
const information = (): Array<[string, ReactElement, RegExp]> =>
  (
    [
      ["horizon", false, { reminder: true, insights: true }, "week"],
      ["timetable", false, { reminder: true, insights: true, week: false, order: ["insights", "week", "reminder"] }, "insights"],
      ["timetable", true, { reminder: false, insights: true, order: ["reminder", "insights", "week"] }, "reminder"],
    ] as const
  ).flatMap(([todayLayout, simpleMode, todayCards, first]) =>
    [true, false].map((showTracker): [string, ReactElement, RegExp] => [
      `Information, ${simpleMode ? "simple" : todayLayout}${showTracker ? "" : " without tracker"}`,
      h(InformationEditor, { settings: { ...settings, todayLayout, simpleMode, showTracker, todayCards: { ...todayCards, order: "order" in todayCards ? [...todayCards.order] : null } }, dark: false, onSave: async () => "saved" as const, onClose: noop }),
      // The sample can't be reached; the first row can't go up, the last one can't go down, and both say so.
      new RegExp(`inert="" aria-hidden="true" data-preview="${simpleMode ? "simple" : todayLayout}"[\\s\\S]*data-sample-information[\\s\\S]*<li data-row="${first}"[\\s\\S]*?data-move="up" aria-disabled="true"[\\s\\S]*?data-move="down" aria-disabled="false"[\\s\\S]*data-move="up" aria-disabled="false"[^>]*>(?:(?!data-move)[\\s\\S])*data-move="down" aria-disabled="true"`),
    ]),
  );

const screens = (): Array<[string, ReactElement, RegExp?]> => [
  [
    "Today",
    h(TodayView, todayProps()),
    /class=/,
  ],
  ...HORIZONS.flatMap(({ key }) =>
    [true, false].map((dark): [string, ReactElement] => [`Today, ${key} ${dark ? "dark" : "light"}`, h(TodayView, { ...todayProps(), look: look(key, dark) })])
  ),
  ...HORIZONS.flatMap(({ key }) =>
    [true, false].flatMap((dark): Array<[string, ReactElement]> => [
      [`Your prayers, ${key} ${dark ? "dark" : "light"}`, h(PrayersView, { ...prayersProps(), look: look(key, dark) })],
      [`Qibla, ${key} ${dark ? "dark" : "light"}`, h(QiblaView, { ...qiblaProps(), look: look(key, dark) })],
    ])
  ),
  [
    "Your prayers, paused",
    h(PrayersView, {
      ...prayersProps(),
      tracker: { ...tracker, getPaused: () => ["fajr", "dhuhr", "asr", "maghrib", "isha"] as FardKey[], pauses: [{ from: { day: "2026-1-5", prayer: "asr" as const }, until: null }] },
    }),
    /Paused since/,
  ],
  ["Your prayers, nothing marked", h(PrayersView, { ...prayersProps(), tracker }), /No records this week/],
  // Right by the Kaʿbah, in the far north (no sunset in summer) and just east of the date line.
  ["Qibla, in words", h(QiblaView, qiblaProps()), /<span aria-live="polite">South-east<\/span>/],
  ["Qibla, somewhere else than the chosen place", h(QiblaView, { ...qiblaProps(), here: { latitude: 41.01, longitude: 28.98 } }), /This direction is for/],
  ["Qibla, location refused", h(QiblaView, { ...qiblaProps(), locationError: "Location permission was denied." }), /Location permission was denied/],
  ["Qibla, Makkah", h(QiblaView, { ...qiblaProps(), latitude: 21.42, longitude: 39.83 })],
  ["Qibla, Longyearbyen", h(QiblaView, { ...qiblaProps(), latitude: 78.22, longitude: 15.65 })],
  ["Qibla, Fiji", h(QiblaView, { ...qiblaProps(), latitude: -17.7, longitude: 178.1 })],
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
  // Simple mode: the times stand in the list at the top, and there is no path with names on it.
  ["Today, simple", h(TodayView, { ...todayProps(), simple: true }), /^(?!.*<tspan).*today-times/s],
  ["Today, simple and paused", h(TodayView, { ...todayProps(), simple: true, tracker: { ...tracker, getPaused: () => ["fajr", "dhuhr", "asr", "maghrib", "isha"] as FardKey[] } })],
  ["Today, simple without tracker", h(TodayView, { ...todayProps(), simple: true, tracker: { ...tracker, enabled: false } }), /^(?!.*Mark prayed)/s],
  ["Calendar", h(MonthView, monthProps()), /Islamic midnight/],
  // On today itself the button isn't there for anyone, but its place is, so nothing beside it moves.
  ["Calendar, the place of the Today button", h(MonthView, monthProps()), /<button[^>]*class="[^"]*\binvisible\b[^"]*"[^>]*>Today<\/button>/],
  ["Worship", h(PracticeView, worshipProps("home")), /Morning and evening[\s\S]*After the prayer[\s\S]*Duʿāʾs[\s\S]*Tasbīḥ[\s\S]*Qaḍāʾ[\s\S]*The 99 Names[\s\S]*Tools/],
  ["Worship, a prayer just marked", h(PracticeView, { ...worshipProps("home"), marked: { prayer: "dhuhr" as const, at: Date.now() } }), /After (Dhuhr|Jumuʿah)[\s\S]*in 7 steps[\s\S]*Begin/],
  ["Worship, simple", h(PracticeView, { ...worshipProps("home"), simple: true }), /The 99 Names(?![\s\S]*Tools)/],
  ["After the prayer", h(PracticeView, worshipProps("after")), /After the prayer[\s\S]*Step 1 of 7[\s\S]*of 3</],
  ["Extra taps, and counting them", h("main", null, h(HeldTapsText, { held: 2 }), h(CountHeld, { onCount: () => {} })), /2 extra taps, not counted[\s\S]*Count them/],
  ["One extra tap, heard once by a screen reader", h("main", null, h(HeldTapsText, { held: 1 }), h(HeldTapsSpoken, { held: 1 })), /aria-hidden="true"[^>]*>1 extra tap, not counted[\s\S]*aria-live="polite">1 extra tap, not counted/],
  ["No extra taps, nothing said", h("main", null, h(HeldTapsText, { held: 0 })), /^<main><\/main>$/],
  ["Tasbīḥ, a count of your own", h(PracticeView, worshipProps("tasbih")), /of 100</],
  ["Today, timetable", h(TodayView, { ...todayProps(), layout: "timetable" as const }), /^(?!.*<tspan).*today-times/s],
  ["Today, timetable without tracker", h(TodayView, { ...todayProps(), layout: "timetable" as const, tracker: { ...tracker, enabled: false } }), /^(?!.*Mark prayed)/s],
  ["Today, timetable and paused", h(TodayView, { ...todayProps(), layout: "timetable" as const, tracker: { ...tracker, getPaused: () => ["fajr", "dhuhr", "asr", "maghrib", "isha"] as FardKey[] } })],
  ["Settings", h(SettingsView, settingsProps()), /Search settings/],
  // The arrow names what Back leads to, also when that is another part of the app.
  ["Back from the 99 Names, opened from Today", h(PracticeView, { ...worshipProps("names"), onBack: noop, backLabel: "Today" }), /lucide-chevron-left[^>]*>(?:(?!<\/button>)[\s\S])*Today<\/button>/],
  ["Back from the 99 Names, opened from Worship", h(PracticeView, { ...worshipProps("names"), onBack: noop }), /lucide-chevron-left[^>]*>(?:(?!<\/button>)[\s\S])*Worship<\/button>/],
  ["Back from the adhkār, opened from Today", h(PracticeView, { ...worshipProps("adhkar"), onBack: noop, backLabel: "Today" }), /aria-label="Today"/],
  ["Back from the steps after the prayer, opened from Today", h(PracticeView, { ...worshipProps("after"), onBack: noop, backLabel: "Today" }), /aria-label="Today"/],
  ["Back from a page of Settings, opened from Today", h(SettingsView, { ...settingsProps(), initialPage: "location" as const, onBack: noop, backLabel: "Today" }), /lucide-chevron-left[^>]*>(?:(?!<\/button>)[\s\S])*Today<\/button>/],
  ["Back from Your prayers, opened from Settings", h(PrayersView, { ...prayersProps(), backLabel: "Settings" }), /lucide-chevron-left[^>]*>(?:(?!<\/button>)[\s\S])*Settings<\/button>/],
  ["Layout choice", h(LayoutPicker, { value: "timetable" as const, look: look("clear"), onChange: noop }), /^(?=(?:.*aria-checked="false"){1}).*aria-checked="true"/s],
  ...editors(),
  ...information(),
  ["Adhkār, one at a time", h(PracticeView, worshipProps("adhkar")), /1 of 9[\s\S]*Āyat al-Kursī[\s\S]*I('|&#x27;)ve said it/],
  ["Adhkār, all on one page", h(AdhkarList, { initialSession: "evening" as const }), /^(?![\s\S]*\d\/1<)[\s\S]*0\/3<[\s\S]*Glory and praise/],
  ["Alerts, off", h(AlertsPage, { settings, location: place, onUpdate: noop, onAllowed: noop, nextAlert: () => null }), /Prayer alerts are off/],
  [
    "Alerts, on",
    h(AlertsPage, {
      settings: { ...settings, notifications: { ...settings.notifications, enabled: true } },
      location: place,
      onUpdate: noop,
      onAllowed: noop,
      nextAlert: () => null,
      initialFold: "sound" as const,
    }),
    /Fajr sound/,
  ],
  ...HORIZONS.flatMap(({ key }) =>
    [false, true].flatMap((dark): Array<[string, ReactElement]> => [
      [`Calendar, ${key}${dark ? " dark" : ""}`, h(MonthView, monthProps(key, dark))],
      [`Worship, ${key}${dark ? " dark" : ""}`, h(PracticeView, worshipProps("home", key, dark))],
      [`Tasbīḥ, ${key}${dark ? " dark" : ""}`, h(PracticeView, worshipProps("tasbih", key, dark))],
      [`Settings, ${key}${dark ? " dark" : ""}`, h(SettingsView, settingsProps(key, dark))],
    ])
  ),
  [
    "Tools",
    h(ToolsHub, {
      onOpenMosqueSettings: noop,
      onChooseMosque: noop,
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
];

for (const [name, element, expect] of screens()) renders(`${name} (English)`, element, expect);

// Every sky in the app is that of the real sun: the same whatever decides the prayer times.
{
  const { withTimetable } = await import("../src/lib/orbit/timetable");
  const { skyAt, PICTURE_SKY } = await import("../src/lib/orbit/horizon");
  const { HorizonPicker } = await import("../src/components/orbit/HorizonPicker");
  const RealDate = Date;
  /** Renders as if it were another moment. */
  const renderAt = (iso: string, element: () => ReactElement) => {
    const moment = new RealDate(iso).getTime();
    globalThis.Date = new Proxy(RealDate, {
      construct: (target, args) => Reflect.construct(target, args.length ? args : [moment]),
      get: (target, key) => (key === "now" ? () => moment : Reflect.get(target, key)),
    });
    try {
      return renderToString(element());
    } finally {
      globalThis.Date = RealDate;
    }
  };
  const skiesIn = (html: string) =>
    [...html.matchAll(/<linearGradient id="[^"]*sky"[^>]*>(.*?)<\/linearGradient>/g)].map(([, stops]) => [...stops.matchAll(/stop-color="([^"]+)"/g)].map(([, color]) => color).join());
  const check = (name: string, ok: boolean, detail = "") => {
    if (ok) passes += 1;
    else {
      failures += 1;
      console.log(`FAIL  ${name}  — ${detail}`);
    }
  };
  const spots = [
    { name: "Arnhem", latitude: 51.98, longitude: 5.91, timeZone: "Europe/Amsterdam", iso: "2026-06-21T21:10:00Z" },
    { name: "Tromsø", latitude: 69.65, longitude: 18.96, timeZone: "Europe/Oslo", iso: "2026-06-21T22:20:00Z" },
    { name: "Makkah", latitude: 21.42, longitude: 39.83, timeZone: "Asia/Riyadh", iso: "2026-03-21T16:32:00Z" },
    { name: "Cape Town", latitude: -33.92, longitude: 18.42, timeZone: "Africa/Johannesburg", iso: "2026-09-21T04:20:00Z" },
  ];
  for (const { name, iso, ...spot } of spots) {
    const calcs = [
      createPrayerCalculator(spot.latitude, spot.longitude, "mwl", "shafi"),
      createPrayerCalculator(spot.latitude, spot.longitude, "umm", "hanafi"),
      createPrayerCalculator(spot.latitude, spot.longitude, "mwl", "shafi", undefined, undefined, { fajr: -20, sunrise: 15, dhuhr: 10, asr: 0, maghrib: 25, isha: 40 }),
    ];
    const rows = Object.fromEntries([20, 21, 22].flatMap((date) => [3, 6, 9].map((month) => [`2026-${month}-${date}`, { fajr: "04:30", sunrise: "06:40", dhuhr: "13:10", asr: "16:20", maghrib: "19:30", isha: "21:40" }])));
    calcs.push(withTimetable(calcs[0], { name: "Mosque", enabled: true, rows }, spot.timeZone));
    const { colors } = skyAt(new Date(iso), spot.latitude, spot.longitude);
    const expected = colors.join();
    const shown = calcs.map((own) => {
      const here = { ...setting, ...spot, calc: own };
      const today = { ...todayProps(), ...spot, calc: own, altAsrCalc: own };
      return {
        Today: h(TodayView, today),
        "Today, timetable": h(TodayView, { ...today, layout: "timetable" as const }),
        "Today, simple": h(TodayView, { ...today, simple: true }),
        "Your prayers": h(PrayersView, { ...prayersProps(), ...spot, calc: own }),
        Worship: h(PracticeView, { ...worshipProps("home"), setting: here }),
        Settings: h(SettingsView, { ...settingsProps(), calc: own, location: { ...place, ...spot } }),
        Qibla: h(QiblaView, { ...qiblaProps(), ...spot }),
        Tasbih: h(PracticeView, { ...worshipProps("tasbih"), setting: here }),
      };
    });
    for (const screen of Object.keys(shown[0]) as Array<keyof (typeof shown)[0]>) {
      const skies = shown.map((screens) => skiesIn(renderAt(iso, () => screens[screen]))[0] ?? "none");
      // The counter tones down its lowest strip for the beads.
      const wanted = screen === "Tasbih" ? colors.slice(0, 3).join() : expected;
      check(`${screen} in ${name}: the sky of the real sun, for every method and timetable`, skies.every((sky) => sky.startsWith(wanted)) && new Set(skies).size === 1, `${[...new Set(skies)].join(" / ")} instead of ${wanted}`);
    }
  }

  // Your prayers says what was recorded: a Tuesday in December in Amsterdam, after Fajr.
  {
    const ALL: FardKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
    const but = (...left: FardKey[]) => ALL.filter((prayer) => !left.includes(prayer));
    type Scene = { log?: Record<string, FardKey[]>; no?: string[]; paused?: string[]; quality?: Record<string, "late" | "jamaah">; first: { day: string; prayer: FardKey } | null };
    const keyOf = (day: Date) => `${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}`;
    const december = (from: number, to: number) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [`2026-12-${from + i}`, ALL]));
    const records = ({ log = {}, no = [], paused = [], quality = {}, first }: Scene, simple = false) => ({
      ...tracker,
      simple,
      first,
      getDone: (day: Date) => log[keyOf(day)] ?? [],
      saidNo: (day: Date, prayer: FardKey) => no.includes(`${keyOf(day)}:${prayer}`),
      getPaused: (day: Date) => ALL.filter((prayer) => paused.includes(`${keyOf(day)}:${prayer}`)),
      getQuality: (day: Date, prayer: FardKey) => quality[`${keyOf(day)}:${prayer}`] ?? "ontime",
    });
    const textOf = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
    const MORNING = "2026-12-22T07:30:00+01:00";
    const page = (scene: Scene, simple = false, iso = MORNING) => {
      const html = renderAt(iso, () => h(PrayersView, { ...prayersProps(), tracker: records(scene, simple) as never }));
      return { html, text: textOf(html) };
    };
    const has = (name: string, text: string, ...parts: string[]) => check(`Your prayers, ${name}`, parts.every((part) => text.includes(part)), parts.filter((part) => !text.includes(part)).join(" / "));
    const lacks = (name: string, text: string, ...parts: string[]) => check(`Your prayers, ${name}`, parts.every((part) => !text.includes(part)), parts.filter((part) => text.includes(part)).join(" / "));
    const mixed: Scene = {
      log: { ...december(1, 21), "2026-12-17": but("dhuhr", "asr"), "2026-12-18": but("dhuhr"), "2026-12-19": but("isha"), "2026-12-20": but("maghrib", "isha"), "2026-12-21": but("fajr"), "2026-12-22": ["fajr"] },
      no: ["2026-12-19:isha"],
      paused: ["2026-12-20:maghrib", "2026-12-20:isha"],
      quality: { "2026-12-16:asr": "late", "2026-12-16:isha": "jamaah", "2026-12-18:fajr": "jamaah" },
      first: { day: "2026-12-1", prayer: "fajr" },
    };
    for (const simple of [false, true]) {
      const { html, text } = page(mixed, simple);
      has(`the week in numbers${simple ? ", simple" : ""}`, text, "marked this week 24", "Not marked 4", "Not prayed 1", "paused 2", "Still to come 4", "Late 1", "Jamāʿah 2");
      has(`qaḍāʾ is offered apart${simple ? ", simple" : ""}`, text, "4 prayers this week aren't marked Tap the ones you prayed.", "Add 4 to qaḍāʾ", "1 prayer this week was not prayed Add 1 to qaḍāʾ");
      lacks(`no percentage and no on-time figure${simple ? ", simple" : ""}`, text, "%", "on time", "of 33", "No records");
      has(`each dot says what it is${simple ? ", simple" : ""}`, html, 'aria-label="Isha, Saturday, not prayed"', 'aria-label="Isha, Sunday, paused"', 'aria-label="Dhuhr, Thursday, not marked"', 'aria-label="Dhuhr, Tuesday, still to come"', 'aria-label="Asr, Wednesday, prayed late"');
    }
    has("counts for each prayer", page(mixed).text, "Last 22 days", "Fajr 21 of 22", "Dhuhr 19 of 21", "Isha 19 of 20", "Marked late 1");
    lacks("two forgotten taps name no prayer", page(mixed).text, "log least");
    const pattern = { log: { ...december(1, 21), "2026-12-3": but("dhuhr"), "2026-12-8": but("dhuhr"), "2026-12-12": but("dhuhr") }, first: mixed.first };
    has("a clear pattern names the prayer", page(pattern).text, "Dhuhr is the prayer you log least.");

    const empty = page({ first: null }).text;
    has("nothing recorded", empty, "No records this week", "Still to come 5");
    lacks("nothing recorded isn't called missed", empty, "marked this week", "Not marked", "Not prayed", "qaḍāʾ.", "Days in a row", "left out");
    const started = page({ log: { "2026-12-21": ["maghrib"] }, first: { day: "2026-12-21", prayer: "maghrib" } }).text;
    has("started at Maghrib yesterday", started, "marked this week 1", "Not marked 1", "No records on 5 of these days", "Add 1 to qaḍāʾ", "Last 2 days", "Maghrib 1 of 1", "– nothing to count");
    const gap = page({ log: { ...december(1, 11), "2026-12-22": ["fajr"] }, first: mixed.first }).text;
    has("after a gap", gap, "marked this week 1", "No records on 6 of these days", "7 days without records are left out.", "Fajr 12 of 15");
    const answers = page({ no: ["2026-12-20:isha", "2026-12-21:fajr"], first: { day: "2026-12-20", prayer: "isha" } }).text;
    has("only \"not prayed\" answers", answers, "marked this week 0", "Not prayed 2", "2 prayers this week were not prayed", "Fajr 0 of 1");
    const away = ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22"].flatMap((day) => ALL.map((prayer) => `${day}:${prayer}`));
    const pause = page({ log: december(1, 18), paused: away, first: mixed.first });

    // The row on Today says the same as the page it opens, in every layout, also before Fajr.
    const NIGHT = "2026-12-23T01:00:00+01:00"; // still Tuesday's prayer day
    const isToday = [
      ["a mixed week", mixed, MORNING, 24],
      ["a mixed week at 01:00", mixed, NIGHT, 24],
      // The eighth day back is full: counting from Wednesday, or eight days, would give another number.
      ["a full week at 01:00", { log: { ...december(1, 21), "2026-12-22": but("isha") }, first: mixed.first }, NIGHT, 34],
      ["nothing recorded", { first: null }, MORNING, null],
      ["nothing recorded at 01:00", { first: null }, NIGHT, null],
      ["records from before this week only", { log: december(1, 10), first: mixed.first }, MORNING, null],
      ["only \"not prayed\" answers", { no: ["2026-12-21:fajr"], first: { day: "2026-12-21", prayer: "fajr" } }, MORNING, 0],
      ["only a pause", { paused: away, first: { day: "2026-12-19", prayer: "fajr" } }, MORNING, 0],
      ["marked inside a pause", { log: { "2026-12-20": ["fajr"] }, paused: away, first: { day: "2026-12-19", prayer: "fajr" } }, MORNING, 1],
    ] as Array<[string, Scene, string, number | null]>;
    for (const [name, scene, iso, count] of isToday) {
      const opened = page(scene, false, iso).text;
      const onPage = opened.match(/marked this week (\d+)/)?.[1] ?? (opened.includes("No records this week") ? "none" : "missing");
      for (const [layout, simple] of [["horizon", false], ["timetable", false], ["horizon", true]] as const) {
        const html = renderAt(iso, () => h(TodayView, { ...todayProps(), layout, simple, tracker: { ...records(scene, simple), enabled: true } as never }));
        const row = textOf(html).match(/Your prayers (No records this week|\d+ [a-z ]+)/)?.[1]?.trim() ?? "no row";
        const wanted = count === null ? "No records this week" : `${count} marked this week`;
        check(`Today and Your prayers say the same, ${name}, ${simple ? "simple" : layout}`, row === wanted && onPage === (count === null ? "none" : String(count)), `"${row}", on the page ${onPage}`);
      }
    }
    // What is optional on Today, in every layout. A Friday, so there is a card that isn't.
    const FRIDAY = "2026-12-25T10:00:00+01:00";
    const scene: Scene = { log: december(1, 24), first: mixed.first };
    for (const [layout, simple] of [["horizon", false], ["timetable", false], ["horizon", true]] as const) {
      const where = simple ? "simple" : layout;
      const today = (cards: object, enabled = true) => renderAt(FRIDAY, () => h(TodayView, { ...todayProps(), layout, simple, cards: { reminder: false, insights: true, ...cards } as never, tracker: { ...records(scene, simple), enabled } as never }));
      const count = (html: string, part: string) => html.split(part).length - 1;
      const entries = (html: string) => [count(html, ">Your prayers<"), count(html, "See your prayers")].join();
      const wide = simple ? 0 : 1;
      const DOTS = " of 5 prayed";
      const usual = today({});
      check(`Information, ${where}: not chosen is as it was`, usual === today({ week: true, order: null }) && usual === today({ order: ["week", "reminder", "insights"] }) && !usual.includes("data-arranged") && count(usual, "marked this week") === 1 && count(usual, DOTS) === 7 * (1 + wide));
      const hidden = today({ week: false });
      check(`Information, ${where}: without the week the way to Your prayers stays`, entries(hidden) === `${1 + wide},${wide}` && !hidden.includes("this week") && !hidden.includes(">This week<") && count(hidden, DOTS) === 0 && !hidden.includes("data-arranged"));
      check(`Information, ${where}: and marking stays`, count(hidden, "Mark prayed") === count(usual, "Mark prayed") && count(hidden, 'role="checkbox"') === count(usual, 'role="checkbox"') && count(hidden, "aria-pressed") === count(usual, "aria-pressed"));
      const own = today({ reminder: true, order: ["insights", "reminder", "week"] });
      const region = own.indexOf('data-arranged="insights reminder week"');
      check(`Information, ${where}: an own order stands together, after the way to Your prayers and Friday's card`, region > own.lastIndexOf(">Your prayers<") && region > own.indexOf("Jumuʿah Mubarak") && own.includes("Jumuʿah Mubarak") && own.indexOf("Day insights") > region && own.indexOf("marked this week") > own.indexOf("Day insights"));
      check(`Information, ${where}: nothing stands there twice`, count(own, "marked this week") === 1 && count(own, DOTS) === 7 && count(own, ">Day insights<") === 1 && entries(own) === `${1 + wide},${wide}`);
      const off = today({ order: ["insights", "reminder", "week"] }, false);
      check(`Information, ${where}: without the tracker nothing about prayers is left`, entries(off) === "0,0" && count(off, DOTS) === 0 && off.includes('data-arranged="insights"'));
      check(`Information, ${where}: with all of it hidden there is no empty place`, !today({ insights: false, week: false, order: ["insights", "reminder", "week"] }).includes("data-arranged"));
      const none = renderAt(FRIDAY, () => h(TodayView, { ...todayProps(), layout, simple, cards: { reminder: false, insights: false, order: ["insights", "reminder", "week"] } as never, tracker: { ...records({ first: null }, simple), enabled: true } as never }));
      check(`Information, ${where}: nothing recorded isn't called missed`, count(none, "No records this week") === 1 && !/missed/i.test(textOf(none.slice(none.indexOf("data-arranged")))));
    }

    const pictures = (palette: string, horizon: string) => renderToString(h(AppearanceEditor, { settings: { ...settings, palette, horizon } as never, dark: false, onSave: async () => "saved" as const, onClose: noop }));
    const chosen = (html: string) => (html.match(/aria-label="Combinations"[\s\S]*?<\/button><\/div>/)?.[0].match(/aria-checked="(true|false)"/g) ?? []).map((value) => value.includes("true")).join();
    check("Combinations: the one that is showing is chosen", chosen(pictures("sand", "clear")) === "true,false,false,false" && chosen(pictures("dusk", "mountains")) === "false,false,false,true", chosen(pictures("sand", "clear")));
    check("Combinations: none with colours and a horizon of one's own", chosen(pictures("sand", "sea")) === "false,false,false,false");
    check("Your prayers, 12 weeks: a paused day has the line and says so", (pause.html.match(/: all five paused"/g) ?? []).length === 4 && /aria-label="[^"]*Dec[^"]*: all five paused"[^>]*><span class="h-0\.5 w-3/.test(pause.html));
  }

  const sample = (dark: boolean) => h(AppearanceEditor, { settings: { ...settings, horizon: "clear" as const }, dark, onSave: async () => "saved" as const, onClose: noop });
  for (const dark of [false, true]) {
    const skies = spots.map(({ iso }) => skiesIn(renderAt(iso, () => sample(dark))).join("|"));
    check(`Sample ${dark ? "at night" : "by day"}: its own sky, whatever the time is`, new Set(skies).size === 1 && skies[0].includes("#"));
  }
  const pictures = skiesIn(renderToString(h(HorizonPicker, { value: "clear" as const, palette: settings.palette, dark: false, onChange: noop })));
  const layouts = skiesIn(renderToString(h(LayoutPicker, { value: "horizon" as const, look: look("clear"), onChange: noop })));
  check("Pictures of the pickers: one fixed sky", [...pictures, ...layouts].length >= 6 && [...pictures, ...layouts].every((sky) => sky === PICTURE_SKY.colors.join()), [...pictures, ...layouts].join(" / "));

  // December in Tromsø: the borrowed times say day, but the sun stays down. Then the plain ring, as at night.
  const tromso = { ...spots[1], calc: createPrayerCalculator(69.65, 18.96, "mwl", "shafi") };
  for (const style of ["clear", "sea", "dunes", "mountains"]) {
    const today = (iso: string) => renderAt(iso, () => h(TodayView, { ...todayProps(), ...tromso, altAsrCalc: tromso.calc, look: look(style) }));
    const sunIn = (html: string) => /<ellipse/.test(html) || /r="91"/.test(html);
    const [dark, light] = [today("2026-12-21T10:43:00Z"), today("2026-03-21T10:52:00Z")];
    check(`Polar night, ${style}: a ring instead of the sun`, !sunIn(dark) && /<title>Now<\/title>/.test(dark));
    check(`March in Tromsø, ${style}: the sun`, sunIn(light) && !/<title>Now<\/title>/.test(light));
  }
}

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
    ["Today, simple", h(TodayView, { ...todayProps(), simple: true })],
    ["Today, timetable", h(TodayView, { ...todayProps(), layout: "timetable" as const })],
    ["Layout choice", h(LayoutPicker, { value: "horizon" as const, look: look("clear"), onChange: noop })],
    ...editors().slice(-5).map(([name, element]) => [name, element] as [string, ReactElement]),
    ...information().map(([name, element]) => [name, element] as [string, ReactElement]),
    ["Your prayers", h(PrayersView, prayersProps())],
    ["Qibla", h(QiblaView, qiblaProps())],
    ["Calendar", h(MonthView, monthProps())],
    ["Settings", h(SettingsView, settingsProps())],
    ["Adhkār", h(PracticeView, worshipProps("adhkar"))],
    ["Adhkār, all on one page", h(AdhkarList, { initialSession: "morning" as const })],
    ["Worship", h(PracticeView, worshipProps("home"))],
    ["After the prayer", h(PracticeView, worshipProps("after"))],
    ["Tasbīḥ", h(PracticeView, worshipProps("tasbih"))],
    ["Qaḍāʾ", h(PracticeView, worshipProps("qada"))],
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
