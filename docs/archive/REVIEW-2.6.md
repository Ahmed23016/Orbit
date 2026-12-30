# Review of Orbit 2.6.0 (24 December 2026)

Nothing was built. Every point was checked in the code or in the running app (browser, phone size
375 × 812 unless noted). "Code" means read, not tried. Pictures: `docs/archive/review-before-after.png`; the
"after" ones are mock-ups made in the test browser.

**Not checked:** a real phone (alerts, widgets, wallpaper, compass, sharing), airplane mode, a screen
reader, tablets, speed, and every horizon style against every colour palette.

---

## 1. Real problems, sorted by how much fixing them helps

| # | Problem | Evidence | Fix | Size |
|---|---|---|---|---|
| 1 | "Undo" and "It was late" in the message at the bottom can hardly be read; in Graphite dark they are invisible | Contrast 1.0 to 3.2 in all six palettes, 4.5 is needed. `Toast.tsx:58,70` | Use the message's own text colour, underlined, and add it to the contrast test | S |
| 2 | The phone's Today screen shows only the next prayer's time. The list with the others is below the edge | With unmarked prayers and a suggestion: 0 of 6 rows visible. Best case: 3 of 6. The computer layout does show the times on the sun's path. `HorizonHero.tsx:91` | Show the times on the path on phones too | S |
| 3 | In Arabic, 13 back and forward arrows point the wrong way | They are mirrored twice: `index.css:252` and `rtl:rotate-180` | Keep one of the two | S |
| 4 | First launch says the exact location "stays on your phone", but "Use my location" sends it to OpenStreetMap to find the place name | `Onboarding.tsx:180`, `location.ts:189` | Round it before sending (about 1 km) and say so in the text | S |
| 5 | "Prayed" on an early alert ("Asr in 15 min") marks a prayer before its time has begun | Alert plan run on 2.6.0: the button is there. `alertPlan.ts` | No "Prayed" button on alerts before the time | S |
| 6 | Removing the mosque timetable, a saved place or a prayed place is one tap, with no Undo. Holding the place name switches place, also without Undo | `App.tsx:838` and the settings screens | Same Undo message as elsewhere | S |
| 7 | Settings search misses most settings | No result for quiet, simple, elevation, countdown, fast, insight, tips, sound, vibrat. "jumuah", "jamaah" and "adhkar" fail because of ʿ and ā | Search the real setting names and ignore accents | S |
| 8 | Restore can't be taken back. An older backup replaces newer records | `RestoreBackup.tsx:60` (known: item 52) | Show the backup's date, keep a safety copy, offer Undo | M |
| 9 | Nothing says when the last backup was made | No such text in the app | A "Last backup" line, and one quiet reminder after months of records | S |
| 10 | The records can end up in the phone's own Google backup, though the README says all data is stored on the device | `AndroidManifest.xml:5`, `allowBackup="true"`. Code only | **Your decision**, see questions | S |
| 11 | The page behind first launch and behind the prayer sheet can still be reached by keyboard and screen reader | 12 controls reachable behind first launch | Block the page behind | S |
| 12 | The page is briefly wider than the phone when changing tabs | 394 px on a 375 px screen | Cut off the overflow | S |
| 13 | Some buttons are small | Tip close 24 px; segments and city chips 32 px; the cross inside a place chip 14 px | At least 44 px to touch, same look | S |
| 14 | The first screen asks three things at once (language, colours, simple or full) and doesn't fit; the last step has no Back | 652 px of content in 590 px | Language and mode first; colours later in Settings | M |
| 15 | Morocco, Algeria and Tunisia get the Egyptian method | `constants.ts:130`. I believe these countries use their own angles, but I have **no official source yet** | Look up the official angles first | S |

**Already known and still true:** no compass warning on Android; unused background-location permission.

**Matters of taste, not faults**

- Worship opens on the tasbīḥ counter, and everything else is below the edge.
- Before the compass is on, Qibla's headline is "125.6°". "South-east" says more to most people.
- Arabic users see English meanings by default.
- Arabic always uses 0-9, never ٠-٩.
- Calendar offers "I fasted" before Maghrib.

---

## 2. The 20 questions, with answers

| # | Situation | What should happen | Result |
|---|---|---|---|
| 1 | Forgot to mark Dhuhr, notices hours later | Today asks; one tap; doesn't assume "late" | Good |
| 2 | Tapped the wrong prayer | Undo is seen and works | Works, but hard to read (1) |
| 3 | Taps "Prayed" on an early alert | Not saved before the time | **Wrong** (5) |
| 4 | Wants all of today's times quickly | Visible without scrolling | **Wrong** (2) |
| 5 | Removes the mosque timetable by accident | Undo | **Missing** (6) |
| 6 | Switches place by accident | Undo | **Missing** (6) |
| 7 | Restores an old backup | Sees the date; can go back | **Missing** (8) |
| 8 | Loses the phone without a backup | Was reminded earlier | **Missing** (9) |
| 9 | Refuses location | Can search for a city; nothing filled in silently | Good |
| 10 | Wants to know what location is shared | True text | **Untrue** (4) |
| 11 | Uses the app in Arabic | Arrows follow the reading direction | **Wrong** (3) |
| 12 | Looks for "quiet hours" in Settings | Found | **Wrong** (7) |
| 13 | Older person, largest text, Simple mode | Times in view, nothing off the screen | Nothing runs off; times not in view (2) |
| 14 | Travels to another city | Mosque times and corrections don't come along | Good, covered by tests |
| 15 | Far north in summer | Prayers stay in order | Good, checked in an earlier review |
| 16 | Marks Isha after midnight | Counts for the right day, not "late" | Good, checked in an earlier review |
| 17 | Ramadan afternoon | Time until iftar without scrolling | Good |
| 18 | Forgot to mark yesterday's fast | Asked the next day | Good |
| 19 | New to Islam | Can follow the adhkār and learn the basics | Partly: pronunciation is there, no step-by-step guide to the prayer |
| 20 | No internet | Times, Qibla and records work | Built for it, but **not tried** in airplane mode |

---

## 3. Look and use, per screen

Only what I found; screens with fewer than three problems aren't padded.

| Screen | Biggest problems | Keep |
|---|---|---|
| Today | Times out of view (2); Undo unreadable (1); the sky grows with the text size, so large text pushes the list even further down | The sun's path and one suggestion at a time |
| First launch | Too much on screen one (14); untrue location text (4); page behind reachable (11) | "Restore a backup" is offered right away |
| Settings | Search (7); one-tap removals (6); no last backup date (9) | The current value under each name |
| Qibla | Same way offered twice ("Use the camera" and "With the camera"); overlapping ways without a compass; degrees as headline | Methods that work without a compass |
| Worship | Counter fills the screen; the rest has no hint; Arabic arrows (3) | Adhkār with sources |
| Calendar | Arabic month arrows (3); narrow months in the year band (31 px); "I fasted" before Maghrib | Hijri and records in one place |
| Your prayers | Arabic arrows in the week pager (3) | Marking afterwards never means "late" by itself |

**The 20 look-and-use checks and how to measure them**

| # | Check | Measure | Result |
|---|---|---|---|
| 1 | Next prayer clear at once | Largest text on Today | Good |
| 2 | All times in view | Rows above the menu | 0 to 3 of 6 on 375 × 812 |
| 3 | Mark a prayer | Taps | 1, good |
| 4 | Undo readable | Contrast 4.5 | 1.0 to 3.2 |
| 5 | Body text readable | Contrast 4.5 | 5.1 and up in Sand |
| 6 | First launch asks one thing at a time | Choices per screen | 3 on the first |
| 7 | First launch fits | Content against space | 652 in 590 px |
| 8 | First launch can go back | Back on each step | Missing on the last |
| 9 | Settings can be found | 18 everyday words | 6 found |
| 10 | Every accident has Undo | Removing or switching something | 4 without |
| 11 | Touch size | At least 44 px | 14 to 40 px in places |
| 12 | Behind a dialog is blocked | Reachable controls | 12 |
| 13 | Arabic arrows | Direction | 13 wrong |
| 14 | Arabic fits | Sideways overflow | None |
| 15 | Largest text fits | Sideways overflow | None |
| 16 | Changing tabs is steady | Page width while sliding | 19 px too wide |
| 17 | Wording without guilt | Reading the prompts | Good |
| 18 | One name per thing | Doubles | 2 on Qibla |
| 19 | Phone and computer show the same facts | Compare | Times on the path only on computer |
| 20 | Text size from the phone's own settings | Real phone | Not tried |

---

## 4. The seven journeys

1. **First launch:** works and guesses nothing, but starts too full.
2. **Prayer forgotten hours ago:** one tap on Today. Good.
3. **Qibla in an unfamiliar place:** works, but the direction in degrees and the doubled choices slow people down.
4. **Own mosque's times:** works and stays with the mosque; removing them has no Undo.
5. **Wrong tap:** Undo is there for 8 seconds, but barely readable.
6. **Ramadan:** iftar and yesterday's fast are in view. Good.
7. **Older person, largest text, only the times:** the weakest one. Not one prayer row is in view.

---

## 5. Improve what exists

Problems 1 to 15 are the list. Beyond those, in this order:

1. Qibla: "South-east" first, degrees smaller; one list of ways without a compass.
2. Worship: a short list of its parts above the counter.
3. Choice of ٠-٩ or 0-9 in Arabic, and English meanings off by default for new Arabic users.

## 6. New features worth considering

Fewer than ten on purpose; the app needs these less than the fixes. None needs a server.

| Idea | Who it helps | Where | Size | Concern |
|---|---|---|---|---|
| Qurʾān reading place: page or juzʾ, with a pace for finishing in Ramadan. No text in the app | Everyone, most in Ramadan | Worship; one line on Today if used | M | Neutral wording, no guilt |
| Times of a second place, such as parents abroad | Families in two countries | Saved places | S | None; always show the place's name |
| A month of times to print or share | Family, small mosques | Calendar | S to M | Name the method on the sheet |
| How to pray, step by step | New Muslims, children with parents | Worship | L | Needs a reviewed source and the differences between the schools. Don't start without a reviewer |
| iPhone widgets | iPhone users; only Android has them | Home screen | L | Needs a Mac and an iPhone to test |

## 7. Remove or simplify

- One of the two camera entries on Qibla, and combine "Without a compass", "By the sun, moon or stars" and "By a shadow".
- Colours on the first launch screen.
- "Prayed" on alerts before the time.
- The unused background-location permission.

---

## 8. Bigger design ideas

**A. Times on the sky (replaces the bare names on the path).** Recommended.

```text
 Amsterdam               15 Rajab
 Maghrib
 in 1h 34m, at 16:30
            Dhuhr
            12:41  Asr
              .    14:15
            /   \ .
 ─────────/───────\── Maghrib 16:30
 Fajr ._/           \_. Isha
 06:42                  18:31
```

**B. Simple mode as a plain list (replaces the tall sky in Simple mode only).** Best for journey 7.

```text
 Maghrib            in 1h 34m
 ─────────────────────────────
 Fajr      06:42            ✓
 Dhuhr     12:41            ✓
 Asr       14:15   [Mark prayed]
 Maghrib   16:30
 Isha      18:31
```

**C. Worship starts with its parts (replaces opening on the counter).**

```text
 Worship
 Now: evening adhkār        2 of 10
 ─────────────────────────────
 Tasbīḥ                         >
 Morning and evening            >
 Duʿāʾs                         >
 99 Names                       >
 Qaḍāʾ                          >
 Tools                          >
```

---

## 9. Proposed order

- **2.6.1, small and safe:** problems 1 to 7, 11 and 12.
- **2.7, calm and safe records:** problems 8, 9, 13 and 14, design B, Qibla wording.
- **Later, one at a time:** design C, then the Qurʾān reading place.

**Top 5:** readable Undo, times on the sky, Arabic arrows, true location text, no "Prayed" before the
time. All five are small, and they affect people every day or what the app promises.

## 10. Questions for the owner

1. Google's phone backup: turn it off (strictly private), or leave it on and say so (helps with a new
   phone)? My advice: off, together with the backup reminder (9).
2. Simple mode as a plain list (design B), or keep the sky there?
3. Who can check religious texts, such as a guide to the prayer?
