import { startTransition, useEffect, useState, type ReactNode } from "react";
import { LoaderCircle, Search, X } from "lucide-react";

import { inputClass } from "@/components/orbit/fields";
import { t } from "@/lib/i18n";
import { matchKnownCities, resolveTimeZone } from "@/lib/orbit/location";
import type { LocationPreset } from "@/lib/orbit/types";
import { cn } from "@/lib/utils";
import { logError } from "@/services/errorLog";

type SearchResult = {
  id: string;
  label: string;
  subtitle: string;
  latitude: number;
  longitude: number;
};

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

/** The search field and its results; `children` (cities to pick from) show while nothing is typed. */
export function CitySearch({ onPick, children }: { onPick: (location: LocationPreset) => void; children?: ReactNode }) {
  const [query, setQuery] = useState("");
  const [isApplying, setIsApplying] = useState(false);
  const [submitted, setSubmitted] = useState("");
  const { results, isSearching, error, setError, searchedOnline } = useCitySearch(query, submitted);

  const selectResult = async (result: SearchResult) => {
    try {
      setIsApplying(true);
      setError("");
      const timeZone = await resolveTimeZone(result.latitude, result.longitude);
      onPick({
        label: result.label,
        latitude: result.latitude,
        longitude: result.longitude,
        timeZone,
      });
      setQuery("");
    } catch {
      setError("Could not resolve the time zone for that place.");
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <>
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
          className="orbit-touch absolute top-1/2 end-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-o-faint"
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
                    <div className="mt-0.5 truncate text-[0.8125rem] text-o-muted">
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
      children
    )}
    {error ? <div className="text-sm text-o-danger">{t(error)}</div> : null}
    </>
  );
}
