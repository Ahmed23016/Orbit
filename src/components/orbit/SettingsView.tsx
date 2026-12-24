import { useMemo, useState, type ReactNode } from "react";
import { ChevronRight, Play, Search } from "lucide-react";

import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { HorizonPicker } from "@/components/orbit/HorizonPicker";
import { PalettePicker } from "@/components/orbit/PalettePicker";
import { QuietHero } from "@/components/orbit/QuietHero";
import { useWide } from "@/hooks/orbit/useScene";
import { HORIZONS, horizonFor } from "@/lib/orbit/horizon";
import { paletteFor } from "@/lib/orbit/palettes";
import { LocationSettings } from "@/components/orbit/LocationSettings";
import {
  AlertCoverage,
  BackupSettings,
  ElevationSettings,
  FastingRemindersSettings,
  ExactAlarmNotice,
  FeedbackSettings,
  QiblaSunSettings,
  JumuahSettingsPanel,
  LiveCountdownSettings,
  MosqueSettings,
  ElsewhereCard,
  WidgetSettings,
  QuietHoursSettings,
  QuietSettings,
  RamadanSettingsPanel,
  TimetableSettings,
  TodayScreenSettings,
  TravelSettingsPanel,
} from "@/components/orbit/ExtraSettings";
import { Disclosure, NativeSelect, Panel, Row, SectionLabel, Segmented, Switch } from "@/components/orbit/primitives";
import { calculationMethods, getMethodDefaults } from "@/lib/orbit/constants";
import { resolveHighLatitudeRule } from "@/lib/orbit/prayer";
import { FARD_KEYS, PRAYER_LABELS, type PrayerCalculator } from "@/lib/orbit/schedule";
import { ALERT_SOUNDS, requestNotificationPermission } from "@/services/prayerNotifications";
import type { AlertSound, AppSettings, SettingsPatch } from "@/lib/orbit/settings";
import type { HijriMethodKey, LocationPreset, MethodKey, PresetKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { OpenSettingsButton } from "@/components/orbit/OpenSettingsButton";
import { t } from "@/lib/i18n";
import { supportsNativeExtras } from "@/services/nativeBridge";
import { Capacitor } from "@capacitor/core";
import { isElsewhere, isTuned, settingsHere } from "@/lib/orbit/localTuning";
import { useBackHandler } from "@/services/native";

let previewAudio: HTMLAudioElement | null = null;

/** Plays a sound preview, stopping any that is already playing. */
function playPreview(file: string | null) {
  if (!file) return;
  previewAudio?.pause();
  previewAudio = new Audio(`/sounds/${file}`);
  void previewAudio.play().catch(() => {});
}

type SettingsViewProps = {
  /** Something about the chosen place that needs an answer (another calculation method). */
  locationNotice?: ReactNode;
  look: HorizonLook;
  onSkyAtTop?: (atTop: boolean) => void;
  calc: PrayerCalculator;
  settings: AppSettings;
  location: LocationPreset;
  onUpdate: (patch: SettingsPatch) => void;
  onReset: () => void;
  /** Opens on this page (the place name on Today leads to Location). */
  initialPage?: SettingsPage | null;
  /** Goes to the mosque search. */
  onFindMosque?: () => void;
  /** The times calculated for a place, without corrections. */
  calcFor: (place: LocationPreset) => PrayerCalculator;
  onPresetChange: (key: PresetKey) => void;
  onCoordsChange: (location: LocationPreset) => void;
  onLocateMe: () => void;
  isLocating: boolean;
  locationStatusMessage: string;
  locationErrorMessage: string;
};

const methodOptions = Object.entries(calculationMethods).map(([value, method]) => ({
  value: value as MethodKey,
  label: method.label,
}));

const hijriOptions: Array<{ value: HijriMethodKey; label: string }> = [
  { value: "ummalqura", label: "Umm al-Qura" },
  { value: "local", label: "Local sighting" },
  { value: "calculated", label: "Calculated" },
];

function AngleField({
  label,
  value,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  suffix: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs text-o-faint">{label}</span>
      <div className="flex items-center rounded-xl bg-o-surface-2 pe-3">
        <input
          type="number"
          step="0.1"
          inputMode="decimal"
          value={Number.isFinite(value) ? value : 0}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-11 w-full bg-transparent px-3.5 text-sm text-o-text outline-none"
        />
        <span className="text-xs text-o-faint">{suffix}</span>
      </div>
    </label>
  );
}

export type SettingsPage = "location" | "prayer" | "alerts" | "seasons" | "mosque" | "appearance" | "data";

/** The Settings home: grouped entries, each opening its own page, plus search. */
const SETTINGS_GROUPS: Array<{
  key: SettingsPage;
  title: string;
  hint: string;
  /** Names of the settings on that page, for search (English; matched in Arabic too). */
  keywords: string[];
}> = [
  {
    key: "location",
    title: "Location & places",
    hint: "Where times are calculated, saved places, travel",
    keywords: [
      "Location",
      "Locate",
      "Search a city",
      "Saved places",
      "Enter coordinates",
      "Locate on startup",
      "Travel",
      "Traveller mode",
    ],
  },
  {
    key: "prayer",
    title: "Prayer times",
    hint: "Method, Asr, time format, fine-tuning, Hijri date",
    keywords: [
      "Calculation method",
      "Asr",
      "Time format",
      "High latitudes",
      "Fine-tune minutes",
      "Custom angles",
      "Hijri date",
      "Hijri calendar",
    ],
  },
  {
    key: "alerts",
    title: "Alerts & tracker",
    hint: "Prayer alerts, sounds, tracker, silence during prayer",
    keywords: [
      "Prayer alerts",
      "Remind me",
      "Prayer tracker",
      "Adhkār reminders",
      "Silence during prayer",
      "If a prayer isn't marked yet",
      "Allow on-time alerts",
    ],
  },
  {
    key: "seasons",
    title: "Ramadan & Jumuʿah",
    hint: "Ramadan mode, suhoor and iftar, the Friday card",
    keywords: ["Ramadan mode", "Imsak", "Suhoor reminder", "Iftar alert", "Friday card", "I pray Jumuʿah", "al-Kahf reminder", "Rasd al-Qibla"],
  },
  {
    key: "mosque",
    title: "Mosque",
    hint: "Jamāʿah times and your mosque's timetable",
    keywords: ["Mosque name", "Jamāʿah times", "Mosque timetable", "Import CSV", "Find a mosque nearby"],
  },
  {
    key: "appearance",
    title: "Appearance & language",
    hint: "Theme, text size, language, Today screen",
    keywords: ["Theme", "Horizon", "Colours", "Text size", "Language", "Today screen", "Pronunciation", "English meanings", "Home screen widgets"],
  },
  {
    key: "data",
    title: "Backup & about",
    hint: "Save or restore your data, send feedback",
    keywords: ["Backup", "Save backup", "Restore", "Send feedback", "Reset settings"],
  },
];

/** What each page is set to, in a few words. */
function summaryOf(settings: AppSettings, location: LocationPreset): Record<SettingsPage, string> {
  const onOff = (on: boolean) => (on ? t("On") : t("Off"));
  const horizon = HORIZONS.find((style) => style.key === horizonFor(settings.horizon))!;
  return {
    location: t(location.label),
    prayer: settings.timetable?.enabled
      ? t("Your mosque's timetable")
      : t(calculationMethods[settings.prayerMethod].label),
    alerts: settings.notifications.enabled ? t("Prayer alerts on") : t("Prayer alerts off"),
    seasons: t("Ramadan mode: {state}", { state: onOff(settings.ramadan.enabled) }),
    mosque: settings.jamaah.mosqueName || (settings.jamaah.enabled ? t("Jamāʿah times") : t("Not set")),
    appearance: `${t(horizon.name)}${t(", ")}${t(paletteFor(settings.palette).name)}`,
    data: t("Version {n}", { n: __APP_VERSION__ }),
  };
}

const NAV_ROW = "w-full text-start outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70";

/** The list of pages, with search: the Settings home on a phone, the side of the screen on a PC. */
function SettingsNav({
  page,
  onOpen,
  settings,
  location,
}: {
  /** The open page, marked in the list on a wide screen. */
  page: SettingsPage | null;
  onOpen: (page: SettingsPage) => void;
  settings: AppSettings;
  location: LocationPreset;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = q
    ? SETTINGS_GROUPS.flatMap((group) =>
        group.keywords
          .filter((keyword) => keyword !== "Home screen widgets" || supportsNativeExtras())
          .filter((keyword) => keyword.toLowerCase().includes(q) || t(keyword).toLowerCase().includes(q))
          .map((keyword) => ({ group, keyword })),
      )
    : [];
  const summary = summaryOf(settingsHere(settings, location), location);

  return (
    <nav aria-label={t("Settings")}>
      <label className="flex h-12 items-center gap-2.5 rounded-xl bg-o-surface-2 px-3.5 focus-within:ring-2 focus-within:ring-o-accent">
        <Search className="h-4 w-4 shrink-0 text-o-muted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("Search settings")}
          aria-label={t("Search settings")}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-o-muted"
        />
      </label>

      {q && matches.length === 0 ? (
        <p className="py-4 text-[0.9375rem] text-o-muted">{t("No settings match.")}</p>
      ) : null}
      <ul className="mt-2 lg:mt-4">
        {q
          ? matches.map(({ group, keyword }) => (
              <li key={`${group.key}-${keyword}`} className="border-b border-o-line lg:border-0">
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    onOpen(group.key);
                  }}
                  className={cn(NAV_ROW, "min-h-14 py-2.5")}
                >
                  <span className="block text-base font-medium">{t(keyword)}</span>
                  <span className="block text-[0.875rem] text-o-muted">{t(group.title)}</span>
                </button>
              </li>
            ))
          : SETTINGS_GROUPS.map(({ key, title }) => (
              <li key={key} className="border-b border-o-line lg:border-0">
                <button
                  type="button"
                  aria-current={page === key ? "page" : undefined}
                  onClick={() => onOpen(key)}
                  className={cn(NAV_ROW, "flex min-h-[4.25rem] items-center justify-between gap-4 py-3 lg:min-h-0")}
                >
                  <span className="min-w-0">
                    <span className={cn("block text-[1.0625rem] font-medium", page === key && "text-o-accent")}>
                      {t(title)}
                    </span>
                    <span className="mt-0.5 block truncate text-[0.9375rem] text-o-muted">{summary[key]}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-o-muted lg:hidden rtl:rotate-180" />
                </button>
              </li>
            ))}
      </ul>
    </nav>
  );
}

const DENIED = "Permission was denied. Allow notifications for Orbit in your settings.";

export function SettingsView({
  locationNotice,
  look,
  onSkyAtTop,
  calc,
  settings,
  location,
  onUpdate,
  onReset,
  onPresetChange,
  onCoordsChange,
  onLocateMe,
  isLocating,
  locationStatusMessage,
  locationErrorMessage,
  initialPage = null,
  onFindMosque,
  calcFor,
}: SettingsViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const wide = useWide();
  const [picked, setPageState] = useState<SettingsPage | null>(initialPage);
  // A wide screen always shows a page beside the list; a phone starts with the list.
  const page = picked ?? (wide ? "location" : null);
  const setPage = (next: SettingsPage | null) => {
    setPageState(next);
    window.scrollTo({ top: 0 });
  };
  useBackHandler(picked && !wide ? () => setPage(null) : null);
  const [notificationError, setNotificationError] = useState("");
  const notifications = settings.notifications;
  const jamaah = settingsHere(settings, location).jamaah;
  // Quiet hours count for every reminder, so they are offered as soon as one is on.
  const hasReminders =
    notifications.enabled ||
    settings.adhkarReminders.enabled ||
    settings.fastingReminders ||
    settings.qiblaSunReminder ||
    settings.jumuah.kahfReminder ||
    settings.zakatHawl !== null ||
    settings.quietHours.enabled;

  const toggleNotifications = async (enabled: boolean) => {
    setNotificationError("");

    if (!enabled) {
      onUpdate({ notifications: { enabled: false } });
      return;
    }

    const permission = await requestNotificationPermission();
    if (permission === "granted") {
      onUpdate({ notifications: { enabled: true } });
    } else if (permission === "unsupported") {
      setNotificationError("Notifications aren't supported here.");
    } else {
      setNotificationError(DENIED);
    }
  };
  const adjustments = settings.prayerAdjustments;
  const methodDefaults = useMemo(() => getMethodDefaults(settings.prayerMethod), [settings.prayerMethod]);

  const toggleCustomAngles = (enabled: boolean) => {
    if (!enabled) {
      onUpdate({ prayerAdjustments: { enabled: false } });
      return;
    }

    onUpdate({
      prayerAdjustments: {
        enabled: true,
        fajrAngle: methodDefaults.fajrAngle,
        ishaAngle: methodDefaults.ishaAngle,
        ishaInterval: methodDefaults.ishaInterval,
        maghribAngle: methodDefaults.maghribAngle ?? 0,
        useIshaInterval: methodDefaults.ishaInterval > 0,
        useMaghribAngle: methodDefaults.maghribAngle !== null,
      },
    });
  };

  return (
    <div className="orbit-fade">
      <QuietHero
        look={look}
        onSkyAtTop={onSkyAtTop}
        setting={{
          calc,
          timeZone: location.timeZone,
          latitude: location.latitude,
          longitude: location.longitude,
          locationLabel: location.label,
          hijriMethod: settings.hijriMethod,
          hijriAdjustment: settings.hijriAdjustment,
        }}
        title={page ? t(SETTINGS_GROUPS.find((group) => group.key === page)!.title) : t("Settings")}
        back={page ? { label: t("Settings"), onClick: () => setPage(null) } : undefined}
      />
      <div className="orbit-page grid grid-cols-1 items-start gap-8 pt-2 lg:grid-cols-[20rem_minmax(0,48rem)] lg:gap-24 lg:pt-4">
        {page === null || wide ? (
          <SettingsNav page={page} onOpen={setPage} settings={settings} location={location} />
        ) : null}
        {page ? (
          <div className="orbit-flat grid grid-cols-1 gap-9">
            {page === "location" ? (
              <>
                {locationNotice}
                <LocationSettings
                  settings={settings}
                  location={location}
                  onUpdate={onUpdate}
                  onPresetChange={onPresetChange}
                  onCoordsChange={onCoordsChange}
                  onLocateMe={onLocateMe}
                  isLocating={isLocating}
                  locationStatusMessage={locationStatusMessage}
                  locationErrorMessage={locationErrorMessage}
                />

                <TravelSettingsPanel settings={settings} onUpdate={onUpdate} current={location} />
              </>
            ) : null}

            {page === "prayer" ? (
              <>
                <div>
                  <Panel className="divide-y divide-o-line">
                    <Row label={t("Method")}>
                      <NativeSelect
                        label={t("Calculation method")}
                        value={settings.prayerMethod}
                        onChange={(prayerMethod) => onUpdate({ prayerMethod })}
                        options={methodOptions}
                      />
                    </Row>
                    <Row
                      label={t("Asr")}
                      hint={settings.madhab === "hanafi" ? t("Hanafi (later Asr)") : t("Shafi, Maliki, Hanbali")}
                    >
                      <Segmented
                        value={settings.madhab}
                        onChange={(madhab) => onUpdate({ madhab })}
                        options={[
                          { value: "shafi", label: t("Standard") },
                          { value: "hanafi", label: t("Hanafi") },
                        ]}
                        className="w-44"
                      />
                    </Row>
                    <Row label={t("Time format")}>
                      <Segmented
                        value={settings.timeFormat}
                        onChange={(timeFormat) => onUpdate({ timeFormat })}
                        options={[
                          { value: "24h", label: "24h" },
                          { value: "12h", label: "12h" },
                        ]}
                        className="w-44"
                      />
                    </Row>

                    <Row
                      label={t("High latitudes")}
                      hint={
                        Math.abs(location.latitude) >= 48
                          ? t("Matters here ({lat}°): in summer the twilight lasts all night.", {
                              lat: Math.abs(location.latitude).toFixed(0),
                            })
                          : t("Only affects places above about 48° latitude.")
                      }
                    >
                      <NativeSelect
                        label={t("High-latitude rule")}
                        value={settings.highLatitude}
                        onChange={(highLatitude) => onUpdate({ highLatitude })}
                        options={[
                          {
                            value: "auto",
                            label: `${t("Auto")} · ${
                              resolveHighLatitudeRule("auto", location.latitude, location.longitude) ===
                              "seventhofthenight"
                                ? t("1/7 of night")
                                : t("middle of night")
                            }`,
                          },
                          { value: "seventhofthenight", label: t("One-seventh of the night") },
                          { value: "middleofthenight", label: t("Middle of the night") },
                          { value: "twilightangle", label: t("Twilight angle") },
                        ]}
                      />
                    </Row>

                    <Disclosure
                      title={
                        <span className="flex items-center gap-2">
                          {t("Fine-tune minutes")}
                          {isTuned(settings, "timeOffsets") && !isElsewhere(settings, "timeOffsets", location) ? (
                            <span className="rounded-full bg-o-accent-soft px-2 py-0.5 text-[0.6875rem] font-semibold text-o-accent">
                              {t("On")}
                            </span>
                          ) : null}
                        </span>
                      }
                    >
                      {isElsewhere(settings, "timeOffsets", location) ? (
                        <div className="-mx-4">
                          <ElsewhereCard of="timeOffsets" settings={settings} location={location} onUpdate={onUpdate} />
                        </div>
                      ) : (
                      <>
                      <p className="pb-3 text-xs text-o-muted">
                        {t(
                          "Shift any time to match your mosque's printed timetable. Applies everywhere: the list, notifications, widgets and silencing.",
                        )}
                      </p>
                      <div className="grid gap-1.5">
                        {(["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const).map((key) => {
                          const value = settings.timeOffsets[key];
                          const set = (next: number) =>
                            onUpdate({ timeOffsets: { [key]: Math.max(-30, Math.min(30, next)) } });
                          return (
                            <div
                              key={key}
                              className="flex items-center justify-between gap-3 rounded-xl bg-o-surface-2 py-1 pe-1 ps-3.5"
                            >
                              <span className="text-sm">{t(PRAYER_LABELS[key])}</span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  aria-label={t("{prayer} one minute earlier", { prayer: t(PRAYER_LABELS[key]) })}
                                  onClick={() => set(value - 1)}
                                  className="h-8 w-8 rounded-lg text-lg text-o-text transition hover:bg-o-surface active:scale-90"
                                >
                                  −
                                </button>
                                <span
                                  className={cn(
                                    "w-14 text-center text-sm font-semibold tabular-nums",
                                    value === 0 ? "text-o-faint" : "text-o-accent",
                                  )}
                                >
                                  {value === 0 ? t("0 min") : `${value > 0 ? "+" : "−"}${Math.abs(value)} min`}
                                </span>
                                <button
                                  type="button"
                                  aria-label={t("{prayer} one minute later", { prayer: t(PRAYER_LABELS[key]) })}
                                  onClick={() => set(value + 1)}
                                  className="h-8 w-8 rounded-lg text-lg text-o-text transition hover:bg-o-surface active:scale-90"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {Object.values(settings.timeOffsets).some((value) => value !== 0) ? (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate({ timeOffsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 } })
                          }
                          className="mt-3 text-xs font-medium text-o-muted underline-offset-2 hover:underline"
                        >
                          {t("Reset all to 0")}
                        </button>
                      ) : null}
                      </>
                      )}
                    </Disclosure>

                    <Disclosure title={t("Custom angles")}>
                      <div className="grid gap-3">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[0.9375rem] text-o-muted">{t("Override the method's angles")}</span>
                          <Switch
                            label={t("Custom angles")}
                            checked={adjustments.enabled}
                            onChange={toggleCustomAngles}
                          />
                        </div>

                        {adjustments.enabled ? (
                          <>
                            <div className="grid grid-cols-2 gap-2">
                              <AngleField
                                label={t("Fajr angle")}
                                value={adjustments.fajrAngle}
                                suffix="°"
                                onChange={(fajrAngle) => onUpdate({ prayerAdjustments: { fajrAngle } })}
                              />
                              {adjustments.useIshaInterval ? (
                                <AngleField
                                  label={t("Isha after Maghrib")}
                                  value={adjustments.ishaInterval}
                                  suffix="min"
                                  onChange={(value) =>
                                    onUpdate({ prayerAdjustments: { ishaInterval: Math.max(0, value) } })
                                  }
                                />
                              ) : (
                                <AngleField
                                  label={t("Isha angle")}
                                  value={adjustments.ishaAngle}
                                  suffix="°"
                                  onChange={(ishaAngle) => onUpdate({ prayerAdjustments: { ishaAngle } })}
                                />
                              )}
                              {adjustments.useMaghribAngle ? (
                                <AngleField
                                  label={t("Maghrib angle")}
                                  value={adjustments.maghribAngle}
                                  suffix="°"
                                  onChange={(maghribAngle) => onUpdate({ prayerAdjustments: { maghribAngle } })}
                                />
                              ) : null}
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-[0.9375rem] text-o-muted">
                                {t("Isha as minutes after Maghrib")}
                              </span>
                              <Switch
                                label={t("Isha as minutes after Maghrib")}
                                checked={adjustments.useIshaInterval}
                                onChange={(useIshaInterval) =>
                                  onUpdate({
                                    prayerAdjustments: {
                                      useIshaInterval,
                                      ishaInterval: useIshaInterval
                                        ? adjustments.ishaInterval || methodDefaults.ishaInterval || 90
                                        : adjustments.ishaInterval,
                                    },
                                  })
                                }
                              />
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-[0.9375rem] text-o-muted">{t("Maghrib by angle, not sunset")}</span>
                              <Switch
                                label={t("Maghrib by angle")}
                                checked={adjustments.useMaghribAngle}
                                onChange={(useMaghribAngle) =>
                                  onUpdate({
                                    prayerAdjustments: {
                                      useMaghribAngle,
                                      maghribAngle: useMaghribAngle
                                        ? adjustments.maghribAngle || methodDefaults.maghribAngle || 4
                                        : adjustments.maghribAngle,
                                    },
                                  })
                                }
                              />
                            </div>
                          </>
                        ) : null}
                      </div>
                    </Disclosure>
                  </Panel>
                </div>

                <ElevationSettings settings={settings} onUpdate={onUpdate} location={location} />
                <div>
                  <SectionLabel>{t("Hijri date")}</SectionLabel>
                  <Panel className="divide-y divide-o-line">
                    <Row
                      label={t("Calendar")}
                      hint={settings.hijriMethod === "local" ? t("Date changes at Maghrib.") : undefined}
                    >
                      <NativeSelect
                        label={t("Hijri calendar")}
                        value={settings.hijriMethod}
                        onChange={(hijriMethod) => onUpdate({ hijriMethod })}
                        options={hijriOptions}
                      />
                    </Row>
                    <Row label={t("Adjustment")} hint={t("Shift if your community's date differs.")}>
                      <div className="flex items-center gap-1 rounded-xl bg-o-surface-2 p-1">
                        <button
                          type="button"
                          aria-label={t("One day earlier")}
                          onClick={() => onUpdate({ hijriAdjustment: Math.max(-2, settings.hijriAdjustment - 1) })}
                          className="h-8 w-8 rounded-lg text-lg text-o-text transition hover:bg-o-surface"
                        >
                          −
                        </button>
                        <span className="w-8 text-center text-sm font-medium tabular-nums">
                          {settings.hijriAdjustment > 0 ? `+${settings.hijriAdjustment}` : settings.hijriAdjustment}
                        </span>
                        <button
                          type="button"
                          aria-label={t("One day later")}
                          onClick={() => onUpdate({ hijriAdjustment: Math.min(2, settings.hijriAdjustment + 1) })}
                          className="h-8 w-8 rounded-lg text-lg text-o-text transition hover:bg-o-surface"
                        >
                          +
                        </button>
                      </div>
                    </Row>
                  </Panel>
                </div>
              </>
            ) : null}

            {page === "alerts" ? (
              <>
                <AlertCoverage enabled={notifications.enabled} />
                <div>
                  <SectionLabel>{t("Reminders & tracker")}</SectionLabel>
                  <Panel className="divide-y divide-o-line">
                    <Row
                      label={t("Prayer alerts")}
                      hint={
                        notificationError ? (
                          <>
                            <span className="block text-o-danger">{t(notificationError)}</span>
                            {notificationError === DENIED ? (
                              <OpenSettingsButton screen="notifications" className="mt-2" />
                            ) : null}
                          </>
                        ) : (
                          Capacitor.isNativePlatform()
                            ? t("Scheduled weeks ahead, even when the app is closed.")
                            : t("At each prayer, while Orbit is open.")
                        )
                      }
                    >
                      <Switch
                        label={t("Prayer alerts")}
                        checked={notifications.enabled}
                        onChange={(enabled) => void toggleNotifications(enabled)}
                      />
                    </Row>

                    {notifications.enabled ? (
                      <div className="grid gap-4 px-4 py-4">
                        <div className="grid grid-cols-5 gap-1.5">
                          {FARD_KEYS.map((key) => (
                            <button
                              key={key}
                              type="button"
                              aria-pressed={notifications[key]}
                              onClick={() => onUpdate({ notifications: { [key]: !notifications[key] } })}
                              className={cn(
                                "h-9 rounded-xl text-[0.8125rem] font-medium transition",
                                notifications[key]
                                  ? "bg-o-accent-soft text-o-accent ring-1 ring-o-accent/40 ring-inset"
                                  : "bg-o-surface-2 text-o-faint line-through",
                              )}
                            >
                              {t(PRAYER_LABELS[key])}
                            </button>
                          ))}
                        </div>
                        <div className="grid gap-2">
                          <span className="text-[0.875rem] text-o-muted">{t("Remind me")}</span>
                          <Segmented
                            value={String(notifications.minutesBefore)}
                            onChange={(value) => onUpdate({ notifications: { minutesBefore: Number(value) } })}
                            options={[
                              { value: "0", label: t("At adhan") },
                              { value: "10", label: t("10 min") },
                              { value: "15", label: t("15 min") },
                              { value: "30", label: t("30 min") },
                            ]}
                          />
                        </div>
                        <Disclosure title={t("A different time for some prayers")}>
                          <div className="grid gap-2 pt-1">
                            {FARD_KEYS.filter((key) => notifications[key]).map((key) => (
                              <div key={key} className="flex items-center justify-between gap-3">
                                <span className="text-sm">{t(PRAYER_LABELS[key])}</span>
                                <NativeSelect
                                  label={t(PRAYER_LABELS[key])}
                                  className="w-40 max-w-none"
                                  value={
                                    notifications.perPrayer[key] === null
                                      ? "same"
                                      : String(notifications.perPrayer[key])
                                  }
                                  onChange={(value) =>
                                    onUpdate({
                                      notifications: {
                                        perPrayer: {
                                          ...notifications.perPrayer,
                                          [key]: value === "same" ? null : Number(value),
                                        },
                                      },
                                    })
                                  }
                                  options={[
                                    { value: "same", label: t("Same as above") },
                                    { value: "0", label: t("At adhan") },
                                    ...[5, 10, 15, 20, 30, 45, 60].map((minutes) => ({
                                      value: String(minutes),
                                      label: t("{n} min before", { n: minutes }),
                                    })),
                                  ]}
                                />
                              </div>
                            ))}
                          </div>
                        </Disclosure>
                        {jamaah.enabled ? (
                          <div className="grid gap-2">
                            <span className="text-xs text-o-faint">
                              {t("Before the jamāʿah at {mosque}", {
                                mosque: jamaah.mosqueName || t("your mosque"),
                              })}
                            </span>
                            <Segmented
                              value={String(notifications.jamaahMinutes)}
                              onChange={(value) => onUpdate({ notifications: { jamaahMinutes: Number(value) } })}
                              options={[
                                { value: "0", label: t("Off") },
                                { value: "10", label: t("10 min") },
                                { value: "15", label: t("15 min") },
                                { value: "20", label: t("20 min") },
                                { value: "30", label: t("30 min") },
                              ]}
                            />
                            <span className="text-[0.8125rem] leading-relaxed text-o-muted">
                              {t("An extra alert so you can leave in time for the congregation.")}
                            </span>
                          </div>
                        ) : null}
                        {settings.showTracker ? (
                          <div className="grid gap-2">
                            <span className="text-[0.875rem] text-o-muted">{t("If a prayer isn't marked yet")}</span>
                            <Segmented
                              value={String(notifications.lastCall)}
                              onChange={(value) => onUpdate({ notifications: { lastCall: Number(value) } })}
                              options={[
                                { value: "0", label: t("Off") },
                                { value: "15", label: t("15 min") },
                                { value: "30", label: t("30 min") },
                                { value: "45", label: t("45 min") },
                              ]}
                            />
                            <span className="text-[0.8125rem] leading-relaxed text-o-muted">
                              {t("One reminder this long before its time ends. For Isha, before the middle of the night.")}
                            </span>
                          </div>
                        ) : null}
                        {(
                          [
                            ["sound", "Sound"],
                            ["fajrSound", "Fajr sound"],
                          ] as const
                        ).map(([field, label]) => (
                          <div key={field} className="flex items-center justify-between gap-3">
                            <span className="text-sm">{t(label)}</span>
                            <div className="flex items-center gap-2">
                              <NativeSelect
                                label={t(label)}
                                className="w-36 max-w-none"
                                value={notifications[field]}
                                onChange={(value) => onUpdate({ notifications: { [field]: value } })}
                                options={(Object.keys(ALERT_SOUNDS) as AlertSound[]).map((key) => ({
                                  value: key,
                                  label: t(ALERT_SOUNDS[key].label),
                                }))}
                              />
                              <button
                                type="button"
                                aria-label={t("Play {sound}", { sound: t(ALERT_SOUNDS[notifications[field]].label) })}
                                disabled={!ALERT_SOUNDS[notifications[field]].file}
                                onClick={() => playPreview(ALERT_SOUNDS[notifications[field]].file)}
                                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-o-accent-soft text-o-accent transition active:scale-90 disabled:opacity-30"
                              >
                                <Play className="h-4 w-4" fill="currentColor" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <ExactAlarmNotice
                      needed={
                        notifications.enabled ||
                        settings.autoSilent.enabled ||
                        (settings.ramadan.enabled && (settings.ramadan.suhoorReminder || settings.ramadan.iftarAlert))
                      }
                    />

                    <Row label={t("Prayer tracker")} hint={t("Tick off prayers and see your week.")}>
                      <Switch
                        label={t("Prayer tracker")}
                        checked={settings.showTracker}
                        onChange={(showTracker) => onUpdate({ showTracker })}
                      />
                    </Row>
                  </Panel>
                </div>

                {hasReminders ? <QuietHoursSettings settings={settings} onUpdate={onUpdate} /> : null}
                <LiveCountdownSettings settings={settings} onUpdate={onUpdate} />
                <QuietSettings settings={settings} onUpdate={onUpdate} />
              </>
            ) : null}

            {page === "seasons" ? (
              <>
                <RamadanSettingsPanel settings={settings} onUpdate={onUpdate} />

                <JumuahSettingsPanel settings={settings} onUpdate={onUpdate} />

                <FastingRemindersSettings settings={settings} onUpdate={onUpdate} />

                <QiblaSunSettings settings={settings} onUpdate={onUpdate} />
              </>
            ) : null}

            {page === "mosque" ? (
              <>
                <MosqueSettings settings={settings} location={location} onUpdate={onUpdate} onFindMosque={onFindMosque} />

                <TimetableSettings settings={settings} location={location} calcFor={calcFor} onUpdate={onUpdate} />
              </>
            ) : null}

            {page === "appearance" ? (
              <>
                <div>
                  <Panel className="divide-y divide-o-line">
                    <Row label={t("Theme")}>
                      <Segmented
                        value={settings.theme}
                        onChange={(theme) => onUpdate({ theme })}
                        options={[
                          { value: "system", label: t("Auto") },
                          { value: "light", label: t("Light") },
                          { value: "dark", label: t("Dark") },
                        ]}
                        className="w-56"
                      />
                    </Row>
                    <HorizonPicker
                      value={horizonFor(settings.horizon)}
                      palette={settings.palette}
                      dark={look.dark}
                      onChange={(horizon) => onUpdate({ horizon })}
                    />
                    <PalettePicker dark={look.dark} value={settings.palette} onChange={(palette) => onUpdate({ palette })} />
                    <Row label={t("Text size")}>
                      <Segmented
                        value={settings.textSize}
                        onChange={(textSize) => onUpdate({ textSize })}
                        options={[
                          { value: "standard", label: "A" },
                          { value: "large", label: "A+" },
                          { value: "larger", label: "A++" },
                        ]}
                        className="w-56"
                      />
                    </Row>
                    <Row label={t("Language")}>
                      <Segmented
                        value={settings.language}
                        onChange={(language) => onUpdate({ language })}
                        options={[
                          { value: "en", label: "English" },
                          { value: "ar", label: "العربية" },
                        ]}
                        className="w-56"
                      />
                    </Row>
                  </Panel>
                </div>

                <TodayScreenSettings settings={settings} onUpdate={onUpdate} location={location} />
                <WidgetSettings />
              </>
            ) : null}

            {page === "data" ? (
              <>
                <BackupSettings />

                <FeedbackSettings settings={settings} timeZone={location.timeZone} />

                <button
                  type="button"
                  onClick={() => {
                    if (confirmReset) {
                      onReset();
                      setConfirmReset(false);
                    } else {
                      setConfirmReset(true);
                    }
                  }}
                  onBlur={() => setConfirmReset(false)}
                  className={cn(
                    "min-h-12 justify-self-start rounded-xl border border-o-line px-5 text-[0.9375rem] font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent",
                    confirmReset ? "text-o-danger" : "text-o-muted",
                  )}
                >
                  {confirmReset ? t("Tap again to reset the settings. Your prayers and other records stay.") : t("Reset settings")}
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
