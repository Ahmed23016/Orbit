# Orbit 2.7.0: product and quality audit (25 December 2026)

**Later note:** what is still open now stands in [BACKLOG.md](../BACKLOG.md); this page is the evidence behind it.

Nothing in the app was changed. This is a fresh look at 2.7.0; `REVIEW-2.6.md` remains the review of 2.6.0.

**How to read the evidence.** Each finding carries one of these labels:

- **Seen**: observed in the running app (pictures in `docs/archive/audit-2.7/`).
- **Tested**: reproduced with a script or measured against another source.
- **Code**: follows from reading the code or a plugin's code; not seen on a phone.
- **Idea**: a judgement or an assumption that still needs proof.

## 1. The short version

Orbit is well made where it has had attention: the sky, marking prayers honestly, undo, offline use, privacy.
Its weak points are where it matters most to a person who depends on it:

1. **Alerts are not yet dependable enough.** After 21 days without opening the app, Android alerts would ring at the
   wrong time (A1). On iPhone the chosen sound is not found and the "Phone default" choice is silent (A3).
2. **Some places get wrong or unusual times by default.** Kuala Lumpur's Fajr is 11 minutes earlier than the
   Malaysian government's own time. Umm al-Qura's Isha in Ramadan is 30 minutes too early.
3. **The Capacitor version in use has a published critical security hole.** It is hard to reach in Orbit, but an
   update exists.
4. **Worship is thin.** There are 24 duʿāʾs, no adhkār for sleep and no Qurʾān text, even though Orbit asks people to
   read al-Kahf on Fridays. This is the clearest reason to keep a second app.
5. **The sky takes the space of the task.** On Today, the button people need most sits near the bottom of the
   screen. When a notice shows, even the iftar duʿāʾ falls below the fold.

**Advice:** make 2.7.1 only about trust (alerts, times, sources, security). Then make Worship as good as Today. Add no
new tools until both are done.

## 2. What Orbit is

**Core purpose:** know when to pray, pray, and keep a truthful record, without being watched or pushed.

| Area | State | Remark |
|---|---|---|
| Marking prayers, qaḍāʾ, pause, undo | Mature | The strongest part, and rarer than it looks |
| Prayer times | Good, with regional gaps | 10 methods; see section 7 |
| Today | Good, but crowded | 2,100 to 2,800 px long in full mode |
| Qibla | More than complete | Many ways to find it; had more attention than its use deserves |
| Calendar and Ramadan table | Good | No Eid prayer time or preparation |
| Alerts | Rich choices, weak foundation | See section 8 |
| Tasbīḥ | Mature | But it occupies the front page of Worship |
| Adhkār, duʿāʾs | Partial | Small selection, no grades, no reading mode |
| 99 Names | Good | Pleasant and self-contained |
| Zakāt, eclipses, flight, mosques | Complete, rarely needed | Rightly tucked away |
| Android widgets | Good, English only | iPhone has none |

**Hidden from users:** holding the place name to switch place; pulling Today down to refresh; the details behind each
prayer (only a one-time tip mentions them); the tools in Simple mode.

**Where the effort went:** the sky, the horizon styles and Qibla received far more work than reading and alerts.
All versions from 2.2 to 2.7 were made within two days, so almost no decision has been tested by daily use yet.

**Earlier decisions that no longer hold up, including my own:**

- *A sky on every screen.* On Today it carries information. On Settings, Duʿāʾs, Qaḍāʾ and Tools it is about 190 to
  230 px of decoration above the content.
- *Tasbīḥ first in Worship.* It made a beautiful first screen, but it is one tool among six.
- *One notice at the top of Today.* Limiting it to one was right. Placing it above the prayer was not.

## 3. Visual audit

Pictures: [Arabic, small phone and largest text](audit-2.7/S5.jpg), [times of day, Ramadan and Eid](audit-2.7/S6.jpg),
[first launch, iftar, tablet, computer](audit-2.7/S8.jpg).

**What is good.** The typeface, the restrained palette and the light and dark versions belong together. Naskh for
religious text is clear and generously spaced. The sky shows the real moment of the day. None of the five main screens
ran off the side at 335 px. No emojis, no noise. The computer version looks deliberate, not stretched.

**Flaws (all Seen):**

| # | Screen | Flaw |
|---|---|---|
| V1 | Calendar, 335 px, largest text | "December" runs under the "previous month" arrow ([picture](audit-2.7/big1.jpg)) |
| V2 | Worship, 335 px, largest text | "After prayer", "Free dhikr" and "Step 1 of 7" each break over two lines |
| V3 | Today | With a notice, "Mark prayed" sits at about 660 of 812 px, and the next card is cut by the menu |
| V4 | Today with a notice | The backup reminder outranks the current prayer and, at iftar, the duʿāʾ |
| V5 | Today on Friday | al-Kahf is asked twice: in the suggestion and in the Friday checklist |
| V6 | Sub-pages | Large empty sky before a short list (Tools: four rows) |
| V7 | Qibla in Arabic | The two-line direction is set so tightly that letters nearly touch the next line |
| V8 | Latin transliteration | The ʿ and ʾ signs are small with wide gaps ("Duʿāʾs"), noticeable in large titles |
| V9 | Menu | Labels are 11 px, small for older eyes |

**Works, but looks mediocre:** Qaḍāʾ (five identical rows of grey buttons, even when nothing is owed), Tools, Mosque
settings, Your prayers (a long column of small statistics), and the adhkār list, which reads as a document rather than
something you do.

**Redesign proposals:** see the [sketches](audit-2.7/mockups.jpg) ([source](audit-2.7/mockups.html)). Compare with
[Today](audit-2.7/b-today.jpg), [adhkār](audit-2.7/b-adhkar.jpg) and [duʿāʾs](audit-2.7/b-duas.jpg) as they are now.

1. **Today:** a lower sky; the current prayer and its button directly under it; then the list; then one suggestion.
   Notices become one line below the list, except when the times themselves may be wrong.
2. **Worship:** what fits now, with "Continue"; one search; then the library. Tasbīḥ becomes a row.
3. **Adhkār:** one at a time, large Arabic, a counting area for the thumb, source and grade underneath.
4. **Alerts:** one page that answers "can I rely on this?", with a test alert.

## 4. Real situations

| Situation | What happens | Verdict |
|---|---|---|
| First install | Four short steps; a place must be chosen. Chosen "simple" gives a calm Today | Good |
| Waking for Fajr | An alert sound, not an alarm that rings until you wake | Weak; many will keep an alarm app |
| Checking the next prayer in a hurry | Name and countdown visible at once; widgets on Android | Very good |
| Preparing for prayer | Tapping a prayer shows rakʿahs, time and virtue | Good, but only a tip reveals it |
| Qibla in an unknown place | Direction in words works without a compass; no accuracy warning on Android | Good, with one risk |
| Morning and evening adhkār | Suggested at the right time; then a long scroll | Fair |
| Finding a duʿāʾ | Travel, rain, illness and worry are found. Istikhārah, qunūt, parents, funeral and exam are not | Weak |
| In a mosque | Automatic silence on Android; jamāʿah times by hand or CSV | Good, untested on a phone |
| Travelling | A phone in another time zone was noticed at once: "Are you still in Amsterdam?" | Very good |
| No internet | All five main screens worked | Very good |
| Missed prayers | Asked gently, can be undone, no blame | Very good |
| Ramadan | Table, iftar and suhoor, fasts; the notice problem (V4) hurts most here | Good |
| New phone | One file, reminder to make it, restore from the first screen | Good; untested on a phone |
| Back after 24 days | Quietly shows "0 of 35 this week" ([picture](audit-2.7/j-away.jpg)). No blame, but also no help to start again | Fair; and see A1 |
| Months of daily use | Unknown: nobody has done it yet | Needs time |

**Another app is needed for:** reading Qurʾān, most duʿāʾs, waking up for Fajr, jamāʿah times that update themselves,
and widgets on iPhone.

## 5. Main features in depth

- **Tracker and qaḍāʾ.** Complete and careful. Missing: a gentle restart after a long absence ("start fresh from
  today" or "estimate what I missed"), and hiding qaḍāʾ rows that are zero.
- **Alerts.** Per-prayer sound and lead time exist. Missing: proof that they work, a test alert, the date until which
  they are planned, a wake-up option for Fajr.
- **Adhkār.** Counting and daily progress work. Missing: after-prayer and sleep sets beside morning and evening, one at
  a time, larger text just for reading, hadith numbers, grades.
- **Duʿāʾs.** Search and favourites work. An unknown word gives a plain "no match" with nothing to do next.
- **Calendar.** Strong. Missing: Eid prayer time to fill in.
- **Qibla.** Nothing to add but the accuracy warning. "Places you've prayed" is a memory, not a way to find Qibla.
- **Settings.** Search helps. Several names are vague: "Focus" holds adhkār reminders and silence; alerts are spread
  over "Alerts & tracker" and "Ramadan & Jumuʿah".
- **In the code but not in the interface:** the planner knows exactly which alerts come next and until when; showing
  that would answer the most important question about them.

## 6. Other apps

Figures from the US App Store on 25 December 2026. Feature claims are the makers' own unless stated.

| App | Rating | What it does better | What Orbit does better |
|---|---|---|---|
| [Muslim Pro](https://apps.apple.com/app/id388389451) | 4.70 (603,000) | Qurʾān with audio, 22 languages | No ads or paid widgets, honest record. Users [complain about its ads](https://unstar.app/blog/muslim-pro-quran-majeed-athan-pillars-tarteel-quran-prayer-apps-ranked-2026) (a comparison site, not neutral research) |
| [Pillars](https://apps.apple.com/app/id1559086853) | 4.82 (5,800) | iPhone lock-screen widget, 9 languages | Qaḍāʾ of prayers (I found none in its listing), travel, a web version. The closest rival: also private and ad-free |
| [Mawaqit](https://apps.apple.com/app/id1460522683) | 4.88 (6,500) | Real mosque and iqāmah times, live countdown on iPhone | Works without a mosque in its network |
| [Dhikr & Dua, Life With Allah](https://apps.apple.com/us/app/id6751188414) | 4.90 (13,000) | More than 500 duʿāʾs and adhkār, designed for reading | Everything outside reading |
| [Quran by Quran.com](https://quran.com) | 4.86 (35,000) | Qurʾān, free and ad-free | Not comparable; Orbit should not compete |
| [Barakah](https://f-droid.org/en/packages/dev.barakah.app/), [Al-Azan](https://f-droid.org/en/packages/com.github.meypod.al_azan) | Open source | No internet access at all; Al-Azan accepts your own adhan | Design and depth of tracking (from their listings) |

**From good general apps:**

- *[Gentler Streak](https://developer.apple.com/news/?id=3m0ht22s)* does not punish rest or illness. Orbit's pause
  follows the same idea; its restart after an absence does not yet.
- *[Flighty](https://developer.apple.com/news/?id=970ncww4)* puts one line per flight in front, like an airport
  board. Orbit's widgets and alerts could be judged by the same rule.

**Would damage Orbit:** feeds, daily content to increase use, points, shared streaks, AI answers to religious
questions, subscriptions around basic functions.

## 7. Religious accuracy

### Checked by computer

- **Qurʾān:** 26 references compared with a public copy of the Tanzil text. All words are right. The few differences
  are marks that belong to another printed spelling (such as a missing sukūn), not mistakes.
- **Hadith numbers:** all numbered references to the four collections used were compared with a public copy. All were
  found under their number, except at-Tirmidhī 1858, whose Arabic text is empty in that copy.
- **Prayer times:** compared with [AlAdhan](https://aladhan.com/calculation-methods) for 11 cities, and with the
  Malaysian government's e-Solat service. Istanbul and Jakarta agree within a minute.

### Findings

| # | Finding | Evidence |
|---|---|---|
| R1 | A vowel mistake in the hadith at-Tirmidhī 1987: "اتَّقِ اللَّهِ" should be "اتَّقِ اللَّهَ" | Tested |
| R2 | Umm al-Qura: Isha in Ramadan stays 90 minutes after Maghrib; the method uses [120](https://praytimes.org/docs/methods). Makkah showed 19:51 instead of 20:21 | Tested |
| R3 | Malaysia gets the Singapore method (Fajr 20°). Malaysia moved to 18° in [2019 to 2020](https://www.bharian.com.my/amp/rencana/komentar/2020/05/691723/bhplus). Kuala Lumpur, 25 December: official 06:03, Orbit 05:52 | Tested |
| R4 | Kuwait gets Umm al-Qura; its own method is 18° and 17.5°. Isha differs by 7 minutes | Tested, secondary sources |
| R5 | France has no 12° choice, which UOIF mosques use. In Paris that is 38 minutes at Fajr. French mosques [use 12, 15 or 18°](https://support.muslimpro.com/hc/en-us/articles/204983270-Does-the-Muslim-Pro-application-use-12-15-or-18-angles-for-prayer-times-in-France) | Tested |
| R6 | North America (ISNA), Morocco, Algeria and Tunisia are missing. Tunis and Algiers differ by 7 to 8 minutes at Fajr. The README says all common methods are available | Tested |
| R7 | The duʿāʾ on entering the home (Abū Dāwūd 5096) is graded weak by all three graders in the collection. Orbit does not say so | Tested |
| R8 | "Ḥasbiyallāh" seven times is presented with a promised reward from "Abū Dāwūd". It is a [saying of the Companion Abū ad-Dardāʾ](https://islamqa.info/en/answers/118105), and scholars disagree about it, from sound to fabricated | Tested, scholar needed |
| R9 | The iftar alert uses a duʿāʾ graded weak (Abū Dāwūd 2358), while the screen shows the one graded ḥasan (2357) | Tested |
| R10 | None of the morning and evening adhkār has a hadith number, and Orbit shows no grades | Seen |
| R11 | "Refuge in His perfect words" is repeated three times with "Muslim" as source; the number three comes, as far as I know, from another collection | To check |

Morocco: the country [returned to GMT on 20 September 2026](https://time.is/time_zone_news/morocco_changes_time_zone_to_permanent_gmt).
Orbit uses the phone's own time zone data. On a phone that has not been updated, all times there would show an hour
late. This is not a mistake in Orbit, but a short warning would help.

### Needs a knowledgeable person

1. All pronunciation in Latin letters, and the English meanings of the duʿāʾs.
2. Which grades to show, and whose, when scholars differ.
3. The rules in the app for the pause during menstruation, and for combining prayers while travelling.
4. Whether the prayer guide may be called neutral: the red or white twilight for Isha, and prayer after Asr, are not
   described as differences.
5. Whether to add that the *list* of the 99 Names is debated. Orbit says it follows "the order commonly recited",
   which does not tell the reader this.

## 8. Reliability

### Android

| # | Finding | Evidence |
|---|---|---|
| A1 | After 21 days without opening Orbit, a background helper takes over and reads UTC as local time. Amsterdam: one hour early in winter; Jakarta: seven hours early; New York: five hours late. In Ramadan an iftar alert could come an hour early | Code, and the plugin's conversion Tested on its own |
| A2 | These helper alerts lose the chosen sound and buttons, can ring double for up to three days after Orbit is opened, and disappear after a restart of the phone | Code |
| A4 | Every alert has Android's generic "i" icon | Code |
| A5 | ~~After a restart, all alerts missed while the phone was off appear together, each saying it is time~~ **Wrong, corrected on 25 December:** the plugin leaves out alerts whose time has passed. They are missed silently, not shown together | Code |
| A6 | "Alarms & reminders" is [off by default](https://developer.android.com/about/versions/14/changes/schedule-exact-alarms) on newer Android. Orbit asks for it on Today; after "Not now" that reminder does not return | Code |
| A7 | I found nothing about battery saving, which some phone makers use to stop apps | Code |
| A8 | Widgets have English texts even when the app is Arabic, and ask to open Orbit after 21 days | Code |
| A9 | No warning for an inaccurate compass; an unused background-location permission (both known) | Code |

### iPhone (no iPhone or Mac was available; everything here is from code)

| # | Finding |
|---|---|
| A3 | The chosen alert sound is not where the system looks for it. "Phone default", iftar, suhoor and adhkār alerts carry no sound at all |
| A10 | At most 63 alerts, planned 7 days ahead; whoever does not open Orbit for a week depends on the background helper, which iPhone runs when it likes |
| A11 | No widgets, countdown or automatic silence |

### Both

| # | Finding | Evidence |
|---|---|---|
| S1 | Capacitor 8.3.1 has a [critical security hole](https://github.com/advisories/GHSA-rvm3-566m-v7fv) (9.3 of 10), solved in 8.4.3. It needs a harmful link tapped inside the app. The only outside links I found in Orbit are its own map links, so the risk is low, but the update is small | Tested (`npm audit`) |
| S2 | "Mosques nearby" says it sends your *approximate* position, but it sends it to about 10 metres. Rounding to 1 km would make the sentence true | Code |

### What was and was not tested

| | |
|---|---|
| Automated | Lint, build, 467 logic and 166 screen tests: all passed |
| In a browser | Main screens, first launch, 9 moments of the day and year, offline, 335 to 1366 px, light, dark, Arabic, largest text. On a processor slowed six times: first content in 2.1 s, nothing heavy while idle. No unnamed buttons on the five main screens; Worship has no main heading for screen readers |
| Emulator | None. The computer had about 1 GB of memory free |
| Real phone | None. No statement here about alerts, silence, widgets or compass was confirmed on a device |

## 9. Structure

- **Keep the five tabs.** They match what people look for. Moving Qibla away would save little.
- **Today:** one action, the times, one suggestion. Daily hadith, insights and checklists stay optional and below.
- **Worship:** now, search, library (adhkār, duʿāʾs, tasbīḥ, qaḍāʾ, Names). Tools at the end.
- **Settings:** bring every alert into one page called "Alerts"; let "Ramadan & Jumuʿah" keep only behaviour.
- **Remove or merge:** the second al-Kahf item; the sky on sub-pages (a plain header is enough); "Places you've
  prayed" out of Qibla; empty qaḍāʾ rows.

## 10. Prioritised backlog

Value and effort: high, medium, low. Risk names the technical (T) and religious (R) risk; R is none unless named.
Confidence covers the finding and the solution together.

### Critical: reliability and accuracy

**1. Alerts that stay right without opening the app** (A1, A2)
- Who: anyone on Android who does not open Orbit for three weeks, for example because it simply works.
- Solution: let Orbit plan its own alerts much further ahead on Android, and correct or replace the helper.
- Value high; rare per person, but severe. Effort medium. T medium. Confidence high. Depends on: a phone test.
- Done when: a test covers day 22 to 60 in four time zones and across a clock change; nothing rings double; sound and
  buttons are the same; it still works after a restart.

**2. Correct regional methods** (R2 to R6)
- Who: people in Malaysia, Kuwait, Saudi Arabia in Ramadan, France, North Africa, North America.
- Solution: add the missing methods, each with its source; add 30 minutes to Isha in Ramadan for Umm al-Qura.
  Existing users keep their method and are offered the new one, with Undo.
- Value high, daily. Effort medium. T low, R medium. Confidence high for Malaysia and Umm al-Qura, medium for the rest.
  Depends on: official sources.
- Done when: each country is within two minutes of an official timetable on four dates.

**3. Correct and honest religious texts** (R1, R7 to R11)
- Solution: repair the vowel; use the stronger iftar duʿāʾ in the alert; attribute "Ḥasbiyallāh" to Abū ad-Dardāʾ;
  give adhkār their numbers; show a grade where one is known.
- Value high, daily. Effort low to medium. T low, R medium. Confidence high. Depends on: your choice about grades.
- Done when: every text has a number that can be looked up, and an automatic check guards them.

**4. Capacitor update** (S1)
- Value medium. Effort low. T medium (all Android functions must be tried again). Confidence high.
- Done when: `npm audit` is clean and both apps build.

**5. iPhone sounds** (A3)
- Value high for iPhone users. Effort low. T low. Confidence medium. Depends on: a Mac and an iPhone.
- Done when: each choice is heard on a locked iPhone.

### High-value usability

**6. A page that shows whether alerts work** (A5 to A7)
- Problem: a silent failure is only noticed after a missed prayer.
- Solution: next alert, planned until, permissions, battery saving and a test alert on one page.
- Value high, occasional. Effort medium. T low. Confidence high.
- Done when: each problem is named with one button to solve it.

**7. Today: the prayer before everything else** (V3 to V5)
- Value high, several times a day. Effort medium. T low. Confidence high for the problem, medium for the exact layout.
- Done when: at 375 × 667 the current prayer, its button and the next time are visible, also with a notice and at iftar.

**8. Worship opens with what fits now**
- Value high, daily. Effort medium. T low. Confidence medium. Depends on: your agreement with the sketch.
- Done when: any adhkār or duʿāʾ group is reached in two taps.

**9. Reading adhkār one at a time**
- Value high, twice a day. Effort medium. T low. Confidence medium; keep the list as a choice.
- Done when: it can be finished with one thumb, is remembered when interrupted, and every tap can be undone.

**10. A gentle restart after an absence**
- Problem: after 24 days Orbit says "0 of 35" and nothing else.
- Solution: one question: start fresh, or estimate what was missed. Never automatic.
- Value medium, rare. Effort low. T low, R low (wording). Confidence medium.
- Done when: it appears once, and both answers can be undone.

**11. Compass accuracy warning on Android** (A9)
- Value medium, rare. Effort low. T low. Confidence high.
- Done when: a poor reading is said in words, and the sun or map is offered.

### Visual design

**12. Largest text on small phones** (V1, V2). Value medium, daily for those who need it. Effort low. T low. Confidence
high. Done when: no overlap at 335 px with the largest text.

**13. Plain headers on sub-pages** (V6). Value medium, daily. Effort low. T low. Confidence medium. Done when: content
starts in the first 120 px.

**14. Qaḍāʾ and Your prayers redrawn.** Value medium, weekly. Effort medium. T low. Confidence medium. Done when: only
what is owed shows, and one figure leads.

**15. Details** (V7 to V9): Arabic line height, larger menu labels, better ʿ and ʾ. Value low, daily. Effort low.
T low. Confidence high. Done when: checked in both languages and all text sizes.

### Existing functions

**16. Arabic widgets and alert channels** (A8). Value high for Arabic users, daily. Effort low. T low. Confidence high.
Done when: no English is left with Arabic chosen.

**17. A proper alert icon** (A4). Value medium, daily. Effort low. T low. Confidence high. Done when: seen on a phone.

**18. Remove unused background location** (A9). Value medium (trust). Effort low. T low. Confidence high. Done when:
Android no longer lists it.

**19. Rounded position for mosque search** (S2). Value medium (trust), rare. Effort low. T low. Confidence high. Done
when: a test checks what is sent.

**20. One place for all alert settings.** Value medium, rare. Effort medium. T low. Confidence medium. Done when: every
alert is found on one page.

### New possibilities

**21. A fuller duʿāʾ collection with sources**
- Start with istikhārah, qunūt, sleep, parents, the deceased, the traveller's return and distress. Aim for about 80, not 500.
- Value high, weekly. Effort medium. T low, R high. Confidence high for the need. Depends on: a source with permission, and a reviewer.
- Done when: every search in section 4 finds a sourced text, or says honestly that no specific one is known.

**22. The passages Orbit already asks people to read**
- al-Kahf on Friday first; perhaps al-Mulk and the last two verses of al-Baqarah later. Not a full Qurʾān.
- The Tanzil text [may be used unchanged with credit](https://tanzil.net/docs/tanzil_project). Translations have their own permissions.
- Value high, weekly. Effort medium. T low, R high (exact text and script). Confidence medium. Depends on: your decision.
- Done when: the text is identical to the source, checked automatically, and works offline.

**23. A wake-up alarm for Fajr on Android.** Rings until stopped, with snooze that ends before sunrise.
- Value high, daily for some. Effort high. T high. Confidence medium. Depends on: 1 and 6.
- Done when: it wakes on three phone brands with battery saving on.

**24. Widgets for iPhone.** Value high for iPhone users, daily. Effort high. T medium. Confidence high for the need.
Depends on: a Mac. Done when: right for a week without opening Orbit.

**25. More languages,** such as Turkish, French, Indonesian, Urdu or Dutch. Value high for reach. Effort high. T low,
R medium. Confidence medium. Depends on: translators. Done when: one language is complete and reviewed.

### To try before deciding

**26. Mosque times that update themselves,** for example through Mawaqit, only if its terms allow and only on request.
Value high, daily. Effort high. T medium. Confidence low.

**27. A month to print or share.** Value medium, monthly. Effort low. T low. Confidence medium.

**28. Eid morning:** a prayer time you fill in, sunnahs and takbīr. Value medium, twice a year. Effort low. R medium.
Confidence medium.

### Not worth pursuing

Social functions, points, AI answers, accounts, cloud storage, a full Qurʾān reader with audio, more Qibla methods,
more horizon styles, more tools, lessons or courses, a watch app for now.

## 11. Order of work

| Step | Content |
|---|---|
| **2.7.1, trust** | 1, 2, 3, 4, 11, 12, 16, 17, 18, 19 (and 5 as soon as an iPhone is available) |
| **2.8, calm and quick** | 6, 7, 13, 20, 10 |
| **2.9, worship** | 8, 9, 14, 15, then 21 with a reviewer |
| **3.0, a choice** | 22, 23 or 24. Choose one, after some months of real use |
| **Outside Orbit** | Everything under "Not worth pursuing" |

**Before 2.8:** use 2.7.1 for two to four weeks on a real phone, by you and a few others. Most open questions here are
about daily use, and no further review can answer them.

**In 6 to 12 months** Orbit can be the app that is simply right: times that match your mosque, alerts you can check,
adhkār that are pleasant to read, and a record that never judges. That takes fewer functions than it has possibilities.

**Does Orbit have its own identity?** Partly. The sky that shows the real day and the honest way of recording are its
own, and I found no comparable combination in the apps above. But the identity ends at the header: adhkār, duʿāʾs and
qaḍāʾ could belong to any app. The next step is not more sky, but the same care in the text people read every day.

## 12. Decisions for you

1. May methods and defaults change for new users, with an offer to existing users? *My advice: yes.*
2. Show grades for hadith, and whose? *My advice: yes, one named grader, and "scholars differ" where they do.*
3. Keep the weak duʿāʾ for entering the home, with its grade, or remove it? *My advice: keep it with the grade.*
4. Today and Worship as in the sketches? *My advice: yes, one after the other.*
5. The passages of the Qurʾān (22): yes, no or later? *My advice: later, as a deliberate choice.*
6. Android's automatic Google backup is allowed. It can copy Orbit's data to the user's Google account. *My advice:
   off, or say so in the privacy text.*
7. Who can review the religious texts? Without that person, 21 and 22 should wait.

## 13. Limits of this audit

- No phone, emulator, iPhone or Mac was used. All alert findings come from code and one separate test.
- Other apps were compared through store pages, their own descriptions and reviews, not by using them.
- Grades come from one public collection; Kuwait's angles and the exact methods of France and North Africa rest on
  secondary sources.
- The Arabic was checked for matching letters and marks, not for style. I am not a scholar.
- Some parts were read less closely: the live wallpaper, the camera view of the sky and the moon-sighting calculation.
- Official times were compared on one day, for one country. The other cities were compared with another calculator.
- The sketches show direction, not final design. They were not made in Arabic or dark mode.
