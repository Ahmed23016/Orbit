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
        className="-m-1 grid h-6 w-6 shrink-0 place-items-center rounded-full text-o-muted"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

const WHATS_NEW = [
  "Your prayers can be paused for days you don't pray, such as during menstruation. Look under Your prayers.",
  "Travelling: Orbit waits for the later prayer before asking, and you can mark combined prayers together.",
  "In Ramadan, Orbit asks about yesterday's fast if you didn't mark it.",
  "If you pray Dhuhr on Fridays, you can say so in Settings → Ramadan & Jumuʿah.",
];

/** Shown once after an update to people who used an earlier version (fresh installs get onboarding). */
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
          className="grid h-7 w-7 place-items-center rounded-full text-o-muted"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="mt-2 grid gap-1.5 text-xs leading-relaxed text-o-text">
        {WHATS_NEW.map((line) => (
          <li key={line} className="flex gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-o-accent" />
            {t(line)}
          </li>
        ))}
      </ul>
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
      className="h-9 rounded-full bg-o-surface-2 px-3 text-xs font-medium text-o-muted transition active:scale-95 disabled:opacity-50"
    >
      {seen.length === 0 ? t("Tips are on") : t("Show tips again")}
    </button>
  );
}
