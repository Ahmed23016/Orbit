# Changelog

What changed for people who use Orbit. The newest version is on top. Downloads are under [Releases](https://github.com/Ahmed23016/Orbit/releases).

## Unreleased

- The sky in the app follows the real sun at your place, so another method or correction no longer changes it. Summer evenings keep their dusk, the midnight sun gives daylight, and the polar night has twilight; while the sun is well below the horizon, a ring takes its place.
- Fixed: the qaḍāʾ counter could show 0 while a prayer was still owed. Once you have made up a prayer, marking one that is on the list, or entering a pause over it, asks whether you already made it up before taking it off.
- Your prayers says what was recorded and nothing more. The week shows how many prayers are marked, and beside them how many are not marked, not prayed, paused or still to come. Days without records are named as such, not counted as missed. Today shows the same number.
- Prayers you answered "not prayed" and prayers that aren't marked are now offered for qaḍāʾ apart, never from before you began.
- The last 30 days show counts such as "23 of 24" instead of percentages, and "Marked late" instead of "Prayed on time". The prayer you log least is only named when the difference is clear.
- A day that is wholly paused shows as paused in the last 12 weeks.
- Choose what Today shows besides the prayer times, and in which order: the week's summary, the daily āyah or ḥadīth and the day insights. A sample shows it before you apply. Hiding the summary leaves your records and the way to Your prayers as they are.
- Four combinations of colours with a horizon that suits them, to choose in one tap.
- Fixed: tapping on after a finished dhikr counted for the next one, after the prayer and with the volume keys. Extra taps are now shown and not counted. If you meant them, one tap adds them, and Undo takes that back.
- Android: the volume keys also count in the morning and evening adhkār, one at a time. Volume down takes one back.
- Fixed: Undo after starting over brings back what it took away and keeps what you counted since. It also works after you leave the page.
- Fixed: on the page with all adhkār, finishing one made its text disappear and brought the next one under your finger. It now stays in place, readable, until your next visit.
- Fixed: after the last step after the prayer, a tap or a volume key started everything over. "Start again" is now a button, with Undo.
- Fixed: very quick presses of a volume key could be lost.
- Taking one back from finished adhkār brings their alert for that day back.
- Orbit says what you marked, not what you said: "All morning adhkār are marked". Something said once has no number.
- Back returns to the page you came from, at the same place, and the arrow at the top names it. Mosques opened from the Qibla leads back to the Qibla.
- Each part of the menu stays where you left it, with what you opened or searched, until you close Orbit. Tapping the part you are in goes to its first page. On a new prayer day Today starts at the top and the Calendar shows today.
- Changing the language keeps you on the same page.
- Back clears a search first, in Settings, Worship and the duʿāʾs. While setting up Orbit it goes one step back, with your answers kept.
- The 99 Names open at the top from Worship, and at today's Name from Today.
- What you tap stays under your finger, also when something above it appears or goes away, or the page gets shorter.
- The questions about unmarked prayers no longer shift while you answer. "Add to qaḍāʾ" stands beside the prayer's name, and your answers stay in view until your next visit instead of disappearing after six seconds.
- Opening one of the 99 Names, or a part of the alert settings, leaves the others open.
- The timetable and Ramadan no longer jump to today by themselves. "Today" above the table takes you to today's row.
- The buttons for the text size stay where they are while the text grows.
- Fixed: a pull or a swipe that was interrupted, by a call for example, left the sheet half open or the refresh sign on the screen.
- A duʿāʾ you take out of your favourites, and the qaḍāʾ plan when nothing is left, go away at your next visit, not under your finger.

## [2.11.0](https://github.com/Ahmed23016/Orbit/releases/tag/v2.11.0) · 2026-12-27

- Worship opens with what fits now: the morning or evening adhkār, or the tasbīḥ after a prayer you just marked.
- One search finds adhkār, duʿāʾs and the parts of Worship, in English and Arabic.
- Your own tasbīḥ and the steps after the prayer each keep their own count.
- Fixed: Today could still ask how you prayed the last prayer when the next one had begun.
- Fixed: an older value could overwrite a newer one when two parts of Orbit used the same record.

## [2.10.0](https://github.com/Ahmed23016/Orbit/releases/tag/v2.10.0) · 2026-12-27

- Adhkār are read one at a time, with larger Arabic and the count under the thumb. The list on one page stays as a choice.
- Orbit opens where you stopped, and names what you skipped at the end.
- The size of the Arabic, the pronunciation and the meaning can be chosen while reading.

## [2.9.0](https://github.com/Ahmed23016/Orbit/releases/tag/v2.9.0) · 2026-12-27

- Settings → Alerts shows what holds alerts back on your phone, with one button to solve it.
- "Try an alert" sends one in ten seconds or in an hour.
- On Android you can choose your own sound, and another one for Fajr.

## [2.8.1](https://github.com/Ahmed23016/Orbit/releases/tag/v2.8.1) · 2026-12-25

Includes 2.7.1 and 2.8.0, which were not published separately.

- A new Today screen: the sky shows what is coming, below the horizon is what is now, with the five prayers in one row.
- Android plans alerts up to two months ahead, so they keep coming when Orbit isn't opened.
- Orbit no longer asks for your location in the background, and records are no longer copied to Google's backup.
- More countries follow their own calculation, compared with official times.
- Adhkār, duʿāʾs and narrations show their number and who graded them.
- Android warns when the compass isn't accurate.

## [2.7.0](https://github.com/Ahmed23016/Orbit/releases/tag/v2.7.0) · 2026-12-24

First version signed with the permanent key. Older versions can't be updated in place: see the [README](README.md#install). Includes 2.6.1.

- Restoring a backup first keeps a copy of what was there, and can be undone.
- Simple mode shows the day's times as a plain list.
- Only a position rounded to about 1 km goes to OpenStreetMap.
- More changes can be undone, and small buttons are easier to hit.

## [2.6.0](https://github.com/Ahmed23016/Orbit/releases/tag/v2.6.0) · 2026-12-24

- Fewer, better-timed alerts, and one reminder about a prayer that isn't marked yet.

## [2.5.1](https://github.com/Ahmed23016/Orbit/releases/tag/v2.5.1) · 2026-12-24

- Mosque times only count near their mosque.
- Damaged records are kept as a copy, never overwritten.

## [2.5.0](https://github.com/Ahmed23016/Orbit/releases/tag/v2.5.0) · 2026-12-24

- Unmarked prayers can be found for five weeks.
- Fasts can be marked on any allowed day, also as made up.
- A backup can be restored from the welcome screen.
- Duʿāʾs can be shared and kept as favourites; add your own dhikr.

## [2.4.0](https://github.com/Ahmed23016/Orbit/releases/tag/v2.4.0) · 2026-12-24

- A pause for days someone doesn't pray, also entered afterwards.
- While travelling, Orbit waits for the later prayer before asking.
- Ramadan asks about yesterday's fast if it wasn't answered.

## [2.3.0](https://github.com/Ahmed23016/Orbit/releases/tag/v2.3.0) · 2026-12-23

- Today shows one suggestion that fits the moment.
- Adhkār and duʿāʾs are also written in Latin letters.

## [2.2.1](https://github.com/Ahmed23016/Orbit/releases/tag/v2.2.1) · 2026-12-23

- Marking a prayer later no longer saves it as prayed late.
- Every change to the prayer records can be undone.

## [2.2.0](https://github.com/Ahmed23016/Orbit/releases/tag/v2.2.0) · 2026-12-23

- Every screen rebuilt around the horizon, with five styles and a layout for computers.

## Earlier versions

1.0.0 (April 2026) to 2.1.1 (November 2026) were made without a changelog. They are listed under [Releases](https://github.com/Ahmed23016/Orbit/releases).
