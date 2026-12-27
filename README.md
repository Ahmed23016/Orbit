<div align="center">

<img src="public/icon-512.png" alt="Orbit" width="112" height="112" />

# Orbit

**Prayer times, Qibla and the Hijri calendar for Android, iPhone and the web.**

![Version](https://img.shields.io/badge/version-2.11.0-b8892e?style=flat-square)
![Android](https://img.shields.io/badge/Android-3ddc84?style=flat-square&logo=android&logoColor=white)
![iOS](https://img.shields.io/badge/iOS-111111?style=flat-square&logo=apple&logoColor=white)
![Web](https://img.shields.io/badge/Web-5a67d8?style=flat-square)
![Languages](https://img.shields.io/badge/English%20%C2%B7%20%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9-2f6b48?style=flat-square)

[Features](#features) · [Using the app](#using-the-app) · [Data and privacy](#data-and-privacy) · [Development](#development)

</div>

---

Orbit calculates prayer times on the device, shows the Qibla direction, keeps the Hijri calendar,
and has a prayer tracker, adhkār, duʿāʾs and a few tools. The interface is available in English and
Arabic. It is built with React, TypeScript and Vite, and packaged for Android and iOS with Capacitor.

## Features

### Prayer times

- Times are calculated on the device with [`adhan`](https://github.com/batoulapps/adhan-js). All
  common calculation methods are available, with both Asr opinions, high-latitude rules, per-prayer
  adjustments and an elevation setting. A mosque's timetable can be imported as a CSV file and is
  then used instead of the calculation for the days it covers. The timetable, jamāʿah times and
  adjustments only count near the place they were set for (within 50 km). Where each regional method
  comes from, and how it compares with official times, is in [docs/CALCULATION-METHODS.md](docs/CALCULATION-METHODS.md).
- The Today screen has two halves. The sky shows what is coming: the next prayer, a countdown, the Hijri date (which
  changes at Maghrib) and the sun's path, on which the prayers you marked light up. Below the horizon is what is now: the
  current prayer and until when, and the day's five prayers in a row, where a tap marks one. The full timetable with
  sunrise is under "All times". How it works and why is in [docs/HORIZON-2.8.md](docs/HORIZON-2.8.md).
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
- Prayers that were not marked on days the tracker was used can be added to the qaḍāʾ list. They
  stay in view for five weeks.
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
  show who graded them how, also where scholars differ ([how texts are checked](docs/RELIGIOUS-CONTENT.md)). Adhkār and duʿāʾs are also written in
  Latin letters (Settings → Appearance & language → Pronunciation).
- Everyday duʿāʾs (a selection from Ḥiṣn al-Muslim), with favourites, and the 99 Names with explanations.
- A tasbīḥ counter, also for a dhikr and number of your own. On Android the volume keys can be used to count.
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
- Six colour palettes, each with a light and dark version.
- Separate layouts for phones and for wide screens.
- Simple mode, which shows Today as a plain list of the times and hides the extra tools and statistics.
- Three text sizes and support for reduced motion.
- On Android: home-screen widgets (next prayer, sky, ring and Hijri date) and a live wallpaper with an
  adjustable darkness. Both use the selected palette.

## Using the app

**First launch.** Choose the language and whether to start in simple mode. Then allow
location access or pick a city; Orbit suggests the calculation method used in that region. A backup from
another phone can be restored on the first screen. Alerts can
be switched on at the end or later in Settings.

**Daily use**

| Task | How |
|---|---|
| Mark a prayer as prayed | "Mark prayed" on the top card, the tracker, or "Prayed ✓" on the alert |
| See details of a prayer | Tap it in the list (swipe the sheet down to close) |
| After-prayer adhkār | Tap "Begin" next to "The tasbīḥ after the prayer" after marking a prayer, or Worship → After the prayer |
| Count a dhikr of your own | Worship → Tasbīḥ |
| List of the adhkār, or all on one page | Tap "Morning" or "Evening" at the top while reading |
| Larger Arabic in the adhkār | Tap "Aa" while reading |
| Find the Qibla | Qibla tab |
| Refresh the times | Pull down on the Today screen |
| Switch saved places | Hold the place name at the top of Today |

**Where to find settings**

- Simple mode, cards and the live wallpaper: Settings → Appearance & language → Today screen.
- Colour palette: Settings → Appearance & language → Colours.
- Everything that rings, whether something on the phone holds it back, trying an alert, your own sound
  (Android) and quiet hours: Settings → Alerts.
- The prayer tracker on or off: Settings → Appearance & language → Today screen.
- Backup and restore: Settings → Backup & about. The backup is a single file containing the settings,
  tracker, qaḍāʾ and other saved data. The page shows when the last one was made; after two months of
  records without one, Today mentions it once (and again after half a year at the earliest). Restoring
  replaces what is on the device and first keeps a copy of it, so it can be undone. On Android nothing is
  copied to Google: removing the app removes the records, unless a file was saved.
- On Android 12 and later, allow "Alarms & reminders" so alerts arrive on time.

## Data and privacy

All data (settings, tracker, places, backups) is stored on the device. There are no accounts and no
analytics. Prayer times, time zones and the city list work offline.

The app contacts outside services only in these cases:

- City search and the place name for "Use my location": OpenStreetMap Nominatim. For the name, only a
  position rounded to about 1 km is sent.
- Mosques nearby, when Search is pressed: OpenStreetMap Overpass, with a position rounded to about 1 km.
- The optional "Look up" card: cloud cover from Open-Meteo, using a location rounded to about 10 km.

"Send feedback" creates a text report that the user chooses to share; it does not include the location.

## Development

Requirements: Node.js 22.6 or later. For Android builds: Android Studio with the Android SDK and
JDK 21 (`JAVA_HOME` set). For iOS builds: macOS with Xcode.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command | Description |
|---|---|
| `npm run dev` | Development server |
| `npm run lint` | ESLint |
| `npm test` | Logic tests, then render tests of the main screens in English and Arabic |
| `npm run build` | Type-check and build the web app into `dist/` |
| `npm run cap:sync` | Build and copy the web app into the Android and iOS projects |
| `npm run cap:open:android` | Open the Android project in Android Studio |
| `npm run cap:open:ios` | Open the iOS project in Xcode |

### Project layout

```text
src/components/orbit/   screens and cards
src/lib/orbit/          logic: prayer times, Hijri dates, sky, Qibla, qaḍāʾ, palettes, wallpaper drawing
src/lib/i18n*.ts        translations (English text is the key; Arabic is loaded when selected)
src/services/           alerts, backups, native bridge
src/hooks/orbit/        app services, stored state, sensors
android/, ios/          Capacitor projects (Android: widgets, live wallpaper, auto-silent)
public/fonts/           Cormorant Garamond (SIL Open Font License), used by the wallpaper and widgets
public/runners/         iOS background task that adds alerts beyond the first 64, when iOS runs it
tests/                  logic and render tests
docs/                   release plans and the wallpaper preview page
```

### Conventions

- All interface text goes through `t()` or `tn()` (for counts). Arabic is in `src/lib/i18n-ar.ts`;
  content such as adhkār and the prayer guide is in `src/lib/i18n-ar-content.ts`. Tests fail if a
  string has no Arabic translation or if an Arabic screen shows English text.
- Colours come from the `--o-*` CSS variables. Palettes are defined in `src/lib/orbit/palettes.ts`; a
  test checks every text colour for WCAG AA contrast.
- Every stored key must be included in the backup or listed as deliberately excluded; a test checks this.
- The live wallpaper is drawn by `src/lib/orbit/wallpaperArt.ts` (for the in-app preview) and by
  `SkyWallpaperService.java` (on Android). The two should be kept in sync. `docs/wallpaper-preview.html`
  shows it at different times of day when opened through the dev server.

### Android

Debug APK:

```bash
npm run cap:sync
cd android
./gradlew assembleDebug        # Windows: .\gradlew.bat assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

Signed release: set `ORBIT_UPLOAD_STORE_FILE`, `ORBIT_UPLOAD_STORE_PASSWORD`, `ORBIT_UPLOAD_KEY_ALIAS`
and `ORBIT_UPLOAD_KEY_PASSWORD`, then run `./gradlew assembleRelease bundleRelease`. The generated
signing values are kept in `android/signing-secrets.local.txt`, which is not committed.

### iOS

Run `npm run cap:sync` and `npm run cap:open:ios`, set the signing team in Xcode and enable Background
Modes (fetch and processing, already declared in `Info.plist`). iOS allows 64 pending notifications,
so the app schedules the nearest ones and a background task adds more when iOS runs it, which isn't
certain; the last alert therefore asks to open Orbit. After `cap sync` on Windows the paths in
`ios/App/CapApp-SPM/Package.swift` have backslashes; run it on the Mac before building.

### Versioning

Before a release, update the version in `package.json`, in `android/app/build.gradle` (`versionName`,
and `versionCode` increased by one) and in Xcode (`MARKETING_VERSION`, `CURRENT_PROJECT_VERSION`).

### CI and deployment

- `.github/workflows/ci.yml` runs on pushes and pull requests: lint, web build, a debug APK and a
  Vercel deployment (preview for pull requests, production for `main`).
- `.github/workflows/release-mobile.yml` runs for tags such as `v2.1.0`: it builds a release APK,
  attaches it to the GitHub release and deploys to Vercel.
- Vercel needs the secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`.

### Troubleshooting

- The phone app shows old code: run `npm run cap:sync` again.
- A native project is missing: `npx cap add android` or `npx cap add ios`.
- Alerts arrive late, silent or not at all: Settings → Alerts says what Orbit can see and lets you try one.
  On Android, allow "Alarms & reminders" for Orbit.
- A signed release fails: check that the four `ORBIT_UPLOAD_*` variables are set.

### Release plans

What comes next and why: [docs/BACKLOG.md](docs/BACKLOG.md). Earlier plans: [1.2](docs/PLAN-1.2.md) · [1.3](docs/PLAN-1.3-UX.md) · [1.4](docs/PLAN-1.4.md) · [1.5 and later](docs/PLAN-1.5.md)
