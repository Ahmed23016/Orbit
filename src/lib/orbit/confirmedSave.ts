import type { AppSettings, SettingsPatch } from "./settings";

/** "blocked": the stored settings couldn't be read, so writing would destroy them. "unchanged": there was nothing to write. */
export type SaveResult = "saved" | "failed" | "blocked" | "unchanged";

/** Works out the change from the settings as they are at that moment. Null when there is nothing to change. */
export type Change = (latest: AppSettings) => SettingsPatch | null;
export type SaveConfirmed = (change: Change) => Promise<SaveResult>;

/**
 * Settings that only count once they are written. The storage goes first and the app follows, so what is
 * on the screen is never more than what is kept. One at a time, in the order they were asked for.
 */
export function confirmedSaver({
  latest,
  merge,
  write,
  accept,
}: {
  latest: () => AppSettings;
  merge: (settings: AppSettings, patch: SettingsPatch) => AppSettings;
  write: (settings: AppSettings) => Promise<Exclude<SaveResult, "unchanged">>;
  /** The settings were written: the app shows them from now on. */
  accept: (settings: AppSettings) => void;
}): SaveConfirmed {
  let line: Promise<unknown> = Promise.resolve();
  return (change) => {
    const run = line.then(async (): Promise<SaveResult> => {
      for (;;) {
        const before = latest();
        const patch = change(before);
        if (!patch) return "unchanged";
        const next = merge(before, patch);
        const result = await write(next);
        if (result !== "saved") return result;
        // Something else was changed while this was being written: once more, with both.
        if (latest() !== before) continue;
        accept(next);
        return "saved";
      }
    });
    line = run.catch(() => {});
    return run;
  };
}
