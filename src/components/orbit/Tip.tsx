import { Lightbulb, X } from "lucide-react";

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
