import { useMemo, useState, type ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  LoaderCircle,
  MapPin,
  Moon,
  Navigation,
  Plane,
} from "lucide-react";

import { EmptyState, NativeSelect, Panel, Row, SectionLabel, Segmented } from "@/components/orbit/primitives";
import { CitySearch } from "@/components/orbit/CitySearch";
import { showToast } from "@/components/orbit/Toast";
import { useCompletedHawl } from "@/hooks/orbit/useCompletedHawl";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { t } from "@/lib/i18n";
import { bearingToCompassPoint, distanceKm } from "@/lib/orbit/astronomy";
import { nextHijriOccurrence, type Hawl } from "@/lib/orbit/reminders";
import { PRAYER_LABELS } from "@/lib/orbit/schedule";
import type { AppSettings, SettingsPatch } from "@/lib/orbit/settings";
import { appToday, formatClock, formatDay, getDateInTimeZone, getHijriParts, hijriMonthName, pad } from "@/lib/orbit/time";
import type { LocationPreset } from "@/lib/orbit/types";
import { flightPrayers, upcomingEclipses, zakatDue } from "@/lib/orbit/tools";
import { cn } from "@/lib/utils";
import { useBackHandler } from "@/services/native";
import { logError } from "@/services/errorLog";

export type ToolsContext = {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
  latitude: number;
  longitude: number;
  timeZone: string;
  locationLabel: string;
  hour12: boolean;
  fajrAngle: number;
  ishaAngle: number;
  /** Settings → Mosque, where its jamāʿah times are entered. */
  onOpenMosqueSettings: () => void;
  /** Saves "my mosque" for this place; an empty name takes it back. */
  onChooseMosque: (name: string) => void;
};

export type ToolKey = "zakat" | "eclipses" | "mosques" | "flight";

const TOOLS: Array<{ key: ToolKey; title: string; hint: string }> = [
  { key: "zakat", title: "Zakāt", hint: "Calculator and your zakāt year" },
  { key: "eclipses", title: "Eclipses", hint: "Upcoming eclipses here, and the eclipse prayer" },
  { key: "mosques", title: "Mosques nearby", hint: "Find mosques around you" },
  { key: "flight", title: "Prayer in flight", hint: "When each prayer falls during a flight" },
];

const inputClass =
  "h-11 w-full rounded-xl bg-o-surface-2 px-3 text-sm text-o-text tabular-nums outline-none placeholder:text-o-faint focus-visible:ring-2 focus-visible:ring-o-accent";

/** Worship → Tools: a list, each opening in place with a Back button. */
export function ToolsHub({ initialTool = null, ...ctx }: ToolsContext & { initialTool?: ToolKey | null }) {
  const [open, setOpen] = useState<ToolKey | null>(initialTool);
  useBackHandler(open ? () => setOpen(null) : null);
  if (open) {
    const tool = TOOLS.find((item) => item.key === open)!;
    return (
      <div className="grid gap-4">
        <button type="button" onClick={() => setOpen(null)} className="flex items-center min-h-11 gap-2 justify-self-start text-[0.9375rem] font-medium text-o-accent">
          <ArrowLeft className="h-4 w-4" />
          {t("All tools")}
        </button>
        <h2 className="text-[1.5rem] font-medium tracking-tight">{t(tool.title)}</h2>
        {open === "zakat" ? <ZakatTool {...ctx} /> : null}
        {open === "eclipses" ? <EclipsesTool {...ctx} /> : null}
        {open === "mosques" ? <MosquesTool {...ctx} /> : null}
        {open === "flight" ? <FlightTool {...ctx} /> : null}
      </div>
    );
  }
  return (
    <ul>
      {TOOLS.map(({ key, title, hint }) => (
        <li key={key} className="border-b border-o-line">
          <button
            type="button"
            onClick={() => setOpen(key)}
            className="flex min-h-[4.5rem] w-full items-center justify-between gap-4 py-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70"
          >
            <span className="min-w-0">
              <span className="block text-base font-medium">{t(title)}</span>
              <span className="mt-0.5 block text-[0.9375rem] leading-snug text-o-muted">{t(hint)}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-o-muted" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="grid gap-1 text-[0.875rem] text-o-muted">
      {label}
      <input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} placeholder="0" className={inputClass} />
    </label>
  );
}

/* ---------- Zakāt ---------- */

type ZakatStore = { cash: string; gold: string; investments: string; owedToYou: string; debts: string; price: string; basis: "gold" | "silver" };

/** A local day as a date field writes it. */
const isoDay = (day: Date) => `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;

function ZakatTool({ settings, onUpdate }: ToolsContext) {
  const [form, setForm] = useStoredState<ZakatStore>("orbit:zakat", {
    cash: "",
    gold: "",
    investments: "",
    owedToYou: "",
    debts: "",
    price: "",
    basis: "silver",
  });
  const n = (value: string) => Number(value.replace(",", "."));
  const result = zakatDue({
    cash: n(form.cash),
    gold: n(form.gold),
    investments: n(form.investments),
    owedToYou: n(form.owedToYou),
    debts: n(form.debts),
    pricePerGram: n(form.price),
    basis: form.basis,
  });
  const money = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const today = appToday();
  const hijriToday = getHijriParts(today, settings.hijriMethod, settings.hijriAdjustment);
  const hawl = settings.zakatHawl;
  const [draft, setDraft] = useState<Hawl | null>(null);
  const { completed, settle, undo } = useCompletedHawl(settings);
  const nextHawl = hawl ? nextHijriOccurrence(hawl.month, hawl.day, today, settings.hijriMethod, settings.hijriAdjustment) : null;

  return (
    <div className="grid gap-4">
      <Panel className="grid gap-3 p-4">
        <div className="grid grid-cols-2 gap-3">
          <NumberField label={t("Cash and savings")} value={form.cash} onChange={(cash) => setForm({ ...form, cash })} />
          <NumberField label={t("Gold and silver (value)")} value={form.gold} onChange={(gold) => setForm({ ...form, gold })} />
          <NumberField label={t("Investments and stock")} value={form.investments} onChange={(investments) => setForm({ ...form, investments })} />
          <NumberField label={t("Money owed to you")} value={form.owedToYou} onChange={(owedToYou) => setForm({ ...form, owedToYou })} />
          <NumberField label={t("Debts due now")} value={form.debts} onChange={(debts) => setForm({ ...form, debts })} />
          <NumberField
            label={form.basis === "silver" ? t("Silver price per gram") : t("Gold price per gram")}
            value={form.price}
            onChange={(price) => setForm({ ...form, price })}
          />
        </div>
        <Segmented
          value={form.basis}
          onChange={(basis) => setForm({ ...form, basis })}
          options={[
            { value: "silver", label: t("Niṣāb: silver (595 g)") },
            { value: "gold", label: t("Niṣāb: gold (85 g)") },
          ]}
        />
      </Panel>

      <Panel className="grid gap-1 p-4">
        <div className="text-[0.875rem] text-o-muted">{t("Zakāt due (2.5 %)")}</div>
        <div className="text-[2.5rem] leading-tight font-medium tracking-tight tabular-nums">{money(result.due)}</div>
        <div className="text-[0.875rem] text-o-muted">
          {result.nisab > 0
            ? result.reaches
              ? t("Your {net} is above the niṣāb of {nisab}.", { net: money(result.net), nisab: money(result.nisab) })
              : t("Your {net} is below the niṣāb of {nisab}: no zakāt is due.", { net: money(result.net), nisab: money(result.nisab) })
            : t("Enter the metal price to work out the niṣāb.")}
        </div>
      </Panel>

      {completed ? (
        <Panel className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="min-w-0 flex-[1_1_12rem] text-[0.9375rem] leading-relaxed">
            {t("Your zakāt year completed on {date}.", {
              date: formatDay(completed.date, { day: "numeric", month: "long", year: "numeric" }),
            })}
          </p>
          <button
            type="button"
            onClick={() => {
              settle();
              showToast({ text: t("Zakāt noted for this year"), actionLabel: t("Undo"), onAction: undo });
            }}
            className="orbit-touch min-h-10 rounded-[0.625rem] bg-o-surface-2 px-3.5 text-sm font-medium"
          >
            {t("Taken care of")}
          </button>
        </Panel>
      ) : null}

      <Panel className="divide-y divide-o-line">
        <Row
          label={t("Your zakāt year")}
          hint={
            hawl && nextHawl
              ? t("Completes each {date}, next on {next}. You'll get a reminder.", {
                  date: `${hawl.day} ${hijriMonthName(hawl.month)}`,
                  next: formatDay(nextHawl, { day: "numeric", month: "long", year: "numeric" }),
                })
              : t("Set the day your savings first reached the niṣāb to get a yearly reminder.")
          }
        >
          {draft ? null : (
            <button
              type="button"
              onClick={() => setDraft(hawl ?? { month: hijriToday.month, day: hijriToday.day, since: isoDay(today) })}
              className="orbit-touch min-h-10 shrink-0 text-sm font-medium text-o-accent"
            >
              {hawl ? t("Change") : t("Set the day")}
            </button>
          )}
        </Row>
        {draft ? (
          <div className="grid gap-4 p-4">
            <label className="grid gap-1 text-[0.875rem] text-o-muted">
              {t("The day your savings first reached the niṣāb")}
              <input
                type="date"
                max={isoDay(today)}
                value={draft.since ?? ""}
                onChange={(event) => {
                  const since = event.target.value;
                  if (!since || since > isoDay(today)) return;
                  const [year, month, day] = since.split("-").map(Number);
                  const hijri = getHijriParts(new Date(year, month - 1, day, 12), settings.hijriMethod, settings.hijriAdjustment);
                  setDraft({ month: hijri.month, day: hijri.day, since });
                }}
                className={inputClass}
              />
            </label>
            <div className="grid gap-1 text-[0.875rem] text-o-muted">
              {t("Or the Hijri date, if that is what you know")}
              <div className="flex gap-2">
                <NativeSelect
                  label={t("Hijri day")}
                  className="max-w-none min-w-0 flex-1"
                  value={String(draft.day)}
                  onChange={(day) => setDraft({ month: draft.month, day: Number(day) })}
                  options={Array.from({ length: 30 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))}
                />
                <NativeSelect
                  label={t("Hijri month")}
                  className="max-w-none min-w-0 flex-[2]"
                  value={String(draft.month)}
                  onChange={(month) => setDraft({ month: Number(month), day: draft.day })}
                  options={Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1), label: hijriMonthName(index + 1) }))}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdate({ zakatHawl: draft });
                  setDraft(null);
                }}
                className="orbit-touch min-h-10 rounded-[0.625rem] bg-o-accent px-3.5 text-sm font-medium text-o-on-accent"
              >
                {t("Save")}
              </button>
              <button type="button" onClick={() => setDraft(null)} className="orbit-touch min-h-10 rounded-[0.625rem] bg-o-surface-2 px-3.5 text-sm font-medium">
                {t("Cancel")}
              </button>
              {hawl ? (
                <button
                  type="button"
                  onClick={() => {
                    onUpdate({ zakatHawl: null });
                    setDraft(null);
                    showToast({ text: t("Zakāt year removed"), actionLabel: t("Undo"), onAction: () => onUpdate({ zakatHawl: hawl }) });
                  }}
                  className="orbit-touch min-h-10 px-3.5 text-sm font-medium text-o-muted"
                >
                  {t("Remove")}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Panel>
      <p className="text-[0.8125rem] leading-relaxed text-o-muted">
        {t("A simple guide for wealth held a full lunar year. Ask a scholar about business assets, property and other special cases.")}
      </p>
    </div>
  );
}

/* ---------- Hijri dates ---------- */


/* ---------- Eclipses ---------- */

function EclipsesTool({ latitude, longitude, timeZone, hour12 }: ToolsContext) {
  const eclipses = useMemo(() => upcomingEclipses(latitude, longitude), [latitude, longitude]);
  const clock = (date: Date) => formatClock(date, timeZone, hour12);
  return (
    <div className="grid gap-4">
      {eclipses.length === 0 ? (
        <Panel>
          <EmptyState icon={Moon} title={t("No eclipses visible here soon")} body={t("None in the next three years from this location.")} />
        </Panel>
      ) : (
        <Panel className="divide-y divide-o-line overflow-hidden">
          {eclipses.map((eclipse) => (
            <div key={eclipse.peak.toISOString()} className="grid gap-0.5 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-base font-medium">
                  {t(eclipse.kind === "solar" ? "Solar eclipse" : "Lunar eclipse")} · {t(eclipse.type)}
                </span>
                <span className="text-[0.875rem] text-o-muted tabular-nums">{Math.round(eclipse.obscuration * 100)}%</span>
              </div>
              <span className="text-[0.875rem] text-o-muted">
                {formatDay(eclipse.peak, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </span>
              <span className="text-[0.875rem] text-o-muted tabular-nums">
                {t("{begin} – {end}, deepest at {peak}", { begin: clock(eclipse.begin), end: clock(eclipse.end), peak: clock(eclipse.peak) })}
              </span>
            </div>
          ))}
        </Panel>
      )}
      <SectionLabel>{t("Ṣalāt al-kusūf")}</SectionLabel>
      <Panel className="grid gap-2 p-4 text-sm leading-relaxed">
        <p>
          {t("When the sun or moon is eclipsed, the Prophet ﷺ prayed two rakʿahs with two standings and two bowings in each, with long recitation, and urged remembrance, duʿāʾ and charity until it cleared.")}
        </p>
        <p className="text-[0.875rem] text-o-muted">
          {t("Pray it in congregation at the mosque where you can; the call is “aṣ-ṣalātu jāmiʿah”. al-Bukhārī 1044, Muslim 901.")}
        </p>
      </Panel>
    </div>
  );
}

/* ---------- Mosques nearby ---------- */

const SEARCH_KM = 5;

type Mosque = { id: string; name: string; latitude: number; longitude: number; distance: number; bearing: number };

function MosquesTool({ latitude, longitude, settings, onChooseMosque, onOpenMosqueSettings }: ToolsContext) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [mosques, setMosques] = useState<Mosque[]>([]);

  const search = async () => {
    setState("loading");
    try {
      // Asked around a point rounded to about 1 km, so a little wider; then measured from here.
      const query = `[out:json][timeout:20];(nwr["amenity"="place_of_worship"]["religion"="muslim"](around:${(SEARCH_KM + 1) * 1000},${latitude.toFixed(2)},${longitude.toFixed(2)}););out center 1500;`;
      const response = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`);
      if (!response.ok) throw new Error(`Overpass ${response.status}`);
      const payload = (await response.json()) as {
        elements: Array<{ id: number; type: string; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }>;
      };
      const rad = Math.PI / 180;
      const found = payload.elements
        .map((element) => {
          const lat = element.lat ?? element.center?.lat;
          const lon = element.lon ?? element.center?.lon;
          if (lat === undefined || lon === undefined) return null;
          const y = Math.sin((lon - longitude) * rad) * Math.cos(lat * rad);
          const x = Math.cos(latitude * rad) * Math.sin(lat * rad) - Math.sin(latitude * rad) * Math.cos(lat * rad) * Math.cos((lon - longitude) * rad);
          return {
            id: `${element.type}-${element.id}`,
            name: element.tags?.name ?? element.tags?.["name:en"] ?? t("Mosque"),
            latitude: lat,
            longitude: lon,
            distance: distanceKm(latitude, longitude, lat, lon),
            bearing: (Math.atan2(y, x) / rad + 360) % 360,
          };
        })
        .filter((item): item is Mosque => item !== null && item.distance <= SEARCH_KM)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 25);
      setMosques(found);
      setState("done");
    } catch (error) {
      logError("mosque search", error);
      setState("error");
    }
  };

  const mapLink = (mosque: Mosque) =>
    Capacitor.getPlatform() === "android"
      ? `geo:${mosque.latitude},${mosque.longitude}?q=${mosque.latitude},${mosque.longitude}(${encodeURIComponent(mosque.name)})`
      : `https://www.openstreetmap.org/?mlat=${mosque.latitude}&mlon=${mosque.longitude}#map=17/${mosque.latitude}/${mosque.longitude}`;

  return (
    <div className="grid gap-4">
      <Panel className="grid gap-3 p-4">
        <p className="text-[0.875rem] leading-relaxed text-o-muted">
          {t("Searches OpenStreetMap for mosques within 5 km. Only when you tap Search, and only your position rounded to about 1 km, is sent.")}
        </p>
        <button
          type="button"
          onClick={() => void search()}
          disabled={state === "loading"}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-o-accent text-sm font-medium text-o-on-accent disabled:opacity-60"
        >
          {state === "loading" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
          {t("Search")}
        </button>
        {state === "error" ? <p className="text-xs text-o-danger">{t("Couldn't reach OpenStreetMap. Try again in a moment.")}</p> : null}
      </Panel>

      {settings.jamaah.mosqueName ? (
        <Panel className="grid gap-1 p-4">
          <p className="text-[0.875rem] text-o-muted">{t("My mosque")}</p>
          <p className="text-base font-medium">{settings.jamaah.mosqueName}</p>
          <p className="text-[0.875rem] leading-relaxed text-o-muted">
            {settings.jamaah.enabled
              ? t("Its jamāʿah times show next to the adhan.")
              : t("OpenStreetMap doesn't know its jamāʿah times. Enter them once and they show next to the adhan.")}
          </p>
          <button
            type="button"
            onClick={onOpenMosqueSettings}
            className="orbit-touch mt-2 min-h-10 justify-self-start rounded-[0.625rem] bg-o-surface-2 px-3.5 text-sm font-medium"
          >
            {settings.jamaah.enabled ? t("Change its times") : t("Enter its times")}
          </button>
        </Panel>
      ) : null}

      {state === "done" && mosques.length === 0 ? (
        <Panel>
          <EmptyState icon={Building2} title={t("No mosques found")} body={t("OpenStreetMap lists none within 5 km of here.")} />
        </Panel>
      ) : null}

      {mosques.length > 0 ? (
        <Panel className="divide-y divide-o-line overflow-hidden">
          {mosques.map((mosque) => (
            <div key={mosque.id} className="flex items-center gap-3 px-4 py-3">
              <Navigation className="h-4 w-4 shrink-0 text-o-accent" style={{ transform: `rotate(${mosque.bearing}deg)` }} aria-hidden="true" />
              <a href={mapLink(mosque)} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{mosque.name}</span>
                <span className="block text-[0.875rem] text-o-muted tabular-nums">
                  {mosque.distance < 1 ? `${Math.round(mosque.distance * 1000)} m` : `${mosque.distance.toFixed(1)} km`} · {bearingToCompassPoint(mosque.bearing)}
                </span>
              </a>
              <button
                type="button"
                onClick={() => onChooseMosque(settings.jamaah.mosqueName === mosque.name ? "" : mosque.name)}
                aria-pressed={settings.jamaah.mosqueName === mosque.name}
                className={cn(
                  "orbit-touch min-h-10 shrink-0 rounded-[0.625rem] px-3 text-sm font-medium",
                  settings.jamaah.mosqueName === mosque.name ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-muted"
                )}
              >
                {settings.jamaah.mosqueName === mosque.name ? t("My mosque") : t("Set as mine")}
              </button>
            </div>
          ))}
        </Panel>
      ) : null}
    </div>
  );
}

/* ---------- Prayer in flight ---------- */

/** One end of the flight: the chosen place, or a search for another. */
function FlightPlace({ label, place, onPick }: { label: string; place: LocationPreset | null; onPick: (place: LocationPreset) => void }) {
  const [searching, setSearching] = useState(false);
  return (
    <div className="grid gap-2">
      <span className="text-[0.875rem] text-o-muted">{label}</span>
      {place ? (
        <div className="flex min-h-11 items-center justify-between gap-3">
          <span className="min-w-0 truncate text-base font-medium">{t(place.label)}</span>
          <button type="button" onClick={() => setSearching(!searching)} className="orbit-touch min-h-10 shrink-0 text-sm font-medium text-o-accent">
            {searching ? t("Cancel") : t("Change")}
          </button>
        </div>
      ) : null}
      {!place || searching ? (
        <CitySearch
          onPick={(picked) => {
            setSearching(false);
            onPick(picked);
          }}
        />
      ) : null}
    </div>
  );
}

/** Typical time in the air: cruising speed, plus the climb and the approach. */
const flightMinutes = (km: number) => Math.round((30 + (km / 850) * 60) / 5) * 5;

function FlightTool({ settings, latitude, longitude, locationLabel, timeZone, hour12, fajrAngle, ishaAngle }: ToolsContext) {
  const [from, setFrom] = useState<LocationPreset>({ label: locationLabel, latitude, longitude, timeZone });
  const [to, setTo] = useState<LocationPreset | null>(null);
  const [departure, setDeparture] = useState("");
  const [hours, setHours] = useState("");
  const [mins, setMins] = useState("");
  const [result, setResult] = useState<{ rows: ReactNode[]; distance: number } | null>(null);
  const total = Number(hours || 0) * 60 + Number(mins || 0);
  const apart = to ? distanceKm(from.latitude, from.longitude, to.latitude, to.longitude) : 0;

  const setRoute = (nextFrom: LocationPreset, nextTo: LocationPreset | null) => {
    setFrom(nextFrom);
    setTo(nextTo);
    setResult(null);
    if (!nextTo) return;
    const minutes = flightMinutes(distanceKm(nextFrom.latitude, nextFrom.longitude, nextTo.latitude, nextTo.longitude));
    setHours(String(Math.floor(minutes / 60)));
    setMins(String(minutes % 60));
  };

  const calculate = () => {
    if (!to || !departure) return;
    const fromZone = from.timeZone;
    const toZone = to.timeZone;
    const dayIn = (time: Date, zone: string) =>
      formatDay(getDateInTimeZone(time, zone), { weekday: "short", day: "numeric", month: "short" });
    // The departure is entered in the departure city's local time.
    const [date, time] = departure.split("T");
    const [y, m, d] = date.split("-").map(Number);
    const [hh, mm] = time.split(":").map(Number);
    const guess = new Date(Date.UTC(y, m - 1, d, hh, mm));
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: fromZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(guess)
      .reduce<Record<string, string>>((acc, part) => ({ ...acc, [part.type]: part.value }), {});
    const zoneOffset =
      Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour) % 24, Number(parts.minute)) - guess.getTime();
    const depart = new Date(guess.getTime() - zoneOffset);
    const minutes = Math.min(1440, Math.max(10, total || flightMinutes(apart)));
    const { events, distanceKm: distance } = flightPrayers({
      from,
      to,
      depart,
      minutes,
      fajrAngle,
      ishaAngle,
      hanafi: settings.madhab === "hanafi",
    });
    setResult({
      distance,
      rows: events.map((event) => (
        <div key={`${event.key}-${event.time.getTime()}`} className="flex items-center gap-3 px-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{t(PRAYER_LABELS[event.key])}</span>
            <span className="block text-[0.875rem] text-o-muted">
              {t("Qibla {deg}° {dir} from the plane", { deg: Math.round(event.qibla), dir: bearingToCompassPoint(event.qibla) })}
            </span>
          </span>
          <span className="max-w-[55%] text-end text-sm tabular-nums">
            <span className="block font-medium">
              {dayIn(event.time, fromZone)}{t(", ")}{formatClock(event.time, fromZone, hour12)}
            </span>
            <span className="block text-o-muted">
              {t("in {place}", { place: t(to.label) })}{": "}{dayIn(event.time, toZone)}{t(", ")}{formatClock(event.time, toZone, hour12)}
            </span>
          </span>
        </div>
      )),
    });
  };

  return (
    <div className="grid gap-4">
      <Panel className="grid gap-3 p-4">
        <FlightPlace label={t("From")} place={from} onPick={(place) => setRoute(place, to)} />
        <FlightPlace label={t("To")} place={to} onPick={(place) => setRoute(from, place)} />
        <label className="grid gap-1 text-[0.875rem] text-o-muted">
          {t("Departure (local time at departure)")}
          <input type="datetime-local" value={departure} onChange={(event) => setDeparture(event.target.value)} className={inputClass} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <NumberField label={t("Flight hours")} value={hours} onChange={setHours} />
          <NumberField label={t("Minutes")} value={mins} onChange={setMins} />
        </div>
        <button
          type="button"
          onClick={calculate}
          disabled={!departure || apart < 50}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-o-accent text-sm font-medium text-o-on-accent disabled:opacity-50"
        >
          <Plane className="h-4 w-4" />
          {t("Work out prayer times")}
        </button>
      </Panel>

      {result ? (
        result.rows.length === 0 ? (
          <Panel>
            <EmptyState icon={Plane} title={t("No prayer times during this flight")} body={`${result.distance.toLocaleString()} km`} />
          </Panel>
        ) : (
          <Panel className="divide-y divide-o-line overflow-hidden">{result.rows}</Panel>
        )
      ) : null}
      <p className="text-[0.8125rem] leading-relaxed text-o-muted">
        {t("Follows the sun along the shortest route; real flight paths differ a little. As a traveller you may shorten and combine prayers, and pray seated if you can't stand.")}
      </p>
    </div>
  );
}
