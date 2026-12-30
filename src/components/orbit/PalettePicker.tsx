import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { PALETTES, paletteFor, type PaletteKey } from "@/lib/orbit/palettes";

/** The mode the app is showing right now (the "dark" class is set from the theme setting). */
const currentMode = (): "light" | "dark" =>
  typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light";

/** A palette's swatch: its background, a slice of its card colour, and its accent in the middle. */
function Swatch({ palette, mode, chosen }: { palette: PaletteKey; mode: "light" | "dark"; chosen: boolean }) {
  const tokens = paletteFor(palette)[mode];
  return (
    <span
      aria-hidden="true"
      className="relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full ring-1 ring-black/10"
      style={{ background: tokens.bg }}
    >
      <span className="absolute inset-y-0 end-0 w-1/2" style={{ background: tokens.surface2 }} />
      <span
        className={cn("relative grid place-items-center rounded-full", chosen ? "h-5 w-5" : "h-3.5 w-3.5")}
        style={{ background: tokens.accent, color: tokens.onAccent }}
      >
        {chosen ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
      </span>
    </span>
  );
}

/**
 * Colour palettes, each with its name (Settings → Appearance).
 */
export function PalettePicker({
  value,
  onChange,
  dark,
}: {
  value: PaletteKey;
  onChange: (palette: PaletteKey) => void;
  /** The theme showing now; without it, the one on the page. */
  dark?: boolean;
}) {
  const mode = dark === undefined ? currentMode() : dark ? "dark" : "light";
  return (
    <div className="px-4 py-4">
      <div className="text-base">{t("Colours")}</div>
      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2" role="radiogroup" aria-label={t("Colours")}>
        {PALETTES.map((palette) => {
          const active = palette.key === value;
          return (
            <button
              key={palette.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(palette.key)}
              className={cn(
                "flex items-center gap-1.5 rounded-2xl border p-1.5 text-start outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-[0.97]",
                active ? "border-o-accent bg-o-accent-soft" : "border-o-line bg-o-surface-2/50"
              )}
            >
              <Swatch palette={palette.key} mode={mode} chosen={active} />
              <span className={cn("min-w-0 text-xs font-medium [overflow-wrap:anywhere]", active ? "text-o-text" : "text-o-muted")}>{t(palette.name)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
