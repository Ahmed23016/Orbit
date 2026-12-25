import { t } from "@/lib/i18n";
import type { QiblaPlace } from "@/lib/orbit/placeCheck";

const BUTTON =
  "orbit-touch min-h-10 rounded-[0.625rem] px-3.5 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-95 disabled:opacity-60";

/**
 * For which place the direction is. Quiet while nothing points to a move, plain when something does,
 * and gone when the phone is there. It can't be put away: a wrong direction shouldn't go unnoticed.
 */
export function QiblaPlaceNote({
  status,
  place,
  isLocating,
  error,
  onLocate,
  onChoose,
}: {
  status: QiblaPlace;
  place: string;
  isLocating: boolean;
  /** Why the phone's location couldn't be used. */
  error: string;
  onLocate: () => void;
  onChoose: () => void;
}) {
  if (status.kind === "here") return null;
  const name = t(place);
  const locate = isLocating ? t("Finding your location…") : t("Use my location");
  const problem = error ? (
    <p role="alert" className="mt-1 text-sm leading-relaxed text-o-danger">
      {error}
    </p>
  ) : null;

  if (status.kind === "unsure" && !error) {
    return (
      <p className="flex flex-wrap items-center justify-center gap-x-2 text-sm text-o-muted lg:justify-start">
        <span>{t("Direction for {place}.", { place: name })}</span>
        <button
          type="button"
          disabled={isLocating}
          onClick={onLocate}
          className="min-h-11 rounded-lg px-1 font-medium text-o-text underline decoration-o-faint underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-o-accent disabled:opacity-60"
        >
          {isLocating ? locate : t("Somewhere else?")}
        </button>
      </p>
    );
  }

  return (
    <div role="note" className="orbit-fade rounded-2xl border border-o-line bg-o-accent-soft p-4 lg:max-w-2xl">
      <p className="text-[0.9375rem] font-semibold">{t("This direction is for {place}", { place: name })}</p>
      {status.kind === "unsure" ? null : (
        <p className="mt-0.5 text-sm leading-relaxed text-o-muted">
          {status.kind === "away"
            ? t("You seem to be about {km} km from there. Where you are, the Qibla is {n}° different.", {
                km: Math.round(status.km).toLocaleString("en-GB"),
                n: Math.round(status.degrees),
              })
            : t("This device is set to another time zone. If you have travelled, the Qibla is different where you are.")}
        </p>
      )}
      {problem}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={isLocating} onClick={onLocate} className={`${BUTTON} bg-o-accent text-o-on-accent`}>
          {locate}
        </button>
        <button type="button" onClick={onChoose} className={`${BUTTON} text-o-text`}>
          {t("Change place")}
        </button>
      </div>
    </div>
  );
}
