# Today in 2.8: The Horizon

The approved direction is the hybrid in [`concepts-2.8`](archive/concepts-2.8/README.md). This is what was refined, and why, as it was built. Pictures next to the mock-up and 2.7: [`horizon-2.8`](archive/horizon-2.8). **Above the horizon you look at what is coming. Below it you act on what is now.**

## The screen, top to bottom

| Part | What it says |
|---|---|
| Sky | Place and date. "Next" (or "Tomorrow"), the name, how long and at what time. Jamāʿah and season in one quiet line. The sun's path, with the prayers you marked lit in gold. |
| Now | "Now", the prayer it is time for, until when, and "Mark prayed". The advice about the best time stays under it. |
| One line | The one thing that matters most at this moment, or nothing. |
| The five | Name, time and mark of the day you are in. A tap marks or unmarks. |
| Foot | Sunrise, and "All times", which goes to the full timetable just below. |
| Below | Unanswered prayers, everything else that waits, the full timetable, your prayers and the cards of 2.7. |

Simple mode keeps its own plain list. It was made for people who want exactly that.

## The twelve points

1. **Adaptive sky.** The first screen is exactly the space above the menu. What is below the horizon takes what it needs and
   the sky gets the rest. As space runs out the sky gives up, in this order: the height of the path, the size of the name and the weekday, the
   path itself; then a suggestion waits below (`lineFits`). The action and the times never give way. White words stay
   on the part of the sky where they can be read at every hour of the year (4.5 to 1). The rules are in `skyLayout` and tested.
2. **Now and next.** Both halves carry their word: "Next" in the sky, "Now" on the ground. In the row, the current prayer
   stands on a soft ground, and the next one has its time in the accent colour. Neither depends on colour alone.
3. **Tomorrow.** After Isha the sky says "Tomorrow" and the timetable shows tomorrow with its date, as in 2.7. The row of five
   keeps the day you are in until Fajr, so tonight's Isha can still be marked. After midnight it says "Yesterday".
4. **Points on the path.** Each point is a button with the prayer's name, time and what is recorded, also for the keyboard and
   a screen reader. It opens that prayer's details and **never records anything**, because on a phone two points are nearer than
   44 px on most days. The nearest point wins. In the details the record can be changed. Everything can also be done in the timetable.
5. **Full timetable.** One tap on "All times", or scrolling. Sunrise is always in view in the foot.
6. **Recording.** The same rules as 2.7 (`record.ts`): mark, unmark, Undo, "It was late", pauses, combining on a journey,
   the days before. After marking, the question "alone or in jamāʿah" takes the place of the button, then the tasbīḥ. Same
   place, same height, so nothing moves under a finger. A second tap within half a second is ignored.
7. **Reminders.** One at a time, chosen by the moment (`reminderOrder.ts`):
   1. something that makes the times or alerts wrong;
   2. what passes: the duʿāʾ at iftar, the last hour of Friday;
   3. what closes within the hour;
   4. what fits now: adhkār once the prayer is marked, tomorrow's fast after Isha;
   5. questions about the record; then what stays open longer, then news.

   The others wait below. The foot names it when there is one ("Evening adhkār") and counts when there are more ("3 reminders").
   Nothing shows in the last 15 minutes of an unmarked prayer, in the last 5 before iftar, or while Orbit asks how you prayed.
   Before Fajr, questions and news wait. "Suggestions" can be switched off in Settings.
8. **Deadlines.** The texts of 2.7 stay: Isha "until midnight", valid until Fajr, best before midnight; Asr best before the sun
   yellows. The countdown "6 min left" only ever counts to the real end of a prayer. So it never counts to midnight for Isha,
   and for a traveller who combines it counts to the end of the later prayer.
9. **Iftar and Maghrib.** From Asr on a fasting day the sky says "Iftar", then "in 42m 10s, at Maghrib, 18:12". Earlier in the day
   the quiet line has the time of iftar. After midnight the sky says when suhoor ends and that this is Fajr; with imsak on, it counts to
   imsak first and still says when suhoor ends. During a pause nothing assumes a fast.
10. **Text size.** Nothing in the row is capped or shrunk. A long name (Jumuʿah) takes room from a short one; when five columns still
    don't fit at the chosen size, the row becomes five lines. On a small screen the advice gets its own line and the path goes, so
    that the marks stay above the menu.
11. **Arabic.** Row, path and lines run from right to left in time order. No tightened letters: Arabic is joined up.
12. **Transitions.** The part below the horizon hangs from the bottom of the screen, so the times never move. The sky absorbs every
    change. Names and lines fade. With reduced motion nothing animates. The message with "Undo" floats
    between the big name and the action; without a path it sits at the top. It covers neither.

## What changes for someone used to 2.7

| 2.7 | 2.8 |
|---|---|
| Names and times along the path (phone) | In the row of five. On a computer the names stay on the path. |
| A tap on a name in the list opens details | Unchanged in the timetable, and near a point on the path |
| Ramadan countdown to iftar all day, in a card | The time all day; the countdown from Asr, in the sky |
| Duʿāʾ at iftar open in a card | One tap: "Show" |
| "How did you pray" and the tasbīḥ together | One after the other, in the same place |
| Warnings as a card above everything | One line that unfolds |
| After marking, "Undo" at the bottom of the screen | Undo over the sky |

No function is removed.

## Different from the approved mock-up

- "Next" and "Now" are written out, and the current prayer stands on a soft ground.
- A foot with sunrise and "All times". The path is a little lower to make room for it.
- After marking, the question about jamāʿah takes the button's place before the tasbīḥ does.
- Before iftar the line is free for the evening adhkār; the duʿāʾ comes at iftar itself.
- When there is no room for a reminder, it waits below instead of pushing the times away.

## The last round (25 December 2026)

Found by using it, not by looking at it. Each was reproduced first.

| What went wrong | Now |
|---|---|
| A question about yesterday hid the last hour of Friday | What passes comes first |
| Two questions at once right after marking | One; the rest waits |
| "1 more" didn't say what | Its name, or how many reminders |
| After Maghrib "4 Ramadan" stood next to "day 3" | One date |
| Marks behind the menu with the largest text | In view, except in the case below |
| Undo covered the name of the prayer | It covers nothing |
| Three days in the background: the old day and "0m 00s" | The right day at once |
| A new prayer appeared up to 15 seconds late | Within 2 seconds |
| The times jumped up to 63 px after marking (small phone, largest text) | They stay in place |
| "Not prayed" looked the same as "not marked" | A cross, everywhere the same |
| Tablet: a stretched phone | Now and the times side by side, two columns below |

Pictures: [phone](archive/horizon-2.8/11-refined-phone.jpg), [tablet, computer, phone on its side](archive/horizon-2.8/12-refined-wide.jpg). Pictures 1 to 10
are from before this round.

## How it was checked (25 December 2026)

**Verified, in a real browser or by automatic tests**

- `npm test`: 561 rules and 166 screens, lint, the website and an Android debug build: all pass.
- 184 phone combinations: 23 situations, 375 × 812 and 335 × 600, standard and largest text, English and Arabic. The action
  and the five times are in view in all of them.
- The same 23 situations on a tablet and on a phone on its side: another 184 combinations, with the same result.
- 40 checks with real taps, and 76 in whole sequences with a moving clock: marking, Undo, editing, jamāʿah, days away, a new
  prayer, sunset, midnight and Fajr with the app open, another time zone, offline, pausing and resuming, language, text size,
  dark, several reminders at once.

**Known limit.** In 10 of the 368 combinations the round marks are just below the edge, while the times are in view. All have the largest
text, on the smallest phone or a phone on its side, after midnight or with a warning about the times.

**Assumed:** that this order of reminders suits other people. Only the builder has used it.

**Needs a real phone:** alerts and their buttons, coming back after the phone has stopped Orbit, notch and gesture bar, a screen reader,
an iPhone.
