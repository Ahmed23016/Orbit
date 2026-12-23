import { useExactAlarm } from "@/hooks/orbit/useExactAlarm";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { t } from "@/lib/i18n";
import { calculationMethods } from "@/lib/orbit/constants";
import type { MethodKey } from "@/lib/orbit/types";

/** Something that affects whether the times or alerts are right, with one way to fix it and one to leave it. */
function Notice({
  title,
  text,
  action,
  onAction,
  dismiss,
  onDismiss,
}: {
  title: string;
  text: string;
  action: string;
  onAction: () => void;
  dismiss: string;
  onDismiss: () => void;
}) {
  const button =
    "min-h-10 rounded-[0.625rem] px-3.5 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-95";
  return (
    <div role="note" className="orbit-fade rounded-2xl border border-o-line bg-o-accent-soft p-4">
      <p className="text-[0.9375rem] font-semibold">{title}</p>
      <p className="mt-0.5 text-sm leading-relaxed text-o-muted">{text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onAction} className={`${button} bg-o-accent text-o-on-accent`}>
          {action}
        </button>
        <button type="button" onClick={onDismiss} className={`${button} text-o-text`}>
          {dismiss}
        </button>
      </div>
    </div>
  );
}

/** After moving to a region with another calculation method. */
export function MethodCard({
  method,
  place,
  onUse,
  onKeep,
}: {
  method: MethodKey;
  place: string;
  onUse: () => void;
  onKeep: () => void;
}) {
  const name = t(calculationMethods[method].label);
  return (
    <Notice
      title={t("Check your calculation method")}
      text={t("For {place}, Orbit recommends {method}. Fajr and Isha can differ from your current method.", {
        place: t(place),
        method: name,
      })}
      action={t("Use {method}", { method: name })}
      onAction={onUse}
      dismiss={t("Keep mine")}
      onDismiss={onKeep}
    />
  );
}

/** Android holds alerts back unless "Alarms & reminders" is allowed; offered once on Today. */
export function ExactAlarmCard({ needed }: { needed: boolean }) {
  const [seen, setSeen, loaded] = useStoredState<string[]>("orbit:tips", []);
  const { mayBeLate, allow } = useExactAlarm(needed);
  if (!mayBeLate || !loaded || seen.includes("exact-alarm")) return null;
  return (
    <Notice
      title={t("Allow on-time alerts")}
      text={t("Android may delay alerts by a few minutes. Turn on “Alarms & reminders” for Orbit.")}
      action={t("Allow")}
      onAction={allow}
      dismiss={t("Not now")}
      onDismiss={() => setSeen([...seen, "exact-alarm"])}
    />
  );
}
