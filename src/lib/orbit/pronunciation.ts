/**
 * How the adhkār and duʿāʾs sound, in Latin letters, for people who can't read Arabic yet. Written
 * as recited: words run together, with the last vowel dropped at a stop. Keys are the ids in
 * adhkar.ts and knowledge.ts; tests compare the consonants with the Arabic text.
 */
import type { AdhkarSession } from "./adhkar";

export const ADHKAR_LATIN: Record<string, string | Record<AdhkarSession, string>> = {
  kursi:
    "Allāhu lā ilāha illā huwal-ḥayyul-qayyūm. Lā taʾkhudhuhū sinatun wa lā nawm. Lahū mā fis-samāwāti wa mā fil-arḍ. Man dhal-ladhī yashfaʿu ʿindahū illā bi-idhnih. Yaʿlamu mā bayna aydīhim wa mā khalfahum. Wa lā yuḥīṭūna bi-shayʾin min ʿilmihī illā bi-mā shāʾ. Wasiʿa kursiyyuhus-samāwāti wal-arḍ. Wa lā yaʾūduhū ḥifẓuhumā. Wa huwal-ʿaliyyul-ʿaẓīm.",
  quls:
    "Qul huwallāhu aḥad. Allāhuṣ-ṣamad. Lam yalid wa lam yūlad. Wa lam yakul-lahū kufuwan aḥad.\n\n" +
    "Qul aʿūdhu bi-rabbil-falaq. Min sharri mā khalaq. Wa min sharri ghāsiqin idhā waqab. Wa min sharrin-naffāthāti fil-ʿuqad. Wa min sharri ḥāsidin idhā ḥasad.\n\n" +
    "Qul aʿūdhu bi-rabbin-nās. Malikin-nās. Ilāhin-nās. Min sharril-waswāsil-khannās. Alladhī yuwaswisu fī ṣudūrin-nās. Minal-jinnati wan-nās.",
  mulk: {
    morning:
      "Aṣbaḥnā wa aṣbaḥal-mulku lillāh, wal-ḥamdu lillāh, lā ilāha illallāhu waḥdahū lā sharīka lah, lahul-mulku wa lahul-ḥamdu wa huwa ʿalā kulli shayʾin qadīr.",
    evening:
      "Amsaynā wa amsal-mulku lillāh, wal-ḥamdu lillāh, lā ilāha illallāhu waḥdahū lā sharīka lah, lahul-mulku wa lahul-ḥamdu wa huwa ʿalā kulli shayʾin qadīr.",
  },
  bika: {
    morning: "Allāhumma bika aṣbaḥnā, wa bika amsaynā, wa bika naḥyā, wa bika namūt, wa ilaykan-nushūr.",
    evening: "Allāhumma bika amsaynā, wa bika aṣbaḥnā, wa bika naḥyā, wa bika namūt, wa ilaykal-maṣīr.",
  },
  sayyid:
    "Allāhumma anta rabbī lā ilāha illā ant, khalaqtanī wa anā ʿabduk, wa anā ʿalā ʿahdika wa waʿdika mastaṭaʿt, aʿūdhu bika min sharri mā ṣanaʿt, abūʾu laka bi-niʿmatika ʿalayy, wa abūʾu bi-dhanbī faghfir lī, fa-innahū lā yaghfirudh-dhunūba illā ant.",
  bismillah:
    "Bismillāhil-ladhī lā yaḍurru maʿasmihī shayʾun fil-arḍi wa lā fis-samāʾ, wa huwas-samīʿul-ʿalīm.",
  radina: "Raḍītu billāhi rabbā, wa bil-islāmi dīnā, wa bi-Muḥammadin ṣallallāhu ʿalayhi wa sallama nabiyyā.",
  hasbiya: "Ḥasbiyallāhu lā ilāha illā huw, ʿalayhi tawakkalt, wa huwa rabbul-ʿarshil-ʿaẓīm.",
  audhu: "Aʿūdhu bi-kalimātillāhit-tāmmāti min sharri mā khalaq.",
  subhan100: "Subḥānallāhi wa bi-ḥamdih.",
};

export const DUA_LATIN: Record<string, string> = {
  wake: "Al-ḥamdu lillāhil-ladhī aḥyānā baʿda mā amātanā wa ilayhin-nushūr.",
  sleep: "Bismikallāhumma amūtu wa aḥyā.",
  dress: "Al-ḥamdu lillāhil-ladhī kasānī hādhath-thawba wa razaqanīhi min ghayri ḥawlin minnī wa lā quwwah.",
  "leave-home": "Bismillāh, tawakkaltu ʿalallāh, lā ḥawla wa lā quwwata illā billāh.",
  "enter-home": "Bismillāhi walajnā, wa bismillāhi kharajnā, wa ʿalallāhi rabbinā tawakkalnā.",
  "toilet-in": "Bismillāh, Allāhumma innī aʿūdhu bika minal-khubuthi wal-khabāʾith.",
  "toilet-out": "Ghufrānak.",
  "eat-before": "Bismillāh.",
  "eat-after": "Al-ḥamdu lillāhil-ladhī aṭʿamanī hādhā wa razaqanīhi min ghayri ḥawlin minnī wa lā quwwah.",
  wudu: "Ashhadu an lā ilāha illallāhu waḥdahū lā sharīka lah, wa ashhadu anna Muḥammadan ʿabduhū wa rasūluh.",
  adhan:
    "Allāhumma rabba hādhihid-daʿwatit-tāmmah, waṣ-ṣalātil-qāʾimah, āti Muḥammadanil-wasīlata wal-faḍīlah, wabʿathhu maqāman maḥmūdanil-ladhī waʿadtah.",
  "mosque-in": "Allāhummaftaḥ lī abwāba raḥmatik.",
  "mosque-out": "Allāhumma innī asʾaluka min faḍlik.",
  "after-salam":
    "Astaghfirullāh (3×), Allāhumma antas-salāmu wa minkas-salām, tabārakta yā dhal-jalāli wal-ikrām.",
  travel:
    "Subḥānal-ladhī sakhkhara lanā hādhā wa mā kunnā lahū muqrinīn, wa innā ilā rabbinā la-munqalibūn.",
  rain: "Allāhumma ṣayyiban nāfiʿā.",
  crescent:
    "Allāhumma ahillahū ʿalaynā bil-yumni wal-īmān, was-salāmati wal-islām, rabbī wa rabbukallāh.",
  distress: "Lā ilāha illā anta subḥānaka innī kuntu minaẓ-ẓālimīn.",
  anxiety:
    "Allāhumma innī aʿūdhu bika minal-hammi wal-ḥazan, wal-ʿajzi wal-kasal, wal-jubni wal-bukhl, wa ḍalaʿid-dayni wa ghalabatir-rijāl.",
  anger: "Aʿūdhu billāhi minash-shayṭānir-rajīm.",
  repent: "Rabbighfir lī wa tub ʿalayya innaka antat-tawwābur-raḥīm.",
  sick: "Lā baʾs, ṭahūrun in shāʾ Allāh.",
  sneeze: "Al-ḥamdu lillāh.",
  thanks: "Jazākallāhu khayrā.",
};

/** Said on breaking the fast. */
export const IFTAR_DUA = {
  source: "Abū Dāwūd 2357",
  meaning: "The thirst is gone, the veins are moistened, and the reward is certain, if Allah wills.",
  arabic: "ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ",
  latin: "Dhahabaẓ-ẓamaʾu wabtallatil-ʿurūqu wa thabatal-ajru in shāʾ Allāh.",
};

export function adhkarLatin(id: string, session: AdhkarSession): string | undefined {
  const text = ADHKAR_LATIN[id];
  return typeof text === "object" ? text[session] : text;
}
