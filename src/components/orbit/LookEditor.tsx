import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Moon, Sun, X } from "lucide-react";

import { changeLook, saveProblem } from "@/components/orbit/changeLook";
import { Segmented } from "@/components/orbit/primitives";
import { useModal } from "@/hooks/orbit/useModal";
import { t } from "@/lib/i18n";
import type { LookPatch } from "@/lib/orbit/appearance";
import type { SaveConfirmed, SaveResult } from "@/lib/orbit/confirmedSave";
import type { PreviewScene } from "@/lib/orbit/sampleDay";
import { cn } from "@/lib/utils";

const BUTTON =
  "min-h-12 flex-1 rounded-xl px-4 text-base font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent focus-visible:ring-offset-2 focus-visible:ring-offset-o-bg active:scale-[0.98]";

/**
 * A full screen to change how Today looks under a sample of it. What is chosen is a draft of the screen inside it:
 * `changes` is all that Apply writes, and closing in any other way leaves Orbit as it was.
 */
export function LookEditor({
  title,
  changes,
  summary,
  said,
  isDefault,
  onDefaults,
  onSave,
  onClose,
  sampleNote,
  sampleText,
  sample,
  stage,
  scene,
  onScene,
  className,
  children,
}: {
  title: string;
  changes: LookPatch;
  /** The whole draft in words, read with the Apply button. */
  summary: string;
  /** Said once it is written. */
  said: string;
  isDefault: boolean;
  onDefaults: () => void;
  onSave: SaveConfirmed;
  onClose: () => void;
  sampleNote: string;
  /** What the sample shows, for who can't see it. */
  sampleText: string;
  sample: ReactNode;
  /** The part of the sample that scrolls. */
  stage?: RefObject<HTMLDivElement | null>;
  scene: PreviewScene;
  onScene: (scene: PreviewScene) => void;
  className?: string;
  children: ReactNode;
}) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<{ what: SaveResult; of: string } | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const open = useRef(true);
  useModal(dialog, close);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const changed = Object.keys(changes).length > 0;
  // What went wrong was about that choice; another one hasn't been tried yet.
  const choice = JSON.stringify(changes);
  const failed = problem?.of === choice ? problem.what : null;
  const apply = async () => {
    if (saving || !changed) return;
    setSaving(true);
    setProblem(null);
    // Someone who left while it was being saved is told in a message instead.
    const result = await changeLook(onSave, changes, said, (what) => {
      if (open.current) setProblem({ what, of: choice });
      return open.current;
    });
    if (!open.current) return;
    setSaving(false);
    if (result === "saved" || result === "unchanged") onClose();
  };

  return (
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="look-editor-title" className={cn("orbit-editor fixed inset-0 z-50 bg-o-bg text-o-text", className)}>
      <header className="orbit-editor-head flex min-h-14 items-center gap-2 border-b border-o-line">
        <button
          ref={close}
          type="button"
          onClick={onClose}
          aria-label={t("Close without applying")}
          className="-ms-2.5 grid h-11 w-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70"
        >
          <X className="h-5 w-5" />
        </button>
        <h2 id="look-editor-title" className="flex-1 text-[1.0625rem] leading-tight font-medium">
          {title}
        </h2>
        <button
          type="button"
          aria-disabled={isDefault || saving}
          onClick={() => !isDefault && !saving && onDefaults()}
          className={cn(
            "min-h-11 min-w-0 rounded-lg px-1 text-end text-[0.9375rem] leading-tight font-medium outline-none focus-visible:ring-2 focus-visible:ring-o-accent",
            isDefault ? "text-o-muted" : "text-o-accent active:opacity-70",
          )}
        >
          {t("Use defaults")}
        </button>
      </header>

      <section aria-label={t("Sample preview")} className="orbit-editor-sample @container flex min-h-0 min-w-0 flex-col">
        <div className="flex items-center justify-between gap-x-2 px-[1.375rem] py-1.5">
          <p className="min-w-0 flex-1 text-[0.8125rem] leading-snug text-o-muted">
            <span className="font-medium text-o-text">{t("Sample preview")}</span>
            <span className="block">{sampleNote}</span>
          </p>
          <Segmented
            label={t("Time of day in the sample")}
            mark
            value={scene}
            onChange={onScene}
            options={[
              { value: "day", label: t("Daytime"), icon: Sun },
              { value: "night", label: t("Night"), icon: Moon },
            ]}
            className="w-[7.25rem] shrink-0 @min-[21rem]:w-44"
          />
        </div>
        <p className="sr-only">{sampleText}</p>
        <div ref={stage} tabIndex={0} role="group" aria-label={t("Sample, scrolls")} className="orbit-editor-stage min-h-0 flex-1 overflow-y-auto overscroll-contain border-y border-o-line outline-none focus-visible:ring-2 focus-visible:ring-o-accent focus-visible:ring-inset">
          {sample}
        </div>
      </section>

      <div className="orbit-editor-choices orbit-flat min-h-0 min-w-0 overflow-y-auto overscroll-contain" inert={saving}>
        <div className="px-[1.375rem] py-1">{children}</div>
      </div>

      <footer className="orbit-editor-foot border-t border-o-line">
        <p role="alert" className={cn("text-[0.9375rem] leading-snug text-o-danger", failed && "pb-3")}>
          {failed ? `${saveProblem(failed)} ${t("Your choice is still here.")}` : null}
        </p>
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className={cn(BUTTON, "bg-o-surface-2 text-o-text")}>
            {t("Cancel")}
          </button>
          <button
            type="button"
            aria-disabled={!changed || saving}
            onClick={() => void apply()}
            className={cn(BUTTON, changed ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-muted")}
          >
            {saving ? t("Saving…") : failed ? t("Try again") : t("Apply")}
            <span className="sr-only">{`${t(", ")}${changed ? summary : t("nothing changed yet")}`}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
