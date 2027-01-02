import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Toast = {
  id: number;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  /** A second choice, shown before the action ("It was late", next to "Undo"). */
  choice?: { label: string; onAction: () => void };
  /** For a longer message: the buttons go under it when they don't fit beside it. */
  wrap?: boolean;
};

let nextId = 1;
const listeners = new Set<Dispatch<SetStateAction<Toast | null>>>();

/** Shows a short message at the bottom (above the tab bar), optionally with an action like Undo. Returns how to take it away when that action no longer fits. */
// eslint-disable-next-line react-refresh/only-export-components
export function showToast(toast: Omit<Toast, "id">) {
  const next = { ...toast, id: nextId++ };
  for (const listener of listeners) listener(next);
  return () => {
    for (const listener of listeners) listener((shown) => (shown?.id === next.id ? null : shown));
  };
}

/** Rendered once by App. A screen may move it to where it covers nothing you need with `--orbit-toast` and `--orbit-toast-top` (Today: the sky, or over the place and date). The place for it is always there, so a screen reader hears what appears in it. Shows the newest toast for five seconds, or eight when there is something to tap. */
export function ToastHost() {
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    listeners.add(setToast);
    return () => {
      listeners.delete(setToast);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeoutId = window.setTimeout(() => setToast((current) => (current?.id === toast.id ? null : current)), toast.onAction || toast.choice ? 8000 : 5000);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[var(--orbit-toast-top,auto)] bottom-[var(--orbit-toast,calc(env(safe-area-inset-bottom)+84px))] z-50 flex justify-center px-3"
    >
      {toast ? <div key={toast.id} className={cn("orbit-fade pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-o-text px-4 py-3 text-sm text-o-bg shadow-xl", toast.wrap && "flex-wrap justify-end gap-x-5")}>
        <span className={cn("min-w-0 flex-1", toast.wrap && "basis-48")}>{toast.text}</span>
        {toast.choice ? (
          <button
            type="button"
            onClick={() => {
              setToast(null);
              toast.choice?.onAction();
            }}
            className="orbit-touch -my-2 min-h-10 shrink-0 font-semibold underline underline-offset-4"
          >
            {toast.choice.label}
          </button>
        ) : null}
        {toast.onAction ? (
          <button
            type="button"
            onClick={() => {
              // First away with this one: what it does may show the next.
              setToast(null);
              toast.onAction?.();
            }}
            className="orbit-touch -my-2 min-h-10 shrink-0 font-semibold underline underline-offset-4"
          >
            {toast.actionLabel ?? t("Undo")}
          </button>
        ) : null}
      </div> : null}
    </div>
  );
}
