# Concepts for Today, Worship and reliability

Design only. Nothing here is in the app, and nothing will be built before the owner has chosen.

**Try them:** open [`index.html`](index.html) in a browser. You can mark, undo, pull, search, count and switch between
situations, screen sizes, text sizes, light and dark, and (for Today) Arabic. Next to the Today concepts stands a
photograph of 2.7 in the same situation.

## Today, second round: A, C and a hybrid

Drawn with Orbit's own sky, prayer times, fonts and menu. The first round, below, used a simplified sky, which was unfair
to C. **Try them:** [`today.html`](today.html).

Pictures, each with today's app beside the designs: [daytime](today-a-c-hybrid/1-daytime.jpg),
[before a prayer](today-a-c-hybrid/2-before-prayer.jpg), [just after praying](today-a-c-hybrid/3-after-prayer.jpg),
[night](today-a-c-hybrid/4-night.jpg), [before iftar](today-a-c-hybrid/5-before-iftar.jpg),
[small phone, largest text](today-a-c-hybrid/6-small-large-text.jpg), [night in dark mode](today-a-c-hybrid/7-night-dark.jpg),
[the hybrid in dark mode and Arabic](today-a-c-hybrid/8-hybrid-dark-arabic.jpg).

**The hybrid, "The horizon".** Above the horizon you look, below it you act.

1. Above: only what is coming. Below: the prayer you are in, one line, and the five times.
2. The sky gets all the space that is left, never a fixed height. When space runs out, the sun's path goes first, then the
   weekday. The action and the times never do.
3. A prayer you mark lights up on the sun's path. One you haven't marked stays an open ring, without a word about it.
4. One line at most, and none in the last 15 minutes of a prayer that isn't marked.
5. Before iftar, the sky counts down to iftar. Today's app shows that same countdown twice.

| Measured | A | C | Hybrid |
|---|---|---|---|
| Sky, share of the screen above the menu, normal phone | 31 % | 65 to 75 % | 64 to 70 % |
| The same, small phone with largest text | 39 % | 51 to 64 % | 42 to 45 % |
| Prayer times in view without a tap, normal phone | 5 | 5, small, in the sky | 5 |
| The same, small phone with largest text | 1 | 0 | 5 |
| Main action in view | always | always | always |

Checked in 144 combinations: three designs, six situations, two screen sizes, two text sizes, English and Arabic. Nothing
ran off the screen.

**Recommendation: the hybrid.** It replaces the advice for A below.

**What it costs.** Sunrise isn't in the row of five; it needs a place, for instance on the horizon line. With the largest text the
times in the row grow less than other text (about 17 px instead of 20). In the light theme at night, the dark sky still
meets a light page.

**Not drawn yet:** the Sea, Dunes and Mountains horizons, Eid, a pause, travel, short summer nights, 12-hour times, Simple
mode, tablet and computer. These come before building. No one but the builder has used it.

## Today, first round

**The problem, measured.** Where the lower edge of the most important button is, in pixels from the top. The menu
starts at 743 on a normal phone (375 × 812, standard text) and at 514 on a small one (335 × 600, largest text).
Beyond that line a button can't be seen without scrolling.

| Situation | 2.7 normal | 2.7 small | A small | B small | C small |
|---|---|---|---|---|---|
| Afternoon, not marked | 514 | **583, hidden** | 271 | 296 | 472 |
| Just marked | 514 | **583, hidden** | 372 | 367 | nothing shown |
| Early morning | 514 | **616, hidden** | 372 | 283 | nothing shown |
| Evening | 514 | **616, hidden** | 284 | 463 | 472 |
| A minute before iftar | 540 | **616, hidden** | 243 | 274 | 330 |
| Eid morning | no Eid action | no Eid action | 316 | 261 | 472 |
| With a reminder | 663 | **858, hidden** | 271 | 296 | 472 |

For 2.7 this is the "Mark prayed" or "Prayed" button. In the concepts it is the main action of that moment, so for
"just marked", "morning" and "iftar" they are not exactly the same thing. The concepts' menu starts at 534 on the small
phone. On a small phone with large text, 2.7 shows a sky and no action at all: [picture](today-small-large-text.jpg).

| | A. Prayer first | B. The day as a line | C. Sky above, hands below |
|---|---|---|---|
| Idea | Sky at half height, then the action, then the times | The sky becomes a band from dawn to night, with the prayers along it | A quiet full sky; everything you touch in a sheet at the bottom |
| Best at | Being clear in every situation | Showing the day as a whole; small screens | One-handed use; calm |
| Loses | Some of the grandeur of the sky | The horizon styles and the sun's path, which are Orbit's face | The times and the adhkār are one tap away |
| Hard moments | Iftar, Eid and reminders fit without anything moving | Long rows on a tall phone feel empty | After marking there is "1 more thing", which many won't open |
| Screen reader and large text | One simple order from top to bottom | The same | A sheet needs a separate way to open it |
| Work | Medium | High: five horizon styles have to be redrawn or dropped | Medium to high: a sheet that behaves well on every phone |

**My recommendation: A.** It solves the measured problem in all fourteen combinations and keeps what people know. I
would take one thing from C: in Simple mode the button may be as wide as the screen. B is the most original, but it
gives up the picture that makes Orbit recognisable, for a gain A mostly has too.

**Rules that belong to A**

1. The order is fixed: the action of the moment, one suggestion, one reminder line, the times.
2. A reminder never comes above the action and never takes more than one line, or two with large text.
3. Iftar replaces the action from five minutes before until the prayer is marked. No other question comes in that time.
4. On Eid, the Eid prayer comes first. The time is filled in by the user; Orbit doesn't invent one.
5. With large text the sky gives way first, never the action.

Pictures: [afternoon](today-afternoon.jpg), [small phone, largest text](today-small-large-text.jpg),
[iftar, dark](today-iftar-dark.jpg), [Eid](today-eid.jpg), [Arabic](today-arabic.jpg).

## Worship

**The problem.** Worship opens with a tasbīḥ counter as large as the screen, and everything else is a list below it. The
adhkār are one long page (more than 5,000 px on a small phone). Finding where you were means scrolling.

| | A. Now, then the library | B. Along the day | C. Three rooms |
|---|---|---|---|
| Idea | One card for this moment, search, one list | Morning, after each prayer, evening, sleep, then the rest | A switch: Dhikr, Duʿāʾ, My record |
| Best at | Two taps to anything | Building a habit | Growing |
| Loses | Little; the list grows long after about eight rows | Looks like a list of duties; unfinished parts can feel like a reproach | One more choice each time |
| Work | Medium | Medium | Medium |

**My recommendation: A,** with C as the way to grow once there are more than eight rows. Not B: a list of ticks for
voluntary worship doesn't fit "a record that never judges".

**The same in all three: one dhikr at a time.** Large text, the count under your thumb, Previous, Undo and Skip, and "Aa"
for the size, Latin letters and meaning. It remembers where you stopped. The source and grading stand below every text. The present long
page can stay as "Show all". [Picture](worship-session.jpg).

**Is the tab still right?** Yes. Five tabs hold; Worship needs an order of its own, not a sixth tab. The tasbīḥ becomes a row
and still opens straight from Today after a prayer.

**What this doesn't promise.** "Before sleep" and more duʿāʾs need sources and a reviewer first
([policy](../../RELIGIOUS-CONTENT.md)).

## Reliability

**The problem.** When an alert stays silent, you only notice after the prayer. Orbit knows most of the causes, but shows
them in different places, or not at all.

| | A. One page, answer first | B. A guided check | C. A line where it matters |
|---|---|---|---|
| Best at | Reassuring and explaining | Someone who is worried and wants to be led | The least work |
| Loses | A page more in Settings | Slow for a quick look | Can't reassure; silence means "probably fine" |
| Work | Medium | Medium | Low |

**My recommendation: A,** with the test from B in it, and C's single line on Today when something is really wrong.
[Picture](reliability.jpg), [after a failed test](reliability-tested.jpg).

**What a phone tells an app.** Three kinds, and the page never mixes them. The names are the systems' own; each has to be
tried on a phone when it is built.

| | Android app | iPhone app | Website |
|---|---|---|---|
| Notifications allowed | Yes | Yes | Yes |
| Sound of the alerts switched off in the phone's settings | Yes (`NotificationChannel`) | Yes (`UNNotificationSettings`) | No |
| On the exact minute | Yes (`canScheduleExactAlarms`) | Not needed | No |
| Alerts handed over, and until when | Yes, as Orbit's own list | Yes, the phone's list | None: only while open |
| Battery: Android's own restriction | Yes (`isBackgroundRestricted`, `isIgnoringBatteryOptimizations`) | Background refresh: yes | No |
| Battery: the maker's own list of sleeping apps | **No** | Not applicable | No |
| Do not disturb | Yes (`getCurrentInterruptionFilter`) | Not dependable | No |
| Volume, mute switch | Volume yes | Mute switch: **no** | No |
| Whether the alert was heard | **No** | **No** | **No** |
| Place and time zone agree | Yes | Yes | Yes |
| Compass | Rating and field strength | Error in degrees | Android: **no**; iPhone: degrees |
| Backup: when the last file was saved | As the user confirmed it | The same | The same |
| Backup: whether the file still exists | **No** | **No** | **No** |

## What was not tested

The concepts were measured in a browser on a computer. No one has used them yet. Before building Today, let two or three
people do four things with the page: mark a prayer, undo it, find Maghrib's time, and put off the backup.
