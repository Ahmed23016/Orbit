/**
 * How named scholars graded the narrations Orbit cites. Narrations in al-Bukhārī and Muslim have no
 * entry. Taken from the open hadith-api data set, not from the printed books: see docs/RELIGIOUS-CONTENT.md for what was and wasn't checked. Orbit doesn't grade
 * anything itself and doesn't choose between scholars; where they differ, it says so.
 */
import { t } from "@/lib/i18n";

export type Grader = "albani" | "arnaut" | "maruf" | "zai" | "tirmidhi";
export type Grade = "sahih" | "sahihOthers" | "hasanSahih" | "hasan" | "chainSahih" | "chainHasan" | "weak" | "fabricated";
type Grading = Partial<Record<Grader, Grade>>;

export const GRADERS: Record<Grader, string> = {
  albani: "al-Albānī",
  arnaut: "Shuʿayb al-Arnaʾūṭ",
  maruf: "Bashshār ʿAwwād Maʿrūf",
  zai: "Zubayr ʿAlī Zaʾī",
  tirmidhi: "at-Tirmidhī",
};

export const GRADES: Record<Grade, string> = {
  sahih: "ṣaḥīḥ (authentic)",
  sahihOthers: "ṣaḥīḥ through other narrations",
  hasanSahih: "ḥasan ṣaḥīḥ (good to authentic)",
  hasan: "ḥasan (good)",
  chainSahih: "its chain is ṣaḥīḥ (authentic)",
  chainHasan: "its chain is ḥasan (good)",
  weak: "ḍaʿīf (weak)",
  fabricated: "mawḍūʿ (fabricated)",
};

export const GRADINGS: Record<string, Grading> = {
  "Abū Dāwūd 30": { albani: "sahih", zai: "chainSahih" },
  "Abū Dāwūd 418": { albani: "hasanSahih", arnaut: "hasan", zai: "chainHasan" },
  "Abū Dāwūd 1479": { albani: "sahih", arnaut: "sahih", zai: "chainSahih" },
  "Abū Dāwūd 1516": { albani: "sahih", arnaut: "hasanSahih", zai: "sahih" },
  "Abū Dāwūd 2357": { albani: "hasan", arnaut: "hasan", zai: "chainHasan" },
  "Abū Dāwūd 3767": { albani: "sahih", arnaut: "sahihOthers", zai: "chainSahih" },
  "Abū Dāwūd 4023": { albani: "hasan", zai: "hasan" },
  "Abū Dāwūd 4811": { albani: "sahih", arnaut: "sahih", zai: "chainSahih" },
  "Abū Dāwūd 5068": { albani: "sahih", arnaut: "sahih", zai: "chainSahih" },
  "Abū Dāwūd 5072": { albani: "weak", zai: "chainHasan" },
  "Abū Dāwūd 5081": { albani: "fabricated", zai: "chainHasan" },
  "Abū Dāwūd 5082": { albani: "hasan", arnaut: "hasanSahih", zai: "chainHasan" },
  "Abū Dāwūd 5088": { albani: "sahih", zai: "sahih" },
  "Abū Dāwūd 5095": { albani: "sahih", zai: "hasan" },
  "Abū Dāwūd 5096": { albani: "weak", zai: "weak" },
  "at-Tirmidhī 7": { albani: "sahih", zai: "chainSahih" },
  "at-Tirmidhī 413": { albani: "sahih", maruf: "hasan", zai: "weak" },
  "at-Tirmidhī 1858": { maruf: "hasanSahih" },
  "at-Tirmidhī 1924": { albani: "sahih", maruf: "hasanSahih", zai: "chainHasan" },
  "at-Tirmidhī 1956": { albani: "sahih", zai: "chainHasan" },
  "at-Tirmidhī 1987": { albani: "hasan", maruf: "hasanSahih", zai: "hasan" },
  "at-Tirmidhī 2035": { albani: "sahih", maruf: "hasan", zai: "weak" },
  "at-Tirmidhī 2317": { albani: "sahih", maruf: "hasan", zai: "weak" },
  "at-Tirmidhī 2516": { albani: "sahih", maruf: "hasanSahih", zai: "chainHasan" },
  "at-Tirmidhī 2969": { albani: "sahih", maruf: "hasanSahih", zai: "sahih" },
  "at-Tirmidhī 3388": { albani: "hasanSahih", maruf: "hasanSahih", zai: "chainHasan" },
  "at-Tirmidhī 3389": { albani: "weak", maruf: "hasan", zai: "hasan" },
  "at-Tirmidhī 3391": { albani: "sahih", maruf: "hasan", zai: "hasan" },
  "at-Tirmidhī 3426": { albani: "sahih", zai: "chainHasan" },
  "at-Tirmidhī 3451": { albani: "sahih", zai: "weak" },
  "at-Tirmidhī 3458": { albani: "hasan", maruf: "hasan", zai: "chainHasan" },
  "at-Tirmidhī 3505": { albani: "sahih", zai: "chainSahih" },
  "at-Tirmidhī 3507": { albani: "weak", zai: "weak" },
  "at-Tirmidhī 3513": { albani: "sahih", maruf: "hasanSahih", zai: "weak" },
  "at-Tirmidhī 3524": { albani: "hasan", zai: "hasan" },
  "at-Tirmidhī 3575": { albani: "hasan", maruf: "hasanSahih", zai: "chainHasan" },
  "at-Tirmidhī 3604": { tirmidhi: "hasan" },
  "Ṣaḥīḥ at-Targhīb 662": { albani: "sahih" },
  "an-Nasāʾī (al-Kubrā) 9848": { albani: "sahih" },
  "al-Adab al-Mufrad 1199": { albani: "sahih" },
};

const accepted = (grade: Grade) => grade !== "weak" && grade !== "fabricated";

export type Graded = {
  /** They all accept it, all reject it, or differ. */
  verdict: "accepted" | "weak" | "differ";
  /** One name where they agree; every name where they differ. */
  by: Array<{ grader: Grader; grade: Grade }>;
};

/**
 * The grading of a cited source ("Abū Dāwūd 5088, at-Tirmidhī 3388"): of its first graded narration.
 * Null for the Qurʾān and for what al-Bukhārī or Muslim has.
 */
export function gradingOf(source: string): Graded | null {
  if (/(al-Bukhārī|Muslim) \d/.test(source)) return null;
  const reference = source.split(/, | · /).find((part) => part in GRADINGS);
  if (!reference) return null;
  const by = (Object.entries(GRADINGS[reference]) as Array<[Grader, Grade]>).map(([grader, grade]) => ({ grader, grade }));
  const good = by.filter(({ grade }) => accepted(grade)).length;
  const verdict = good === by.length ? "accepted" : good === 0 ? "weak" : "differ";
  return { verdict, by: verdict === "differ" ? by : by.slice(0, 1) };
}

/** That grading in words: "al-Albānī: ḥasan (good)", or "Scholars differ. …: …; …: …". */
export function gradingText(source: string): string | null {
  const graded = gradingOf(source);
  if (!graded) return null;
  const names = graded.by.map(({ grader, grade }) => t("{scholar}: {grade}", { scholar: t(GRADERS[grader]), grade: t(GRADES[grade]) })).join(t("; "));
  return graded.verdict === "differ" ? t("Scholars differ. {names}", { names }) : names;
}
