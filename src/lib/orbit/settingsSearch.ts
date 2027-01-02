/**
 * The pages of Settings and what is on them, with the search over it. Pure, so a test can check that
 * every setting on the screens is found.
 */
export type SettingsPage = "location" | "prayer" | "alerts" | "seasons" | "mosque" | "appearance" | "data";

export type SettingEntry = {
  /** Its name on the page (English; matched and shown in Arabic too). */
  name: string;
  /** Other words people look for, in English and Arabic. Never shown. */
  words?: string;
  /** Only on the page once alerts are on, which the result then says. */
  needsAlerts?: boolean;
  /** Only in the Android app. */
  android?: boolean;
  /** The row on the alerts page it is in, which then stands open. */
  fold?: AlertFold;
  /** Chosen in an editor of its own, which then opens. */
  edit?: SettingsEditor;
};

/** The editors that lie over the appearance page. */
export type SettingsEditor = "appearance" | "information";

/** The rows of the alerts page. */
export type AlertFold = "checks" | "when" | "sound" | "jamaah" | "unmarked" | "other" | "quiet" | "silence";

/** Somewhere outside Settings that people look for in it. */
export type OtherPlace = "pause" | "prayers" | "qada";

export const SETTINGS_GROUPS: Array<{ key: SettingsPage; title: string; entries: SettingEntry[] }> = [
  {
    key: "location",
    title: "Location & places",
    entries: [
      { name: "Locate", words: "gps current position موقعي" },
      { name: "Search a city", words: "town change country بلد" },
      { name: "Saved places", words: "home work favourite favorite switch" },
      { name: "Enter coordinates", words: "latitude longitude" },
      { name: "Locate on startup", words: "automatic gps refresh" },
      { name: "Travel", words: "journey trip qasr shorten combine home سفر قصر جمع" },
      { name: "Traveller mode", words: "traveler journey trip qasr shorten combine مسافر" },
    ],
  },
  {
    key: "prayer",
    title: "Prayer times",
    entries: [
      { name: "Calculation method", words: "mwl isna egyptian makkah convention wrong times fajr isha too early late" },
      { name: "Asr", words: "hanafi shafi madhab school shadow مذهب حنفي" },
      { name: "Time format", words: "12 24 hour clock am pm ساعة" },
      { name: "High latitudes", words: "north summer twilight night" },
      { name: "Elevation", words: "height altitude mountain floor metres" },
      { name: "Fine-tune minutes", words: "adjust correct offset minutes earlier later fajr isha too wrong" },
      { name: "Custom angles", words: "degrees fajr isha maghrib angle" },
      { name: "Hijri date", words: "islamic adjustment day moon" },
      { name: "Hijri calendar", words: "islamic umm al-qura sighting" },
    ],
  },
  {
    key: "alerts",
    title: "Alerts",
    entries: [
      { name: "Prayer alerts", words: "notifications adhan azan athan reminder not working missing blocked allow permission battery إشعارات أذان إذن بطارية" },
      { name: "Remind me", words: "minutes before early lead", needsAlerts: true, fold: "when" },
      { name: "A different time for some prayers", words: "minutes before each per prayer", needsAlerts: true, fold: "when" },
      { name: "If a prayer isn't marked yet", words: "forgot missed last call reminder", needsAlerts: true, fold: "unmarked" },
      { name: "Sound", words: "tone volume adhan azan own custom mp3 silent vibrate vibration ring نغمة اهتزاز", needsAlerts: true, fold: "sound" },
      { name: "Fajr sound", words: "tone wake vibrate vibration adhan", needsAlerts: true, fold: "sound" },
      { name: "Try an alert", words: "test check ring works doesn't ring no sound silent missing تجربة اختبار", needsAlerts: true },
      { name: "Checks", words: "late exact alarm on time permission battery delay blocked sleeping apps بطارية", fold: "checks", needsAlerts: true },
      { name: "Before the jamāʿah", words: "iqamah mosque leave congregation minutes", fold: "jamaah", needsAlerts: true },
      { name: "Quiet hours", words: "do not disturb sleep night mute still alert for fajr", needsAlerts: true, fold: "quiet" },
      { name: "Countdown in notifications", words: "ongoing status bar", android: true },
      { name: "Other reminders", words: "notification fast suhoor iftar friday", fold: "other" },
      { name: "Adhkār reminders", words: "zikr dhikr morning evening athkar", fold: "other" },
      { name: "Suhoor reminder", words: "sahur sehri wake fasting", fold: "other" },
      { name: "Iftar alert", words: "iftaar break fast fasting", fold: "other" },
      { name: "al-Kahf reminder", words: "surah friday jummah jumma سورة", fold: "other" },
      { name: "Fasting reminders", words: "sunnah fasts monday thursday white days ashura arafah صيام", fold: "other" },
      { name: "Rasd al-Qibla", words: "sun shadow qiblah remind me each day", fold: "other" },
      { name: "Silence during prayer", words: "mute quiet ringer do not disturb mosque focus", android: true, fold: "silence" },
    ],
  },
  {
    key: "seasons",
    title: "Ramadan & Jumuʿah",
    entries: [
      { name: "Ramadan mode", words: "fasting ramadhan صيام" },
      { name: "Imsak", words: "suhoor sahur stop eating" },
      { name: "Friday card", words: "jumuah jummah jumma" },
      { name: "I pray Jumuʿah", words: "friday jummah jumma dhuhr" },
    ],
  },
  {
    key: "mosque",
    title: "Mosque",
    entries: [
      { name: "Mosque name", words: "masjid my mosque" },
      { name: "Jamāʿah times", words: "iqamah iqama jamaat congregation إقامة" },
      { name: "Mosque timetable", words: "csv import masjid schedule file" },
      { name: "Import CSV", words: "timetable file" },
      { name: "Find a mosque nearby", words: "masjid map near" },
    ],
  },
  {
    key: "appearance",
    title: "Appearance & language",
    entries: [
      { name: "Theme", words: "dark light night mode auto appearance ليلي داكن", edit: "appearance" },
      { name: "Horizon", words: "sky sea dunes mountains plain picture background combination", edit: "appearance" },
      { name: "Colours", words: "color colors palette sand sage ocean clay dusk graphite combination", edit: "appearance" },
      { name: "Today layout", words: "timetable horizon list path arrange view vertical جدول قائمة" },
      { name: "Text size", words: "font bigger larger letters reading خط" },
      { name: "Language", words: "arabic english reading العربية" },
      { name: "Today screen", words: "cards home" },
      { name: "Information on Today", words: "cards arrange order move hide show optional ترتيب إخفاء", edit: "information" },
      { name: "Prayer week summary", words: "dots marked count hide tracker", edit: "information" },
      { name: "Prayer tracker", words: "record tick mark streak history" },
      { name: "Simple mode", words: "easy calm hide less" },
      { name: "Suggestions", words: "adhkar kahf fasting reminders today اقتراحات" },
      { name: "Daily āyah or ḥadīth", words: "daily reminder verse quran hadith name of the day", edit: "information" },
      { name: "Day insights", words: "duha tahajjud sun moon daylight", edit: "information" },
      { name: "Live sky wallpaper", words: "background home screen", android: true },
      { name: "Look up", words: "moon clouds" },
      { name: "Tips", words: "hints help" },
      { name: "Pronunciation", words: "transliteration latin letters" },
      { name: "English meanings", words: "translation ترجمة" },
      { name: "Home screen widgets", words: "widget", android: true },
    ],
  },
  {
    key: "data",
    title: "Backup & about",
    entries: [
      { name: "Backup", words: "export new phone transfer" },
      { name: "Save backup", words: "export new phone transfer privacy private data خصوصية" },
      { name: "Restore", words: "import backup new phone transfer undo put go back from before a" },
      { name: "Send feedback", words: "contact problem bug report privacy خصوصية" },
      { name: "About", words: "version" },
      { name: "Reset settings", words: "default clear delete erase remove حذف مسح" },
    ],
  },
];

/** Found by the search too, though they have their own screens. */
export const OTHER_PLACES: Array<{ key: OtherPlace; title: string; entry: SettingEntry }> = [
  { key: "pause", title: "Your prayers", entry: { name: "Pause", words: "period menstruation menses haid hayd nifas postpartum stop break tracker حيض دورة نفاس" } },
  { key: "prayers", title: "Today", entry: { name: "Your prayers", words: "history record past edit statistics week log سجل" } },
  { key: "qada", title: "Worship", entry: { name: "Qaḍāʾ", words: "kaza make up missed prayers fasts owed فوائت" } },
];

/**
 * Letters as people type them: no accents, ʿ or ʾ ("jamaah" finds Jamāʿah), and in Arabic no vowel
 * signs, with the forms of alif, yāʾ and tāʾ marbūṭa alike.
 */
export const plainLetters = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}|\u0640/gu, "")
    .replace(/[ʿʾ'’‘`]/g, "")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export type SettingMatch = { page: SettingsPage | OtherPlace; title: string; entry: SettingEntry };

/** Every setting in which all the words are found; those with them in their name come first. */
export function searchSettings(query: string, translate: (text: string) => string, android: boolean): SettingMatch[] {
  const words = plainLetters(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const named: SettingMatch[] = [];
  const related: SettingMatch[] = [];
  const everything: SettingMatch[] = [
    ...SETTINGS_GROUPS.flatMap(({ key, title, entries }) => entries.map((entry) => ({ page: key, title, entry }))),
    ...OTHER_PLACES.map(({ key, title, entry }) => ({ page: key, title, entry })),
  ];
  for (const match of everything) {
    const { title, entry } = match;
    if (entry.android && !android) continue;
    const name = plainLetters(`${entry.name} ${translate(entry.name)}`);
    const all = `${name} ${plainLetters(`${entry.words ?? ""} ${title} ${translate(title)}`)}`;
    if (words.every((word) => name.includes(word))) named.push(match);
    else if (words.every((word) => all.split(" ").some((part) => part.startsWith(word)))) related.push(match);
  }
  return [...named, ...related];
}
