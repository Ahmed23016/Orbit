/** Search over the duʿāʾs, the way people type: without accents, in other forms, in English and Arabic. Pure. */
import { DUA_GROUPS, type DuaGroup } from "./knowledge";
import { DUA_LATIN } from "./pronunciation";
import { plainLetters } from "./settingsSearch";

/** Other words people look for. Never shown; they only lead to what is already there. */
export const DUA_WORDS: Record<string, string> = {
  wake: "morning wake up woke الاستيقاظ الصباح",
  sleep: "night bed bedtime asleep النوم الليل",
  dress: "clothes clothing wear اللباس الثوب",
  "leave-home": "go out going outside house door الخروج المنزل البيت",
  "enter-home": "come back coming house door الدخول المنزل البيت",
  "toilet-in": "bathroom restroom wc الخلاء الحمام",
  "toilet-out": "bathroom restroom wc الخلاء الحمام",
  "eat-before": "food meal dinner lunch breakfast drink bismillah الأكل الطعام",
  "eat-after": "food meal dinner lunch breakfast drink الأكل الطعام",
  wudu: "ablution wudhu wash washing الوضوء",
  adhan: "azan athan call to prayer الأذان",
  "mosque-in": "masjid المسجد",
  "mosque-out": "masjid المسجد",
  "after-salam": "after prayer salah salat namaz finish بعد الصلاة",
  travel: "trip car plane train drive flight السفر",
  rain: "weather storm المطر",
  crescent: "moon hilal new month الهلال",
  distress: "sad hard difficult difficulty trouble help grief yunus الكرب الضيق",
  anxiety: "anxious worried stress stressed sad depression depressed debt money lazy laziness fear القلق الهم الدين الحزن",
  anger: "anger rage temper furious الغضب",
  repent: "sin sins tawbah istighfar forgive repentance التوبة الاستغفار",
  sick: "ill illness hospital disease pain health sickness المرض المريض شفاء",
  sneeze: "sneezed cold العطاس",
  thanks: "thank you jazakallah grateful gratitude الشكر",
};

/** Without the article, so "نوم" finds "النوم". */
const wordsOf = (text: string) => plainLetters(text).split(" ").map((word) => word.replace(/^و?ال(?=\p{L}{2})/u, ""));

/** Whether a text has every typed word; null when nothing that counts was typed. */
export function matcher(query: string): ((text: string) => boolean) | null {
  const typed = wordsOf(query).filter(Boolean);
  if (typed.length === 0) return null;
  return (text) => {
    const words = wordsOf(text);
    // The start of a word, or a longer form of it ("sleeping"); in Arabic also what a prefix hides.
    return typed.every((word) =>
      words.some(
        (part) =>
          part.startsWith(word) ||
          (part.length > 3 && word.startsWith(part)) ||
          (/\p{Script=Arabic}/u.test(word) && word.length > 2 && part.includes(word)),
      ),
    );
  };
}

/** The groups with only the duʿāʾs in which every typed word is found; everything for an empty search. */
export function searchDuas(query: string, translate: (text: string) => string): DuaGroup[] {
  const fits = matcher(query);
  if (!fits) return query.trim() ? [] : DUA_GROUPS;
  return DUA_GROUPS.map((group) => ({
    ...group,
    duas: group.duas.filter((dua) =>
      fits([dua.title, translate(dua.title), group.title, translate(group.title), DUA_WORDS[dua.id], dua.meaning, DUA_LATIN[dua.id], dua.arabic].join(" ")),
    ),
  })).filter((group) => group.duas.length > 0);
}
