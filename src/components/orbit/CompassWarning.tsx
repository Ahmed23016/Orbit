import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { compassProblem, type MagneticState } from "@/lib/orbit/compass";
import { onMagneticState } from "@/services/nativeBridge";

/** Says when the compass can't be trusted, and what to do about it. `degrees` is an iPhone's own error. */
export function CompassWarning({ active, degrees, className }: { active: boolean; degrees: number | null; className?: string }) {
  const [magnetic, setMagnetic] = useState<MagneticState | null>(null);
  useEffect(() => (active ? onMagneticState(setMagnetic) : undefined), [active]);

  const now = active ? compassProblem(degrees, magnetic) : null;
  // Sensors start unsure of themselves: only what lasts a moment is worth saying.
  const kind = now?.kind ?? null;
  const [lasting, setLasting] = useState<typeof kind>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setLasting(kind), kind ? 1500 : 400);
    return () => window.clearTimeout(id);
  }, [kind]);
  const problem = now && now.kind === lasting ? now : null;
  return (
    <div role="status" className={className}>
      {problem ? (
        <div className="flex items-center justify-center gap-2 text-sm text-o-danger">
          {/* Animated figure-eight: how to calibrate the compass. */}
          <svg viewBox="0 0 48 24" className={cn("h-6 w-12 shrink-0", problem.kind === "metal" && "hidden")} aria-hidden="true">
            <path
              d="M24 12 C 16 2, 4 2, 4 12 C 4 22, 16 22, 24 12 C 32 2, 44 2, 44 12 C 44 22, 32 22, 24 12 Z"
              className="fill-none stroke-current opacity-30"
              strokeWidth="2"
            />
            <circle r="3" className="fill-current">
              <animateMotion
                dur="2.4s"
                repeatCount="indefinite"
                path="M24 12 C 16 2, 4 2, 4 12 C 4 22, 16 22, 24 12 C 32 2, 44 2, 44 12 C 44 22, 32 22, 24 12 Z"
              />
            </circle>
          </svg>
          <span>
            {problem.kind === "metal"
              ? t("Metal or a magnet nearby disturbs the compass. Move away from it, or take off a magnetic case.")
              : problem.degrees === null
                ? t("The compass isn't accurate yet. Move your phone in a figure-eight, away from metal.")
                : t("The compass may be {n}° off. Move your phone in a figure-eight, away from metal.", { n: problem.degrees })}
          </span>
        </div>
      ) : null}
    </div>
  );
}
