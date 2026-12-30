# Review of everything outside Today (25 December 2026, on 2.8.0)

What works, what doesn't, and how I know. What to do about it, and in which order, is in [BACKLOG.md](../BACKLOG.md).
This is how 2.8.0 was. **2.8.1 repaired these:** Qibla says for which place it is and notices a journey; a tapped day in the
calendar comes into view; Settings says when alerts are blocked; the Hijri widget changes at Maghrib; a tap and a reset in
adhkār can be taken back; duʿāʾs and settings are found with everyday words; the camera view has Arabic words; al-Kahf is asked
once on Fridays.

**How sure is each point?**

- **Seen**: done in the running app, in a browser, with real taps and a clock that can be moved.
- **Code**: follows from the code. Not seen on a phone.
- **Phone**: only a real phone can tell.

## The short version

1. The base is good. A new phone, an old record, Arabic, a refused permission and no internet all work.
2. **Qibla can be far off without saying so.** It is worked out for the place that is set. In Istanbul, with Amsterdam still
   set, the line is 26° off. Today notices a journey in some cases; Qibla never says anything.
3. **Three screens give the wrong impression.** The calendar seems to do nothing when you tap a day, Settings can say alerts are
   scheduled while the phone blocks them, and the Hijri widget runs behind the app every evening.
4. **Adhkār is the weakest part of daily use:** very long, one tap too many can't be taken back, and "Reset" wipes everything.
5. **Whether alerts really arrive is still unknown.** This matters more than anything that could be built.

## 1. Calendar and history

| Point | How known |
|---|---|
| Works: going back months, marking a day in October, Undo, Hijri dates, Ramadan table | Seen |
| **Tapping a day seems to do nothing.** On a phone of 375 × 812 the day's own part starts at 752 px, behind the menu. Only a ring moves | Seen |
| The month doesn't show which days are marked. That is only in Your prayers, in another tab | Seen |
| A tap on a prayed prayer unmarks it in the calendar (with Undo), but opens its details in Your prayers | Seen, code |
| Late or in jamāʿah can't be set from the calendar | Seen |

## 2. Worship and reading

| Point | How known |
|---|---|
| Works: counting, coming back to a half-finished set, sources and gradings with every text | Seen |
| The morning page is 6,149 px long, and 10,705 px on the smallest phone with the largest text | Seen |
| **A tap too many can't be taken back. "Reset" wipes the whole set at once, without Undo.** This breaks Orbit's own rule | Seen |
| **Searching duʿāʾs misses what is there.** "wudu" and "anger" find nothing, though "After wuḍūʾ" and "When angry" exist. Settings already has a search that ignores accents | Seen |
| Nothing found for istikhārah, exam, parents, funeral, qunūt, witr, marriage, a baby, a nightmare | Seen |
| The streak has a flame beside it. That fits a fitness app better than Orbit | Code |
| Worship opens with the tasbīḥ. What fits the moment is one line lower | Seen |

## 3. Qibla and compass

| Point | How known |
|---|---|
| Works: the direction, the correction for magnetic north, words without a compass, the way by the sun | Seen, with imitated compass readings |
| **An old place gives a wrong direction, without a warning.** Error with Amsterdam still set: Rome 2°, London 7°, Oslo 13°, Madrid 22°, Istanbul 26°, Casablanca 32° | Calculated and seen |
| Today notices another time zone, and a move of 50 km when location is allowed. In Madrid without location allowed, nothing notices | Seen |
| A website on Android can't tell whether the compass is accurate, and doesn't say so | Code |
| Accuracy, the warning for metal, the camera view | Phone |

## 4. Settings

| Point | How known |
|---|---|
| Works: search finds most things, also with everyday words. Nothing runs off the screen, also in Arabic with the largest text | Seen |
| Not found by search: period, menstruation, pause, qaḍāʾ, privacy, delete, battery, permission, "fajr too early" | Seen |
| Alerts are spread over two pages, and "Focus" is a vague name for adhkār reminders and silence | Seen |
| Pausing for menstruation is only under Your prayers. Someone who looks in Settings doesn't find it | Seen |

## 5. First start

| Point | How known |
|---|---|
| Works: four short steps, a place is never guessed, cities can be found without internet, a refused location leaves a way on, a backup can be restored at once | Seen |
| On the smallest phone the step for the place needs scrolling (168 px) | Seen |
| It says nothing about pausing, or about making a backup | Seen |

Good enough. I wouldn't spend time here now.

## 6. Alerts

| Point | How known |
|---|---|
| Works: which alert comes when, 60 days ahead, no doubles, quiet hours | Automatic tests |
| **Settings can reassure wrongly.** When the phone blocks Orbit's notifications, planning stops but the old line "Alerts are scheduled until …" stays. Today does warn | Code |
| No test alert, and nothing about battery saving, a well-known reason for missing alerts on some Android phones | Code |
| There is no adhān among the sounds. Android lets people [choose their own sound](https://developer.android.com/develop/ui/views/notifications/channels) for each kind of alert, but Orbit doesn't mention it | Code |
| Whether they ring, on time and with sound | Phone |

Others show this can be done: [Nimaz](https://www.mintlify.com/arshad-shah/Nimaz/customization/notifications) describes test
buttons, and [Muslim Pro](https://support.muslimpro.com/hc/en-us/articles/360040773471-Android-Battery-Settings-for-Adhan-Feature)
explains the battery setting on a help page. Better is to say it in the app, only when it is needed.

## 7. Widgets (Android)

| Point | How known |
|---|---|
| Good: times for 60 days, the time zone of the chosen place, the language of the app | Code |
| **The Hijri widget changes at midnight, the app at Maghrib.** So every evening they show different dates | Code |
| The Hijri widget takes the date of the phone, not of the chosen place | Code |
| Ordinary use, large text, other home screens | Phone |

## 8. Backup and a new phone

| Point | How known |
|---|---|
| Works: a wrong file is refused; restoring from the first screen brought back all 121 days and the settings, and Today said at once that alerts can't get through | Seen |
| The file can be read by anyone who has it, and it includes places and pauses. The screen names some of what is in it, but not the pauses | Code |
| A restore replaces; two devices can't be put together. Orbit does say how many prayers aren't in the file | Code |
| Android's share screen, Drive, a second real phone | Phone |

## 9. Tablet and computer

| Point | How known |
|---|---|
| Computer: every page has a layout of its own and looks calm | Seen |
| Tablet: Calendar, Worship, Qibla and Settings are the phone layout, only wider. Everything works; it isn't refined | Seen |
| Adhkār lines are very long on a tablet | Seen |

## Religious correctness

- Checked again on Today: sunset, midnight, white days, Ramadan, imsak, Jumuʿah. See [HORIZON-2.8.md](../HORIZON-2.8.md).
- No scholar has seen the texts and rulings yet. That is still the largest gap in trust.
- "Eid al-Fitr Mubarak" shows on 1 to 3 Shawwāl, while the day of Eid itself is the 1st. A question for a reviewer.
- "Bismillāh" before entering the toilet still has no source of its own.

## Other apps

- [Pillars](https://apps.apple.com/app/id1559086853) comes closest: a tracker, a lock-screen widget and a calm design. Extra themes and
  the Apple Watch are paid. I found no mention of qaḍāʾ or a pause; that doesn't prove it has none.
- The [Tanzil](https://tanzil.net/docs/tanzil_project) text of the Qurʾān may be used unchanged with credit. That makes al-Kahf
  possible later, but only with a careful check.

Orbit is behind on two points that matter: proof that alerts work, and pleasant reading. Its strengths are the honest record,
privacy and the way it deals with mistakes. Nothing here calls for more functions.

## Limits of this review

One builder, one computer, no phone, no iPhone, no screen reader, no other users. Compass readings and location were imitated.
