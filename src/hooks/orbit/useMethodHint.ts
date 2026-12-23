import { useEffect } from "react";

import { useStoredState } from "@/hooks/orbit/useStoredState";
import { recommendMethod } from "@/lib/orbit/constants";
import type { MethodKey } from "@/lib/orbit/types";

/**
 * After moving to a region that follows another calculation method: which one, until it is used or
 * turned down. The last recommendation that was settled is kept, so someone who chose their own
 * method at home isn't asked about it, only about a new region.
 */
export function useMethodHint({
  enabled,
  timeZone,
  method,
}: {
  enabled: boolean;
  timeZone: string;
  method: MethodKey;
}): { method: MethodKey | null; keep: () => void } {
  const recommended = recommendMethod(timeZone);
  const [settled, setSettled, loaded] = useStoredState<string>("orbit:method-settled", "");
  const settles = enabled && loaded && settled !== recommended && (settled === "" || method === recommended);

  useEffect(() => {
    if (settles) setSettled(recommended);
  }, [settles, recommended, setSettled]);

  const asks = enabled && loaded && settled !== "" && settled !== recommended && method !== recommended;
  return { method: asks ? recommended : null, keep: () => setSettled(recommended) };
}
