import { Lightbulb, Sparkles, X } from "lucide-react";

import { useStoredState } from "@/hooks/orbit/useStoredState";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * A one-time hint for something that isn't obvious from the screen (a tap target, a hold gesture).
 * Once dismissed it never shows again. Seen ids live in `orbit:tips`.
 */
export function Tip({ id, text, className }: { id: string; text: string; className?: string }) {
  const [seen, setSeen, loaded] = useStoredState<string[]>("orbit:tips", []);
  if (!loaded || seen.includes(id)) return null;

  return (
    <div
      role="note"
      className={cn(
        "orbit-fade flex items-start gap-2.5 rounded-2xl border border-o-line bg-o-accent-soft px-3 py-2.5 text-xs leading-relaxed",
        className
      )}
    >
      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-o-accent" />
      <span className="min-w-0 flex-1 text-o-text">{text}</span>
      <button
        type="button"
        onClick={() => setSeen([...seen, id])}
        aria-label={t("Got it")}
        className="orbit-touch -m-1 grid h-6 w-6 shrink-0 place-items-center rounded-full text-o-muted"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

const WHATS_NEW = [
  "Today shows what is coming in the sky, and what is now below it, with the day's five prayers in one row.",
  "Tap a prayer in the row to mark it. The whole timetable, with sunrise, is under All times.",
  "Alerts are set much further ahead, and times follow more countries' own calculation.",
  "Qibla says for which place it is, and when you seem to be somewhere else.",
  "Your records are no longer copied to Google. Save a backup now and then, in Settings.",
];

export function WhatsNewLines() {
  return (
    <ul className="mt-2 grid gap-1.5 text-sm leading-relaxed text-o-text">
      {WHATS_NEW.map((line) => (
        <li key={line} className="flex gap-2">
          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-o-accent" />
          {t(line)}
        </li>
      ))}
    </ul>
  );
}

/** Simple mode's card, shown once after an update to people who used an earlier version (fresh installs get onboarding). */
export function WhatsNew({ version, show }: { version: string; show: boolean }) {
  const [seenVersion, setSeenVersion, loaded] = useStoredState<string>("orbit:seen-version", "");
  if (!loaded || !show || seenVersion === version) return null;
  return (
    <div role="note" className="orbit-fade rounded-3xl border border-o-line bg-o-accent-soft p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-o-accent" />
          {t("New in Orbit {version}", { version })}
        </div>
        <button
          type="button"
          onClick={() => setSeenVersion(version)}
          aria-label={t("Got it")}
          className="orbit-touch grid h-7 w-7 place-items-center rounded-full text-o-muted"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <WhatsNewLines />
    </div>
  );
}

/** Settings button: brings every one-time tip back. */
export function ReplayTipsButton() {
  const [seen, setSeen] = useStoredState<string[]>("orbit:tips", []);
  return (
    <button
      type="button"
      disabled={seen.length === 0}
      onClick={() => setSeen([])}
      className="orbit-touch h-9 rounded-full bg-o-surface-2 px-3 text-xs font-medium text-o-muted transition active:scale-95 disabled:opacity-50"
    >
      {seen.length === 0 ? t("Tips are on") : t("Show tips again")}
    </button>
  );
}
