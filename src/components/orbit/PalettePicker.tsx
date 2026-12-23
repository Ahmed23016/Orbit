import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { PALETTES, paletteFor, type PaletteKey } from "@/lib/orbit/palettes";

/** The mode the app is showing right now (the "dark" class is set from the theme setting). */
const currentMode = (): "light" | "dark" =>
  typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light";

/** A palette's swatch: its background, a slice of its card colour, and its accent in the middle. */
function Swatch({ palette, mode, size = "h-9 w-9" }: { palette: PaletteKey; mode: "light" | "dark"; size?: string }) {
  const tokens = paletteFor(palette)[mode];
  return (
    <span
      aria-hidden="true"
      className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full ring-1 ring-black/10", size)}
      style={{ background: tokens.bg }}
    >
      <span className="absolute inset-y-0 end-0 w-1/2" style={{ background: tokens.surface2 }} />
      <span className="relative h-3.5 w-3.5 rounded-full" style={{ background: tokens.accent }} />
    </span>
  );
}

/**
 * Colour palettes. `compact` is a single row of swatches with the chosen name beneath (onboarding);
 * the full version labels each one (Settings → Appearance).
 */
export function PalettePicker({
  value,
  onChange,
  compact = false,
  dark,
}: {
  value: PaletteKey;
  onChange: (palette: PaletteKey) => void;
  compact?: boolean;
  /** The theme showing now; without it, the one on the page. */
  dark?: boolean;
}) {
  const mode = dark === undefined ? currentMode() : dark ? "dark" : "light";
  if (compact) {
    return (
      <div>
        <div className="flex justify-between gap-1 px-1" role="radiogroup" aria-label={t("Colours")}>
          {PALETTES.map((palette) => {
            const active = palette.key === value;
            return (
              <button
                key={palette.key}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={t(palette.name)}
                onClick={() => onChange(palette.key)}
                className={cn(
                  "grid h-12 w-12 min-w-0 place-items-center rounded-full transition active:scale-90",
                  active ? "ring-2 ring-o-accent ring-offset-2 ring-offset-o-bg" : ""
                )}
              >
                <Swatch palette={palette.key} mode={mode} size="h-10 w-10" />
              </button>
            );
          })}
        </div>
        <div className="mt-2 text-center text-xs text-o-muted">{t(paletteFor(value).name)}</div>
      </div>
    );
  }
  return (
    <div className="px-4 py-4">
      <div className="text-base">{t("Colours")}</div>
      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(6.6rem,1fr))] gap-2" role="radiogroup" aria-label={t("Colours")}>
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
                "flex items-center gap-1.5 rounded-2xl border p-1.5 text-start transition active:scale-[0.97]",
                active ? "border-o-accent bg-o-accent-soft" : "border-o-line bg-o-surface-2/50"
              )}
            >
              <Swatch palette={palette.key} mode={mode} />
              <span className={cn("min-w-0 truncate text-xs font-medium", active ? "text-o-text" : "text-o-muted")}>{t(palette.name)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
