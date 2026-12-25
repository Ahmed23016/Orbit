/**
 * Offline knowledge shown around the app: a daily āyah or ḥadīth, the Names of Allah and everyday
 * duʿāʾs (a selection from Ḥiṣn al-Muslim). Translations are short renderings of the meaning.
 */

export type Reminder = {
  kind: "ayah" | "hadith";
  arabic: string;
  meaning: string;
  source: string;
};

export const AYAT: Reminder[] = [
  { kind: "ayah", arabic: "فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ", meaning: "So remember Me; I will remember you. Be grateful to Me and do not deny Me.", source: "al-Baqarah 2:152" },
  { kind: "ayah", arabic: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا", meaning: "For indeed, with hardship comes ease. Indeed, with hardship comes ease.", source: "ash-Sharḥ 94:5–6" },
  { kind: "ayah", arabic: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", meaning: "Truly, it is in the remembrance of Allah that hearts find rest.", source: "ar-Raʿd 13:28" },
  { kind: "ayah", arabic: "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا", meaning: "Allah does not burden any soul beyond what it can bear.", source: "al-Baqarah 2:286" },
  { kind: "ayah", arabic: "وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ", meaning: "When My servants ask you about Me, I am near. I answer the call of the one who calls on Me.", source: "al-Baqarah 2:186" },
  { kind: "ayah", arabic: "وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ", meaning: "Whoever puts their trust in Allah, He is enough for them.", source: "aṭ-Ṭalāq 65:3" },
  { kind: "ayah", arabic: "إِنَّ الصَّلَاةَ تَنْهَىٰ عَنِ الْفَحْشَاءِ وَالْمُنكَرِ", meaning: "Prayer keeps one away from indecency and wrongdoing.", source: "al-ʿAnkabūt 29:45" },
  { kind: "ayah", arabic: "وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ", meaning: "Seek help through patience and prayer.", source: "al-Baqarah 2:45" },
  { kind: "ayah", arabic: "قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا", meaning: "Say: My servants who have wronged themselves, do not despair of Allah's mercy. Allah forgives all sins.", source: "az-Zumar 39:53" },
  { kind: "ayah", arabic: "لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ", meaning: "If you are grateful, I will surely give you more.", source: "Ibrāhīm 14:7" },
  { kind: "ayah", arabic: "وَقُل رَّبِّ زِدْنِي عِلْمًا", meaning: "And say: My Lord, increase me in knowledge.", source: "Ṭā Hā 20:114" },
  { kind: "ayah", arabic: "إِنَّ اللَّهَ مَعَ الصَّابِرِينَ", meaning: "Indeed, Allah is with those who are patient.", source: "al-Baqarah 2:153" },
  { kind: "ayah", arabic: "وَنَحْنُ أَقْرَبُ إِلَيْهِ مِنْ حَبْلِ الْوَرِيدِ", meaning: "We are closer to him than his jugular vein.", source: "Qāf 50:16" },
  { kind: "ayah", arabic: "حَافِظُوا عَلَى الصَّلَوَاتِ وَالصَّلَاةِ الْوُسْطَىٰ وَقُومُوا لِلَّهِ قَانِتِينَ", meaning: "Guard your prayers, and the middle prayer, and stand before Allah in devotion.", source: "al-Baqarah 2:238" },
  { kind: "ayah", arabic: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", meaning: "Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.", source: "al-Baqarah 2:201" },
  { kind: "ayah", arabic: "وَهُوَ مَعَكُمْ أَيْنَ مَا كُنتُمْ", meaning: "He is with you wherever you are.", source: "al-Ḥadīd 57:4" },
  { kind: "ayah", arabic: "ادْعُونِي أَسْتَجِبْ لَكُمْ", meaning: "Call upon Me; I will respond to you.", source: "Ghāfir 40:60" },
  { kind: "ayah", arabic: "فَإِذَا عَزَمْتَ فَتَوَكَّلْ عَلَى اللَّهِ ۚ إِنَّ اللَّهَ يُحِبُّ الْمُتَوَكِّلِينَ", meaning: "Once you have decided, put your trust in Allah. Allah loves those who trust in Him.", source: "Āl ʿImrān 3:159" },
  { kind: "ayah", arabic: "وَلَا تَيْأَسُوا مِن رَّوْحِ اللَّهِ", meaning: "Do not lose hope in the mercy of Allah.", source: "Yūsuf 12:87" },
  { kind: "ayah", arabic: "قَدْ أَفْلَحَ الْمُؤْمِنُونَ ۝ الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ", meaning: "Successful indeed are the believers, those who are humble in their prayer.", source: "al-Muʾminūn 23:1–2" },
  { kind: "ayah", arabic: "وَأَقِمِ الصَّلَاةَ لِذِكْرِي", meaning: "And establish prayer for My remembrance.", source: "Ṭā Hā 20:14" },
  { kind: "ayah", arabic: "إِنَّ الْحَسَنَاتِ يُذْهِبْنَ السَّيِّئَاتِ", meaning: "Good deeds wipe away bad deeds.", source: "Hūd 11:114" },
  { kind: "ayah", arabic: "وَعَسَىٰ أَن تَكْرَهُوا شَيْئًا وَهُوَ خَيْرٌ لَّكُمْ", meaning: "Perhaps you dislike something while it is good for you.", source: "al-Baqarah 2:216" },
  { kind: "ayah", arabic: "رَبِّ اشْرَحْ لِي صَدْرِي ۝ وَيَسِّرْ لِي أَمْرِي", meaning: "My Lord, open my heart for me and make my task easy for me.", source: "Ṭā Hā 20:25–26" },
];

export const AHADITH: Reminder[] = [
  { kind: "hadith", arabic: "إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ", meaning: "Actions are judged only by their intentions.", source: "al-Bukhārī 1, Muslim 1907" },
  { kind: "hadith", arabic: "مِنْ حُسْنِ إِسْلَامِ الْمَرْءِ تَرْكُهُ مَا لَا يَعْنِيهِ", meaning: "Part of a person's good Islam is leaving what does not concern him.", source: "at-Tirmidhī 2317" },
  { kind: "hadith", arabic: "لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لِأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ", meaning: "None of you truly believes until he loves for his brother what he loves for himself.", source: "al-Bukhārī 13, Muslim 45" },
  { kind: "hadith", arabic: "مَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الْآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ", meaning: "Whoever believes in Allah and the Last Day, let him speak good or stay silent.", source: "al-Bukhārī 6018, Muslim 47" },
  { kind: "hadith", arabic: "لَا تَغْضَبْ", meaning: "Do not become angry.", source: "al-Bukhārī 6116" },
  { kind: "hadith", arabic: "اتَّقِ اللَّهَ حَيْثُمَا كُنْتَ، وَأَتْبِعِ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا، وَخَالِقِ النَّاسَ بِخُلُقٍ حَسَنٍ", meaning: "Be mindful of Allah wherever you are, follow a bad deed with a good one to erase it, and treat people with good character.", source: "at-Tirmidhī 1987" },
  { kind: "hadith", arabic: "الدِّينُ النَّصِيحَةُ", meaning: "The religion is sincerity.", source: "Muslim 55" },
  { kind: "hadith", arabic: "الطُّهُورُ شَطْرُ الْإِيمَانِ", meaning: "Purity is half of faith.", source: "Muslim 223" },
  { kind: "hadith", arabic: "كَلِمَتَانِ خَفِيفَتَانِ عَلَى اللِّسَانِ، ثَقِيلَتَانِ فِي الْمِيزَانِ، حَبِيبَتَانِ إِلَى الرَّحْمَنِ: سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ", meaning: "Two phrases light on the tongue, heavy on the scale and beloved to the Most Merciful: SubḥānAllāhi wa biḥamdih, SubḥānAllāhil-ʿaẓīm.", source: "al-Bukhārī 6682, Muslim 2694" },
  { kind: "hadith", arabic: "أَحَبُّ الْأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ", meaning: "The deeds most beloved to Allah are the most consistent, even if small.", source: "al-Bukhārī 6464, Muslim 783" },
  { kind: "hadith", arabic: "تَبَسُّمُكَ فِي وَجْهِ أَخِيكَ لَكَ صَدَقَةٌ", meaning: "Your smile in the face of your brother is charity.", source: "at-Tirmidhī 1956" },
  { kind: "hadith", arabic: "الْمُسْلِمُ مَنْ سَلِمَ الْمُسْلِمُونَ مِنْ لِسَانِهِ وَيَدِهِ", meaning: "A Muslim is one from whose tongue and hand others are safe.", source: "al-Bukhārī 10, Muslim 40" },
  { kind: "hadith", arabic: "يَسِّرُوا وَلَا تُعَسِّرُوا، وَبَشِّرُوا وَلَا تُنَفِّرُوا", meaning: "Make things easy, not hard; give good news and do not drive people away.", source: "al-Bukhārī 69, Muslim 1734" },
  { kind: "hadith", arabic: "إِنَّ اللَّهَ لَا يَنْظُرُ إِلَى صُوَرِكُمْ وَأَمْوَالِكُمْ، وَلَكِنْ يَنْظُرُ إِلَى قُلُوبِكُمْ وَأَعْمَالِكُمْ", meaning: "Allah does not look at your appearance or your wealth, but at your hearts and your deeds.", source: "Muslim 2564" },
  { kind: "hadith", arabic: "خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ", meaning: "The best of you are those who learn the Qurʾān and teach it.", source: "al-Bukhārī 5027" },
  { kind: "hadith", arabic: "الْكَلِمَةُ الطَّيِّبَةُ صَدَقَةٌ", meaning: "A good word is charity.", source: "al-Bukhārī 2989, Muslim 1009" },
  { kind: "hadith", arabic: "مَا نَقَصَتْ صَدَقَةٌ مِنْ مَالٍ", meaning: "Charity never decreases wealth.", source: "Muslim 2588" },
  { kind: "hadith", arabic: "مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ", meaning: "Whoever takes a path seeking knowledge, Allah makes easy for him a path to Paradise.", source: "Muslim 2699" },
  { kind: "hadith", arabic: "لَيْسَ الشَّدِيدُ بِالصُّرَعَةِ، إِنَّمَا الشَّدِيدُ الَّذِي يَمْلِكُ نَفْسَهُ عِنْدَ الْغَضَبِ", meaning: "The strong one is not the one who overpowers others, but the one who controls himself when angry.", source: "al-Bukhārī 6114, Muslim 2609" },
  { kind: "hadith", arabic: "أَقْرَبُ مَا يَكُونُ الْعَبْدُ مِنْ رَبِّهِ وَهُوَ سَاجِدٌ، فَأَكْثِرُوا الدُّعَاءَ", meaning: "A servant is closest to his Lord while in prostration, so make abundant duʿāʾ.", source: "Muslim 482" },
  { kind: "hadith", arabic: "الدُّعَاءُ هُوَ الْعِبَادَةُ", meaning: "Duʿāʾ is worship.", source: "Abū Dāwūd 1479, at-Tirmidhī 2969" },
  { kind: "hadith", arabic: "عَجَبًا لِأَمْرِ الْمُؤْمِنِ، إِنَّ أَمْرَهُ كُلَّهُ خَيْرٌ", meaning: "How wonderful is the affair of the believer: all of it is good for him.", source: "Muslim 2999" },
  { kind: "hadith", arabic: "لَا يَشْكُرُ اللَّهَ مَنْ لَا يَشْكُرُ النَّاسَ", meaning: "Whoever does not thank people has not thanked Allah.", source: "Abū Dāwūd 4811" },
  { kind: "hadith", arabic: "إِنَّ أَوَّلَ مَا يُحَاسَبُ بِهِ الْعَبْدُ يَوْمَ الْقِيَامَةِ مِنْ عَمَلِهِ صَلَاتُهُ", meaning: "The first of his deeds a servant will be asked about on the Day of Judgement is his prayer.", source: "at-Tirmidhī 413" },
  { kind: "hadith", arabic: "الصَّلَوَاتُ الْخَمْسُ، وَالْجُمُعَةُ إِلَى الْجُمُعَةِ، وَرَمَضَانُ إِلَى رَمَضَانَ، مُكَفِّرَاتٌ مَا بَيْنَهُنَّ إِذَا اجْتَنَبَ الْكَبَائِرَ", meaning: "The five prayers, Friday to Friday and Ramadan to Ramadan wipe out what is between them, as long as major sins are avoided.", source: "Muslim 233" },
  { kind: "hadith", arabic: "الرَّاحِمُونَ يَرْحَمُهُمُ الرَّحْمَنُ، ارْحَمُوا مَنْ فِي الْأَرْضِ يَرْحَمْكُمْ مَنْ فِي السَّمَاءِ", meaning: "The merciful are shown mercy by the Most Merciful. Be merciful to those on earth, and the One above the heavens will be merciful to you.", source: "at-Tirmidhī 1924" },
];

/** Whole days since 1 Jan 2000 for a local calendar day; stable across time zones and DST. */
function dayNumber(day: Date) {
  return Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86400000) - 10957;
}

/** One reminder per day: an āyah on even days, a ḥadīth on odd days, cycling through each list. */
export function reminderFor(day: Date): Reminder {
  const n = dayNumber(day);
  const list = n % 2 === 0 ? AYAT : AHADITH;
  const index = Math.floor(n / 2) % list.length;
  return list[(index + list.length) % list.length];
}

/* ---------- The Names of Allah ---------- */

export type DivineName = { arabic: string; name: string; meaning: string };

/** The ninety-nine Names in the order commonly recited (after the narration in at-Tirmidhī 3507). */
export const NAMES: DivineName[] = [
  { arabic: "الرَّحْمَٰنُ", name: "ar-Raḥmān", meaning: "The Most Merciful" },
  { arabic: "الرَّحِيمُ", name: "ar-Raḥīm", meaning: "The Especially Merciful" },
  { arabic: "الْمَلِكُ", name: "al-Malik", meaning: "The King" },
  { arabic: "الْقُدُّوسُ", name: "al-Quddūs", meaning: "The Most Holy" },
  { arabic: "السَّلَامُ", name: "as-Salām", meaning: "The Source of Peace" },
  { arabic: "الْمُؤْمِنُ", name: "al-Muʾmin", meaning: "The Giver of Security" },
  { arabic: "الْمُهَيْمِنُ", name: "al-Muhaymin", meaning: "The Guardian" },
  { arabic: "الْعَزِيزُ", name: "al-ʿAzīz", meaning: "The Almighty" },
  { arabic: "الْجَبَّارُ", name: "al-Jabbār", meaning: "The Compeller, the Restorer" },
  { arabic: "الْمُتَكَبِّرُ", name: "al-Mutakabbir", meaning: "The Supreme in Greatness" },
  { arabic: "الْخَالِقُ", name: "al-Khāliq", meaning: "The Creator" },
  { arabic: "الْبَارِئُ", name: "al-Bāriʾ", meaning: "The Maker" },
  { arabic: "الْمُصَوِّرُ", name: "al-Muṣawwir", meaning: "The Fashioner of Forms" },
  { arabic: "الْغَفَّارُ", name: "al-Ghaffār", meaning: "The Ever-Forgiving" },
  { arabic: "الْقَهَّارُ", name: "al-Qahhār", meaning: "The Subduer" },
  { arabic: "الْوَهَّابُ", name: "al-Wahhāb", meaning: "The Bestower" },
  { arabic: "الرَّزَّاقُ", name: "ar-Razzāq", meaning: "The Provider" },
  { arabic: "الْفَتَّاحُ", name: "al-Fattāḥ", meaning: "The Opener" },
  { arabic: "الْعَلِيمُ", name: "al-ʿAlīm", meaning: "The All-Knowing" },
  { arabic: "الْقَابِضُ", name: "al-Qābiḍ", meaning: "The Withholder" },
  { arabic: "الْبَاسِطُ", name: "al-Bāsiṭ", meaning: "The Extender" },
  { arabic: "الْخَافِضُ", name: "al-Khāfiḍ", meaning: "The Abaser" },
  { arabic: "الرَّافِعُ", name: "ar-Rāfiʿ", meaning: "The Exalter" },
  { arabic: "الْمُعِزُّ", name: "al-Muʿizz", meaning: "The Giver of Honour" },
  { arabic: "الْمُذِلُّ", name: "al-Mudhill", meaning: "The Giver of Dishonour" },
  { arabic: "السَّمِيعُ", name: "as-Samīʿ", meaning: "The All-Hearing" },
  { arabic: "الْبَصِيرُ", name: "al-Baṣīr", meaning: "The All-Seeing" },
  { arabic: "الْحَكَمُ", name: "al-Ḥakam", meaning: "The Judge" },
  { arabic: "الْعَدْلُ", name: "al-ʿAdl", meaning: "The Utterly Just" },
  { arabic: "اللَّطِيفُ", name: "al-Laṭīf", meaning: "The Subtle, the Gentle" },
  { arabic: "الْخَبِيرُ", name: "al-Khabīr", meaning: "The All-Aware" },
  { arabic: "الْحَلِيمُ", name: "al-Ḥalīm", meaning: "The Forbearing" },
  { arabic: "الْعَظِيمُ", name: "al-ʿAẓīm", meaning: "The Magnificent" },
  { arabic: "الْغَفُورُ", name: "al-Ghafūr", meaning: "The All-Forgiving" },
  { arabic: "الشَّكُورُ", name: "ash-Shakūr", meaning: "The Most Appreciative" },
  { arabic: "الْعَلِيُّ", name: "al-ʿAliyy", meaning: "The Most High" },
  { arabic: "الْكَبِيرُ", name: "al-Kabīr", meaning: "The Most Great" },
  { arabic: "الْحَفِيظُ", name: "al-Ḥafīẓ", meaning: "The Preserver" },
  { arabic: "الْمُقِيتُ", name: "al-Muqīt", meaning: "The Nourisher" },
  { arabic: "الْحَسِيبُ", name: "al-Ḥasīb", meaning: "The Reckoner, the Sufficient" },
  { arabic: "الْجَلِيلُ", name: "al-Jalīl", meaning: "The Majestic" },
  { arabic: "الْكَرِيمُ", name: "al-Karīm", meaning: "The Most Generous" },
  { arabic: "الرَّقِيبُ", name: "ar-Raqīb", meaning: "The Watchful" },
  { arabic: "الْمُجِيبُ", name: "al-Mujīb", meaning: "The Responsive" },
  { arabic: "الْوَاسِعُ", name: "al-Wāsiʿ", meaning: "The All-Encompassing" },
  { arabic: "الْحَكِيمُ", name: "al-Ḥakīm", meaning: "The All-Wise" },
  { arabic: "الْوَدُودُ", name: "al-Wadūd", meaning: "The Most Loving" },
  { arabic: "الْمَجِيدُ", name: "al-Majīd", meaning: "The All-Glorious" },
  { arabic: "الْبَاعِثُ", name: "al-Bāʿith", meaning: "The Resurrector" },
  { arabic: "الشَّهِيدُ", name: "ash-Shahīd", meaning: "The Witness" },
  { arabic: "الْحَقُّ", name: "al-Ḥaqq", meaning: "The Truth" },
  { arabic: "الْوَكِيلُ", name: "al-Wakīl", meaning: "The Trustee" },
  { arabic: "الْقَوِيُّ", name: "al-Qawiyy", meaning: "The All-Strong" },
  { arabic: "الْمَتِينُ", name: "al-Matīn", meaning: "The Firm" },
  { arabic: "الْوَلِيُّ", name: "al-Waliyy", meaning: "The Protecting Friend" },
  { arabic: "الْحَمِيدُ", name: "al-Ḥamīd", meaning: "The Praiseworthy" },
  { arabic: "الْمُحْصِي", name: "al-Muḥṣī", meaning: "The One Who Counts All" },
  { arabic: "الْمُبْدِئُ", name: "al-Mubdiʾ", meaning: "The Originator" },
  { arabic: "الْمُعِيدُ", name: "al-Muʿīd", meaning: "The Restorer" },
  { arabic: "الْمُحْيِي", name: "al-Muḥyī", meaning: "The Giver of Life" },
  { arabic: "الْمُمِيتُ", name: "al-Mumīt", meaning: "The Taker of Life" },
  { arabic: "الْحَيُّ", name: "al-Ḥayy", meaning: "The Ever-Living" },
  { arabic: "الْقَيُّومُ", name: "al-Qayyūm", meaning: "The Sustainer of All" },
  { arabic: "الْوَاجِدُ", name: "al-Wājid", meaning: "The Finder, Who Lacks Nothing" },
  { arabic: "الْمَاجِدُ", name: "al-Mājid", meaning: "The Noble" },
  { arabic: "الْوَاحِدُ", name: "al-Wāḥid", meaning: "The One" },
  { arabic: "الْأَحَدُ", name: "al-Aḥad", meaning: "The Unique" },
  { arabic: "الصَّمَدُ", name: "aṣ-Ṣamad", meaning: "The Eternal Refuge" },
  { arabic: "الْقَادِرُ", name: "al-Qādir", meaning: "The All-Able" },
  { arabic: "الْمُقْتَدِرُ", name: "al-Muqtadir", meaning: "The All-Powerful" },
  { arabic: "الْمُقَدِّمُ", name: "al-Muqaddim", meaning: "The One Who Brings Forward" },
  { arabic: "الْمُؤَخِّرُ", name: "al-Muʾakhkhir", meaning: "The One Who Delays" },
  { arabic: "الْأَوَّلُ", name: "al-Awwal", meaning: "The First" },
  { arabic: "الْآخِرُ", name: "al-Ākhir", meaning: "The Last" },
  { arabic: "الظَّاهِرُ", name: "aẓ-Ẓāhir", meaning: "The Manifest" },
  { arabic: "الْبَاطِنُ", name: "al-Bāṭin", meaning: "The Hidden" },
  { arabic: "الْوَالِي", name: "al-Wālī", meaning: "The Governor" },
  { arabic: "الْمُتَعَالِي", name: "al-Mutaʿālī", meaning: "The Most Exalted" },
  { arabic: "الْبَرُّ", name: "al-Barr", meaning: "The Source of All Goodness" },
  { arabic: "التَّوَّابُ", name: "at-Tawwāb", meaning: "The Ever-Accepting of Repentance" },
  { arabic: "الْمُنْتَقِمُ", name: "al-Muntaqim", meaning: "The Avenger" },
  { arabic: "الْعَفُوُّ", name: "al-ʿAfuww", meaning: "The Pardoner" },
  { arabic: "الرَّءُوفُ", name: "ar-Raʾūf", meaning: "The Most Kind" },
  { arabic: "مَالِكُ الْمُلْكِ", name: "Mālik al-Mulk", meaning: "Owner of All Sovereignty" },
  { arabic: "ذُو الْجَلَالِ وَالْإِكْرَامِ", name: "Dhul-Jalāli wal-Ikrām", meaning: "Lord of Majesty and Honour" },
  { arabic: "الْمُقْسِطُ", name: "al-Muqsiṭ", meaning: "The Equitable" },
  { arabic: "الْجَامِعُ", name: "al-Jāmiʿ", meaning: "The Gatherer" },
  { arabic: "الْغَنِيُّ", name: "al-Ghaniyy", meaning: "The Self-Sufficient" },
  { arabic: "الْمُغْنِي", name: "al-Mughnī", meaning: "The Enricher" },
  { arabic: "الْمَانِعُ", name: "al-Māniʿ", meaning: "The Withholder of Harm" },
  { arabic: "الضَّارُّ", name: "aḍ-Ḍārr", meaning: "The One Who Decrees Harm" },
  { arabic: "النَّافِعُ", name: "an-Nāfiʿ", meaning: "The One Who Benefits" },
  { arabic: "النُّورُ", name: "an-Nūr", meaning: "The Light" },
  { arabic: "الْهَادِي", name: "al-Hādī", meaning: "The Guide" },
  { arabic: "الْبَدِيعُ", name: "al-Badīʿ", meaning: "The Incomparable Originator" },
  { arabic: "الْبَاقِي", name: "al-Bāqī", meaning: "The Everlasting" },
  { arabic: "الْوَارِثُ", name: "al-Wārith", meaning: "The Inheritor" },
  { arabic: "الرَّشِيدُ", name: "ar-Rashīd", meaning: "The Guide to the Right Path" },
  { arabic: "الصَّبُورُ", name: "aṣ-Ṣabūr", meaning: "The Most Patient" },
];

/** One Name per day, in order. */
export function nameFor(day: Date) {
  const n = dayNumber(day);
  const index = ((n % NAMES.length) + NAMES.length) % NAMES.length;
  return { index, ...NAMES[index] };
}

/* ---------- Everyday duʿāʾs (Ḥiṣn al-Muslim selection) ---------- */

export type Dua = {
  id: string;
  title: string;
  arabic: string;
  meaning: string;
  source: string;
  /** Optional context, e.g. how many times or a reply. */
  note?: string;
};

export type DuaGroup = { id: string; title: string; duas: Dua[] };

export const DUA_GROUPS: DuaGroup[] = [
  {
    id: "day",
    title: "Day & night",
    duas: [
      { id: "wake", title: "On waking up", arabic: "الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ", meaning: "Praise is to Allah who gave us life after He caused us to die, and to Him is the return.", source: "al-Bukhārī 6312" },
      { id: "sleep", title: "Before sleeping", arabic: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا", meaning: "In Your name, O Allah, I die and I live.", source: "al-Bukhārī 6324" },
      { id: "dress", title: "Getting dressed", arabic: "الْحَمْدُ لِلَّهِ الَّذِي كَسَانِي هَذَا الثَّوْبَ وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ", meaning: "Praise is to Allah who clothed me with this and provided it for me, without any power or strength from me.", source: "Abū Dāwūd 4023" },
      { id: "leave-home", title: "Leaving home", arabic: "بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ", meaning: "In the name of Allah. I trust in Allah. There is no power and no strength except through Allah.", source: "Abū Dāwūd 5095, at-Tirmidhī 3426" },
      { id: "enter-home", title: "Entering home", arabic: "بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى اللَّهِ رَبِّنَا تَوَكَّلْنَا", meaning: "In the name of Allah we enter, in the name of Allah we leave, and upon Allah our Lord we rely.", source: "Abū Dāwūd 5096", note: "Then greet your household with salām." },
      { id: "toilet-in", title: "Entering the toilet", arabic: "بِسْمِ اللَّهِ، اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ", meaning: "In the name of Allah. O Allah, I seek refuge in You from evil and evil beings.", source: "al-Bukhārī 142, Muslim 375" },
      { id: "toilet-out", title: "Leaving the toilet", arabic: "غُفْرَانَكَ", meaning: "I ask Your forgiveness.", source: "Abū Dāwūd 30, at-Tirmidhī 7" },
    ],
  },
  {
    id: "food",
    title: "Food",
    duas: [
      { id: "eat-before", title: "Before eating", arabic: "بِسْمِ اللَّهِ", meaning: "In the name of Allah.", source: "Abū Dāwūd 3767, at-Tirmidhī 1858", note: "If you forgot at the start: بِسْمِ اللَّهِ أَوَّلَهُ وَآخِرَهُ (in the name of Allah, at its beginning and its end)." },
      { id: "eat-after", title: "After eating", arabic: "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ", meaning: "Praise is to Allah who fed me this and provided it for me, without any power or strength from me.", source: "Abū Dāwūd 4023, at-Tirmidhī 3458" },
    ],
  },
  {
    id: "prayer",
    title: "Prayer & mosque",
    duas: [
      { id: "wudu", title: "After wuḍūʾ", arabic: "أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ", meaning: "I bear witness that there is no god but Allah alone, without partner, and that Muḥammad is His servant and Messenger.", source: "Muslim 234" },
      { id: "adhan", title: "After the adhān", arabic: "اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ", meaning: "O Allah, Lord of this perfect call and the prayer about to be established, grant Muḥammad the place of nearness and excellence, and raise him to the praised station You promised him.", source: "al-Bukhārī 614" },
      { id: "mosque-in", title: "Entering the mosque", arabic: "اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ", meaning: "O Allah, open for me the doors of Your mercy.", source: "Muslim 713", note: "Enter with the right foot." },
      { id: "mosque-out", title: "Leaving the mosque", arabic: "اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ", meaning: "O Allah, I ask You from Your bounty.", source: "Muslim 713", note: "Leave with the left foot." },
      { id: "after-salam", title: "After the salām", arabic: "أَسْتَغْفِرُ اللَّهَ (ثَلَاثًا)، اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ", meaning: "I seek Allah's forgiveness (three times). O Allah, You are Peace and from You is peace. Blessed are You, Owner of Majesty and Honour.", source: "Muslim 591, 592" },
    ],
  },
  {
    id: "travel",
    title: "Travel & weather",
    duas: [
      { id: "travel", title: "Setting off on a journey", arabic: "سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ، وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ", meaning: "Glory be to the One who made this subservient to us, for we could never have done it ourselves, and to our Lord we will surely return.", source: "Muslim 1342" },
      { id: "rain", title: "When it rains", arabic: "اللَّهُمَّ صَيِّبًا نَافِعًا", meaning: "O Allah, make it a beneficial rain.", source: "al-Bukhārī 1032" },
      { id: "crescent", title: "Seeing the new crescent", arabic: "اللَّهُمَّ أَهِلَّهُ عَلَيْنَا بِالْيُمْنِ وَالْإِيمَانِ، وَالسَّلَامَةِ وَالْإِسْلَامِ، رَبِّي وَرَبُّكَ اللَّهُ", meaning: "O Allah, let this moon rise over us with blessing and faith, safety and Islam. My Lord and your Lord is Allah.", source: "at-Tirmidhī 3451" },
    ],
  },
  {
    id: "hardship",
    title: "Hardship & feelings",
    duas: [
      { id: "distress", title: "In distress", arabic: "لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ", meaning: "There is no god but You. Glory be to You; I have been among the wrongdoers.", source: "al-Anbiyāʾ 21:87 · at-Tirmidhī 3505", note: "The duʿāʾ of Yūnus (peace be upon him)." },
      { id: "anxiety", title: "Worry and anxiety", arabic: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْجُبْنِ وَالْبُخْلِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ", meaning: "O Allah, I seek refuge in You from worry and grief, from weakness and laziness, from cowardice and miserliness, and from the burden of debt and being overpowered by others.", source: "al-Bukhārī 6369" },
      { id: "anger", title: "When angry", arabic: "أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ", meaning: "I seek refuge in Allah from the accursed devil.", source: "al-Bukhārī 6115" },
      { id: "repent", title: "Seeking forgiveness", arabic: "رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ", meaning: "My Lord, forgive me and accept my repentance. You are the Ever-Relenting, the Most Merciful.", source: "Abū Dāwūd 1516", note: "The Prophet ﷺ was counted saying it a hundred times in one sitting." },
      { id: "sick", title: "Visiting the sick", arabic: "لَا بَأْسَ، طَهُورٌ إِنْ شَاءَ اللَّهُ", meaning: "No harm; it is a purification, if Allah wills.", source: "al-Bukhārī 3616" },
    ],
  },
  {
    id: "manners",
    title: "Manners",
    duas: [
      { id: "sneeze", title: "Sneezing", arabic: "الْحَمْدُ لِلَّهِ", meaning: "Praise is to Allah.", source: "al-Bukhārī 6224", note: "The listener says يَرْحَمُكَ اللَّهُ (may Allah have mercy on you), and the sneezer replies يَهْدِيكُمُ اللَّهُ وَيُصْلِحُ بَالَكُمْ (may Allah guide you and set your affairs right)." },
      { id: "thanks", title: "Thanking someone", arabic: "جَزَاكَ اللَّهُ خَيْرًا", meaning: "May Allah reward you with good.", source: "at-Tirmidhī 2035" },
    ],
  },
];

/* ---------- The Names explained ---------- */

export type NameDetail = {
  /** Arabic root letters. */
  root: string;
  /** What the Name means, in a few sentences. */
  about: string;
  /** How a believer lives by it. */
  live: string;
  /** Where it appears, when there is a clear reference. */
  ref?: string;
};

/** Explanations for NAMES, in the same order. */
export const NAME_DETAILS: NameDetail[] = [
  { root: "ر ح م", about: "The One whose mercy is vast and reaches all of creation, believer and disbeliever, in this world. No one else may be called ar-Raḥmān; the Name belongs to Allah alone.", live: "Show mercy widely, even to those who do not return it.", ref: "al-Fātiḥah 1:3 · ar-Raḥmān 55:1" },
  { root: "ر ح م", about: "The One whose mercy reaches the believers in particular and continues for them into the Hereafter. Paired with ar-Raḥmān, it opens every sūrah but one.", live: "Hope in His mercy, and keep doing what draws it near.", ref: "al-Aḥzāb 33:43" },
  { root: "م ل ك", about: "The true King who owns everything and governs it as He wills. Every other kingdom is borrowed and temporary; His never ends.", live: "Hold status and possessions lightly; they are on loan.", ref: "al-Ḥashr 59:23" },
  { root: "ق د س", about: "Utterly pure, free of every flaw, need or resemblance to creation. Everything in the heavens and earth glorifies Him.", live: "Purify your heart and intentions. In rukūʿ and sujūd say: subbūḥun quddūsun rabbul-malāʾikati war-rūḥ (Muslim 487).", ref: "al-Ḥashr 59:23 · al-Jumuʿah 62:1" },
  { root: "س ل م", about: "Free from every imperfection, and the source of all peace and safety. Paradise is called Dār as-Salām, the Home of Peace.", live: "Spread salām, and let others be safe from your tongue and your hand.", ref: "al-Ḥashr 59:23" },
  { root: "أ م ن", about: "The One who grants security to His creation and safety to those who believe, and who confirms the truth of His messengers and His promise.", live: "Be someone people feel safe with, and trust His promise.", ref: "al-Ḥashr 59:23" },
  { root: "ه ي م ن", about: "The Overseer who watches over, witnesses and guards all things; nothing happens outside His knowledge and care.", live: "Remember that He sees you in private as in public.", ref: "al-Ḥashr 59:23" },
  { root: "ع ز ز", about: "The Mighty whom nothing can overcome. All honour and strength belong to Him, and He gives them to whom He wills.", live: "Seek honour through obeying Him, not through people's approval.", ref: "al-Ḥashr 59:23" },
  { root: "ج ب ر", about: "The Compeller whose will always prevails, and also the One who mends what is broken: the broken-hearted, the poor and the weak.", live: "When you feel broken, turn to Him; He sets things right.", ref: "al-Ḥashr 59:23" },
  { root: "ك ب ر", about: "The Supreme, to whom all greatness rightly belongs. Pride befits Him alone; in creation it is a fault.", live: "Guard against arrogance and treat no one as beneath you.", ref: "al-Ḥashr 59:23" },
  { root: "خ ل ق", about: "The Creator who decrees and determines all things in exact measure before bringing them into being.", live: "Reflect on creation as a sign of its Creator.", ref: "al-Ḥashr 59:24" },
  { root: "ب ر أ", about: "The Maker who brings creation into existence from nothing, each thing distinct and free of disproportion.", live: "Recognise that your very existence is His gift.", ref: "al-Ḥashr 59:24" },
  { root: "ص و ر", about: "The Fashioner who gives every creature its unique form and appearance, shaping each one in the womb as He wills.", live: "Do not mock anyone's appearance; He fashioned it.", ref: "al-Ḥashr 59:24 · Āl ʿImrān 3:6" },
  { root: "غ ف ر", about: "The One who forgives again and again, however often the servant returns. The form of the word stresses repetition.", live: "Never let a repeated slip stop you from turning back to Him.", ref: "Ṭā Hā 20:82 · Nūḥ 71:10" },
  { root: "ق ه ر", about: "The Subduer who overpowers all things; everything submits to His will, willingly or not.", live: "Do not fear creation more than the One who controls it.", ref: "ar-Raʿd 13:16 · Ibrāhīm 14:48" },
  { root: "و ه ب", about: "The Bestower who gives freely and abundantly, without asking anything in return and without limit.", live: "Ask Him for anything, and give to others without expecting return.", ref: "Āl ʿImrān 3:8 · Ṣād 38:9" },
  { root: "ر ز ق", about: "The Provider who sustains every living thing: the body with food, the heart with faith and the mind with knowledge.", live: "Seek provision lawfully and leave the outcome to Him.", ref: "adh-Dhāriyāt 51:58" },
  { root: "ف ت ح", about: "The Opener of the doors of mercy, provision and understanding, and the Judge who decides between people with truth.", live: "When a door seems shut, ask the One who opens.", ref: "Sabaʾ 34:26" },
  { root: "ع ل م", about: "The All-Knowing whose knowledge encompasses everything, hidden and apparent, past, present and future, in full detail.", live: "Nothing about you is unknown to Him: a comfort in hardship and a caution in private.", ref: "al-Baqarah 2:29" },
  { root: "ق ب ض", about: "The One who withholds and constricts provision, hearts or souls, by His wisdom. It is best mentioned together with al-Bāsiṭ.", live: "In tight times, know that what you have is measured, not forgotten.", ref: "al-Baqarah 2:245" },
  { root: "ب س ط", about: "The One who extends and expands provision and mercy to whom He wills, as He wills.", live: "In times of ease, thank Him and share what you were given.", ref: "al-Baqarah 2:245" },
  { root: "خ ف ض", about: "The One who lowers the arrogant and the oppressors by His justice. It is best mentioned together with ar-Rāfiʿ.", live: "Lower yourself before Allah, so that He does not lower you before people." },
  { root: "ر ف ع", about: "The One who raises in rank whom He wills, especially through faith and knowledge.", live: "Seek elevation through knowledge and humility.", ref: "al-Mujādilah 58:11" },
  { root: "ع ز ز", about: "The One who gives honour and strength to whom He wills; true honour comes only from Him.", live: "Ask Him for honour, and never seek it through disobedience.", ref: "Āl ʿImrān 3:26" },
  { root: "ذ ل ل", about: "The One who brings low whom He wills, by His justice and wisdom. It is best mentioned together with al-Muʿizz.", live: "Do not rejoice at others' fall; the turning of fortunes is in His hand.", ref: "Āl ʿImrān 3:26" },
  { root: "س م ع", about: "The All-Hearing who hears every voice in every language at once: the whisper, the secret and the unspoken duʿāʾ.", live: "Speak to Him often; He hears even what you cannot put into words.", ref: "ash-Shūrā 42:11" },
  { root: "ب ص ر", about: "The All-Seeing who sees all things, the smallest and the most hidden, in darkness and in light.", live: "Worship Him as though you see Him; and if not, know that He sees you.", ref: "ash-Shūrā 42:11" },
  { root: "ح ك م", about: "The Judge whose ruling is final and perfectly just, in this world by His law and in the next on the Day of Judgement.", live: "Accept His judgement, and judge fairly between people.", ref: "al-Anʿām 6:114" },
  { root: "ع د ل", about: "The perfectly Just who never wrongs anyone, not even by the weight of an atom. Everything He does is placed exactly right.", live: "Be just, even against yourself and those you love.", ref: "an-Nisāʾ 4:40" },
  { root: "ل ط ف", about: "The Subtle who knows the finest details of all things, and who is gentle and kind to His servants in ways they often do not notice.", live: "Look back on hard times and find His gentle care inside them.", ref: "ash-Shūrā 42:19 · al-Mulk 67:14" },
  { root: "خ ب ر", about: "The All-Aware who knows not only what happens but the inner reality of every matter and every heart.", live: "Make your inner state as good as what people see.", ref: "al-Mulk 67:14" },
  { root: "ح ل م", about: "The Forbearing who sees disobedience yet does not hasten punishment, giving time to repent.", live: "Be patient with others' mistakes, as He is with yours.", ref: "al-Baqarah 2:225" },
  { root: "ع ظ م", about: "The Magnificent whose greatness is beyond what minds can grasp, in His essence, His attributes and His actions.", live: "Say subḥāna rabbiyal-ʿaẓīm in rukūʿ with your heart present.", ref: "al-Baqarah 2:255" },
  { root: "غ ف ر", about: "The All-Forgiving who covers sins completely, hiding them and protecting the servant from their consequences.", live: "Ask for forgiveness daily, and cover the faults of others.", ref: "az-Zumar 39:53" },
  { root: "ش ك ر", about: "The Most Appreciative who rewards even small deeds abundantly and never lets sincere effort go to waste.", live: "No good deed is too small to offer; and thank people as well as Him.", ref: "Fāṭir 35:30 · at-Taghābun 64:17" },
  { root: "ع ل و", about: "The Most High, exalted above His creation in His essence, His rank and His power.", live: "Say subḥāna rabbiyal-aʿlā in sujūd: the lowest posture before the Most High.", ref: "al-Baqarah 2:255" },
  { root: "ك ب ر", about: "The Most Great, greater than anything that can be imagined or compared.", live: "Each time you say Allāhu akbar, remember nothing in your life is greater than Him.", ref: "ar-Raʿd 13:9" },
  { root: "ح ف ظ", about: "The Preserver who protects all creation from harm and ruin, and records every deed.", live: "Guard His limits and He will guard you (at-Tirmidhī 2516).", ref: "Hūd 11:57" },
  { root: "ق و ت", about: "The Nourisher who gives every creature its sustenance at its time, and keeps watch over all things.", live: "Trust Him with your sustenance and do not envy others theirs.", ref: "an-Nisāʾ 4:85" },
  { root: "ح س ب", about: "The Reckoner who takes account of everything, and the One who is enough for whoever relies on Him.", live: "Say ḥasbunallāhu wa niʿmal-wakīl when afraid, and hold yourself to account before you are held to account.", ref: "an-Nisāʾ 4:6 · al-Aḥzāb 33:39" },
  { root: "ج ل ل", about: "The Majestic, possessing every attribute of greatness, honour and beauty in perfection.", live: "Revere Him in your words and in how you speak of His religion." },
  { root: "ك ر م", about: "The Most Generous who gives before being asked, gives more than is deserved and forgives when He has power to punish.", live: "Be generous with your wealth, time and forgiveness.", ref: "al-Infiṭār 82:6" },
  { root: "ر ق ب", about: "The Watchful from whom nothing is hidden, ever-present over every soul and what it earns.", live: "Live with a quiet awareness that He is watching over you.", ref: "an-Nisāʾ 4:1" },
  { root: "ج و ب", about: "The Responsive who answers the one who calls on Him, giving what was asked, something better, or protection from harm.", live: "Make duʿāʾ with certainty that it will be answered, and do not give up.", ref: "Hūd 11:61" },
  { root: "و س ع", about: "The All-Encompassing whose mercy, knowledge and generosity are vast and without limit.", live: "Never think your sin is bigger than His mercy.", ref: "al-Baqarah 2:115" },
  { root: "ح ك م", about: "The All-Wise who puts everything in its right place; every command and every decree carries wisdom, seen or unseen.", live: "Trust His wisdom when you do not understand His decree.", ref: "al-Baqarah 2:32" },
  { root: "و د د", about: "The Loving who loves His righteous servants and is loved by them, and who places love for them in people's hearts.", live: "Draw near to Him through what He loves, and show love to His creation.", ref: "Hūd 11:90 · al-Burūj 85:14" },
  { root: "م ج د", about: "The All-Glorious, vast in honour, generosity and goodness.", live: "Send ṣalawāt as taught: innaka ḥamīdun majīd.", ref: "Hūd 11:73 · al-Burūj 85:15" },
  { root: "ب ع ث", about: "The Resurrector who will raise the dead from their graves, and who sent the messengers.", live: "Live today in a way you will be glad of when you are raised.", ref: "al-Ḥajj 22:7" },
  { root: "ش ه د", about: "The Witness who is present to everything and will testify to every deed on the Day of Judgement.", live: "Let Him be enough as a witness when people do not see your good.", ref: "al-Mujādilah 58:6" },
  { root: "ح ق ق", about: "The Truth whose existence is certain and unchanging. His word, His promise and His meeting are all true.", live: "Stand for the truth even when it is costly.", ref: "al-Ḥajj 22:6 · an-Nūr 24:25" },
  { root: "و ك ل", about: "The Trustee who takes care of the affairs of those who rely on Him; and He is enough.", live: "Do your part, then hand the outcome to Him.", ref: "Āl ʿImrān 3:173" },
  { root: "ق و ي", about: "The All-Strong whose power is perfect and never weakens or tires.", live: "Ask Him for strength when you feel weak: lā ḥawla wa lā quwwata illā billāh.", ref: "al-Ḥajj 22:40" },
  { root: "م ت ن", about: "The Firm whose strength is unshakeable and never runs out.", live: "Hold firmly to His rope in times of doubt.", ref: "adh-Dhāriyāt 51:58" },
  { root: "و ل ي", about: "The Protecting Friend and Ally of the believers, who guides them out of darkness into light.", live: "Take Him as your ally, and be loyal to those who believe.", ref: "al-Baqarah 2:257" },
  { root: "ح م د", about: "The Praiseworthy, praised for His essence, His Names and every one of His actions, in ease and hardship alike.", live: "Say alḥamdulillāh in every state.", ref: "Fāṭir 35:15" },
  { root: "ح ص ي", about: "The One who counts all things precisely; not a leaf, a breath or a deed escapes His count.", live: "Do not belittle a small sin or a small good deed; both are counted.", ref: "al-Jinn 72:28" },
  { root: "ب د أ", about: "The Originator who began creation the first time, without any model before it.", live: "Remember that the One who began you can renew you.", ref: "al-Burūj 85:13" },
  { root: "ع و د", about: "The Restorer who will bring creation back after death, as He began it.", live: "Prepare for the return.", ref: "al-Burūj 85:13" },
  { root: "ح ي ي", about: "The Giver of Life to bodies, to dead earth through rain and to hearts through guidance.", live: "Ask Him to bring your heart to life through His remembrance.", ref: "ar-Rūm 30:50" },
  { root: "م و ت", about: "The One who causes death at its appointed time; no soul dies except by His permission.", live: "Remember death often; it puts worldly worries in their place.", ref: "Āl ʿImrān 3:156" },
  { root: "ح ي ي", about: "The Ever-Living whose life is perfect, with no beginning and no end, untouched by sleep or weakness.", live: "Rely on the Living who never dies.", ref: "al-Baqarah 2:255" },
  { root: "ق و م", about: "The Sustainer who exists by Himself and by whom everything else exists and is kept in being.", live: "In distress say: yā Ḥayyu yā Qayyūm, bi-raḥmatika astaghīth (at-Tirmidhī 3524).", ref: "al-Baqarah 2:255" },
  { root: "و ج د", about: "The One who lacks nothing and finds whatever He wills; nothing is ever beyond His reach.", live: "Ask Him for what you cannot find." },
  { root: "م ج د", about: "The Noble, perfect in glory and generous in giving.", live: "Let His nobility inspire noble character in you." },
  { root: "و ح د", about: "The One, without partner in His lordship, His worship or His Names and attributes.", live: "Single Him out with your worship, hopes and fears.", ref: "ar-Raʿd 13:16" },
  { root: "أ ح د", about: "The Unique, indivisible and incomparable; there is nothing like Him in any way.", live: "Recite al-Ikhlāṣ, which is equal to a third of the Qurʾān (al-Bukhārī 5013).", ref: "al-Ikhlāṣ 112:1" },
  { root: "ص م د", about: "The Eternal Refuge: the Master to whom all creation turns in its needs, while He needs no one.", live: "Bring every need to Him first.", ref: "al-Ikhlāṣ 112:2" },
  { root: "ق د ر", about: "The All-Able who can do anything He wills; nothing is difficult for Him.", live: "Never think any change is impossible for Him.", ref: "al-Anʿām 6:65" },
  { root: "ق د ر", about: "The All-Powerful whose power is complete and perfect, over every thing and every event.", live: "Fear wronging anyone, since His power over you is greater than yours over them.", ref: "al-Qamar 54:42, 54:55" },
  { root: "ق د م", about: "The One who brings forward whom He wills, in time, in rank and in guidance. It is best mentioned together with al-Muʾakhkhir.", live: "Race to good deeds when He opens the way." },
  { root: "أ خ ر", about: "The One who delays and puts back whom He wills, by His wisdom.", live: "If something is delayed for you, trust that the timing is His." },
  { root: "أ و ل", about: "The First, before whom there was nothing.", live: "Begin every matter with His name.", ref: "al-Ḥadīd 57:3" },
  { root: "أ خ ر", about: "The Last, after whom there is nothing; He remains when all else perishes.", live: "Work for what lasts with Him.", ref: "al-Ḥadīd 57:3" },
  { root: "ظ ه ر", about: "The Manifest, above all things, whose existence is evident through His signs everywhere.", live: "Look for His signs in the world around you.", ref: "al-Ḥadīd 57:3" },
  { root: "ب ط ن", about: "The Hidden, nearer than anything, who knows every secret, though eyes cannot see Him in this world.", live: "Remember His nearness when you are alone.", ref: "al-Ḥadīd 57:3" },
  { root: "و ل ي", about: "The Governor who manages all the affairs of creation; there is no protector besides Him.", live: "Entrust your affairs to the One who runs them all.", ref: "ar-Raʿd 13:11" },
  { root: "ع ل و", about: "The Most Exalted, far above every flaw and above everything associated with Him.", live: "Exalt Him above every comparison and doubt.", ref: "ar-Raʿd 13:9" },
  { root: "ب ر ر", about: "The Source of All Goodness, kind and gentle with His servants, who fulfils His promise.", live: "Be good to your parents and to people; birr is a reflection of this Name.", ref: "aṭ-Ṭūr 52:28" },
  { root: "ت و ب", about: "The One who turns to His servants: He inspires them to repent and then accepts their repentance, again and again.", live: "Repent today; His door is open until the sun rises from the west.", ref: "al-Baqarah 2:37" },
  { root: "ن ق م", about: "The One who justly takes retribution from those who persist in wrongdoing after being warned. It is best mentioned with His mercy and pardon.", live: "Fear oppressing anyone; their cause is with Him.", ref: "as-Sajdah 32:22" },
  { root: "ع ف و", about: "The Pardoner who erases sins completely, leaving no trace, which goes beyond covering them.", live: "In the last ten nights say: Allāhumma innaka ʿafuwwun tuḥibbul-ʿafwa faʿfu ʿannī (at-Tirmidhī 3513).", ref: "an-Nisāʾ 4:43" },
  { root: "ر أ ف", about: "The Most Kind, whose compassion is especially tender, shielding His servants from harm.", live: "Be gentle with the weak, the young and the elderly.", ref: "al-Baqarah 2:143" },
  { root: "م ل ك", about: "The Owner of All Sovereignty, who gives authority to whom He wills and takes it from whom He wills.", live: "If given authority, use it as a trust you will answer for.", ref: "Āl ʿImrān 3:26" },
  { root: "ج ل ل · ك ر م", about: "The Lord of Majesty and Honour, deserving to be revered and honoured, and who honours His servants.", live: "Call on Him often by this Name: yā Dhal-Jalāli wal-Ikrām.", ref: "ar-Raḥmān 55:27, 55:78" },
  { root: "ق س ط", about: "The Equitable who establishes perfect fairness and gives everyone what is due.", live: "Be fair in your dealings, your words and your judgements.", ref: "Āl ʿImrān 3:18" },
  { root: "ج م ع", about: "The Gatherer who will gather all creation on a Day about which there is no doubt, and who brings together what is scattered.", live: "Ask Him to reunite you with those you love in Paradise.", ref: "Āl ʿImrān 3:9" },
  { root: "غ ن ي", about: "The Self-Sufficient who needs nothing from anyone, while all creation needs Him.", live: "Your worship benefits you, not Him; do it gladly.", ref: "Fāṭir 35:15" },
  { root: "غ ن ي", about: "The Enricher who makes rich whom He wills, in wealth and in contentment of heart.", live: "Ask Him for the richness of the soul, which is true wealth.", ref: "at-Tawbah 9:28" },
  { root: "م ن ع", about: "The One who withholds what He wills and protects from harm. No one can give what He withholds.", live: "If something was kept from you, it may have been protection.", ref: "al-Bukhārī 844 (in the duʿāʾ after prayer)" },
  { root: "ض ر ر", about: "The One without whose decree no harm can reach anyone. It is always mentioned together with an-Nāfiʿ.", live: "Do not fear harm from creation; nothing reaches you except by His decree." },
  { root: "ن ف ع", about: "The One from whom all benefit comes; no means helps except by His permission.", live: "Use means, but put your hope in Him, not in the means." },
  { root: "ن و ر", about: "The Light of the heavens and the earth, who guides hearts with the light of faith and revelation.", live: "Ask Him for light in your heart, your sight and your path.", ref: "an-Nūr 24:35" },
  { root: "ه د ي", about: "The Guide who shows the way to what is right and leads hearts to it.", live: "Ask for guidance every day, as in al-Fātiḥah.", ref: "al-Ḥajj 22:54" },
  { root: "ب د ع", about: "The Incomparable Originator who created the heavens and the earth with no prior example.", live: "Marvel at the originality of His creation.", ref: "al-Baqarah 2:117" },
  { root: "ب ق ي", about: "The Everlasting who remains forever while everything else passes away.", live: "Invest in what remains: deeds done for His sake.", ref: "ar-Raḥmān 55:27" },
  { root: "و ر ث", about: "The Inheritor to whom everything returns when creation has passed away.", live: "What you hold now will pass to Him; spend it well.", ref: "al-Ḥijr 15:23" },
  { root: "ر ش د", about: "The Guide to the Right Path whose every plan and decree leads to the best end.", live: "Ask Him to inspire you with right judgement in your decisions." },
  { root: "ص ب ر", about: "The Most Patient who does not hasten to punish, though He hears what is said against Him; none is more patient than Allah.", live: "Be patient with people, and with what you cannot change.", ref: "al-Bukhārī 6099" },
];
