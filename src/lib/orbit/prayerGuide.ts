/**
 * What to know about each prayer: its rakʿahs, its window, what to avoid and one narration on its
 * virtue. Kept madhab-neutral; where the schools differ the text says so briefly.
 */
import type { PrayerKey } from "@/lib/orbit/schedule";

export type Narration = {
  arabic: string;
  meaning: string;
  source: string;
};

export type PrayerGuide = {
  /** Rakʿahs: sunnah before, farḍ, sunnah after (0 = none). */
  rakahs?: { before: number; fard: number; after: number; note?: string };
  window: string;
  notes: string[];
  virtue: Narration;
};

export const PRAYER_GUIDE: Record<PrayerKey, PrayerGuide> = {
  fajr: {
    rakahs: { before: 2, fard: 2, after: 0, note: "The two before Fajr were never left by the Prophet ﷺ, at home or travelling." },
    window: "From true dawn, when light spreads across the horizon, until sunrise.",
    notes: [
      "Praying it in its early part, in the dark, is the sunnah; it remains on time until sunrise.",
      "If you wake late, pray it as soon as you remember.",
    ],
    virtue: {
      arabic: "رَكْعَتَا الْفَجْرِ خَيْرٌ مِنَ الدُّنْيَا وَمَا فِيهَا",
      meaning: "The two rakʿahs before Fajr are better than this world and everything in it.",
      source: "Muslim 725",
    },
  },
  sunrise: {
    window:
      "Sunrise is not a prayer. Ḍuḥā begins once the sun has risen a spear's length (about 15–20 minutes) and lasts until shortly before Dhuhr.",
    notes: [
      "Avoid voluntary prayer while the sun is rising.",
      "Ḍuḥā: two rakʿahs or more, up to eight. Its best time is when the day has grown hot.",
    ],
    virtue: {
      arabic: "يُصْبِحُ عَلَى كُلِّ سُلَامَى مِنْ أَحَدِكُمْ صَدَقَةٌ ... وَيُجْزِئُ مِنْ ذَلِكَ رَكْعَتَانِ يَرْكَعُهُمَا مِنَ الضُّحَى",
      meaning:
        "Every morning charity is due for each joint of your body … and two rakʿahs of Ḍuḥā are enough in place of all of it.",
      source: "Muslim 720",
    },
  },
  dhuhr: {
    rakahs: { before: 4, fard: 4, after: 2, note: "Some narrations mention two before. On Friday, Jumuʿah (two rakʿahs with the khuṭbah) takes its place." },
    window: "From just after the sun passes its highest point until Asr begins.",
    notes: [
      "In intense heat the sunnah is to delay it a little, until it cools.",
      "Avoid voluntary prayer in the few minutes while the sun is at its zenith.",
    ],
    virtue: {
      arabic: "مَنْ صَلَّى اثْنَتَيْ عَشْرَةَ رَكْعَةً فِي يَوْمٍ وَلَيْلَةٍ بُنِيَ لَهُ بِهِنَّ بَيْتٌ فِي الْجَنَّةِ",
      meaning:
        "Whoever prays twelve rakʿahs (of sunnah) in a day and night, a house is built for him in Paradise because of them.",
      source: "Muslim 728",
    },
  },
  asr: {
    rakahs: { before: 4, fard: 4, after: 0, note: "The four before are encouraged but not emphasised." },
    window:
      "From when an object's shadow equals its length (twice its length in the Ḥanafī school) until sunset.",
    notes: [
      "Do not delay it until the sun turns yellow; that is the time of necessity only.",
      "No voluntary prayer after Asr until Maghrib.",
    ],
    virtue: {
      arabic: "الَّذِي تَفُوتُهُ صَلَاةُ الْعَصْرِ كَأَنَّمَا وُتِرَ أَهْلَهُ وَمَالَهُ",
      meaning: "Whoever misses Asr is like one who has lost his family and his wealth.",
      source: "al-Bukhārī 552, Muslim 626",
    },
  },
  maghrib: {
    rakahs: { before: 0, fard: 3, after: 2, note: "Two short rakʿahs between the adhān and iqāmah are also allowed." },
    window: "From sunset until the red twilight disappears, when Isha begins.",
    notes: ["Its window is short, so hasten it.", "On a fasting day, break your fast first."],
    virtue: {
      arabic: "لَا تَزَالُ أُمَّتِي بِخَيْرٍ مَا لَمْ يُؤَخِّرُوا الْمَغْرِبَ حَتَّى تَشْتَبِكَ النُّجُومُ",
      meaning: "My nation will remain upon good as long as they do not delay Maghrib until the stars crowd together.",
      source: "Abū Dāwūd 418",
    },
  },
  isha: {
    rakahs: { before: 0, fard: 4, after: 2, note: "End the night with witr: one rakʿah or more, odd in number." },
    window:
      "From when the twilight has gone until the middle of the night is best; most scholars hold it is still valid until Fajr.",
    notes: [
      "Delaying it towards a third of the night is virtuous when it is easy on the congregation.",
      "Avoid sleeping before it and idle talk after it.",
    ],
    virtue: {
      arabic:
        "مَنْ صَلَّى الْعِشَاءَ فِي جَمَاعَةٍ فَكَأَنَّمَا قَامَ نِصْفَ اللَّيْلِ، وَمَنْ صَلَّى الصُّبْحَ فِي جَمَاعَةٍ فَكَأَنَّمَا صَلَّى اللَّيْلَ كُلَّهُ",
      meaning:
        "Whoever prays Isha in congregation, it is as if he prayed half the night; and whoever prays Fajr in congregation, it is as if he prayed the whole night.",
      source: "Muslim 656",
    },
  },
};

/** Jumuʿah replaces Dhuhr on Friday. */
export const JUMUAH_GUIDE: PrayerGuide = {
  rakahs: { before: 0, fard: 2, after: 4, note: "Pray four after in the mosque, or two at home. Pray as much as you can before the khuṭbah begins." },
  window: "At Dhuhr time, after the khuṭbah. Arrive early; the angels record those who come first.",
  notes: [
    "Take a bath (ghusl), wear your best clothes and use perfume.",
    "Read Sūrat al-Kahf and send abundant ṣalawāt on the Prophet ﷺ.",
    "Seek the hour of answered duʿāʾ, especially the last hour before Maghrib.",
  ],
  virtue: {
    arabic:
      "مَنِ اغْتَسَلَ ثُمَّ أَتَى الْجُمُعَةَ فَصَلَّى مَا قُدِّرَ لَهُ، ثُمَّ أَنْصَتَ حَتَّى يَفْرُغَ مِنْ خُطْبَتِهِ، ثُمَّ يُصَلِّي مَعَهُ، غُفِرَ لَهُ مَا بَيْنَهُ وَبَيْنَ الْجُمُعَةِ الْأُخْرَى وَفَضْلُ ثَلَاثَةِ أَيَّامٍ",
    meaning:
      "Whoever bathes, comes to Jumuʿah, prays what was decreed for him, listens in silence until the khuṭbah ends and then prays with the imam, is forgiven what is between that Friday and the next, and three days more.",
    source: "Muslim 857",
  },
};

export function guideFor(key: PrayerKey, day: Date): PrayerGuide {
  return key === "dhuhr" && day.getDay() === 5 ? JUMUAH_GUIDE : PRAYER_GUIDE[key];
}
