/** One search over everything in Worship: its parts, the adhkār and the duʿāʾs. Pure, so it can be tested. */
import { adhkarFor, type AdhkarSession } from "./adhkar";
import { matcher, searchDuas } from "./duaSearch";
import type { Dua } from "./knowledge";
import { adhkarLatin } from "./pronunciation";

export type WorshipPart = "adhkar" | "after" | "duas" | "tasbih" | "qada" | "names" | "more";

export const PART_TITLES: Record<WorshipPart, string> = {
  adhkar: "Morning and evening",
  after: "After the prayer",
  duas: "Duʿāʾs",
  tasbih: "Tasbīḥ",
  qada: "Qaḍāʾ",
  names: "The 99 Names",
  more: "Tools",
};

/** Other words people look for. Never shown. */
const PART_WORDS: Record<WorshipPart, string> = {
  adhkar: "adhkar azkar dhikr zikr daily أذكار",
  after: "salah salat namaz tasbih adhkar azkar dhikr istighfar أذكار تسبيح",
  duas: "dua duas supplication supplications دعاء",
  tasbih: "dhikr zikr count counter beads free ذكر عداد مسبحة",
  qada: "kaza missed prayers fasts make up owed فوائت",
  names: "asma husna allah أسماء",
  more: "zakat eclipse eclipses mosque mosques masjid flight plane زكاة كسوف خسوف مسجد طائرة",
};

export type AdhkarHit = { session: AdhkarSession; place: number; id: string; title: string };
export type WorshipHits = { parts: WorshipPart[]; adhkar: AdhkarHit[]; duas: Dua[] };

/** Null for an empty search. `now` is the set that fits the time of day: a dhikr in both sets shows once, in that one. */
export function searchWorship(query: string, translate: (text: string) => string, now: AdhkarSession): WorshipHits | null {
  if (!query.trim()) return null;
  const fits = matcher(query);
  if (!fits) return { parts: [], adhkar: [], duas: [] };
  const found = (["morning", "evening"] as const).flatMap((session) =>
    adhkarFor(session).flatMap(({ id, title, meaning, arabic }, place) =>
      fits([title, translate(title), meaning, adhkarLatin(id, session), arabic].join(" ")) ? [{ session, place, id, title }] : [],
    ),
  );
  return {
    parts: (Object.keys(PART_TITLES) as WorshipPart[]).filter((part) => fits([PART_TITLES[part], translate(PART_TITLES[part]), PART_WORDS[part]].join(" "))),
    adhkar: found.filter((hit) => hit.session === now || !found.some((other) => other.id === hit.id && other.session === now)),
    duas: searchDuas(query, translate).flatMap((group) => group.duas),
  };
}
