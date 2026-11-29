/**
 * Tiny translation layer. English text is the key, so untranslated strings simply stay English.
 * The language is module state set once per render by App (`setLanguage`), which keeps `t()` usable
 * from components and from plain library code alike.
 */
import { AR } from "@/lib/i18n-ar";

export type Language = "en" | "ar";

let current: Language = "en";

export function setLanguage(language: Language) {
  current = language;
  if (typeof document !== "undefined") {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }
}

export function getLanguage(): Language {
  return current;
}

export const isRtl = () => current === "ar";

/** Locale for Intl formatting; Arabic keeps Western digits to match the clock and countdowns. */
export function intlLocale(): string | undefined {
  return current === "ar" ? "ar-u-nu-latn" : undefined;
}

/**
 * Translates `text`. `{name}` placeholders are filled from `vars` after translation, so a
 * translation can reorder them.
 */
export function t(text: string, vars?: Record<string, string | number>): string {
  let out = current === "ar" ? (AR[text] ?? text) : text;
  if (vars) {
    for (const [key, value] of Object.entries(vars)) out = out.split(`{${key}}`).join(String(value));
  }
  return out;
}
