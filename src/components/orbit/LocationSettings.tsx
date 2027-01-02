import { useState, type ReactNode } from "react";
import { Bookmark, History, LoaderCircle, LocateFixed, Plus, X } from "lucide-react";

import { CitySearch } from "@/components/orbit/CitySearch";
import { OpenSettingsButton } from "@/components/orbit/OpenSettingsButton";
import { inputClass } from "@/components/orbit/fields";
import { Disclosure, Panel, Row, Switch } from "@/components/orbit/primitives";
import { showToast } from "@/components/orbit/Toast";
import { t } from "@/lib/i18n";
import { locationPresets } from "@/lib/orbit/constants";
import { resolveTimeZone } from "@/lib/orbit/location";
import type { AppSettings, SavedPlace, SettingsPatch } from "@/lib/orbit/settings";
import { formatCoordinate, formatLocationUpdatedAt, formatTimeZoneLabel } from "@/lib/orbit/time";
import type { LocationPreset, PresetKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";

function ManualCoordinates({
  location,
  onApply,
  onError,
}: {
  location: LocationPreset;
  onApply: (location: LocationPreset) => void;
  onError: (message: string) => void;
}) {
  const [lat, setLat] = useState(String(location.latitude));
  const [lng, setLng] = useState(String(location.longitude));
  const [isResolving, setIsResolving] = useState(false);

  const apply = async () => {
    const latitude = Number(lat);
    const longitude = Number(lng);

    if (!lat.trim() || !lng.trim() || Number.isNaN(latitude) || Number.isNaN(longitude)) {
      onError("Latitude and longitude need valid numbers.");
      return;
    }

    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      onError("Latitude must be between -90 and 90, longitude between -180 and 180.");
      return;
    }

    try {
      setIsResolving(true);
      onError("");
      const timeZone = await resolveTimeZone(latitude, longitude);
      onApply({ label: t("Custom coordinates"), latitude, longitude, timeZone });
    } catch {
      onError("Could not resolve the time zone for those coordinates.");
    } finally {
      setIsResolving(false);
    }
  };

  return (
    <div className="grid grid-cols-2 gap-2">
      <input
        value={lat}
        onChange={(event) => setLat(event.target.value)}
        inputMode="decimal"
        aria-label={t("Latitude")}
        placeholder={t("Latitude")}
        className={inputClass}
      />
      <input
        value={lng}
        onChange={(event) => setLng(event.target.value)}
        inputMode="decimal"
        aria-label={t("Longitude")}
        placeholder={t("Longitude")}
        className={inputClass}
      />
      <button
        type="button"
        onClick={() => void apply()}
        disabled={isResolving}
        className="col-span-2 h-11 rounded-xl bg-o-text px-4 text-sm font-medium text-o-bg disabled:opacity-60"
      >
        {isResolving ? "…" : t("Apply")}
      </button>
    </div>
  );
}

const MAX_SAVED_PLACES = 8;
const PLACE_NAMES = ["Home", "Work", "Mosque"];

const samePlace = (a: LocationPreset, b: LocationPreset) =>
  Math.abs(a.latitude - b.latitude) < 0.005 && Math.abs(a.longitude - b.longitude) < 0.005;

/** Named places (Home, Work, Mosque…) to switch between with one tap. */
function SavedPlaces({
  settings,
  location,
  onUpdate,
  onCoordsChange,
}: {
  settings: AppSettings;
  location: LocationPreset;
  onUpdate: (patch: SettingsPatch) => void;
  onCoordsChange: (location: LocationPreset) => void;
}) {
  const places = settings.savedPlaces;
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const current = places.find((place) => samePlace(place.location, location));
  const taken = new Set(places.map((place) => place.name));

  const save = (placeName: string) => {
    const clean = placeName.trim().slice(0, 24);
    if (!clean) return;
    const next: SavedPlace[] = [
      ...places.filter((place) => place.name !== clean && !samePlace(place.location, location)),
      { name: clean, location: { ...location } },
    ].slice(-MAX_SAVED_PLACES);
    onUpdate({ savedPlaces: next });
    setNaming(false);
    setName("");
  };

  return (
    <div className="grid gap-2.5 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-xs font-medium text-o-faint">
          <Bookmark className="h-3.5 w-3.5" />
          {t("Saved places")}
        </span>
        {places.length > 0 ? (
          <button type="button" onClick={() => setEditing(!editing)} className="orbit-touch text-xs font-medium text-o-accent">
            {editing ? t("Done") : t("Edit")}
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-x-2 gap-y-3">
        {places.map((place) => {
          const active = samePlace(place.location, location);
          return (
            <span key={place.name} className="flex items-center">
              <button
                type="button"
                onClick={() => {
                  if (!editing) return onCoordsChange(place.location);
                  onUpdate({ savedPlaces: places.filter((item) => item.name !== place.name) });
                  showToast({
                    text: t("{place} removed", { place: t(place.name) }),
                    actionLabel: t("Undo"),
                    onAction: () => onUpdate({ savedPlaces: places }),
                  });
                }}
                aria-label={editing ? t("Remove {place}", { place: t(place.name) }) : undefined}
                className={cn(
                  "orbit-touch flex h-8 max-w-[11rem] items-center gap-1.5 rounded-full px-3 text-xs font-medium transition",
                  active ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-text"
                )}
                aria-pressed={editing ? undefined : active}
              >
                <span className="truncate">{t(place.name)}</span>
                {editing ? (
                  <X className="h-3.5 w-3.5 shrink-0" />
                ) : null}
              </button>
            </span>
          );
        })}

        {!current && !naming && places.length < MAX_SAVED_PLACES ? (
          <button
            type="button"
            onClick={() => setNaming(true)}
            className="orbit-touch flex h-8 items-center gap-1 rounded-full border border-dashed border-o-line px-3 text-xs font-medium text-o-muted"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("Save this place")}
          </button>
        ) : null}
      </div>

      {places.length === 0 && !naming ? (
        <p className="text-[0.8125rem] leading-relaxed text-o-muted">
          {t("Save Home, Work or your mosque, then switch with one tap here or by holding the place name on Today.")}
        </p>
      ) : null}

      {naming ? (
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-x-2 gap-y-3">
            {PLACE_NAMES.filter((option) => !taken.has(option)).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => save(option)}
                className="orbit-touch h-8 rounded-full bg-o-accent-soft px-3 text-xs font-medium text-o-accent"
              >
                {t(option)}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              save(name);
            }}
          >
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("Or type a name")}
              aria-label={t("Place name")}
              maxLength={24}
              className={cn(inputClass, "h-11")}
            />
            <button type="submit" className="orbit-touch h-9 shrink-0 rounded-xl bg-o-accent px-3 text-sm font-medium text-o-on-accent">
              {t("Save")}
            </button>
            <button type="button" onClick={() => setNaming(false)} className="orbit-touch h-9 shrink-0 px-2 text-sm text-o-muted">
              {t("Cancel")}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

/** The place the times are for: GPS, a searched or saved place, or coordinates. */
export function LocationSettings({
  notice,
  settings,
  location,
  onUpdate,
  onPresetChange,
  onCoordsChange,
  onLocateMe,
  isLocating,
  locationStatusMessage,
  locationErrorMessage,
}: {
  /** Advice about the method for this place. */
  notice: ReactNode;
  settings: AppSettings;
  location: LocationPreset;
  onUpdate: (patch: SettingsPatch) => void;
  onPresetChange: (key: PresetKey) => void;
  onCoordsChange: (location: LocationPreset) => void;
  onLocateMe: () => void;
  isLocating: boolean;
  locationStatusMessage: string;
  locationErrorMessage: string;
}) {
  const [searchError, setSearchError] = useState("");
  // Advice that comes with another place goes under the places, so they stay where they are.
  const [noticeAbove] = useState(Boolean(notice));
  // As they were when the page opened: choosing a place doesn't move the other ones.
  const [recents] = useState(() =>
    settings.recentLocations.filter(
      (recent) =>
        recent.label !== location.label ||
        recent.latitude.toFixed(3) !== location.latitude.toFixed(3)
    )
  );


  const presets = Object.entries(locationPresets) as [PresetKey, LocationPreset][];
  const errorMessage = locationErrorMessage || searchError;


  return (
    <>
      {noticeAbove ? notice : null}
      <div>
        <Panel className="divide-y divide-o-line">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <div className="truncate text-[0.9375rem] font-medium">{t(location.label)}</div>
              <div className="mt-0.5 text-[0.8125rem] text-o-muted">
                {formatTimeZoneLabel(location.timeZone)} ·{" "}
                {formatCoordinate(location.latitude, "lat")},{" "}
                {formatCoordinate(location.longitude, "lng")}
              </div>
              {location.label === "Current location" && settings.lastCurrentLocationAt ? (
                <div className="mt-0.5 text-[0.8125rem] text-o-muted">
                  {formatLocationUpdatedAt(settings.lastCurrentLocationAt)}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onLocateMe}
              disabled={isLocating}
              className="orbit-touch flex h-10 shrink-0 items-center gap-2 rounded-xl bg-o-accent px-3.5 text-sm font-medium text-o-on-accent transition active:scale-[0.98] disabled:opacity-70"
            >
              {isLocating ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )}
              {t("Locate")}
            </button>
          </div>


          <SavedPlaces settings={settings} location={location} onUpdate={onUpdate} onCoordsChange={onCoordsChange} />

          <div className="grid gap-3 p-4">
            <CitySearch onPick={onCoordsChange}>
              <div className="grid gap-2.5">
                {recents.length > 0 ? (
                  <div className="flex flex-wrap gap-x-2 gap-y-3">
                    {recents.map((recent) => (
                      <button
                        key={`${recent.label}-${recent.latitude}`}
                        type="button"
                        onClick={() => onCoordsChange(recent)}
                        className="orbit-touch flex h-8 max-w-full items-center gap-1.5 rounded-full border border-o-line px-3 text-xs font-medium text-o-text transition hover:bg-o-surface-2"
                      >
                        <History className="h-3 w-3 shrink-0 text-o-faint" />
                        <span className="truncate">{recent.label}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              <div className="flex flex-wrap gap-x-2 gap-y-3">
                {presets.map(([key, preset]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onPresetChange(key)}
                    className={cn(
                      "orbit-touch h-8 rounded-full px-3 text-xs font-medium transition",
                      settings.selectedLocation === key
                        ? "bg-o-text text-o-bg"
                        : "bg-o-surface-2 text-o-muted hover:text-o-text"
                    )}
                  >
                    {t(preset.label)}
                  </button>
                ))}
              </div>
              </div>
            </CitySearch>

            {locationStatusMessage ? (
              <div className="text-[0.8125rem] text-o-muted">{locationStatusMessage}</div>
            ) : null}
            {errorMessage ? <div className="text-sm text-o-danger">{t(errorMessage)}</div> : null}
            {locationErrorMessage === t("Location permission was denied.") ? <OpenSettingsButton /> : null}
          </div>

          <Row label={t("Locate on startup")} hint={t("Refresh your position each time the app opens.")}>
            <Switch
              label={t("Locate on startup")}
              checked={settings.automaticLocation}
              onChange={(automaticLocation) => onUpdate({ automaticLocation })}
            />
          </Row>

          <Disclosure title={t("Enter coordinates")} keep="coordinates">
            <ManualCoordinates
              key={`${location.latitude}:${location.longitude}`}
              location={location}
              onApply={onCoordsChange}
              onError={setSearchError}
            />
          </Disclosure>
        </Panel>
      </div>
      {noticeAbove ? null : notice}
    </>
  );
}
