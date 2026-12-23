import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { MapPin, MapPinned, Smartphone, X } from "lucide-react";

import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { EmptyState, Fold, LinkRow } from "@/components/orbit/primitives";
import { QiblaDial } from "@/components/orbit/QiblaDial";
import { QiblaGuide } from "@/components/orbit/QiblaGuide";
import { QiblaScene } from "@/components/orbit/QiblaScene";
import { ShadowDial } from "@/components/orbit/ShadowDial";
import { SkyWindow } from "@/components/orbit/SkyWindow";
import { useDeviceHeading } from "@/hooks/orbit/useDeviceHeading";
import { useNow } from "@/hooks/orbit/useNow";
import type { PrayedPlace } from "@/hooks/orbit/usePrayedPlaces";
import { useSize, useSkyAtTop } from "@/hooks/orbit/useScene";
import { useStoredState, vibrate } from "@/hooks/orbit/useStoredState";
import { t, tn } from "@/lib/i18n";
import {
  bearingToCompassPoint,
  describeBearingFromCardinal,
  distanceToMakkahKm,
  qiblaDirection,
} from "@/lib/orbit/astronomy";
import { moonPhaseAngle, moonPosition, sunPosition } from "@/lib/orbit/celestial";
import { normalizeDegrees, shortestAngleDelta } from "@/lib/orbit/math";
import { magneticDeclination, turnFraction } from "@/lib/orbit/qiblaGuide";
import type { PrayerCalculator } from "@/lib/orbit/schedule";
import { formatDay, getDateInTimeZone } from "@/lib/orbit/time";
import { cn } from "@/lib/utils";

const QiblaGlobe = lazy(() =>
  import("@/components/orbit/QiblaGlobe").then((module) => ({ default: module.QiblaGlobe })),
);

type QiblaViewProps = {
  look: HorizonLook;
  onSkyAtTop?: (atTop: boolean) => void;
  calc: PrayerCalculator;
  latitude: number;
  longitude: number;
  timeZone: string;
  locationLabel: string;
  hour12: boolean;
  places: PrayedPlace[];
  onRemovePlace: (place: PrayedPlace) => void;
  /** Goes to the mosque search; left out in simple mode. */
  onOpenMosques?: () => void;
};

const ALIGNED_DEGREES = 3;
const DIRECTIONS = ["North", "North-east", "East", "South-east", "South", "South-west", "West", "North-west"] as const;
/** The direction in words. */
const directionOf = (bearing: number) => t(DIRECTIONS[Math.round(normalizeDegrees(bearing) / 45) % 8]);

type Section = "guide" | "shadow" | "sky" | "globe" | "places";

export function QiblaView({
  look,
  onSkyAtTop,
  calc,
  latitude,
  longitude,
  timeZone,
  locationLabel,
  hour12,
  places,
  onRemovePlace,
  onOpenMosques,
}: QiblaViewProps) {
  const [ref, { width, height }] = useSize({ width: 375, height: 420 });
  useSkyAtTop(ref, onSkyAtTop);
  const wide = width >= 1024;
  const now = useNow(30000);
  const qibla = qiblaDirection(latitude, longitude);
  const distance = distanceToMakkahKm(latitude, longitude);
  const declination = magneticDeclination(latitude, longitude, now);
  const {
    heading: magneticHeading,
    permissionState,
    isSupported,
    requestPermission,
    source,
    accuracy,
  } = useDeviceHeading(true);

  // Phone compasses point to magnetic north; the Qibla bearing is from true north.
  const heading = magneticHeading === null ? null : normalizeDegrees(magneticHeading + declination);
  const delta = heading === null ? null : shortestAngleDelta(heading, qibla);
  const aligned = delta !== null && Math.abs(delta) < ALIGNED_DEGREES;
  const wasAligned = useRef(false);

  useEffect(() => {
    // A firmer, two-beat buzz when you land on the Qibla.
    if (aligned && !wasAligned.current) vibrate([30, 40, 30]);
    wasAligned.current = aligned;
  }, [aligned]);

  // Haptic guidance: within 45° of the Qibla, short ticks come faster the closer you get (useful in
  // the dark or without looking); the long buzz above marks alignment.
  const [hapticGuide, setHapticGuide] = useStoredState<boolean>("orbit:qibla-haptics", true);
  const closeness = delta === null || aligned || Math.abs(delta) > 45 ? null : Math.ceil(Math.abs(delta) / 5);
  useEffect(() => {
    if (!hapticGuide || closeness === null) return;
    const id = window.setInterval(() => vibrate(6), 140 + closeness * 70);
    return () => window.clearInterval(id);
  }, [hapticGuide, closeness]);

  // iOS asks for motion access once; after that, try to start the compass without the button.
  useEffect(() => {
    if (permissionState === "granted") {
      try {
        localStorage.setItem("orbit:compass-granted", "1");
      } catch {
        // Storage unavailable.
      }
    } else if (permissionState === "idle") {
      let granted = false;
      try {
        granted = localStorage.getItem("orbit:compass-granted") === "1";
      } catch {
        granted = false;
      }
      if (granted) void requestPermission();
    }
  }, [permissionState, requestPermission]);

  const sun = sunPosition(now, latitude, longitude);
  const moon = moonPosition(now, latitude, longitude);
  const live = heading !== null;
  // A computer has no compass to turn on, whatever its browser says.
  const [handheld] = useState(() => typeof window === "undefined" || window.matchMedia("(pointer: coarse)").matches);
  const needsPermission = isSupported && permissionState === "idle" && (handheld || !wide);
  const noCompass = !isSupported || permissionState === "unsupported";

  const [open, setOpen] = useState<Section[]>([]);
  const fold = (key: Section) => ({
    id: `qibla-${key}`,
    open: open.includes(key),
    onToggle: () =>
      setOpen((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key])),
  });
  const show = (key: Section) => {
    setOpen((current) => (current.includes(key) ? current : [...current, key]));
    // After the section has opened, so there is something to scroll to.
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById(`qibla-${key}`)?.scrollIntoView({ block: "start", behavior: "smooth" }),
      ),
    );
  };

  const km = `${distance.toLocaleString("en-GB")} ${t("km to Makkah")}`;
  const title = !live ? `${qibla.toFixed(1)}°` : aligned ? t("Qibla") : t(delta! > 0 ? "Turn right" : "Turn left");
  const subtitle = !live
    ? `${directionOf(qibla)}${t(", ")}${km}`
    : aligned
      ? t("You are facing the Qibla.")
      : tn("{n} degree to the Qibla", "{n} degrees to the Qibla", Math.round(Math.abs(delta!)));

  // What to do when there is no reading.
  const help = live
    ? null
    : permissionState === "denied"
      ? t("Motion access was denied. Enable it in your settings to use the live compass.")
      : needsPermission || noCompass || wide
        ? null
        : t("Hold your phone flat. No reading? Face {dir}.", { dir: describeBearingFromCardinal(qibla) });

  // The quickest way to find it by eye, with whatever is in the sky.
  const guide = (() => {
    const mark =
      sun.altitude > 1
        ? { azimuth: sun.azimuth, sun: true }
        : moon.altitude > 1
          ? { azimuth: moon.azimuth, sun: false }
          : null;
    if (!mark)
      return t("The sun and moon are both down. From north, the Qibla is {dir}.", {
        dir: describeBearingFromCardinal(qibla),
      });
    const turn = shortestAngleDelta(mark.azimuth, qibla);
    const degrees = Math.round(Math.abs(turn));
    const face = t(mark.sun ? "Stand facing the sun, now in the {dir}." : "Stand facing the moon, now in the {dir}.", {
      dir: directionOf(mark.azimuth).toLowerCase(),
    });
    if (degrees < 3) return `${face} ${t("That's the Qibla — no need to turn.")}`;
    return `${face} ${t(turn > 0 ? "The Qibla is {n}° to your right: {fraction}." : "The Qibla is {n}° to your left: {fraction}.", { n: degrees, fraction: turnFraction(degrees) })}`;
  })();

  // A phone with a compass shows what is in front of you; otherwise the view is centred on the Qibla,
  // and a wide screen shows the whole way round with south in the middle.
  const span = live ? (wide ? 180 : 90) : wide ? 360 : 180;
  const nearNorth = qibla < 25 || qibla > 335;
  const center = heading ?? (wide ? (nearNorth ? 0 : 180) : qibla);
  const today = getDateInTimeZone(now, timeZone);
  const prayers = places.reduce((sum, place) => sum + place.prayers, 0);

  return (
    <div className="orbit-fade">
      <section
        ref={ref}
        className={cn("orbit-horizon relative overflow-hidden", look.style === "plain" ? "text-o-text" : "text-white")}
      >
        <QiblaScene
          look={look}
          now={now}
          times={calc(today)}
          width={width}
          height={height}
          horizon={height - (wide ? 96 : 76)}
          up={wide ? 236 : 132}
          scale={wide ? 1.55 : 1}
          center={center}
          span={span}
          qibla={qibla}
          sun={sun}
          moon={{ ...moon, phase: moonPhaseAngle(now) / 360 }}
          south={latitude < 0}
          live={live}
          aligned={aligned}
        />
        <div className="orbit-page relative">
          <div className="flex min-h-11 items-start justify-between gap-4 pt-2 text-[0.9375rem] lg:justify-end">
            <p className="min-w-0 truncate">{t(locationLabel)}</p>
            {live ? <p className="shrink-0 tabular-nums">{km}</p> : null}
          </div>
          <h1 className="mt-4 text-[3.75rem] leading-[0.95] font-medium tracking-[-0.035em] tabular-nums lg:mt-7 lg:text-[6.25rem]">
            <span className="sr-only">{live ? null : `${t("Qibla")}: `}</span>
            <span aria-live="polite">{title}</span>
          </h1>
          <p className="mt-3 text-[1.1875rem] leading-snug tabular-nums lg:mt-5 lg:text-[1.375rem]">{subtitle}</p>
        </div>
        <div className="h-[14.25rem] lg:h-[21.5rem]" />
      </section>

      <div className="orbit-page grid grid-cols-1 items-start gap-8 pt-2 lg:grid-cols-[17.5rem_1fr_1fr] lg:gap-14 lg:pt-8">
        <div className="flex flex-col items-center text-center">
          <QiblaDial
            className="w-52 lg:w-full"
            qibla={qibla}
            heading={heading}
            aligned={aligned}
            sun={sun.altitude > -0.5 ? sun.azimuth : null}
            moon={moon.altitude > 0.5 ? moon.azimuth : null}
          />
          {help ? (
            <p
              className={cn(
                "mt-3 max-w-xs text-[0.9375rem] leading-relaxed",
                permissionState === "denied" ? "text-o-danger" : "text-o-muted",
              )}
              role="status"
            >
              {help}
            </p>
          ) : null}
          {source === "ios-compass" && accuracy !== null && accuracy > 15 ? (
            <div className="mt-3 flex items-center justify-center gap-2 text-sm text-o-danger">
              {/* Animated figure-eight: how to calibrate the compass. */}
              <svg viewBox="0 0 48 24" className="h-6 w-12 shrink-0" aria-hidden="true">
                <path
                  d="M24 12 C 16 2, 4 2, 4 12 C 4 22, 16 22, 24 12 C 32 2, 44 2, 44 12 C 44 22, 32 22, 24 12 Z"
                  className="fill-none stroke-current opacity-30"
                  strokeWidth="2"
                />
                <circle r="3" className="fill-current">
                  <animateMotion
                    dur="2.4s"
                    repeatCount="indefinite"
                    path="M24 12 C 16 2, 4 2, 4 12 C 4 22, 16 22, 24 12 C 32 2, 44 2, 44 12 C 44 22, 32 22, 24 12 Z"
                  />
                </circle>
              </svg>
              <span>
                {t("Low accuracy (±")}
                {Math.round(accuracy)}
                {t("°). Move your phone in a figure-eight, away from metal.")}
              </span>
            </div>
          ) : null}
          {needsPermission ? (
            <button
              type="button"
              onClick={() => void requestPermission()}
              className="mt-5 flex h-11 items-center gap-2 rounded-[0.625rem] bg-o-accent px-5 text-sm font-medium text-o-on-accent transition active:scale-[0.98]"
            >
              <Smartphone className="h-4 w-4" />
              {t("Enable compass")}
            </button>
          ) : null}
          <div className="mt-4 grid w-full max-w-sm grid-cols-2 gap-3 lg:hidden">
            {(
              [
                ["sky", "Use the camera"],
                ["guide", "Without a compass"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => show(key)}
                className="min-h-11 rounded-[0.625rem] border border-o-faint/50 px-2 py-2 text-[0.9375rem] font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-[0.98]"
              >
                {t(label)}
              </button>
            ))}
          </div>
          <p className="mt-4 text-sm leading-relaxed text-o-muted">
            {qibla.toFixed(1)}° {t("from true north")}
            {t(", ")}
            {describeBearingFromCardinal(qibla)}
            {live ? (
              <span className="block">
                {t("Corrected {x} for magnetic north", {
                  x: `${Math.abs(declination).toFixed(1)}° ${bearingToCompassPoint(declination >= 0 ? 90 : 270)}`,
                })}
              </span>
            ) : null}
          </p>
          {live ? (
            <button
              type="button"
              onClick={() => setHapticGuide(!hapticGuide)}
              aria-pressed={hapticGuide}
              className="mt-1 min-h-11 px-3 text-sm font-medium text-o-text underline decoration-o-faint underline-offset-4"
            >
              {hapticGuide ? t("Vibration guide on") : t("Vibration guide off")}
            </button>
          ) : null}
        </div>

        <div>
          <div className="hidden pb-4 lg:block">
            <h2 className="text-[1.375rem] font-medium tracking-tight">{t("Find it without a compass")}</h2>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-o-muted">{guide}</p>
          </div>
          <Fold {...fold("guide")} title={t("By the sun, moon or stars")}>
            <QiblaGuide
              now={now}
              qibla={qibla}
              latitude={latitude}
              longitude={longitude}
              timeZone={timeZone}
              hour12={hour12}
            />
          </Fold>
          <Fold {...fold("shadow")} title={t("By a shadow")}>
            <ShadowDial
              latitude={latitude}
              longitude={longitude}
              timeZone={timeZone}
              hour12={hour12}
              qibla={qibla}
              now={now}
              heading={heading}
            />
          </Fold>
          <Fold {...fold("sky")} title={noCompass ? t("Sky window") : t("With the camera")}>
            <SkyWindow
              latitude={latitude}
              longitude={longitude}
              timeZone={timeZone}
              hour12={hour12}
              qibla={qibla}
              distanceKm={distance}
            />
          </Fold>
        </div>

        <div className="-mt-8 lg:mt-0">
          <div className="hidden pb-4 lg:block">
            <h2 className="text-[1.375rem] font-medium tracking-tight">{t("On your phone")}</h2>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-o-muted">
              {t("Most computers have no compass. Open Orbit on your phone to be guided as you turn.")}
            </p>
          </div>
          {onOpenMosques ? <LinkRow title={t("Mosques nearby")} onClick={onOpenMosques} /> : null}
          <Fold {...fold("globe")} title={t("Path to the Kaaba")}>
            <Suspense fallback={<div className="h-[420px]" />}>
              <QiblaGlobe latitude={latitude} longitude={longitude} locationLabel={locationLabel} places={places} />
            </Suspense>
          </Fold>
          <Fold
            {...fold("places")}
            title={t("Places you've prayed")}
            value={places.length ? tn("{n} place", "{n} places", places.length) : undefined}
          >
            {places.length === 0 ? (
              <EmptyState
                icon={MapPinned}
                title={t("No places yet")}
                body={t(
                  "Each time you mark a prayer as prayed, the place is saved here and appears as a dot on the globe: a diary of where you have faced the Kaaba from.",
                )}
              />
            ) : (
              <>
                <p className="pb-1 text-sm text-o-muted tabular-nums">{tn("{n} prayer", "{n} prayers", prayers)}</p>
                <ul className="divide-y divide-o-line">
                  {places.map((place) => (
                    <li key={place.firstAt} className="flex items-center gap-3 py-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-o-accent-soft text-o-accent">
                        <MapPin className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.9375rem] font-medium">{t(place.label)}</span>
                        <span className="block text-xs text-o-faint tabular-nums">
                          {t("Qibla")} {place.qibla.toFixed(1)}° {bearingToCompassPoint(place.qibla)} ·{" "}
                          {place.distanceKm.toLocaleString("en-GB")} {t("km ·")}{" "}
                          {tn("{n} prayer", "{n} prayers", place.prayers)}
                        </span>
                        <span className="block text-[0.6875rem] text-o-faint">
                          {formatDay(new Date(place.firstAt), { day: "numeric", month: "short", year: "numeric" })}
                          {place.firstAt.slice(0, 10) !== place.lastAt.slice(0, 10)
                            ? ` – ${formatDay(new Date(place.lastAt), { day: "numeric", month: "short", year: "numeric" })}`
                            : ""}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemovePlace(place)}
                        aria-label={t("Remove {place}", { place: t(place.label) })}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-o-faint transition hover:bg-o-surface-2 hover:text-o-text"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Fold>
        </div>
      </div>
    </div>
  );
}
