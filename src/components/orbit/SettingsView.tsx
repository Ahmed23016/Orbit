import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { ChevronRight, Search } from "lucide-react";

import { AlertsPage } from "@/components/orbit/AlertsPage";
import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { LayoutPicker } from "@/components/orbit/LayoutPicker";
import { changeLook } from "@/components/orbit/changeLook";
import { QuietHero } from "@/components/orbit/QuietHero";
import { useWide } from "@/hooks/orbit/useScene";
import { useKept, useScreen } from "@/hooks/orbit/useScreen";
import { appearanceNames, appearanceOf } from "@/lib/orbit/appearance";
import type { SaveConfirmed } from "@/lib/orbit/confirmedSave";
import { LocationSettings } from "@/components/orbit/LocationSettings";
import {
  BackupSettings,
  ElevationSettings,
  FeedbackSettings,
  JumuahSettingsPanel,
  MosqueSettings,
  ElsewhereCard,
  WidgetSettings,
  RamadanSettingsPanel,
  TimetableSettings,
  TodayScreenSettings,
  TravelSettingsPanel,
} from "@/components/orbit/ExtraSettings";
import { Disclosure, LinkRow, NativeSelect, Panel, Row, SectionLabel, Segmented, Switch } from "@/components/orbit/primitives";
import { calculationMethods, getMethodDefaults } from "@/lib/orbit/constants";
import { resolveHighLatitudeRule } from "@/lib/orbit/prayer";
import type { PlannedAlert } from "@/lib/orbit/alertPlan";
import { PRAYER_LABELS, type PrayerCalculator } from "@/lib/orbit/schedule";
import { DEFAULT_SETTINGS, layoutFor, type AppSettings, type SettingsPatch, type TodayLayout } from "@/lib/orbit/settings";
import type { HijriMethodKey, LocationPreset, MethodKey, PresetKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { supportsNativeExtras } from "@/services/nativeBridge";
import { searchSettings, SETTINGS_GROUPS, type AlertFold, type OtherPlace, type SettingsEditor, type SettingsPage } from "@/lib/orbit/settingsSearch";
import { isElsewhere, isTuned, settingsHere } from "@/lib/orbit/localTuning";
import { useBackHandler } from "@/services/native";

const InformationEditor = lazy(() => import("@/components/orbit/InformationEditor").then((m) => ({ default: m.InformationEditor })));
const AppearanceEditor = lazy(() => import("@/components/orbit/AppearanceEditor").then((m) => ({ default: m.AppearanceEditor })));

type SettingsViewProps = {
  /** Something about the chosen place that needs an answer (another calculation method). */
  locationNotice?: ReactNode;
  look: HorizonLook;
  onSkyAtTop?: (atTop: boolean) => void;
  calc: PrayerCalculator;
  settings: AppSettings;
  location: LocationPreset;
  onUpdate: (patch: SettingsPatch) => void;
  /** For what is only changed once it is written. */
  onSave: SaveConfirmed;
  onReset: () => void;
  /** The page that is open, with the row or the editor that was looked for; without one the list. */
  initialPage?: SettingsPage | null;
  fold?: AlertFold | null;
  edit?: SettingsEditor | null;
  onOpenPage?: (page: SettingsPage, fold?: AlertFold | null, edit?: SettingsEditor | null) => void;
  /** To what opened this page, and what that is called. */
  onBack?: () => void;
  backLabel?: string;
  /** Goes to the mosque search. */
  onFindMosque?: () => void;
  /** Goes to a screen outside Settings that was found with the search. */
  onLeaveFor: (place: OtherPlace) => void;
  /** Notifications were just allowed, so the alerts have to be planned. */
  onAlertsAllowed: () => void;
  /** The prayer alert that comes first. */
  nextAlert: () => PlannedAlert | null;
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

/** What each page is set to, in a few words. */
function summaryOf(settings: AppSettings, location: LocationPreset): Record<SettingsPage, string> {
  const onOff = (on: boolean) => (on ? t("On") : t("Off"));
  const [, palette, horizon] = appearanceNames(appearanceOf(settings));
  return {
    location: t(location.label),
    prayer: settings.timetable?.enabled
      ? t("Your mosque's timetable")
      : t(calculationMethods[settings.prayerMethod].label),
    alerts: settings.notifications.enabled ? t("Prayer alerts on") : t("Prayer alerts off"),
    seasons: t("Ramadan mode: {state}", { state: onOff(settings.ramadan.enabled) }),
    mosque: settings.jamaah.mosqueName || (settings.jamaah.enabled ? t("Jamāʿah times") : t("Not set")),
    appearance: `${t(horizon)}${t(", ")}${t(palette)}`,
    data: t("Version {n}", { n: __APP_VERSION__ }),
  };
}

const NAV_ROW = "w-full text-start outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70";

/** The list of pages, with search: the Settings home on a phone, the side of the screen on a PC. */
function SettingsNav({
  page,
  onOpen,
  onLeaveFor,
  settings,
  location,
}: {
  /** The open page, marked in the list on a wide screen. */
  page: SettingsPage | null;
  onOpen: (page: SettingsPage, fold?: AlertFold | null, edit?: SettingsEditor) => void;
  onLeaveFor: (place: OtherPlace) => void;
  settings: AppSettings;
  location: LocationPreset;
}) {
  const wide = useWide();
  const [query, setQuery] = useKept("query", "", true);
  useBackHandler(query ? () => setQuery("") : null);
  const q = query.trim();
  const matches = searchSettings(q, t, supportsNativeExtras());
  const alertsOn = settings.notifications.enabled;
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
          ? matches.map(({ page: found, title, entry }) => (
              <li key={`${found}-${entry.name}`} className="border-b border-o-line lg:border-0">
                <button
                  type="button"
                  onClick={() => {
                    // On a phone the results are a page to come back to; on a wide screen the list is needed again.
                    if (wide) setQuery("");
                    if (found !== "pause" && found !== "prayers" && found !== "qada") onOpen(found, entry.fold, entry.edit);
                    // Without the tracker there is nothing to see there, but it can be switched on.
                    else if (found !== "qada" && !settings.showTracker) onOpen("appearance");
                    else onLeaveFor(found);
                  }}
                  className={cn(NAV_ROW, "min-h-14 py-2.5")}
                >
                  <span className="block text-base font-medium">{t(entry.name)}</span>
                  <span className="block text-[0.875rem] text-o-muted">
                    {t(title)}
                    {entry.needsAlerts && !alertsOn ? `${t(", ")}${t("after turning on alerts")}` : null}
                  </span>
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
                  <ChevronRight className="h-4 w-4 shrink-0 text-o-muted lg:hidden" />
                </button>
              </li>
            ))}
      </ul>
    </nav>
  );
}

export function SettingsView({
  locationNotice,
  look,
  onSkyAtTop,
  calc,
  settings,
  location,
  onUpdate,
  onSave,
  onReset,
  onPresetChange,
  onCoordsChange,
  onLocateMe,
  isLocating,
  locationStatusMessage,
  locationErrorMessage,
  initialPage: picked = null,
  fold: alertFold = null,
  edit = null,
  onOpenPage,
  onBack,
  backLabel,
  onFindMosque,
  onLeaveFor,
  onAlertsAllowed,
  nextAlert,
  calcFor,
}: SettingsViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const wide = useWide();
  // A wide screen always shows a page beside the list; a phone starts with the list.
  const page = picked ?? (wide ? "location" : null);
  const visit = useScreen()?.id;
  /** An editor lies over the page it was opened on. Until it is closed, the search can have opened it. */
  const [edited, setEdited] = useState<{ visit?: number; editor: SettingsEditor | null } | null>(null);
  const editing = edited && edited.visit === visit ? edited.editor : edit;
  const setEditing = (editor: SettingsEditor | null) => setEdited({ visit, editor });
  const closeEditor = () => {
    const row = `edit-${editing}`;
    setEditing(null);
    // Also when the search opened it, whose result is gone by now.
    window.setTimeout(() => document.getElementById(row)?.focus());
  };
  useBackHandler(editing ? closeEditor : null);
  const layout = layoutFor(settings.todayLayout);
  const changeLayout = (todayLayout: TodayLayout) =>
    void changeLook(onSave, { todayLayout }, settings.simpleMode ? t("Saved for when Simple mode is off") : t("Today layout changed"));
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
    <>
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
        back={page && onBack ? { label: backLabel ?? t("Settings"), onClick: onBack } : undefined}
      />
      <div className="orbit-page grid grid-cols-1 items-start gap-8 pt-2 lg:grid-cols-[20rem_minmax(0,48rem)] lg:gap-24 lg:pt-4">
        {page === null || wide ? (
          <SettingsNav page={page} onOpen={(next, fold, edit) => onOpenPage?.(next, fold, edit)} onLeaveFor={onLeaveFor} settings={settings} location={location} />
        ) : null}
        {page ? (
          <div key={visit} className="orbit-flat grid grid-cols-1 gap-9">
            {page === "location" ? (
              <>
                <LocationSettings
                  notice={locationNotice}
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
                    {calculationMethods[settings.prayerMethod].note && !adjustments.enabled ? (
                      <p className="px-4 py-3 text-[0.9375rem] leading-relaxed text-o-muted">
                        {t(calculationMethods[settings.prayerMethod].note!)}
                      </p>
                    ) : null}
                    <Row
                      label={t("Asr")}
                      hint={
                        // Both take their room, so choosing one doesn't move the buttons.
                        <span className="grid *:[grid-area:1/1]">
                          <span className={cn(settings.madhab === "hanafi" && "invisible")}>{t("Shafi, Maliki, Hanbali")}</span>
                          <span className={cn(settings.madhab !== "hanafi" && "invisible")}>{t("Hanafi (later Asr)")}</span>
                        </span>
                      }
                    >
                      <Segmented
                        value={settings.madhab}
                        onChange={(madhab) => onUpdate({ madhab })}
                        options={[
                          { value: "shafi", label: t("Standard") },
                          { value: "hanafi", label: t("Hanafi") },
                        ]}
                        className="w-44 shrink-0"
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
                      keep="minutes"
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
                                  className="orbit-touch h-8 w-8 rounded-lg text-lg text-o-text transition hover:bg-o-surface active:scale-90"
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
                                  className="orbit-touch h-8 w-8 rounded-lg text-lg text-o-text transition hover:bg-o-surface active:scale-90"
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
                          className="orbit-touch mt-3 text-xs font-medium text-o-muted underline-offset-2 hover:underline"
                        >
                          {t("Reset all to 0")}
                        </button>
                      ) : null}
                      </>
                      )}
                    </Disclosure>

                    <Disclosure title={t("Custom angles")} keep="angles">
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
                          className="orbit-touch h-8 w-8 rounded-lg text-lg text-o-text transition hover:bg-o-surface"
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
                          className="orbit-touch h-8 w-8 rounded-lg text-lg text-o-text transition hover:bg-o-surface"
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
              <AlertsPage key={alertFold} settings={settings} location={location} onUpdate={onUpdate} onAllowed={onAlertsAllowed} nextAlert={nextAlert} initialFold={alertFold} />
            ) : null}

            {page === "seasons" ? (
              <>
                <RamadanSettingsPanel settings={settings} onUpdate={onUpdate} />

                <JumuahSettingsPanel settings={settings} onUpdate={onUpdate} />

                <LinkRow title={t("Suhoor, iftar, al-Kahf and fasting reminders")} onClick={() => onOpenPage?.("alerts", "other")} />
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
                  <Panel>
                    <button
                      id="edit-appearance"
                      type="button"
                      onClick={() => setEditing("appearance")}
                      className={cn(NAV_ROW, "flex min-h-[4.25rem] items-center justify-between gap-4 py-3")}
                    >
                      <span className="min-w-0">
                        <span className="block text-base">{t("Theme, colours and horizon")}</span>
                        <span className="mt-0.5 block text-[0.9375rem] leading-snug text-o-muted">
                          {appearanceNames(appearanceOf(settings)).map((name) => t(name)).join(t(", "))}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-o-muted" />
                    </button>
                  </Panel>
                </div>

                <div>
                  <SectionLabel>{t("Today layout")}</SectionLabel>
                  <Panel>
                    {settings.simpleMode ? (
                      <p className="px-4 pt-2 text-[0.9375rem] leading-relaxed text-o-muted">
                        {t("Simple mode is on, so Today shows its plain list. {layout} comes back when you turn it off.", {
                          layout: t(layout === "timetable" ? "Timetable" : "Horizon"),
                        })}
                      </p>
                    ) : null}
                    <LayoutPicker value={layout} look={look} onChange={changeLayout} />
                    {layout === DEFAULT_SETTINGS.todayLayout ? null : (
                      <div className="px-4 pb-3">
                        <button
                          type="button"
                          onClick={() => changeLayout(DEFAULT_SETTINGS.todayLayout)}
                          className="min-h-11 rounded-lg text-[0.9375rem] font-medium text-o-accent outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70"
                        >
                          {t("Use the default layout")}
                        </button>
                      </div>
                    )}
                  </Panel>
                </div>

                <div>
                  <SectionLabel>{t("Reading")}</SectionLabel>
                  <Panel className="divide-y divide-o-line">
                    <Row label={t("Text size")}>
                      <div data-stays className="shrink-0">
                      <Segmented
                        value={settings.textSize}
                        onChange={(textSize) => onUpdate({ textSize })}
                        options={[
                          { value: "standard", label: "A" },
                          { value: "large", label: "A+" },
                          { value: "larger", label: "A++" },
                        ]}
                        // In pixels: the buttons don't grow along with the text.
                        className="w-[192px] *:flex-1"
                      />
                      </div>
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

                <TodayScreenSettings settings={settings} onUpdate={onUpdate} onInformation={() => setEditing("information")} location={location} />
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
    {editing ? (
      <Suspense fallback={null}>
        {editing === "appearance" ? (
          <AppearanceEditor settings={settings} dark={look.dark} onSave={onSave} onClose={closeEditor} />
        ) : (
          <InformationEditor settings={settings} dark={look.dark} onSave={onSave} onClose={closeEditor} />
        )}
      </Suspense>
    ) : null}
    </>
  );
}
