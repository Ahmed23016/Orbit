import { Capacitor } from "@capacitor/core";
import { PalettePicker } from "@/components/orbit/PalettePicker";
import { useEffect, useRef, useState } from "react";
import { Preferences } from "@capacitor/preferences";
import { Bell, Check, ChevronRight, Compass, LoaderCircle, MapPin, MoonStar } from "lucide-react";

import { NativeSelect, Segmented } from "@/components/orbit/primitives";
import { calculationMethods, locationPresets, recommendMethod } from "@/lib/orbit/constants";
import type { AppSettings, SettingsPatch } from "@/lib/orbit/settings";
import type { LocationPreset, MethodKey, PresetKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { CitySearch } from "@/components/orbit/CitySearch";
import { RestoreBackup } from "@/components/orbit/RestoreBackup";
import { WEB_ALERTS } from "@/components/orbit/ExtraSettings";
import { OpenSettingsButton } from "@/components/orbit/OpenSettingsButton";
import { useExactAlarm } from "@/hooks/orbit/useExactAlarm";
import { getExactAlarmState, requestNotificationPermission } from "@/services/prayerNotifications";
import { useModal } from "@/hooks/orbit/useModal";
import { t } from "@/lib/i18n";

type OnboardingProps = {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
  onLocate: () => void;
  onPresetChange: (key: PresetKey) => void;
  onCoordsChange: (location: LocationPreset) => void;
  isLocating: boolean;
  locationLabel: string;
  timeZone: string;
  locationError: string;
};

const STEPS = 4;

/** First-launch welcome: location, calculation method and alerts, in four short screens. */
export function Onboarding({
  settings,
  onUpdate,
  onLocate,
  onPresetChange,
  onCoordsChange,
  isLocating,
  locationLabel,
  timeZone,
  locationError,
}: OnboardingProps) {
  const [step, setStep] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModal(dialogRef);
  const [alertsMessage, setAlertsMessage] = useState("");
  const [alertsDenied, setAlertsDenied] = useState(false);
  // Each step announces itself: focus its heading so screen readers read the new question.
  useEffect(() => {
    document.querySelector<HTMLElement>("[data-step-heading]")?.focus();
  }, [step]);
  const recommended = recommendMethod(timeZone);
  // The times are only right for the right place, so it is never filled in silently: a place found
  // or searched is "custom", a listed city counts once it is tapped.
  const [cityPicked, setCityPicked] = useState(false);
  const placeChosen = cityPicked || settings.selectedLocation === "custom";
  // The method follows the place until someone picks their own.
  const [methodPicked, setMethodPicked] = useState(false);
  const followPlace = () => {
    if (!methodPicked && settings.prayerMethod !== recommended) onUpdate({ prayerMethod: recommended });
  };
  const [alertsOn, setAlertsOn] = useState(false);
  const { mayBeLate, allow } = useExactAlarm(alertsOn);
  const finish = () => {
    // Nothing is "new" to someone who just installed: mark this version's "What's new" as seen.
    void Preferences.set({ key: "orbit:seen-version", value: JSON.stringify(__APP_VERSION__) }).catch(() => {});
    onUpdate({ onboarded: true });
  };
  const next = () => {
    if (step === 1) followPlace();
    if (step < STEPS - 1) setStep(step + 1);
    else finish();
  };
  const skip = () => {
    if (step === 1) followPlace();
    finish();
  };

  const enableAlerts = async () => {
    setAlertsMessage("");
    setAlertsDenied(false);
    const permission = await requestNotificationPermission();
    if (permission === "granted") {
      onUpdate({ notifications: { enabled: true } });
      // Android may still hold alerts back by minutes: offer the switch for that before leaving.
      if ((await getExactAlarmState()) === "denied") setAlertsOn(true);
      else finish();
    } else {
      setAlertsDenied(permission !== "unsupported");
      setAlertsMessage(
        permission === "unsupported"
          ? "Alerts aren't supported here. You can still use everything else."
          : "Permission was denied. You can turn alerts on later in Settings."
      );
    }
  };

  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Orbit" className="orbit-fade fixed inset-0 z-[60] flex flex-col bg-o-bg px-6 pt-[calc(env(safe-area-inset-top)+28px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="flex items-center justify-between">
        <div className="flex gap-1.5" aria-label={t("Step {n} of {total}", { n: step + 1, total: STEPS })}>
          {Array.from({ length: STEPS }, (_, index) => (
            <span
              key={index}
              className={cn("h-1.5 rounded-full transition-all", index === step ? "w-6 bg-o-accent" : "w-1.5 bg-o-line")}
            />
          ))}
        </div>
        {step > 1 || (step === 1 && placeChosen) ? (
          <button type="button" onClick={skip} className="text-sm text-o-muted">
            {t("Skip")}
          </button>
        ) : null}
      </div>

      <div key={step} className="orbit-fade mt-10 flex min-h-0 flex-1 flex-col overflow-y-auto">
        {step === 0 ? (
          <>
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-3xl bg-o-accent text-o-on-accent">
              <MoonStar className="h-8 w-8" />
            </span>
            <h1 tabIndex={-1} data-step-heading className="mt-6 text-3xl font-semibold tracking-tight outline-none">{t("Assalāmu ʿalaykum")}</h1>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-o-muted">
              {t("Orbit gives you accurate prayer times, the Qibla and the Hijri calendar, with a live sky that shows where the day is. A few quick choices and you're set.")}
            </p>
            <Segmented
              className="mt-6 shrink-0"
              value={settings.language}
              onChange={(language) => onUpdate({ language })}
              options={[
                { value: "en", label: "English" },
                { value: "ar", label: "العربية" },
              ]}
            />
            <div className="mt-4 text-xs tracking-[0.12em] text-o-faint uppercase">{t("Colours")}</div>
            <div className="mt-2">
              <PalettePicker compact value={settings.palette} onChange={(palette) => onUpdate({ palette })} />
            </div>
            <div className="mt-4 text-xs tracking-[0.12em] text-o-faint uppercase">{t("How much do you want to see?")}</div>
            <Segmented
              className="mt-2 shrink-0"
              value={settings.simpleMode ? "simple" : "full"}
              onChange={(value) =>
                onUpdate({
                  simpleMode: value === "simple",
                  todayCards: { reminder: value === "full", insights: value === "full" },
                })
              }
              options={[
                { value: "simple", label: t("Keep it simple") },
                { value: "full", label: t("Show everything") },
              ]}
            />
            <p className="mt-2 text-xs leading-relaxed text-o-muted">
              {settings.simpleMode
                ? t("Prayer times, the sky, Qibla and your tracker. More is one tap away in Settings.")
                : t("Everything: daily ḥadīth, insights, stats and tools like zakāt and eclipses.")}
            </p>
            <ul className="mt-8 grid gap-3 text-sm">
              {[
                "Prayer times and alerts for where you are",
                "Qibla compass and Sky Window",
                "Tracker, adhkār, duʿāʾs and the 99 Names",
              ].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <Check className="h-4 w-4 shrink-0 text-o-accent" strokeWidth={3} />
                  {t(item)}
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <MapPin className="h-8 w-8 text-o-accent" />
            <h1 tabIndex={-1} data-step-heading className="mt-4 text-2xl font-semibold tracking-tight outline-none">{t("Where are you?")}</h1>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-o-muted">
              {t("Prayer times depend on where you are. Your location is saved only on your phone. To find the name of your town, it is sent to OpenStreetMap, rounded to about 1 km.")}
            </p>
            <button
              type="button"
              onClick={onLocate}
              disabled={isLocating}
              className="mt-6 flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-o-accent text-[0.9375rem] font-medium text-o-on-accent transition active:scale-[0.98] disabled:opacity-70"
            >
              {isLocating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Compass className="h-4 w-4" />}
              {t("Use my location")}
            </button>
            {locationError ? <p className="mt-2 text-sm text-o-danger">{locationError}</p> : null}
            {locationError === t("Location permission was denied.") ? (
              <OpenSettingsButton className="mt-2 self-start" />
            ) : null}
            <div className="mt-6 text-xs tracking-[0.12em] text-o-faint uppercase">{t("Or pick a city")}</div>
            <div className="mt-2 grid gap-2">
            <CitySearch onPick={onCoordsChange}>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(locationPresets) as PresetKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setCityPicked(true);
                    onPresetChange(key);
                  }}
                  className={cn(
                    "h-11 rounded-2xl border text-sm transition",
                    placeChosen && settings.selectedLocation === key
                      ? "border-o-accent bg-o-accent-soft font-medium text-o-accent"
                      : "border-o-line bg-o-surface"
                  )}
                >
                  {t(locationPresets[key].label)}
                </button>
              ))}
            </div>
            </CitySearch>
            </div>
            <p className="mt-4 text-sm text-o-muted" role="status">
              {placeChosen ? (
                <>
                  {t("Now set to")} <span className="font-medium text-o-text">{t(locationLabel)}</span>
                </>
              ) : (
                t("Choose your place to continue. You can change it later in Settings.")
              )}
            </p>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Compass className="h-8 w-8 text-o-accent" />
            <h1 tabIndex={-1} data-step-heading className="mt-4 text-2xl font-semibold tracking-tight outline-none">{t("How should times be calculated?")}</h1>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-o-muted">
              {t("Methods differ mainly in the sun angles used for Fajr and Isha. Use what your local mosque follows; if unsure, the recommendation is a good start.")}
            </p>
            <div className="mt-6 grid gap-2">
              <NativeSelect
                className="max-w-none"
                label={t("Calculation method")}
                value={settings.prayerMethod}
                onChange={(value) => {
                  setMethodPicked(true);
                  onUpdate({ prayerMethod: value as MethodKey });
                }}
                options={(Object.keys(calculationMethods) as MethodKey[]).map((key) => ({
                  value: key,
                  label: `${t(calculationMethods[key].label)}${key === recommended ? t(" (recommended)") : ""}`,
                }))}
              />
              {settings.prayerMethod !== recommended ? (
                <button
                  type="button"
                  onClick={() => onUpdate({ prayerMethod: recommended })}
                  className="justify-self-start text-start text-sm font-medium text-o-accent"
                >
                  {t("Use")}{" "}{t(calculationMethods[recommended].label)}{t(", recommended for")}{" "}{locationLabel}
                </button>
              ) : (
                <p className="text-xs text-o-muted">{t("Recommended for")}{" "}{locationLabel}.</p>
              )}
            </div>
            <div className="mt-6 text-xs tracking-[0.12em] text-o-faint uppercase">{t("Asr")}</div>
            <Segmented
              className="mt-2 shrink-0"
              value={settings.madhab}
              onChange={(value) => onUpdate({ madhab: value })}
              options={[
                { value: "shafi", label: t("Standard") },
                { value: "hanafi", label: t("Ḥanafī") },
              ]}
            />
            <p className="mt-2 text-xs leading-relaxed text-o-muted">
              {t("Standard (Shāfiʿī, Mālikī, Ḥanbalī): Asr begins when a shadow equals its object's length. Ḥanafī: when it is twice the length, so Asr is later.")}
            </p>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Bell className="h-8 w-8 text-o-accent" />
            <h1 tabIndex={-1} data-step-heading className="mt-4 text-2xl font-semibold tracking-tight outline-none">{t("Get an alert at each prayer?")}</h1>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-o-muted">
              {Capacitor.isNativePlatform()
                ? t("Orbit schedules alerts on your phone, so they arrive even when the app is closed. You can choose the sound, which prayers, and a reminder before each one in Settings.")
                : t(WEB_ALERTS)}
            </p>
            {alertsMessage ? <p className="mt-4 text-sm text-o-muted">{t(alertsMessage)}</p> : null}
            {alertsDenied ? <OpenSettingsButton screen="notifications" className="mt-3 self-start" /> : null}
            {alertsOn ? (
              <p className="mt-4 flex items-start gap-2 text-sm leading-relaxed" role="status">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-o-accent" strokeWidth={3} />
                <span>
                  {t("Alerts are on.")}{" "}
                  {mayBeLate
                    ? t("Android may delay alerts by a few minutes. Turn on “Alarms & reminders” for Orbit.")
                    : null}
                </span>
              </p>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="mt-6 grid gap-2">
        {step === 3 ? (
          <>
            <button
              type="button"
              onClick={() => (!alertsOn ? void enableAlerts() : mayBeLate ? allow() : finish())}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-o-accent text-[0.9375rem] font-medium text-o-on-accent transition active:scale-[0.98]"
            >
              <Bell className="h-4 w-4" />
              {!alertsOn ? t("Turn on alerts") : mayBeLate ? t("Allow on-time alerts") : t("Done")}
            </button>
            <button type="button" onClick={finish} className="h-11 text-sm font-medium text-o-muted">
              {t("Not now")}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={next}
            disabled={step === 1 && (!placeChosen || isLocating)}
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-o-accent text-[0.9375rem] font-medium text-o-on-accent transition active:scale-[0.98] disabled:opacity-40"
          >
            {step === 0 ? t("Get started") : t("Continue")}
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
        {step === 0 ? (
          <RestoreBackup className="py-2">
            {(choose) => (
              <button type="button" onClick={choose} className="h-11 text-sm font-medium text-o-muted">
                {t("Used Orbit before? Restore a backup")}
              </button>
            )}
          </RestoreBackup>
        ) : null}
        {step > 0 && step < 3 ? (
          <button type="button" onClick={() => setStep(step - 1)} className="h-11 text-sm text-o-muted">
            {t("Back")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
