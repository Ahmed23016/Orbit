import { isMethod } from "./constants";
import type { HorizonKey } from "./horizon";
import type { PaletteKey } from "./palettes";
import type {
  HijriMethodKey,
  LocationPreset,
  LocationSelectionKey,
  MadhabKey,
  MethodKey,
} from "./types";
import type { Timetable } from "./timetable";

export type ThemePreference = "light" | "dark" | "system";

export type TimeFormat = "24h" | "12h";

export type HighLatitudeSetting = "auto" | "middleofthenight" | "seventhofthenight" | "twilightangle";

export type PrayerAdjustmentSettings = {
  enabled: boolean;
  fajrAngle: number;
  ishaAngle: number;
  ishaInterval: number;
  maghribAngle: number;
  useIshaInterval: boolean;
  useMaghribAngle: boolean;
};

/** "own" is a sound chosen in Android's settings; elsewhere it is the phone's default. */
export type AlertSound = "default" | "chime" | "bowl" | "bells" | "dawn" | "silent" | "own";

export type NotificationSettings = {
  enabled: boolean;
  sound: AlertSound;
  fajrSound: AlertSound;
  fajr: boolean;
  dhuhr: boolean;
  asr: boolean;
  maghrib: boolean;
  isha: boolean;
  minutesBefore: number;
  /** A prayer's own lead time; null follows `minutesBefore`. */
  perPrayer: Record<"fajr" | "dhuhr" | "asr" | "maghrib" | "isha", number | null>;
  /** An extra alert this many minutes before the mosque's jamāʿah (0 = off). Needs jamāʿah times. */
  jamaahMinutes: number;
  /** Minutes before a prayer's time ends to mention that it isn't marked yet (0 = off). Needs the tracker. */
  lastCall: number;
};

export type JamaahKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha" | "jumuah";

export type JamaahEntry = {
  mode: "off" | "offset" | "fixed";
  /** Minutes after the adhan, for "offset". */
  offset: number;
  /** Wall-clock "HH:MM" at the location, for "fixed". */
  time: string;
};

export type JamaahSettings = {
  enabled: boolean;
  mosqueName: string;
  prayers: Record<JamaahKey, JamaahEntry>;
};

export type AutoSilentSettings = {
  enabled: boolean;
  minutes: number;
  mode: "vibrate" | "silent";
};

/** Minutes added to each computed time, to match a mosque's printed timetable. */
export type TimeOffsets = {
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
};

export type AdhkarReminderSettings = {
  enabled: boolean;
};

export type RamadanSettings = {
  /** Show the fasting card, Ramadan timetable and fasting alerts during Ramadan. */
  enabled: boolean;
  /** Imsak: the precautionary stop before Fajr, in minutes. */
  imsakMinutes: number;
  suhoorReminder: boolean;
  /** Minutes before Fajr for the suhoor reminder. */
  suhoorMinutes: number;
  iftarAlert: boolean;
};

export type TravelSettings = {
  /** Show the traveller's card (qaṣr and jamʿ) when far from home. */
  enabled: boolean;
  home: LocationPreset | null;
  /** Distance from home at which you count as a traveller. */
  thresholdKm: number;
};

export type JumuahSettings = {
  /** Friday card on Today with the sunnahs of Jumuʿah. */
  enabled: boolean;
  /** Prays Jumuʿah on Fridays; when off, Friday's prayer is called Dhuhr. */
  attends: boolean;
  /** Friday-morning reminder to read Sūrat al-Kahf. */
  kahfReminder: boolean;
};

export type LanguageKey = "en" | "ar";

/** Scales all text (and the spacing around it) for easier reading. */
export type TextSize = "standard" | "large" | "larger";

/** No alerts except suhoor in this window (see alertPlan.ts; local "HH:MM", may cross midnight); Fajr can be kept. */
export type QuietHours = { enabled: boolean; start: string; end: string; keepFajr: boolean };

/** How Today shows the times in the full app; Simple mode has its own plain list and leaves this alone. */
export type TodayLayout = "horizon" | "timetable";
export const TODAY_LAYOUTS: TodayLayout[] = ["horizon", "timetable"];
/** A saved value this version doesn't know (or none, from before there was a choice) shows the horizon. */
export const layoutFor = (value: unknown): TodayLayout => TODAY_LAYOUTS.find((layout) => layout === value) ?? "horizon";

/** The optional information on Today that can be hidden and arranged, in Orbit's own order. */
export type TodayModule = "week" | "reminder" | "insights";
export const TODAY_MODULES: TodayModule[] = ["week", "reminder", "insights"];

/**
 * Optional cards on Today (the tracker has its own `showTracker`).
 * `suggestions`: adhkār, al-Kahf and sunnah fasts when it is their time (on unless switched off).
 * `week`: the summary of the week's prayers; absent (from before there was a choice) means shown.
 * `order`: an arrangement of someone's own, always of all three; absent or null is Orbit's own composition.
 */
export type TodayCards = { reminder: boolean; insights: boolean; lookUp?: boolean; suggestions?: boolean; week?: boolean; order?: TodayModule[] | null };

/**
 * A saved arrangement made whole: what isn't known or stands there twice goes, what is missing comes after.
 * Null when that leaves Orbit's own order, so there is one way to say "not arranged".
 */
export function orderFor(value: unknown): TodayModule[] | null {
  if (!Array.isArray(value)) return null;
  const known = value.filter((item, index): item is TodayModule => TODAY_MODULES.includes(item) && value.indexOf(item) === index);
  const order = [...known, ...TODAY_MODULES.filter((item) => !known.includes(item))];
  return order.every((item, index) => item === TODAY_MODULES[index]) ? null : order;
}

/** Saved cards with what can't be right left out. Someone from before a card could be switched off keeps it. */
function cardsFor(saved: unknown): TodayCards {
  const cards = (saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {}) as Partial<TodayCards>;
  const { week, order, ...rest } = cards;
  const own = orderFor(order);
  return {
    ...rest,
    reminder: typeof cards.reminder === "boolean" ? cards.reminder : true,
    insights: typeof cards.insights === "boolean" ? cards.insights : true,
    ...(typeof week === "boolean" ? { week } : {}),
    ...(own ? { order: own } : {}),
  };
}

/** A named place to switch to with one tap (Home, Work, Mosque…). */
export type SavedPlace = { name: string; location: LocationPreset };

export type AppSettings = {
  /** The place each of these was set for (see localTuning.ts); null: somewhere unknown, not here. */
  madeFor: Partial<Record<"timetable" | "jamaah" | "timeOffsets" | "elevation", LocationPreset | null>>;
  selectedLocation: LocationSelectionKey;
  customCoords: LocationPreset | null;
  lastCurrentLocationAt: string | null;
  useLocationAsDefault: boolean;
  automaticLocation: boolean;
  prayerMethod: MethodKey;
  madhab: MadhabKey;
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  prayerAdjustments: PrayerAdjustmentSettings;
  highLatitude: HighLatitudeSetting;
  timeOffsets: TimeOffsets;
  notifications: NotificationSettings;
  theme: ThemePreference;
  /** Colour palette (see palettes.ts); each has a light and a dark version. */
  palette: PaletteKey;
  /** The view at the top of Today (see horizon.ts). */
  horizon: HorizonKey;
  /** How much darker the live wallpaper is drawn: 0 (as designed) to 0.75. */
  wallpaperDim: number;
  timeFormat: TimeFormat;
  showTracker: boolean;
  recentLocations: LocationPreset[];
  jamaah: JamaahSettings;
  autoSilent: AutoSilentSettings;
  adhkarReminders: AdhkarReminderSettings;
  ramadan: RamadanSettings;
  travel: TravelSettings;
  jumuah: JumuahSettings;
  language: LanguageKey;
  savedPlaces: SavedPlace[];
  textSize: TextSize;
  todayCards: TodayCards;
  quietHours: QuietHours;
  /** Height above the surrounding land in metres (0 = off). Sunrise comes earlier and Maghrib later. */
  elevation: number;
  /** Android: an ongoing notification counting down to the next prayer. */
  liveCountdown: boolean;
  /** Alert the evening before sunnah fasts (Mon/Thu, white days, ʿĀshūrāʾ, Arafah). */
  fastingReminders: boolean;
  /** A daily alert a few minutes before the sun points to the Qibla (and the Kaʿbah days). */
  qiblaSunReminder: boolean;
  /** Keep the app calm: hide the extra tools and stats until switched off. */
  simpleMode: boolean;
  /** Today's layout in the full app (read it with layoutFor). Kept while Simple mode is on. */
  todayLayout: TodayLayout;
  /** Zakāt: the Hijri date the zakāt year (ḥawl) completes, for a reminder. */
  zakatHawl: { month: number; day: number; since?: string } | null;
  /** In Arabic mode, show the English meaning under āyāt, ḥadīth, duʿāʾs and the Names. */
  showMeanings: boolean;
  /** Show how adhkār and duʿāʾs are pronounced, in Latin letters. */
  showPronunciation: boolean;
  /** A mosque's imported timetable; its times replace the calculation on the days it covers. */
  timetable: Timetable | null;
  /** False only on a fresh install, until the welcome screens are finished. */
  onboarded: boolean;
};

export const DEFAULT_PRAYER_ADJUSTMENT_SETTINGS: PrayerAdjustmentSettings = {
  enabled: false,
  fajrAngle: 18,
  ishaAngle: 17,
  ishaInterval: 0,
  maghribAngle: 0,
  useIshaInterval: false,
  useMaghribAngle: false,
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  sound: "chime",
  fajrSound: "dawn",
  fajr: true,
  dhuhr: true,
  asr: true,
  maghrib: true,
  isha: true,
  minutesBefore: 0,
  perPrayer: { fajr: null, dhuhr: null, asr: null, maghrib: null, isha: null },
  jamaahMinutes: 0,
  lastCall: 0,
};

const jamaahEntry = (offset: number): JamaahEntry => ({ mode: "offset", offset, time: "13:30" });

export const DEFAULT_JAMAAH_SETTINGS: JamaahSettings = {
  enabled: false,
  mosqueName: "",
  prayers: {
    fajr: jamaahEntry(20),
    dhuhr: jamaahEntry(15),
    asr: jamaahEntry(15),
    maghrib: jamaahEntry(5),
    isha: jamaahEntry(15),
    jumuah: { mode: "fixed", offset: 0, time: "13:30" },
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  selectedLocation: "amsterdam",
  customCoords: null,
  lastCurrentLocationAt: null,
  useLocationAsDefault: false,
  automaticLocation: false,
  prayerMethod: "mwl",
  madhab: "shafi",
  hijriMethod: "ummalqura",
  hijriAdjustment: 0,
  prayerAdjustments: DEFAULT_PRAYER_ADJUSTMENT_SETTINGS,
  highLatitude: "auto",
  timeOffsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  notifications: DEFAULT_NOTIFICATION_SETTINGS,
  theme: "system",
  palette: "sand",
  horizon: "clear",
  wallpaperDim: 0,
  timeFormat: "24h",
  showTracker: true,
  recentLocations: [],
  jamaah: DEFAULT_JAMAAH_SETTINGS,
  autoSilent: { enabled: false, minutes: 20, mode: "vibrate" },
  adhkarReminders: { enabled: false },
  ramadan: { enabled: true, imsakMinutes: 10, suhoorReminder: false, suhoorMinutes: 45, iftarAlert: false },
  // 80 km is close to the classical distance for shortening prayers (about 48 miles / 4 burud).
  travel: { enabled: false, home: null, thresholdKm: 80 },
  jumuah: { enabled: true, attends: true, kahfReminder: false },
  language: "en",
  savedPlaces: [],
  textSize: "standard",
  todayCards: { reminder: false, insights: false },
  quietHours: { enabled: false, start: "23:00", end: "05:00", keepFajr: true },
  elevation: 0,
  liveCountdown: false,
  fastingReminders: false,
  qiblaSunReminder: false,
  // A fresh install starts calm; onboarding asks, and existing users keep everything (see normalize).
  simpleMode: true,
  todayLayout: "horizon",
  zakatHawl: null,
  madeFor: {},
  showMeanings: true,
  showPronunciation: true,
  timetable: null,
  onboarded: false,
};

type NestedKeys =
  | "notifications"
  | "prayerAdjustments"
  | "jamaah"
  | "autoSilent"
  | "adhkarReminders"
  | "timeOffsets"
  | "ramadan"
  | "travel"
  | "jumuah"
  | "todayCards"
  | "quietHours"
  | "madeFor";

export type SettingsPatch = Omit<Partial<AppSettings>, NestedKeys> & {
  notifications?: Partial<NotificationSettings>;
  prayerAdjustments?: Partial<PrayerAdjustmentSettings>;
  jamaah?: Partial<Omit<JamaahSettings, "prayers">> & {
    prayers?: Partial<Record<JamaahKey, JamaahEntry>>;
  };
  autoSilent?: Partial<AutoSilentSettings>;
  adhkarReminders?: Partial<AdhkarReminderSettings>;
  timeOffsets?: Partial<TimeOffsets>;
  ramadan?: Partial<RamadanSettings>;
  travel?: Partial<TravelSettings>;
  jumuah?: Partial<JumuahSettings>;
  todayCards?: Partial<TodayCards>;
  quietHours?: Partial<QuietHours>;
  madeFor?: AppSettings["madeFor"];
};

export function mergeSettings(base: AppSettings, patch: SettingsPatch): AppSettings {
  return {
    ...base,
    ...patch,
    prayerAdjustments: {
      ...base.prayerAdjustments,
      ...patch.prayerAdjustments,
    },
    notifications: {
      ...base.notifications,
      ...patch.notifications,
      perPrayer: { ...base.notifications.perPrayer, ...patch.notifications?.perPrayer },
    },
    jamaah: {
      ...base.jamaah,
      ...patch.jamaah,
      prayers: { ...base.jamaah.prayers, ...patch.jamaah?.prayers },
    },
    autoSilent: { ...base.autoSilent, ...patch.autoSilent },
    adhkarReminders: { ...base.adhkarReminders, ...patch.adhkarReminders },
    timeOffsets: { ...base.timeOffsets, ...patch.timeOffsets },
    ramadan: { ...base.ramadan, ...patch.ramadan },
    travel: { ...base.travel, ...patch.travel },
    jumuah: { ...base.jumuah, ...patch.jumuah },
    todayCards: { ...base.todayCards, ...patch.todayCards },
    quietHours: { ...base.quietHours, ...patch.quietHours },
    madeFor: { ...base.madeFor, ...patch.madeFor },
  };
}

export function normalizeSettings(
  value: Partial<AppSettings> | null | undefined
): AppSettings {
  // A method this version doesn't know (a backup from a newer one) would leave no times at all.
  if (value?.prayerMethod !== undefined && !isMethod(value.prayerMethod)) {
    value = { ...value, prayerMethod: DEFAULT_SETTINGS.prayerMethod };
  }
  // Settings saved before onboarding existed belong to someone already using the app.
  return mergeSettings(
    DEFAULT_SETTINGS,
    value
      ? // Saved settings from before these options existed: keep the full app as it was.
        { onboarded: true, simpleMode: false, ...value, todayCards: cardsFor(value.todayCards) }
      : {}
  );
}

/** True when a local "HH:MM" falls inside the quiet window (which may cross midnight). */
export function inQuietHours(hhmm: string, quiet: Pick<QuietHours, "start" | "end">) {
  const { start, end } = quiet;
  if (start === end) return false;
  return start < end ? hhmm >= start && hhmm < end : hhmm >= start || hhmm < end;
}

/**
 * Minutes by which sunrise comes earlier and sunset later when seen from `metres` above the
 * surrounding horizon: the horizon dips by about 0.0347°·√h, and the sun moves about 15°/hour
 * scaled by cos(latitude). An approximation; good to a minute for everyday heights.
 */
export function elevationMinutes(metres: number, latitude: number) {
  if (!(metres > 0)) return 0;
  const dip = 0.0347 * Math.sqrt(metres);
  const cosLat = Math.max(0.2, Math.cos((latitude * Math.PI) / 180));
  return Math.round((4 * dip) / cosLat);
}
