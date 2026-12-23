import { useId, useState, type ReactNode } from "react";

import { t, tn } from "@/lib/i18n";
import { formatDay } from "@/lib/orbit/time";
import { parseBackup, restoreBackup, summarizeBackup, type Backup } from "@/services/backup";

/**
 * Choosing a backup file, seeing what is in it and putting it back. `children` draws the button;
 * `idle` shows below it while there is nothing to confirm.
 */
export function RestoreBackup({
  children,
  idle,
  className = "px-4 py-4",
}: {
  children: (choose: () => void) => ReactNode;
  idle?: ReactNode;
  className?: string;
}) {
  const fieldId = useId();
  const [error, setError] = useState("");
  const [pending, setPending] = useState<{ backup: Backup; summary: ReturnType<typeof summarizeBackup> } | null>(null);

  const onFile = async (file: File | undefined) => {
    setError("");
    setPending(null);
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      setPending({ backup, summary: summarizeBackup(backup) });
    } catch (problem) {
      setError(t(problem instanceof Error ? problem.message : "Couldn't read that file."));
    }
  };

  return (
    <>
      {children(() => document.getElementById(fieldId)?.click())}
      <input
        id={fieldId}
        type="file"
        aria-label={t("Restore a backup")}
        className="hidden"
        onChange={(event) => {
          void onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {pending ? (
        <div className={`grid gap-3 ${className}`}>
          <div className="text-base">
            {t("Backup from")}{" "}
            <span className="font-medium">
              {formatDay(pending.summary.createdAt, { day: "numeric", month: "long", year: "numeric" })}
            </span>
            : {tn("{n} prayer logged", "{n} prayers logged", pending.summary.prayersLogged)},{" "}
            {tn("{n} place", "{n} places", pending.summary.places)}
            {pending.summary.hasSettings ? t(", settings") : ""}.
          </div>
          <p className="text-[0.8125rem] text-o-muted">{t("Restoring replaces what is on this device now.")}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setPending(null)} className="h-10 rounded-xl bg-o-surface-2 text-sm font-medium">
              {t("Cancel")}
            </button>
            <button
              type="button"
              onClick={() => void restoreBackup(pending.backup)}
              className="h-10 rounded-xl bg-o-accent text-sm font-medium text-o-on-accent"
            >
              {t("Restore")}
            </button>
          </div>
        </div>
      ) : error ? (
        <p role="alert" className={`text-sm text-o-danger ${className}`}>
          {error}
        </p>
      ) : (
        idle
      )}
    </>
  );
}
