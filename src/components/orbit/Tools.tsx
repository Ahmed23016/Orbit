import { useMemo, useState, type ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import {
  ArrowLeft,
  Building2,
  CalendarHeart,
  Coins,
  LoaderCircle,
  MapPin,
  Moon,
  Navigation,
  Plane,
  Plus,
  Trash2,
} from "lucide-react";

import { EmptyState, NativeSelect, Panel, Row, SectionLabel, Segmented } from "@/components/orbit/primitives";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { t, tn } from "@/lib/i18n";
import { bearingToCompassPoint, distanceKm } from "@/lib/orbit/astronomy";
import { KNOWN_CITIES, resolveTimeZone } from "@/lib/orbit/location";
import { nextHijriOccurrence, type HijriDate } from "@/lib/orbit/reminders";
import { PRAYER_LABELS } from "@/lib/orbit/schedule";
import type { AppSettings, SettingsPatch } from "@/lib/orbit/settings";
import { appToday, formatClock, formatDay, getHijriParts, hijriMonthName } from "@/lib/orbit/time";
import { flightPrayers, upcomingEclipses, zakatDue } from "@/lib/orbit/tools";
import { cn } from "@/lib/utils";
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
};

type ToolKey = "zakat" | "hijri" | "eclipses" | "mosques" | "flight";

const TOOLS: Array<{ key: ToolKey; title: string; hint: string; icon: typeof Coins }> = [
  { key: "zakat", title: "Zakāt", hint: "Calculator and your zakāt year", icon: Coins },
  { key: "hijri", title: "Hijri dates", hint: "Birthdays and anniversaries by the Hijri calendar", icon: CalendarHeart },
  { key: "eclipses", title: "Eclipses", hint: "Upcoming eclipses here, and the eclipse prayer", icon: Moon },
  { key: "mosques", title: "Mosques nearby", hint: "Find mosques around you", icon: Building2 },
  { key: "flight", title: "Prayer in flight", hint: "When each prayer falls during a flight", icon: Plane },
];

const inputClass =
  "h-10 w-full rounded-xl bg-o-surface-2 px-3 text-sm text-o-text tabular-nums outline-none placeholder:text-o-faint focus-visible:ring-2 focus-visible:ring-o-accent";

/** Worship → More: a grid of tools, each opening in place with a Back button. */
export function ToolsHub(ctx: ToolsContext) {
  const [open, setOpen] = useState<ToolKey | null>(null);
  if (open) {
    const tool = TOOLS.find((item) => item.key === open)!;
    return (
      <div className="grid gap-4">
        <button type="button" onClick={() => setOpen(null)} className="flex items-center gap-2 justify-self-start text-sm font-medium text-o-accent">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          {t("All tools")}
        </button>
        <h2 className="text-lg font-semibold">{t(tool.title)}</h2>
        {open === "zakat" ? <ZakatTool {...ctx} /> : null}
        {open === "hijri" ? <HijriDatesTool {...ctx} /> : null}
        {open === "eclipses" ? <EclipsesTool {...ctx} /> : null}
        {open === "mosques" ? <MosquesTool {...ctx} /> : null}
        {open === "flight" ? <FlightTool {...ctx} /> : null}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3">
      {TOOLS.map(({ key, title, hint, icon: Icon }) => (
        <button
          key={key}
          type="button"
          onClick={() => setOpen(key)}
          className="flex flex-col items-start gap-2 rounded-3xl border border-o-line bg-o-surface p-4 text-start transition active:scale-[0.98]"
        >
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-o-accent-soft text-o-accent">
            <Icon className="h-5 w-5" />
          </span>
          <span className="text-sm font-semibold">{t(title)}</span>
          <span className="text-xs leading-snug text-o-muted">{t(hint)}</span>
        </button>
      ))}
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="grid gap-1 text-xs text-o-muted">
      {label}
      <input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} placeholder="0" className={inputClass} />
    </label>
  );
}

/* ---------- Zakāt ---------- */

type ZakatStore = { cash: string; gold: string; investments: string; owedToYou: string; debts: string; price: string; basis: "gold" | "silver" };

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

      <Panel className="grid gap-1 p-4 text-center">
        <div className="text-xs text-o-muted">{t("Zakāt due (2.5 %)")}</div>
        <div className="text-3xl font-semibold tabular-nums">{money(result.due)}</div>
        <div className="text-xs text-o-muted">
          {result.nisab > 0
            ? result.reaches
              ? t("Your {net} is above the niṣāb of {nisab}.", { net: money(result.net), nisab: money(result.nisab) })
              : t("Your {net} is below the niṣāb of {nisab}: no zakāt is due.", { net: money(result.net), nisab: money(result.nisab) })
            : t("Enter the metal price to work out the niṣāb.")}
        </div>
      </Panel>

      <Panel>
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
          {hawl ? (
            <button type="button" onClick={() => onUpdate({ zakatHawl: null })} className="text-sm font-medium text-o-muted">
              {t("Clear")}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onUpdate({ zakatHawl: { month: hijriToday.month, day: hijriToday.day } })}
              className="text-sm font-medium text-o-accent"
            >
              {t("Start today")}
            </button>
          )}
        </Row>
      </Panel>
      <p className="px-1 text-[0.6875rem] leading-relaxed text-o-faint">
        {t("A simple guide for wealth held a full lunar year. Ask a scholar about business assets, property and other special cases.")}
      </p>
    </div>
  );
}

/* ---------- Hijri dates ---------- */

function HijriDatesTool({ settings, onUpdate }: ToolsContext) {
  const [name, setName] = useState("");
  const [gregorian, setGregorian] = useState("");
  const today = appToday();
  const dates = settings.hijriDates
    .map((date) => ({
      date,
      next: nextHijriOccurrence(date.month, date.day, today, settings.hijriMethod, settings.hijriAdjustment),
    }))
    .sort((a, b) => (a.next?.getTime() ?? Infinity) - (b.next?.getTime() ?? Infinity));

  const add = () => {
    if (!name.trim() || !gregorian) return;
    const [y, m, d] = gregorian.split("-").map(Number);
    const hijri = getHijriParts(new Date(y, m - 1, d, 12), settings.hijriMethod, settings.hijriAdjustment);
    const entry: HijriDate = { id: String(Date.now()), name: name.trim().slice(0, 40), month: hijri.month, day: hijri.day };
    onUpdate({ hijriDates: [...settings.hijriDates, entry].slice(-30) });
    setName("");
    setGregorian("");
  };

  return (
    <div className="grid gap-4">
      <Panel className="grid gap-3 p-4">
        <p className="text-xs leading-relaxed text-o-muted">
          {t("Add a birthday or anniversary by its Gregorian date; Orbit keeps it by the Hijri date and reminds you that morning each year.")}
        </p>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("Name, e.g. Aisha's birthday")} className={inputClass} />
        <input type="date" value={gregorian} onChange={(event) => setGregorian(event.target.value)} className={inputClass} aria-label={t("Date")} />
        <button
          type="button"
          onClick={add}
          disabled={!name.trim() || !gregorian}
          className="flex h-10 items-center justify-center gap-2 rounded-xl bg-o-accent text-sm font-medium text-o-on-accent disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {t("Add date")}
        </button>
      </Panel>

      {dates.length === 0 ? (
        <Panel>
          <EmptyState icon={CalendarHeart} title={t("No dates yet")} body={t("Your Hijri birthdays and anniversaries will appear here.")} />
        </Panel>
      ) : (
        <Panel className="divide-y divide-o-line overflow-hidden">
          {dates.map(({ date, next }) => {
            const days = next ? Math.round((next.getTime() - today.getTime()) / 86400000) : null;
            return (
              <div key={date.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{date.name}</span>
                  <span className="block text-xs text-o-muted">
                    {date.day} {hijriMonthName(date.month)}
                    {next ? ` · ${formatDay(next, { day: "numeric", month: "long", year: "numeric" })}` : ""}
                  </span>
                </span>
                {days !== null ? (
                  <span className="shrink-0 text-xs font-medium text-o-accent tabular-nums">
                    {days === 0 ? t("Today") : tn("in {n} day", "in {n} days", days)}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => onUpdate({ hijriDates: settings.hijriDates.filter((item) => item.id !== date.id) })}
                  aria-label={t("Remove {place}", { place: date.name })}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-o-faint"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </Panel>
      )}
    </div>
  );
}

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
                <span className="text-sm font-semibold">
                  {t(eclipse.kind === "solar" ? "Solar eclipse" : "Lunar eclipse")} · {t(eclipse.type)}
                </span>
                <span className="text-xs text-o-muted tabular-nums">{Math.round(eclipse.obscuration * 100)}%</span>
              </div>
              <span className="text-xs text-o-muted">
                {formatDay(eclipse.peak, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </span>
              <span className="text-xs text-o-muted tabular-nums">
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
        <p className="text-xs text-o-muted">
          {t("Pray it in congregation at the mosque where you can; the call is “aṣ-ṣalātu jāmiʿah”. al-Bukhārī 1044, Muslim 901.")}
        </p>
      </Panel>
    </div>
  );
}

/* ---------- Mosques nearby ---------- */

type Mosque = { id: string; name: string; latitude: number; longitude: number; distance: number; bearing: number };

function MosquesTool({ latitude, longitude, onUpdate, settings }: ToolsContext) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [mosques, setMosques] = useState<Mosque[]>([]);

  const search = async () => {
    setState("loading");
    try {
      const query = `[out:json][timeout:20];(nwr["amenity"="place_of_worship"]["religion"="muslim"](around:5000,${latitude.toFixed(4)},${longitude.toFixed(4)}););out center 40;`;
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
        .filter((item): item is Mosque => item !== null)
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
        <p className="text-xs leading-relaxed text-o-muted">
          {t("Searches OpenStreetMap for mosques within 5 km. Your approximate position is sent only when you tap Search.")}
        </p>
        <button
          type="button"
          onClick={() => void search()}
          disabled={state === "loading"}
          className="flex h-10 items-center justify-center gap-2 rounded-xl bg-o-accent text-sm font-medium text-o-on-accent disabled:opacity-60"
        >
          {state === "loading" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
          {t("Search")}
        </button>
        {state === "error" ? <p className="text-xs text-o-danger">{t("Couldn't reach OpenStreetMap. Try again in a moment.")}</p> : null}
      </Panel>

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
                <span className="block text-xs text-o-muted tabular-nums">
                  {mosque.distance < 1 ? `${Math.round(mosque.distance * 1000)} m` : `${mosque.distance.toFixed(1)} km`} · {bearingToCompassPoint(mosque.bearing)}
                </span>
              </a>
              <button
                type="button"
                onClick={() => onUpdate({ jamaah: { mosqueName: mosque.name } })}
                className={cn(
                  "h-8 shrink-0 rounded-full px-3 text-xs font-medium",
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

function FlightTool({ settings, timeZone, hour12, fajrAngle, ishaAngle }: ToolsContext) {
  const [fromName, setFromName] = useState("Amsterdam");
  const [toName, setToName] = useState("Dubai");
  const [departure, setDeparture] = useState("");
  const [hours, setHours] = useState("6");
  const [mins, setMins] = useState("30");
  const [result, setResult] = useState<{ rows: ReactNode[]; distance: number } | null>(null);
  const cityOptions = KNOWN_CITIES.map((city) => ({ value: city.name, label: `${city.name}, ${city.country}` }));

  const calculate = async () => {
    const from = KNOWN_CITIES.find((city) => city.name === fromName);
    const to = KNOWN_CITIES.find((city) => city.name === toName);
    if (!from || !to || !departure) return;
    const [fromZone, toZone] = await Promise.all([
      resolveTimeZone(from.latitude, from.longitude).catch(() => timeZone),
      resolveTimeZone(to.latitude, to.longitude).catch(() => timeZone),
    ]);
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
    const minutes = Math.max(10, Number(hours) * 60 + Number(mins));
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
            <span className="block text-xs text-o-muted">
              {t("Qibla {deg}° {dir} from the plane", { deg: Math.round(event.qibla), dir: bearingToCompassPoint(event.qibla) })}
            </span>
          </span>
          <span className="text-end text-xs tabular-nums">
            <span className="block font-medium">
              {formatClock(event.time, fromZone, hour12)} {t("at departure")}
            </span>
            <span className="block text-o-muted">
              {formatClock(event.time, toZone, hour12)} {t("at arrival")}
            </span>
          </span>
        </div>
      )),
    });
  };

  return (
    <div className="grid gap-4">
      <Panel className="grid gap-3 p-4">
        <Row label={t("From")}>
          <NativeSelect label={t("From")} value={fromName} onChange={setFromName} options={cityOptions} />
        </Row>
        <Row label={t("To")}>
          <NativeSelect label={t("To")} value={toName} onChange={setToName} options={cityOptions} />
        </Row>
        <label className="grid gap-1 text-xs text-o-muted">
          {t("Departure (local time at departure)")}
          <input type="datetime-local" value={departure} onChange={(event) => setDeparture(event.target.value)} className={inputClass} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <NumberField label={t("Flight hours")} value={hours} onChange={setHours} />
          <NumberField label={t("Minutes")} value={mins} onChange={setMins} />
        </div>
        <button
          type="button"
          onClick={() => void calculate()}
          disabled={!departure || fromName === toName}
          className="flex h-10 items-center justify-center gap-2 rounded-xl bg-o-accent text-sm font-medium text-o-on-accent disabled:opacity-50"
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
      <p className="px-1 text-[0.6875rem] leading-relaxed text-o-faint">
        {t("Follows the sun along the shortest route; real flight paths differ a little. As a traveller you may shorten and combine prayers, and pray seated if you can't stand.")}
      </p>
    </div>
  );
}
