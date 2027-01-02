# Guide

What Orbit can do and where to find it. New here? Start with the [README](../README.md).

- [First launch](#first-launch) · [Daily use](#daily-use) · [Where to find settings](#where-to-find-settings) · [If alerts don't come](#if-alerts-dont-come)
- [Features in detail](#features-in-detail): [prayer times](#prayer-times), [tracker and qaḍāʾ](#tracker-and-qaḍāʾ), [Qibla](#qibla),
  [worship](#worship), [calendar and seasons](#calendar-and-seasons), [appearance](#appearance)

## First launch

Choose the language and whether to start in simple mode. Then allow
location access or pick a city; Orbit suggests the calculation method used in that region. A backup from
another phone can be restored on the first screen. Alerts can
be switched on at the end or later in Settings.

## Daily use

| Task | How |
|---|---|
| Mark a prayer as prayed | "Mark prayed" on the top card, the tracker, or "Prayed ✓" on the alert |
| See details of a prayer | Tap it in the list (swipe the sheet down to close) |
| After-prayer adhkār | Tap "Begin" next to "The tasbīḥ after the prayer" after marking a prayer, or Worship → After the prayer |
| Count a dhikr of your own | Worship → Tasbīḥ |
| List of the adhkār, or all on one page | Tap "Morning" or "Evening" at the top while reading |
| Larger Arabic in the adhkār | Tap "Aa" while reading |
| Answer for prayers that aren't marked | On Today, below the times: on time, late or not prayed, and then "Add to qaḍāʾ". Your answers stay until your next visit |
| Go to today in the timetable | Calendar → Timetable or Ramadan → "Today" above the table |
| Find the Qibla | Qibla tab |
| Refresh the times | Pull down on the Today screen |
| Switch saved places | Hold the place name at the top of Today |

Back returns to the page you came from, at the same place; the arrow at the top names it. Every part of the menu stays
where you left it until you close Orbit, and tapping the part you are in goes to its first page. On a new prayer day
Today starts at the top and the Calendar shows today.

## Where to find settings

- Simple mode and the live wallpaper: Settings → Appearance & language → Today screen.
- What shows on Today besides the prayer times, and in which order: Settings → Appearance & language →
  Today screen → Information on Today.
- Theme, colours and horizon: Settings → Appearance & language → Theme, colours and horizon.
- How Today shows the times: Settings → Appearance & language → Today layout.
- Everything that rings, whether something on the phone holds it back, trying an alert, your own sound
  (Android) and quiet hours: Settings → Alerts.
- The prayer tracker on or off: Settings → Appearance & language → Today screen.
- Backup and restore: Settings → Backup & about. The backup is a single file containing the settings,
  tracker, qaḍāʾ and other saved data. The page shows when the last one was made; after two months of
  records without one, Today mentions it once (and again after half a year at the earliest). Restoring
  replaces what is on the device and first keeps a copy of it, so it can be undone. On Android nothing is
  copied to Google: removing the app removes the records, unless a file was saved.
- On Android 12 and later, allow "Alarms & reminders" so alerts arrive on time.

## If alerts don't come

Settings → Alerts starts with what Orbit can see that holds alerts back, and "Try an alert" sends one in ten seconds or in an hour.
On Android 12 and later, allow "Alarms & reminders". Many phones also limit apps to save battery: allow Orbit to run without that
limit. A website can only alert while it is open.

## Features in detail

### Prayer times

- Times are calculated on the device with [`adhan`](https://github.com/batoulapps/adhan-js). All
  common calculation methods are available, with both Asr opinions, high-latitude rules, per-prayer
  adjustments and an elevation setting. A mosque's timetable can be imported as a CSV file and is
  then used instead of the calculation for the days it covers. The timetable, jamāʿah times and
  adjustments only count near the place they were set for (within 50 km). Where each regional method
  comes from, and how it compares with official times, is in [docs/CALCULATION-METHODS.md](CALCULATION-METHODS.md).
- The Today screen has two halves. The sky shows what is coming: the next prayer, a countdown, the Hijri date (which
  changes at Maghrib) and the sun's path, on which the prayers you marked light up. Below the horizon is what is now: the
  current prayer and until when, and the day's five prayers in a row, where a tap marks one. The full timetable with
  sunrise is under "All times". How it works and why is in [docs/HORIZON-2.8.md](HORIZON-2.8.md).
- Between them is one suggestion that fits the moment: morning or evening adhkār, the Friday sunnahs, a
  sunnah fast the evening before, and in Ramadan the time until iftar or the end of suhoor. It goes
  away when it is done, or for the day with the cross.
- Alerts can be set per prayer, with their own lead time, plus an optional alert before the mosque's
  jamāʿah and quiet hours. Each alert has "Prayed ✓" (which counts from the start of the prayer's
  time) and "Remind in 10 min" buttons. Alerts are
  handed to the phone up to two months ahead on Android; an iPhone takes 64 at a time, so there Orbit
  asks to be opened before they run out. An optional reminder comes before
  a prayer's time ends if it isn't marked yet, and a marked prayer no longer rings. Quiet hours count
  for every reminder except suhoor; those that can move come just before or after.

### Tracker and qaḍāʾ

- Each prayer can be marked as prayed (on time, late or in jamāʿah), along with the sunnah prayers.
  Stats show streaks, a 12-week overview and a summary of the current Hijri year and of Ramadan.
- Your prayers sorts every prayer of the week into one group: marked, not marked, not prayed (your own
  answer), paused, still to come (its time isn't over yet), or without a record. Without a record are the
  prayers from before you began and those in a gap, from the fourth day after the last thing recorded.
- The last 30 days count, for each prayer, how many were marked of those that were marked, not marked or
  not prayed. The rest is left out. The prayer you log least is only named when it is missing at least
  three more times than every other. In the streaks, paused prayers are passed over.
- Prayers that were not marked on days the tracker was used, and those answered "not prayed", can be added
  to the qaḍāʾ list, each with their own button. They stay in view for five weeks. One that is marked as prayed afterwards, or falls in a pause entered later,
  comes off the list again. Once you have made up any prayer, Orbit can't know whether it was that one: it
  then stays on the list, and the message asks whether you already made it up. "No, take it off" takes it
  off; doing nothing leaves the list as it is.
- A pause covers days someone doesn't pray, such as during menstruation: from one prayer to the first
  one prayed again. Nothing is asked or added to qaḍāʾ in it and streaks carry over. It can also be
  entered or corrected afterwards (Today → Your prayers → Pause).
- While travelling (Settings → set a home), Dhuhr is only asked about once Asr is over, and Maghrib
  once Isha is, since they may be combined.
- The qaḍāʾ section counts prayers and fasts to make up, with a daily pace and an estimate of the
  finish date. In Ramadan, Today asks about yesterday's fast if it wasn't marked. After Ramadan, days
  that were not marked as fasted can be added as fasts to make up. Any day can be marked as fasted in
  Calendar, also as one that is made up.

### Qibla

- A compass corrected for magnetic declination, with an optional vibration guide. The apps say when the
  compass can't be trusted; a website on Android can't know.
- A "Sky Window" view (also with the camera) that shows the sun, the moon and the Qibla direction.
- Instructions for finding the Qibla from the sun, a shadow, the moon or the Pole Star.
- Rasd al-Qibla: the time each day when the sun is in the Qibla direction (so a shadow lies on the
  Qibla line), shown on a shadow dial, and the two days a year when the sun is over the Kaʿbah.
- A globe of the places where prayers were marked.

### Worship

- Worship opens with what fits now: the morning or evening adhkār, or the tasbīḥ after a prayer you just marked. Below it is
  one search over adhkār and duʿāʾs, and a list of everything.
- After-prayer adhkār in order: istighfār, *Allāhumma anta s-salām*, 33 × 3, the tahlīl and Āyat
  al-Kursī.
- Morning and evening adhkār one at a time, with the count under the thumb, or all on one page. Orbit opens where you
  stopped. The size of the Arabic can be chosen. Each has its source and reward. Narrations outside al-Bukhārī and Muslim
  show who graded them how, also where scholars differ ([how texts are checked](RELIGIOUS-CONTENT.md)). Adhkār and duʿāʾs are also written in
  Latin letters (Settings → Appearance & language → Pronunciation).
- Everyday duʿāʾs (a selection from Ḥiṣn al-Muslim), with favourites, and the 99 Names with explanations.
- Tapping on after a finished dhikr doesn't count for the next one. Orbit shows the extra taps; if you meant them, one tap
  adds them.
- A tasbīḥ counter, also for a dhikr and number of your own. On Android the volume keys can be used to count,
  here, after the prayer and in the morning and evening adhkār one at a time: up counts, down takes one back.
- Tools: a zakāt calculator with a reminder for the zakāt year (which can have started earlier), upcoming eclipses with the eclipse
  prayer, mosques nearby (OpenStreetMap) and prayer times during a flight.

### Calendar and seasons

- A month view with Hijri dates, Islamic events, crescent-sighting estimates, sunnah fasts, eclipses
  and the days logged in the tracker. Times can be exported to a calendar file (.ics).
- Ramadan: suhoor and iftar countdowns, a fast tracker, the odd nights of the last ten and a
  timetable.
- Jumuʿah: a checklist of the Friday sunnahs and an optional al-Kahf reminder.
- Travel: when far from home, the shortening and combining times and the number of days at the place.

### Appearance

- Five horizon styles (clear sky, sea, dunes, mountains and plain) for the view at the top of the screen.
- The light of the sky follows the real height of the sun at the chosen place, not the prayer times. While the
  real sun is more than about 3° below the horizon, a ring marks the time instead of the sun, as in the far north in winter.
- Six colour palettes, each with a light and dark version.
- The theme, colours and horizon are chosen together, with a sample of Today above them (by day and at
  night, with example times). Nothing changes until Apply, and Undo puts it back. "Use defaults" chooses
  Auto, Sand and Clear sky; that too waits for Apply.
- Four combinations of colours with a horizon, each drawn as it will look. Choosing one sets those two and
  nothing else, and both can still be changed separately.
- Information on Today: the summary of the week's prayers, the daily āyah or ḥadīth and the day insights can
  each be hidden, and moved up or down. Until the order is changed, each stands in its usual place for the
  layout and the width of the screen; in an order of your own the three stand together, below the notices.
  Hiding the week's summary changes nothing about the tracker: marking and the way to Your prayers stay. This
  is chosen with a sample too, and waits for Apply.
- Two layouts for Today. Horizon shows the sun's path with the five times side by side; Timetable shows a
  low sky with the times in a list, which stays on the day you are in until Fajr. The coming day can be
  opened below it after Isha. The layout changes nothing about what is recorded or which cards show.
- Separate layouts for phones and for wide screens.
- Simple mode, which shows Today as a plain list of the times and hides the extra tools and statistics.
  The chosen layout is kept and comes back when Simple mode is turned off.
- Three text sizes and support for reduced motion.
- On Android: home-screen widgets (next prayer, sky, ring and Hijri date) and a live wallpaper with an
  adjustable darkness. Both use the selected palette.
