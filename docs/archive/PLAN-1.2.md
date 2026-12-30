# Orbit 1.2: plan

The analysis after 1.1 found 16 items, plus one request: an easier-to-read Arabic font. This plan
groups them in three phases. The first phase changes foundations that later work builds on. Each
item says what changes, where, how it is checked and the risk.

## Phase A: foundations

### A0. Arabic fonts that are easy to read
**Problem.** All Arabic uses **Amiri**, a classical Naskh with tall stacked ligatures. It is
beautiful in print, but at phone sizes the harakāt crowd together and some joined letters
(e.g. لمح، بسم) are hard to tell apart. The Arabic UI added in 1.1 has no Arabic font at all, so it
falls back to whatever the phone has.

**Choice.**
- **Text with harakāt** (āyāt, ḥadīth, duʿāʾ, the Names): **Noto Naskh Arabic**. It is a modern
  Naskh designed for screens. It has open counters, a larger x-height, harakāt placed clear of the
  letters, and none of Amiri's stacked ligatures. It stays close to the Muṣḥaf look people expect.
- **Interface text** (buttons, settings, labels in the Arabic UI): **Noto Sans Arabic**. It is a
  plain sans that sits next to Geist and reads well at 11–15 px.

Both ship as variable woff2 fonts, Arabic subset only (via `@fontsource-variable`), so they work
offline.

**Where.** `src/index.css` (`@font-face`, `--font-arabic`, `--font-arabic-ui`, an `[lang=ar]` body
font) and the `font-arabic` sizes in Knowledge, Adhkār and the Ramadan card. The old Amiri imports
go.

**Check.** Build size and screenshots of the Names, the duʿāʾs and the Arabic UI.

### A1. Keep the whole prayer history
`usePrayerTracker.ts` deletes days older than 120 days. Keep every day that has entries; only
empty days are dropped. A year is about 10 KB. Streaks and backups then cover the full history.
Test: an old entry survives the save path.

### A2. Daily counters follow the selected place, not the phone
`todayStamp()` (adhkār, tasbīḥ) and the Name of the day use the phone's date. Add an app time zone
in `time.ts` (`setAppTimeZone`) that App sets from the location, and compute these days from it.
Test: `todayStamp` for a time zone where it is already tomorrow.

### A3. A local error log and "Send feedback"
`src/services/errorLog.ts`:
- catches `window.onerror` and `unhandledrejection`;
- adds `logError(where, error)` for the important `catch` blocks (alert sync, location, backup,
  restore, widgets);
- keeps the last 50 in Preferences (`orbit:errors`).

Settings → About gets **Send feedback**: a text report (version, platform, language, the method in
use, recent errors; no coordinates) shared through the share sheet. Nothing leaves the phone unless
the user sends it.

### A4. Split the biggest files
App takes on location, alert sync, the travel prompt and the back button. These move into hooks:
- `useLocator` (find me, time zone, place name);
- `useAlertSync` (notifications, widgets, auto-silent);
- `useMovedPrompt`.

The location section of `SettingsView.tsx` moves to `LocationSettings.tsx`. Behaviour is unchanged;
typecheck, tests and the browser checks guard it.

### A5. Load less at startup
- The Arabic dictionary (~25 KB) loads only when Arabic is chosen. `ensureLanguage()` is a dynamic
  import, and App waits for it behind the splash.
- The knowledge content (ḥadīth, duʿāʾs, Names, prayer guide) moves behind `React.lazy`: the
  reminder card, the prayer sheet and the Duʿāʾ/Names lists.

Check: main-bundle size before and after.

## Phase B: features

### B1. Richer tracking: on time, late, in congregation, sunnah prayers
A new store, `orbit:tracker-detail`, sits alongside the existing log, so old data and backups keep
working:
- `{ [day]: { [prayer]: "late" | "jamaah" } }`. On time is the default and is not stored.
- `{ [day]: { sunnah: SunnahKey[] } }` for the sunnah prayers: the rawātib (2 before Fajr, 4 before
  and 2 after Dhuhr, 2 after Maghrib, 2 after Isha), witr and ḍuḥā.

A prayer marked after its window has ended is recorded as **late** automatically.

In the tracker, tap a marked prayer's label to choose On time / Late / Jamāʿah. A "Sunnah" row of
chips sits below. Stats gain on time %, jamāʿah count and sunnah this week.

### B2. Undo
A small toast host (`Toast.tsx`, `showToast({ text, action })`). Marking a prayer, from the hero or
the tracker, shows "Fajr marked · Undo" for 5 seconds.

### B3. Buttons on the alert itself
Register a `PRAYER` action type with **Prayed ✓** and **Remind in 10 min**. Prayer alerts carry
`{ prayer, day }`:
- **Prayed** adds the prayer to the tracker, as on time if tapped within its window.
- **Remind in 10 min** schedules a one-off alert.

It is handled in App's existing notification-action listener.

### B4. Alerts that keep going without opening the app
Install `@capacitor/background-runner`. A small runner script (bundled by esbuild with `adhan`)
runs about once a day on Android and iOS. It reads the last sync's inputs (location, method,
offsets, alert choices) that the app saves to the runner's key-value store, works out the coming
days and schedules any alerts that are missing. If the runner API can't schedule in our ID range
reliably, the fallback is a longer Android horizon (45 days, within Android's 500-alarm limit),
keeping the "keep going" reminder.

### B5. Offline time zones
Replace the timeapi.io lookup with `@photostructure/tz-lookup`, an offline lookup loaded on demand.
The place name (Nominatim) stays, because it is optional and only names the place. The privacy note
covers it. Test: Amsterdam → Europe/Amsterdam, Makkah → Asia/Riyadh, New York → America/New_York.

### B6. Saved places
A new `savedPlaces` setting: `{ name, location }[]` for Home, Work, Mosque or a custom name. Settings
→ Location gets a "Save this place" row and chips that switch with one tap. Today's location button
cycles through them when held.

### B7. Text size
A new `textSize` setting: Standard / Large / Larger (100 / 112.5 / 125 %), applied to the root font
size. A codemod turns the fixed `text-[Npx]` classes into rem so they scale too.

### B8. Calendar export (.ics)
`src/lib/orbit/ics.ts` builds a calendar file with prayer times for the next 30 days and Islamic
events for the coming year. It is shared through the same share-file path as backups. "Add to
calendar" lives in Calendar → Timetable. Test: the file is valid (CRLF, line folding, UTC times).

### B9. Mosque timetable import
`src/lib/orbit/timetable.ts` parses CSV or TSV: `date, fajr, sunrise, dhuhr, asr, maghrib, isha`,
with dates as `YYYY-MM-DD` or `DD/MM/YYYY`. It is stored as `orbit:timetable`. While it has the day,
the calculator uses the mosque's times; otherwise the normal calculation. This covers the list,
alerts, widgets and silencing. Settings → Mosque gets Import / preview / Remove. Tests: both date
formats, bad rows reported, override applied.

## Phase C: polish and shipping

### C1. Arabic grammar
Add `tn(key, n)` using `Intl.PluralRules("ar")` (zero, one, two, few, many, other) and turn the
fragment strings ("Last" + n + "days", "n places", "n stars", "n fasts") into whole sentences with
plural forms. Translate every new string; the coverage test keeps this honest.

### C2. Release automation
`release-mobile.yml`:
- When the signing secrets exist, decode the keystore and build **signed** `assembleRelease` and
  `bundleRelease`. Without them, build debug as today.
- Attach the APK and AAB to the GitHub release.
- Upload to the Play **internal testing** track when `PLAY_SERVICE_ACCOUNT_JSON` is set.

### C3. Wrap-up
- Version 1.2.0 (`versionCode 3`, iOS too).
- README updated, with the privacy note: what leaves the phone and why.
- Full checks: typecheck, lint, tests, build, Android APK, browser checks in both languages.

## Order and risk
- **Order:** A0 → A1 → A2 → A3 → A4 → A5 → B1 → B2 → B3 → B5 → B6 → B7 → B8 → B9 → B4 → C1 → C2 → C3.
- **Riskiest:** B4 (a new native plugin, background scheduling that is hard to test off-device) and
  B7 (scaling can break tight layouts).
- **Safest:** A1 and A2.
- Everything that changes stored data adds to it and never rewrites it, so 1.1 data and backups keep
  working.

## Status (done)

All items are implemented. Typecheck, lint and the build pass, 132 logic tests pass and the
Android debug APK builds. Checked in the browser at phone size in English and Arabic.

Notes on how some items ended up:
- **A0**: Noto Naskh Arabic (94 KB) replaced Amiri (208 KB). Noto Sans Arabic only downloads when
  Arabic UI text is on screen.
- **A5**: the Arabic dictionary (34 KB) and the knowledge content (65 KB) are now separate chunks.
  The main bundle grew slightly (258 KB) because of the new features.
- **B4**: the runner engine can't load the app's code, so the app precomputes 60 more days of alerts
  and the runner only schedules them as they come up. This adds about 7 MB to the APK (its JS
  engine). Needs a real-device check on Android and iPhone (Xcode: enable Background Modes).
- **B6**: holding Today's location button cycles through saved places.
- **C2**: signed builds need the secrets `ORBIT_UPLOAD_KEYSTORE_BASE64`,
  `ORBIT_UPLOAD_STORE_PASSWORD`, `ORBIT_UPLOAD_KEY_ALIAS` and `ORBIT_UPLOAD_KEY_PASSWORD`. The Play
  upload also needs `PLAY_SERVICE_ACCOUNT_JSON`.

Still to check on a phone: alert buttons, background top-up, the share sheet (feedback, calendar,
backup), and the timetable import from a real file.
