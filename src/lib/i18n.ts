/**
 * Tiny translation layer. English text is the key, so untranslated strings simply stay English.
 * The language is module state set once per render by App (`setLanguage`), which keeps `t()` usable
 * from components and from plain library code alike.
 */

export type Language = "en" | "ar";

let current: Language = "en";
let arabic: Record<string, string> | null = null;
let arabicPlurals: Record<string, Partial<Record<Intl.LDMLPluralRule, string>>> | null = null;
let arabicRefs: Array<[string, string]> | null = null;
let arabicNames: string[] | null = null;

/** Loads a language's strings (Arabic is a separate chunk, fetched only when chosen). */
export async function ensureLanguage(language: Language) {
  if (language === "ar" && !arabic) {
    const module = await import("@/lib/i18n-ar");
    arabicPlurals = module.AR_PLURALS;
    // Longest first, so "al-Baqarah" wins over a shorter name inside it.
    arabicRefs = Object.entries(module.AR_REFS).sort((a, b) => b[0].length - a[0].length);
    arabicNames = module.AR_NAME_MEANINGS;
    arabic = module.AR;
  }
}

export const isLanguageLoaded = (language: Language) => language === "en" || arabic !== null;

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

let meanings = true;

/** In Arabic mode, whether to show the English meaning under Arabic texts (Settings). */
export function setShowMeanings(show: boolean) {
  meanings = show;
}

/** True unless the app is in Arabic and the user hid the English meanings. */
export const showEnglishMeanings = () => current !== "ar" || meanings;

let pronunciation = true;

/** Whether adhkār and duʿāʾs are also written in Latin letters (Settings). */
export function setShowPronunciation(show: boolean) {
  pronunciation = show;
}

/** Pronunciation in Latin letters; never in Arabic, where the text itself is read. */
export const pronunciationShown = () => current !== "ar" && pronunciation;

/** Locale for Intl formatting; Arabic keeps Western digits to match the clock and countdowns. */
export function intlLocale(): string | undefined {
  return current === "ar" ? "ar-u-nu-latn" : undefined;
}

/**
 * Translates `text`. `{name}` placeholders are filled from `vars` after translation, so a
 * translation can reorder them.
 */
export function t(text: string, vars?: Record<string, string | number>): string {
  let out = current === "ar" && arabic ? (arabic[text] ?? text) : text;
  if (vars) {
    for (const [key, value] of Object.entries(vars)) out = out.split(`{${key}}`).join(String(value));
  }
  return out;
}

const arabicRules = typeof Intl !== "undefined" ? new Intl.PluralRules("ar") : null;

/**
 * A counted phrase as a whole sentence: `tn("{n} place", "{n} places", count)`. English picks
 * singular or plural; Arabic picks among its six forms (zero, one, two, few, many, other), so
 * agreement is right ("مكانان", "3 أماكن", "11 مكانًا").
 */
export function tn(one: string, other: string, n: number, vars?: Record<string, string | number>): string {
  const all = { n, ...vars };
  if (current === "ar" && arabicPlurals?.[other] && arabicRules) {
    const forms = arabicPlurals[other]!;
    const form = forms[arabicRules.select(n)] ?? forms.other;
    if (form) return t(form, all);
  }
  return t(n === 1 ? one : other, all);
}

/**
 * A source reference ("al-Bukhārī 6312, Muslim 2677", "al-Baqarah 2:255"): in Arabic the book and
 * sūrah names are translated and the numbers kept.
 */
export function tRef(reference: string): string {
  if (current !== "ar" || !arabicRefs) return reference;
  let out = reference;
  for (const [en, ar] of arabicRefs) out = out.split(en).join(ar);
  return out.replace(/, /g, "، ");
}

/** The meaning of the Name at `index` (0–98): English, or a short Arabic gloss in Arabic. */
export function nameMeaning(index: number, english: string): string {
  return current === "ar" && arabicNames?.[index] ? arabicNames[index] : english;
}
