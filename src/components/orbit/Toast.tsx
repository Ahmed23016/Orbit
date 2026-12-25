import { useEffect, useState } from "react";

import { t } from "@/lib/i18n";

type Toast = {
  id: number;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  /** A second choice, shown before the action ("It was late", next to "Undo"). */
  choice?: { label: string; onAction: () => void };
};

let nextId = 1;
const listeners = new Set<(toast: Toast | null) => void>();

/** Shows a short message at the bottom (above the tab bar), optionally with an action like Undo. */
// eslint-disable-next-line react-refresh/only-export-components
export function showToast(toast: Omit<Toast, "id">) {
  const next = { ...toast, id: nextId++ };
  for (const listener of listeners) listener(next);
}

/** Rendered once by App. A screen may lift it over a part without buttons with `--orbit-toast` (Today: the sky). Shows the newest toast for five seconds, or eight when there is something to tap. */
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

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="orbit-fade fixed inset-x-0 bottom-[var(--orbit-toast,calc(env(safe-area-inset-bottom)+84px))] z-50 flex justify-center px-4"
    >
      <div className="flex max-w-md items-center gap-3 rounded-2xl bg-o-text px-4 py-3 text-sm text-o-bg shadow-xl">
        <span className="min-w-0 flex-1">{toast.text}</span>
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
              toast.onAction?.();
              setToast(null);
            }}
            className="orbit-touch -my-2 min-h-10 shrink-0 font-semibold underline underline-offset-4"
          >
            {toast.actionLabel ?? t("Undo")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
