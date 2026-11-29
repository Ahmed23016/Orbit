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
  { kind: "hadith", arabic: "اتَّقِ اللَّهِ حَيْثُمَا كُنْتَ، وَأَتْبِعِ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا، وَخَالِقِ النَّاسَ بِخُلُقٍ حَسَنٍ", meaning: "Be mindful of Allah wherever you are, follow a bad deed with a good one to erase it, and treat people with good character.", source: "at-Tirmidhī 1987" },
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
  { kind: "hadith", arabic: "الصَّلَوَاتُ الْخَمْسُ، وَالْجُمُعَةُ إِلَى الْجُمُعَةِ، وَرَمَضَانُ إِلَى رَمَضَانَ، مُكَفِّرَاتٌ مَا بَيْنَهُنَّ إِذَا اجْتُنِبَتِ الْكَبَائِرُ", meaning: "The five prayers, Friday to Friday and Ramadan to Ramadan wipe out what is between them, as long as major sins are avoided.", source: "Muslim 233" },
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
      { id: "leave-home", title: "Leaving home", arabic: "بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ", meaning: "In the name of Allah. I trust in Allah. There is no power and no strength except through Allah.", source: "Abū Dāwūd 5095, at-Tirmidhī 3426" },
      { id: "enter-home", title: "Entering home", arabic: "بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى رَبِّنَا تَوَكَّلْنَا", meaning: "In the name of Allah we enter, in the name of Allah we leave, and upon our Lord we rely.", source: "Abū Dāwūd 5096", note: "Then greet your household with salām." },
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
      { id: "after-salam", title: "After the salām", arabic: "أَسْتَغْفِرُ اللَّهَ (ثَلَاثًا)، اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ", meaning: "I seek Allah's forgiveness (three times). O Allah, You are Peace and from You is peace. Blessed are You, Owner of Majesty and Honour.", source: "Muslim 591" },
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
      { id: "anxiety", title: "Worry and anxiety", arabic: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ", meaning: "O Allah, I seek refuge in You from worry and grief, from weakness and laziness, from miserliness and cowardice, and from the burden of debt and being overpowered by others.", source: "al-Bukhārī 6369" },
      { id: "anger", title: "When angry", arabic: "أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ", meaning: "I seek refuge in Allah from the accursed devil.", source: "al-Bukhārī 3282" },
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
