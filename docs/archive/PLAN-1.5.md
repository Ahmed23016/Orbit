# Orbit 1.5: new features plan

The 11 items picked from the "creative ideas" review. New tools live under **Worship → More** (a grid
of cards), so the tab bar and the existing sections stay as they are.

| # | Feature | How | Where |
|---|---|---|---|
| 2 | **Eclipse alerts and ṣalāt al-kusūf** | `astronomy-engine` finds the next solar and lunar eclipses visible from the user's location (local circumstances, sun or moon above the horizon). There's a card with times and magnitude, a guide to the eclipse prayer, an alert the evening before, and a banner on Today while one is visible. | `lib/orbit/eclipses.ts`, More → Eclipses, alert sync |
| 3 | **Prayer times in the air** | Enter departure and arrival (city list or coordinates), departure time and duration. The route is a great circle, and the plane's position is computed minute by minute. Prayer events are found by evaluating sun altitude at each position: Fajr, sunrise, Dhuhr (solar noon crossing), Asr (shadow ratio), Maghrib, Isha. For each, it shows local and home time, the Qibla from the plane, and a combine note. | `lib/orbit/flight.ts`, More → Flight |
| 5 | **Look-up moments** | Each evening, Open-Meteo (free, no key) is checked for cloud cover at the user's coarse location, rounded to 0.1°. On a clear evening a Today card says what's worth seeing: a young crescent (from the sighting model), a full moon (white days), or a bright visible moon. It's opt-in, with the privacy note in Settings. | `lib/orbit/skyMoments.ts`, Today card |
| 6 | **Live sky wallpaper (Android)** | A `WallpaperService` draws the same sky gradient as the app for the current sun altitude, the sun and moon at their real azimuth and altitude, stars at night, and the next prayer and time. Data comes from the widget data the app already sends. It redraws every minute while visible. | `SkyWallpaperService.java`, Settings → Appearance |
| 8 | **Tasbīḥ with volume keys (Android)** | While the tasbīḥ counter is open, volume-up counts and volume-down undoes. `MainActivity` forwards the keys to JS through the native plugin. It's optional and on by default. | `MainActivity`, `OrbitNativePlugin`, `TasbihCounter` |
| 9 | **Haptic Qibla** | As you turn, short pulses come faster the closer you get, with a long buzz on alignment. An option on the Qibla screen. | `QiblaView` |
| 11 | **Qaḍāʾ planner** | Owed prayers plus a pace (extra prayers per day) give a finish date, a progress ring and a "today's share" checklist. | `QadaCounter` |
| 13 | **Hijri life** | Keep birthdays and anniversaries by their Hijri date. The list shows each one's next Gregorian date and days left, with an alert that morning. | More → Hijri dates, alert sync |
| 14 | **Fasting rhythm** | Optional alerts the evening before Mondays and Thursdays, the white days, ʿĀshūrāʾ (9th and 10th) and Arafah. | Settings → Ramadan & Jumuʿah, alert sync |
| 15 | **Zakāt calculator and ḥawl reminder** | Assets minus debts, with the niṣāb from gold (85 g) or silver (595 g) at prices the user enters. It shows 2.5 % when due. You set a ḥawl date (Hijri), and an alert comes when the year completes. | `lib/orbit/zakat.ts`, More → Zakāt |
| 17 | **Mosque finder** | The OpenStreetMap Overpass API is queried on request (never automatically) for `amenity=place_of_worship` + `religion=muslim` within 5 km. It shows the list with distance and direction, opens the location in the maps app, and "Use as my mosque" sets the mosque name. | More → Mosques |

Rules for all of them: everything on the phone unless the user asks (#5 and #17 are opt-in,
coarse-located and say so); every string goes through `t()` with Arabic; logic gets tests; screens
get a render check.

Order: 9 → 14 → 11 → 13 → 15 → 2 → 5 → 17 → 3 → 8 → 6.

## After 1.5: one special thing, less bloat

- **Rasd al-Qibla** (`qiblaSunMoments`, `nextKaabaTransits` in `lib/orbit/tools.ts`): scans the
  day in 2-minute steps for the sun's azimuth crossing the Qibla bearing (or its opposite) while
  it is 5–80° high. The Kaʿbah days are found by the sun's peak altitude at Makkah (≥ 89.4°).
  Today card (`QiblaSunCard` in `DayBanners`), a line on the Qibla screen (with the next Kaʿbah day
  when there is no daily moment, e.g. a northern winter), and an opt-in alert via `buildDayReminders`.
- **Simple mode** (`settings.simpleMode`): default on for new installs, with the ḥadīth and insights
  cards off; it hides Worship → More and the tracker's Stats. Saved settings from before keep the
  full app (`normalizeSettings`).

## Making the existing features work together

- **Arabic everywhere**: content (adhkār, duʿāʾ, prayer guide, 99 Names with Arabic glosses, references via
  `tRef`) lives in `i18n-ar-content.ts`. A render test fails if an Arabic screen shows English.
- **Backup** covers every stored key; a test lists any new key that is neither backed up nor skipped on purpose.
- **One "prayed" path** (`markPrayed` in App): the sky card, the tracker and the alert's "Prayed" button all
  save the place, flag late prayers, offer Undo and the after-prayer sequence.
- **Qaḍāʾ links** (`lib/orbit/qada.ts`): unmarked prayers on tracked days → "Add to qaḍāʾ"; unmarked
  Ramadan days → fasts to make up (offered once per Ramadan); estimate missed months/years; Undo on "Made up".
- **Alerts**: per-prayer lead times, an optional alert before the mosque's jamāʿah, rare personal reminders
  ranked above daily ones, today's adhkār reminder dropped once said, iOS capped at the 64 soonest.
- **Calendar**: your Hijri dates, eclipses, Kaʿbah days, sunnah fasts, fasts kept and prayers logged.
- **Today**: when the current prayer ends (Isha by midnight, Asr before the sun yellows), "Did you pray…?",
  the Hijri date turns at Maghrib.
- **Worship**: the full after-prayer sequence (istighfār → anta s-salām → 33×3 → tahlīl → Āyat al-Kursī),
  the full three Quls, each dhikr's reward, adhkār streaks; the tasbīḥ count survives leaving the app.
- **Tracker Stats**: Hijri-year and Ramadan reviews; one tap to turn on the alert for the weakest prayer.
- **Travel**: counts the days of the stay and notes the four-day view.
