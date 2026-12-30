/**
 * Colour palettes. Each sets the app's eleven colour tokens (the `--o-*` CSS variables every screen
 * uses) for light and dark. Neutrals carry a faint tint of the accent so each palette feels whole;
 * a test checks that every text colour stays readable (WCAG AA, 4.5:1) on every surface.
 */

export type PaletteKey = "sand" | "sage" | "ocean" | "clay" | "dusk" | "graphite";

export type PaletteTokens = {
  bg: string;
  surface: string;
  surface2: string;
  line: string;
  text: string;
  muted: string;
  faint: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  danger: string;
};

export type Palette = { key: PaletteKey; name: string; light: PaletteTokens; dark: PaletteTokens };

export const PALETTES: Palette[] = [
  {
    key: "sand",
    name: "Sand",
    light: {
      bg: "#f5f4f0",
      surface: "#ffffff",
      surface2: "#eeece6",
      line: "rgba(24, 24, 32, 0.08)",
      text: "#17181c",
      muted: "#5f6570",
      faint: "#626873",
      accent: "#8a5f10",
      accentSoft: "rgba(176, 124, 28, 0.11)",
      onAccent: "#ffffff",
      danger: "#b93c0a",
    },
    dark: {
      bg: "#0b0d12",
      surface: "#14171f",
      surface2: "#1d212b",
      line: "rgba(255, 255, 255, 0.07)",
      text: "#eef0f3",
      muted: "#9aa1ad",
      faint: "#868d9a",
      accent: "#e3bd72",
      accentSoft: "rgba(227, 189, 114, 0.12)",
      onAccent: "#17130a",
      danger: "#fb923c",
    },
  },
  {
    key: "sage",
    name: "Sage",
    light: {
      bg: "#f2f5f1",
      surface: "#ffffff",
      surface2: "#e7ece4",
      line: "rgba(20, 36, 26, 0.08)",
      text: "#151a16",
      muted: "#56605a",
      faint: "#5e6861",
      accent: "#2f6b48",
      accentSoft: "rgba(47, 107, 72, 0.1)",
      onAccent: "#ffffff",
      danger: "#b93c0a",
    },
    dark: {
      bg: "#0a0f0c",
      surface: "#121a15",
      surface2: "#1a241e",
      line: "rgba(255, 255, 255, 0.07)",
      text: "#ebf1ed",
      muted: "#9aa89f",
      faint: "#85948b",
      accent: "#8fd1a8",
      accentSoft: "rgba(143, 209, 168, 0.12)",
      onAccent: "#0b1a11",
      danger: "#fb923c",
    },
  },
  {
    key: "ocean",
    name: "Ocean",
    light: {
      bg: "#f1f4f8",
      surface: "#ffffff",
      surface2: "#e5eaf1",
      line: "rgba(16, 28, 48, 0.08)",
      text: "#141922",
      muted: "#566072",
      faint: "#5c6679",
      accent: "#2a5cad",
      accentSoft: "rgba(42, 92, 173, 0.1)",
      onAccent: "#ffffff",
      danger: "#b93c0a",
    },
    dark: {
      bg: "#090d15",
      surface: "#111724",
      surface2: "#192131",
      line: "rgba(255, 255, 255, 0.07)",
      text: "#ecf0f7",
      muted: "#9aa5b8",
      faint: "#8490a5",
      accent: "#90b6f5",
      accentSoft: "rgba(144, 182, 245, 0.12)",
      onAccent: "#0a1426",
      danger: "#fb923c",
    },
  },
  {
    key: "clay",
    name: "Clay",
    light: {
      bg: "#f7f3f0",
      surface: "#ffffff",
      surface2: "#efe7e2",
      line: "rgba(40, 22, 16, 0.08)",
      text: "#1c1615",
      muted: "#655d5a",
      faint: "#69615e",
      accent: "#a44c31",
      accentSoft: "rgba(164, 76, 49, 0.1)",
      onAccent: "#ffffff",
      danger: "#b3261e",
    },
    dark: {
      bg: "#110c0b",
      surface: "#1b1514",
      surface2: "#261e1c",
      line: "rgba(255, 255, 255, 0.07)",
      text: "#f4eeec",
      muted: "#ada09c",
      faint: "#978a86",
      accent: "#eda68d",
      accentSoft: "rgba(237, 166, 141, 0.12)",
      onAccent: "#220f08",
      danger: "#f87171",
    },
  },
  {
    key: "dusk",
    name: "Dusk",
    light: {
      bg: "#f5f4f8",
      surface: "#ffffff",
      surface2: "#ebe9f2",
      line: "rgba(28, 22, 48, 0.08)",
      text: "#18171f",
      muted: "#5f5b6e",
      faint: "#6b677a",
      accent: "#6249ad",
      accentSoft: "rgba(98, 73, 173, 0.1)",
      onAccent: "#ffffff",
      danger: "#b93c0a",
    },
    dark: {
      bg: "#0d0c13",
      surface: "#16141f",
      surface2: "#1f1c2b",
      line: "rgba(255, 255, 255, 0.07)",
      text: "#efedf5",
      muted: "#a39eb4",
      faint: "#8e889f",
      accent: "#baa8f3",
      accentSoft: "rgba(186, 168, 243, 0.12)",
      onAccent: "#150f2a",
      danger: "#fb923c",
    },
  },
  {
    key: "graphite",
    name: "Graphite",
    light: {
      bg: "#f4f4f3",
      surface: "#ffffff",
      surface2: "#ebebea",
      line: "rgba(0, 0, 0, 0.08)",
      text: "#161616",
      muted: "#5c5c5c",
      faint: "#686868",
      accent: "#1d1d1d",
      accentSoft: "rgba(0, 0, 0, 0.06)",
      onAccent: "#ffffff",
      danger: "#b93c0a",
    },
    dark: {
      bg: "#0c0c0c",
      surface: "#161616",
      surface2: "#202020",
      line: "rgba(255, 255, 255, 0.08)",
      text: "#f1f1f1",
      muted: "#a3a3a3",
      faint: "#8c8c8c",
      accent: "#f1f1f1",
      accentSoft: "rgba(255, 255, 255, 0.09)",
      onAccent: "#111111",
      danger: "#fb923c",
    },
  },
];

export const paletteFor = (key: string): Palette => PALETTES.find((palette) => palette.key === key) ?? PALETTES[0];

const CSS_NAMES: Record<keyof PaletteTokens, string> = {
  bg: "--o-bg",
  surface: "--o-surface",
  surface2: "--o-surface-2",
  line: "--o-line",
  text: "--o-text",
  muted: "--o-muted",
  faint: "--o-faint",
  accent: "--o-accent",
  accentSoft: "--o-accent-soft",
  onAccent: "--o-on-accent",
  danger: "--o-danger",
};

/** A palette for one part of the page, as its style: everything inside takes these colours. */
export const paletteVars = (tokens: PaletteTokens): Record<string, string> =>
  Object.fromEntries((Object.entries(CSS_NAMES) as Array<[keyof PaletteTokens, string]>).map(([token, name]) => [name, tokens[token]]));

/** Puts a palette on the page (the CSS defaults are Sand); returns its tokens for native chrome. */
export function applyPalette(key: string, mode: "light" | "dark"): PaletteTokens {
  const tokens = paletteFor(key)[mode];
  const root = document.documentElement;
  for (const [token, name] of Object.entries(CSS_NAMES) as Array<[keyof PaletteTokens, string]>) {
    root.style.setProperty(name, tokens[token]);
  }
  root.dataset.palette = key;
  return tokens;
}

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const value = hex.replace("#", "");
  const channel = (index: number) => {
    const c = parseInt(value.slice(index, index + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/** WCAG contrast ratio between two #rrggbb colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
