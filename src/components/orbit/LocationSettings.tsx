import { startTransition, useEffect, useState } from "react";
import { Bookmark, History, LoaderCircle, LocateFixed, Plus, Search, X } from "lucide-react";

import { Disclosure, Panel, Row, SectionLabel, Switch } from "@/components/orbit/primitives";
import { t } from "@/lib/i18n";
import { locationPresets } from "@/lib/orbit/constants";
import { matchKnownCities, resolveTimeZone } from "@/lib/orbit/location";
import type { AppSettings, SavedPlace, SettingsPatch } from "@/lib/orbit/settings";
import { formatCoordinate, formatLocationUpdatedAt, formatTimeZoneLabel } from "@/lib/orbit/time";
import type { LocationPreset, PresetKey } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { logError } from "@/services/errorLog";

type SearchResult = {
  id: string;
  label: string;
  subtitle: string;
  latitude: number;
  longitude: number;
};

const inputClass =
  "h-11 w-full rounded-xl bg-o-surface-2 px-3.5 text-sm text-o-text outline-none placeholder:text-o-faint focus-visible:ring-2 focus-visible:ring-o-accent";

const searchCache = new Map<string, SearchResult[]>();

/**
 * City search. Typing matches the offline list instantly; the online lookup (OpenStreetMap
 * Nominatim) runs only for a submitted query, once per query per session, as its usage policy
 * requires (no search-as-you-type).
 */
function useCitySearch(query: string, submitted: string) {
  const [online, setOnline] = useState<{ query: string; results: SearchResult[] } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = submitted.trim();
    if (q.length < 2) return;
    // Already looked up this session: the results come from the cache below.
    if (searchCache.has(q.toLowerCase())) return;

    const controller = new AbortController();
    void (async () => {
      try {
        setIsSearching(true);
        setError("");
        const params = new URLSearchParams({ q, format: "jsonv2", limit: "6" });
        const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Search request failed (${response.status})`);
        const payload = (await response.json()) as Array<{ place_id: number; display_name: string; lat: string; lon: string }>;
        const results = payload.map((item) => {
          const [label, ...rest] = item.display_name.split(",");
          return {
            id: String(item.place_id),
            label: label.trim(),
            subtitle: rest.join(",").trim(),
            latitude: Number(item.lat),
            longitude: Number(item.lon),
          };
        });
        searchCache.set(q.toLowerCase(), results);
        startTransition(() => setOnline({ query: q, results }));
      } catch (searchError) {
        if ((searchError as Error).name === "AbortError") return;
        logError("city search", searchError);
        setOnline({ query: q, results: [] });
        setError(t("City search is unavailable right now."));
      } finally {
        setIsSearching(false);
      }
    })();

    return () => controller.abort();
  }, [submitted]);

  const offline: SearchResult[] = matchKnownCities(query).map((city) => ({
    id: `known-${city.name}`,
    label: city.name,
    subtitle: city.country,
    latitude: city.latitude,
    longitude: city.longitude,
  }));
  const cachedResults = searchCache.get(query.trim().toLowerCase());
  const onlineResults = cachedResults ?? (online && online.query === query.trim() ? online.results : []);
  const seen = new Set(offline.map((item) => `${item.label}|${item.subtitle}`));
  const results = [...offline, ...onlineResults.filter((item) => !seen.has(`${item.label}|${item.subtitle}`))];
  const searchedOnline = cachedResults !== undefined || (online !== null && online.query === query.trim());

  return { results: query.trim().length >= 2 ? results : [], isSearching, error, setError, searchedOnline };
}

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
    <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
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
        className="h-11 rounded-xl bg-o-text px-4 text-sm font-medium text-o-bg disabled:opacity-60"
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
          <button type="button" onClick={() => setEditing(!editing)} className="text-xs font-medium text-o-accent">
            {editing ? t("Done") : t("Edit")}
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {places.map((place) => {
          const active = samePlace(place.location, location);
          return (
            <span key={place.name} className="flex items-center">
              <button
                type="button"
                onClick={() => (editing ? undefined : onCoordsChange(place.location))}
                className={cn(
                  "flex h-8 max-w-[11rem] items-center gap-1.5 rounded-full px-3 text-xs font-medium transition",
                  active ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-text"
                )}
                aria-pressed={active}
              >
                <span className="truncate">{t(place.name)}</span>
                {editing ? (
                  <X
                    className="h-3.5 w-3.5 shrink-0"
                    aria-label={t("Remove {place}", { place: t(place.name) })}
                    onClick={(event) => {
                      event.stopPropagation();
                      onUpdate({ savedPlaces: places.filter((item) => item.name !== place.name) });
                    }}
                  />
                ) : null}
              </button>
            </span>
          );
        })}

        {!current && !naming && places.length < MAX_SAVED_PLACES ? (
          <button
            type="button"
            onClick={() => setNaming(true)}
            className="flex h-8 items-center gap-1 rounded-full border border-dashed border-o-line px-3 text-xs font-medium text-o-muted"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("Save this place")}
          </button>
        ) : null}
      </div>

      {places.length === 0 && !naming ? (
        <p className="text-xs leading-relaxed text-o-muted">
          {t("Save Home, Work or your mosque, then switch with one tap here or by holding the place name on Today.")}
        </p>
      ) : null}

      {naming ? (
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-2">
            {PLACE_NAMES.filter((option) => !taken.has(option)).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => save(option)}
                className="h-8 rounded-full bg-o-accent-soft px-3 text-xs font-medium text-o-accent"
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
              className={cn(inputClass, "h-9")}
            />
            <button type="submit" className="h-9 shrink-0 rounded-xl bg-o-accent px-3 text-sm font-medium text-o-on-accent">
              {t("Save")}
            </button>
            <button type="button" onClick={() => setNaming(false)} className="h-9 shrink-0 px-2 text-sm text-o-muted">
              {t("Cancel")}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export function LocationSettings({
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
  const [query, setQuery] = useState("");
  const [isApplying, setIsApplying] = useState(false);
  const [submitted, setSubmitted] = useState("");
  const { results, isSearching, error: searchError, setError: setSearchError, searchedOnline } = useCitySearch(query, submitted);
  const recents = settings.recentLocations.filter(
    (recent) =>
      recent.label !== location.label ||
      recent.latitude.toFixed(3) !== location.latitude.toFixed(3)
  );


  const selectResult = async (result: SearchResult) => {
    try {
      setIsApplying(true);
      setSearchError("");
      const timeZone = await resolveTimeZone(result.latitude, result.longitude);
      onCoordsChange({
        label: result.label,
        latitude: result.latitude,
        longitude: result.longitude,
        timeZone,
      });
      setQuery("");
    } catch {
      setSearchError("Could not resolve the time zone for that place.");
    } finally {
      setIsApplying(false);
    }
  };

  const presets = Object.entries(locationPresets) as [PresetKey, LocationPreset][];
  const errorMessage = locationErrorMessage || searchError;


  return (
      <div>
        <SectionLabel>{t("Location")}</SectionLabel>
        <Panel className="divide-y divide-o-line">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <div className="truncate text-[0.9375rem] font-medium">{t(location.label)}</div>
              <div className="mt-0.5 truncate text-xs text-o-faint">
                {formatTimeZoneLabel(location.timeZone)} ·{" "}
                {formatCoordinate(location.latitude, "lat")},{" "}
                {formatCoordinate(location.longitude, "lng")}
              </div>
              {location.label === "Current location" && settings.lastCurrentLocationAt ? (
                <div className="mt-0.5 text-xs text-o-faint">
                  {formatLocationUpdatedAt(settings.lastCurrentLocationAt)}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onLocateMe}
              disabled={isLocating}
              className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-o-accent px-3.5 text-sm font-medium text-o-on-accent transition active:scale-[0.98] disabled:opacity-70"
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
            <form
              className="relative"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                setSubmitted(query.trim());
              }}
            >
              <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-o-faint" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("Search a city")}
                aria-label={t("Search a city")}
                enterKeyHint="search"
                className={cn(inputClass, "ps-10", query && "pe-10")}
              />
              {query ? (
                <button
                  type="button"
                  aria-label={t("Clear search")}
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 end-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-o-faint"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </form>

            {query.trim().length >= 2 ? (
              <div className="overflow-hidden rounded-xl border border-o-line">
                {isSearching || isApplying ? (
                  <div className="flex items-center gap-2 px-3.5 py-3 text-sm text-o-muted">
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    {isApplying ? t("Applying…") : t("Searching…")}
                  </div>
                ) : results.length === 0 && searchedOnline ? (
                  <div className="px-3.5 py-3 text-sm text-o-muted">{t("No places found.")}</div>
                ) : results.length === 0 ? null : (
                  <ul className="divide-y divide-o-line">
                    {results.map((result) => (
                      <li key={result.id}>
                        <button
                          type="button"
                          onClick={() => void selectResult(result)}
                          className="w-full px-3.5 py-2.5 text-start transition hover:bg-o-surface-2"
                        >
                          <div className="text-sm font-medium">{result.label}</div>
                          {result.subtitle ? (
                            <div className="mt-0.5 truncate text-xs text-o-faint">
                              {result.subtitle}
                            </div>
                          ) : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {!searchedOnline && !isSearching && !isApplying ? (
                  <button
                    type="button"
                    onClick={() => setSubmitted(query.trim())}
                    className={cn(
                      "flex w-full items-center gap-2 px-3.5 py-2.5 text-start text-sm font-medium text-o-accent",
                      results.length > 0 && "border-t border-o-line"
                    )}
                  >
                    <Search className="h-4 w-4 shrink-0" />
                    {t("Search online for “{q}”", { q: query.trim() })}
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="grid gap-2.5">
                {recents.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {recents.map((recent) => (
                      <button
                        key={`${recent.label}-${recent.latitude}`}
                        type="button"
                        onClick={() => onCoordsChange(recent)}
                        className="flex h-8 max-w-full items-center gap-1.5 rounded-full border border-o-line px-3 text-xs font-medium text-o-text transition hover:bg-o-surface-2"
                      >
                        <History className="h-3 w-3 shrink-0 text-o-faint" />
                        <span className="truncate">{recent.label}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              <div className="flex flex-wrap gap-2">
                {presets.map(([key, preset]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onPresetChange(key)}
                    className={cn(
                      "h-8 rounded-full px-3 text-xs font-medium transition",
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
            )}

            {locationStatusMessage ? (
              <div className="text-xs text-o-muted">{locationStatusMessage}</div>
            ) : null}
            {errorMessage ? <div className="text-xs text-o-danger">{errorMessage}</div> : null}
          </div>

          <Row label={t("Locate on startup")} hint={t("Refresh your position each time the app opens.")}>
            <Switch
              label={t("Locate on startup")}
              checked={settings.automaticLocation}
              onChange={(automaticLocation) => onUpdate({ automaticLocation })}
            />
          </Row>

          <Disclosure title={t("Enter coordinates")}>
            <ManualCoordinates
              key={`${location.latitude}:${location.longitude}`}
              location={location}
              onApply={onCoordsChange}
              onError={setSearchError}
            />
          </Disclosure>
        </Panel>
      </div>
  );
}
