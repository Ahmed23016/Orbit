import { showToast } from "@/components/orbit/Toast";
import { t } from "@/lib/i18n";
import { undoOf, valuesBefore, type LookPatch } from "@/lib/orbit/appearance";
import type { SaveConfirmed, SaveResult } from "@/lib/orbit/confirmedSave";

/** Why it wasn't saved, and what helps. */
export const saveProblem = (result: SaveResult) =>
  result === "blocked"
    ? t("Orbit couldn't read your saved settings, so it won't write over them. Close Orbit and open it again.")
    : t("Couldn't save this. Nothing was changed.");

/**
 * Saves a change to how Orbit looks and says so only once it is written, with Undo.
 * `onProblem` returns true when the screen itself shows what went wrong; otherwise a message does.
 */
export async function changeLook(save: SaveConfirmed, patch: LookPatch, said: string, onProblem?: (result: SaveResult) => boolean): Promise<SaveResult> {
  let before: LookPatch = {};
  const result = await save((latest) => {
    before = valuesBefore(patch, latest);
    return (Object.keys(patch) as Array<keyof LookPatch>).some((field) => latest[field] !== patch[field]) ? patch : null;
  });
  if (result === "saved") showToast({ text: said, onAction: () => void undoLook(save, before, patch) });
  else if (result !== "unchanged" && !onProblem?.(result)) {
    showToast({
      text: saveProblem(result),
      ...(result === "failed" ? { actionLabel: t("Try again"), onAction: () => void changeLook(save, patch, said) } : {}),
    });
  }
  return result;
}

async function undoLook(save: SaveConfirmed, before: LookPatch, applied: LookPatch) {
  const result = await save((latest) => undoOf(before, applied, latest));
  if (result === "saved") showToast({ text: t("It is as it was before.") });
  else if (result === "unchanged") showToast({ text: t("It was changed again since, so nothing was put back.") });
  else {
    showToast({
      text: result === "blocked" ? saveProblem(result) : t("Couldn't undo this. The change is still there."),
      ...(result === "failed" ? { actionLabel: t("Try again"), onAction: () => void undoLook(save, before, applied) } : {}),
    });
  }
}
