# Religious content: policy and register

How religious texts get into Orbit, how they are checked and what the state of each one is. For anyone who adds or
changes a text. Last full check: 25 December 2026, for 2.7.1.

**No scholar has reviewed this content yet.** The checks below compare texts with published collections. That
catches wrong words and wrong numbers. It doesn't replace someone with the knowledge to judge them.

## Policy

1. **Nothing from memory.** A text enters only with a source that someone else can open: book and number, or sūrah and
   āyah. The app shows that source.
2. **Orbit doesn't grade and doesn't settle differences.** It names who graded a narration and how. Where the named
   scholars differ on accepting it, the app says "Scholars differ" and lists them. Narrations of al-Bukhārī and Muslim
   are shown without a grading.
3. **Say whose words they are.** The words of a Companion are not shown as words of the Prophet ﷺ.
4. **A reward or a number of times needs its own source.** If the promise is disputed, the text says "narrated".
5. **Weak narrations.** New texts that all named scholars call weak are not added. Those already in Orbit stay
   visible with their grading until the owner decides.
6. **Fabricated.** A narration all named scholars call fabricated is removed.
7. **Rulings.** Orbit describes; it gives no fatwa. Where the schools differ, it says so or offers the choice.
8. **Wording follows the cited narration**, including word order. A shortened text shows that it is shortened, or this
   register says so.
9. **Arabic, Latin letters and meaning change together.** Translations are Orbit's own short renderings of the meaning
   and are called that.
10. **Copyright.** Published translations and gradings are cited, not copied in bulk. A larger library (Qurʾān
    translation, a full Ḥiṣn al-Muslim) needs a written licence or a free one first.

### Adding or changing a text

1. Write down book, number, edition or website, and the date you looked.
2. Compare the Arabic word by word with a second, independent source.
3. Look up the gradings and add them to `src/lib/orbit/gradings.ts`.
4. Add the Arabic labels, Latin letters and meaning.
5. Add the row to this register.
6. A second person reads it. For anything about rulings or disputed narrations: a qualified reviewer.
7. Run `npm test`: it fails when a source has no number or a narration has no named grading.

### When a user reports a mistake

Check it the same day against two sources. If it is right, correct it in the next version, add a test, and write it
down here. If a text is seriously wrong, don't wait for other work.

## What was used for this check

| What | Used | Limit |
|---|---|---|
| Wording of ḥadīths | Arabic texts of al-Bukhārī, Muslim, Abū Dāwūd and at-Tirmidhī in the open [hadith-api](https://github.com/fawazahmed0/hadith-api) data set | A digital copy, not a printed critical edition |
| Gradings | The named gradings in the same data set | Not looked up in the scholars' own books |
| Āyat al-Kursī in the morning and evening | [Ṣaḥīḥ at-Targhīb 662](https://en.tohed.com/hadith/sahih-al-targhib-wat-tarhib/662/) through a search index | Not read in the book |
| Āyat al-Kursī after prayer | [dorar.net](https://dorar.net/feqhia/1064): an-Nasāʾī, al-Kubrā 9848, al-Albānī in aṣ-Ṣaḥīḥah 972 | Through a search index |
| Qurʾān | All 26 references compared with the text of the Qurʾān in the audit of 2.7.0 | Spelling follows ordinary Arabic, not the Uthmani script |

## Corrected in 2.7.1

- at-Tirmidhī 1987: a wrong vowel in "ittaqi llāha".
- The iftar alert gave the duʿāʾ of Abū Dāwūd 2358, which the named scholars call weak, while the screen gave 2357.
  Both now give 2357.
- Six texts now follow the cited wording: leaving home, entering home, worry, Muslim 233, Abū Dāwūd 418, and the number for anger
  (al-Bukhārī 6115, which has the full words).
- "Ḥasbiyallāh" seven times is now shown as a saying of Abū ad-Dardāʾ.
- The promise with "Raḍītu billāh" is now shown as narrated, with the scholars who differ.
- Every adhkār has a number instead of only a book's name.

## Needs the owner or a reviewer

- One or more of the named scholars call these weak or worse: Contentment (at-Tirmidhī 3389, Abū Dāwūd 5072, Aḥmad 23111); Allah is sufficient for me (Abū Dāwūd 5081); Entering home (Abū Dāwūd 5096); Seeing the new crescent (at-Tirmidhī 3451); Thanking someone (at-Tirmidhī 2035); Part of a person's good Islam is… (at-Tirmidhī 2317); The first of his deeds a servant… (at-Tirmidhī 413).
- "Bismillāh" before entering the toilet is not in the narration that is cited.
- Not covered by this register, because they are descriptions and not quotations: the times and notes in
  `prayerGuide.ts`, the explanations of the 99 Names in `knowledge.ts`, the Friday, travel, qaḍāʾ, zakāt and
  eclipse texts. They need a qualified reader most.

## Register

"Same" means: the Arabic, without vowel marks and punctuation, occurs word for word in the cited narration.

### Morning and evening

| Text | Source | Wording | Graded by | Note |
|---|---|---|---|---|
| Āyat al-Kursī | al-Baqarah 2:255 · an-Nasāʾī, al-Ḥākim, Ṣaḥīḥ at-Targhīb 662 | see note | al-Albānī ṣaḥīḥ | Text: Qurʾān. The morning and evening promise is in Ṣaḥīḥ at-Targhīb 662; only found through an index, not read in the book |
| al-Ikhlāṣ, al-Falaq & an-Nās | Abū Dāwūd 5082, at-Tirmidhī 3575 | see note | al-Albānī ḥasan; al-Arnaʾūṭ ḥasan ṣaḥīḥ; Zaʾī chain ḥasan | Text: Qurʾān. The narration names the sūrahs |
| Dominion belongs to Allah (morning) | Muslim 2723 | see note | – | Narration gives the evening text and says the morning is the same with “aṣbaḥnā”. The longer ending is left out |
| Dominion belongs to Allah (evening) | Muslim 2723 | see note | – | Same words, without “he said” in between; the longer ending is left out |
| By You we live (morning) | al-Adab al-Mufrad 1199, Abū Dāwūd 5068, at-Tirmidhī 3391 | same | al-Albānī ṣaḥīḥ |  |
| By You we live (evening) | al-Adab al-Mufrad 1199, Abū Dāwūd 5068, at-Tirmidhī 3391 | see note | al-Albānī ṣaḥīḥ | Wording of al-Adab al-Mufrad 1199; at-Tirmidhī has “an-nushūr” in the evening |
| Sayyid al-Istighfār | al-Bukhārī 6306 | see note | – | One word less (“laka” in “abūʾu laka bi-dhanbī”) than our copy; compare with a printed edition |
| Protection by His Name | Abū Dāwūd 5088, at-Tirmidhī 3388 | same | al-Albānī ṣaḥīḥ; Zaʾī ṣaḥīḥ |  |
| Contentment | at-Tirmidhī 3389, Abū Dāwūd 5072, Aḥmad 23111 | see note | al-Albānī ḍaʿīf; Maʿrūf ḥasan; Zaʾī ḥasan | at-Tirmidhī has the evening only, without a number; three times is in Aḥmad 23111, not read by us |
| Allah is sufficient for me | Abū Dāwūd 5081 | same | al-Albānī mawḍūʿ; Zaʾī chain ḥasan |  |
| Refuge in His perfect words | Muslim 2709, at-Tirmidhī 3604 | same | – |  |
| Glory and praise | al-Bukhārī 6405, Muslim 2691, 2692 | same | – |  |

### Duʿāʾs

| Text | Source | Wording | Graded by | Note |
|---|---|---|---|---|
| On waking up | al-Bukhārī 6312 | same | – |  |
| Before sleeping | al-Bukhārī 6324 | same | – |  |
| Getting dressed | Abū Dāwūd 4023 | same | al-Albānī ḥasan; Zaʾī ḥasan |  |
| Leaving home | Abū Dāwūd 5095, at-Tirmidhī 3426 | same | al-Albānī ṣaḥīḥ; Zaʾī ḥasan |  |
| Entering home | Abū Dāwūd 5096 | same | al-Albānī ḍaʿīf; Zaʾī ḍaʿīf |  |
| Entering the toilet | al-Bukhārī 142, Muslim 375 | see note | – | “Bismillāh” is not in this narration; its own source must be added or the word removed |
| Leaving the toilet | Abū Dāwūd 30, at-Tirmidhī 7 | same | al-Albānī ṣaḥīḥ; Zaʾī chain ṣaḥīḥ |  |
| Before eating | Abū Dāwūd 3767, at-Tirmidhī 1858 | same | al-Albānī ṣaḥīḥ; al-Arnaʾūṭ ṣaḥīḥ through others; Zaʾī chain ṣaḥīḥ |  |
| After eating | Abū Dāwūd 4023, at-Tirmidhī 3458 | same | al-Albānī ḥasan; Zaʾī ḥasan |  |
| After wuḍūʾ | Muslim 234 | same | – |  |
| After the adhān | al-Bukhārī 614 | same | – |  |
| Entering the mosque | Muslim 713 | same | – |  |
| Leaving the mosque | Muslim 713 | same | – |  |
| After the salām | Muslim 591, 592 | see note | – | Two narrations joined: three times istighfār (591) and “yā dhal-jalāl” (592) |
| Setting off on a journey | Muslim 1342 | same | – |  |
| When it rains | al-Bukhārī 1032 | see note | – | Our copy has “ṣayyiban nāfiʿan” without “Allāhumma”. Compare with a printed edition |
| Seeing the new crescent | at-Tirmidhī 3451 | see note | al-Albānī ṣaḥīḥ; Zaʾī ḍaʿīf | “ahillahu” where our copy has “ahlilhu”; compare with a printed edition |
| In distress | al-Anbiyāʾ 21:87 · at-Tirmidhī 3505 | same | al-Albānī ṣaḥīḥ; Zaʾī chain ṣaḥīḥ |  |
| Worry and anxiety | al-Bukhārī 6369 | same | – |  |
| When angry | al-Bukhārī 6115 | same | – |  |
| Seeking forgiveness | Abū Dāwūd 1516 | same | al-Albānī ṣaḥīḥ; al-Arnaʾūṭ ḥasan ṣaḥīḥ; Zaʾī ṣaḥīḥ |  |
| Visiting the sick | al-Bukhārī 3616 | same | – |  |
| Sneezing | al-Bukhārī 6224 | same | – |  |
| Thanking someone | at-Tirmidhī 2035 | same | al-Albānī ṣaḥīḥ; Maʿrūf ḥasan; Zaʾī ḍaʿīf |  |
| On breaking the fast | Abū Dāwūd 2357 | same | al-Albānī ḥasan; al-Arnaʾūṭ ḥasan; Zaʾī chain ḥasan |  |

### Ḥadīths

| Text | Source | Wording | Graded by | Note |
|---|---|---|---|---|
| Actions are judged only by their intentions.… | al-Bukhārī 1, Muslim 1907 | same | – |  |
| Part of a person's good Islam is… | at-Tirmidhī 2317 | same | al-Albānī ṣaḥīḥ; Maʿrūf ḥasan; Zaʾī ḍaʿīf |  |
| None of you truly believes until he… | al-Bukhārī 13, Muslim 45 | same | – |  |
| Whoever believes in Allah and the Last… | al-Bukhārī 6018, Muslim 47 | same | – |  |
| Do not become angry.… | al-Bukhārī 6116 | same | – |  |
| Be mindful of Allah wherever you are,… | at-Tirmidhī 1987 | same | al-Albānī ḥasan; Maʿrūf ḥasan ṣaḥīḥ; Zaʾī ḥasan |  |
| The religion is sincerity.… | Muslim 55 | same | – |  |
| Purity is half of faith.… | Muslim 223 | same | – |  |
| Two phrases light on the tongue, heavy… | al-Bukhārī 6682, Muslim 2694 | same | – |  |
| The deeds most beloved to Allah are… | al-Bukhārī 6464, Muslim 783 | see note | – | Same words, without “taʿālā” |
| Your smile in the face of your… | at-Tirmidhī 1956 | same | al-Albānī ṣaḥīḥ; Zaʾī chain ḥasan |  |
| A Muslim is one from whose tongue… | al-Bukhārī 10, Muslim 40 | same | – |  |
| Make things easy, not hard; give good… | al-Bukhārī 69, Muslim 1734 | same | – |  |
| Allah does not look at your appearance… | Muslim 2564 | same | – |  |
| The best of you are those who… | al-Bukhārī 5027 | same | – |  |
| A good word is charity.… | al-Bukhārī 2989, Muslim 1009 | same | – |  |
| Charity never decreases wealth.… | Muslim 2588 | same | – |  |
| Whoever takes a path seeking knowledge, Allah… | Muslim 2699 | same | – |  |
| The strong one is not the one… | al-Bukhārī 6114, Muslim 2609 | same | – |  |
| A servant is closest to his Lord… | Muslim 482 | same | – |  |
| Duʿāʾ is worship.… | Abū Dāwūd 1479, at-Tirmidhī 2969 | same | al-Albānī ṣaḥīḥ; al-Arnaʾūṭ ṣaḥīḥ; Zaʾī chain ṣaḥīḥ |  |
| How wonderful is the affair of the… | Muslim 2999 | same | – |  |
| Whoever does not thank people has not… | Abū Dāwūd 4811 | same | al-Albānī ṣaḥīḥ; al-Arnaʾūṭ ṣaḥīḥ; Zaʾī chain ṣaḥīḥ |  |
| The first of his deeds a servant… | at-Tirmidhī 413 | same | al-Albānī ṣaḥīḥ; Maʿrūf ḥasan; Zaʾī ḍaʿīf |  |
| The five prayers, Friday to Friday and… | Muslim 233 | same | – |  |
| The merciful are shown mercy by the… | at-Tirmidhī 1924 | same | al-Albānī ṣaḥīḥ; Maʿrūf ḥasan ṣaḥīḥ; Zaʾī chain ḥasan |  |

### At each prayer

| Text | Source | Wording | Graded by | Note |
|---|---|---|---|---|
| fajr | Muslim 725 | same | – |  |
| sunrise | Muslim 720 | see note | – | Shortened, shown with dots |
| dhuhr | Muslim 728 | same | – |  |
| asr | al-Bukhārī 552, Muslim 626 | same | – |  |
| maghrib | Abū Dāwūd 418 | see note | al-Albānī ḥasan ṣaḥīḥ; al-Arnaʾūṭ ḥasan; Zaʾī chain ḥasan | Without “or he said: upon the fiṭrah” in the middle |
| isha | Muslim 656 | same | – |  |
| jumuʿah | Muslim 857 | same | – |  |
