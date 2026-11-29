# Orbit

Prayer times, Qibla and the Hijri calendar, phone-first. Built with React + Vite and shipped to
Android and iPhone through Capacitor, and to the web through Vercel.

## Features

- **Today**: the next prayer with a live sky, prayer windows, a tracker you can tick for any day,
  sunnah times (midnight, last third, ḍuḥā), moon and day-length insights. After Isha it already
  shows tomorrow, so the next Fajr is visible.
- **Calendar**: a tappable month with Hijri dates, Islamic events, crescent-sighting forecasts and
  a monthly timetable.
- **Ramadan mode** (on automatically in Ramadan): iftar/suhoor countdown with the fast's progress,
  imsak, a fast tracker, the odd nights of the last ten, a full Ramadan timetable, and suhoor/iftar alerts.
- **Practice**: tasbīḥ counter, morning/evening adhkār, qaḍāʾ counter.
- **Qibla**: true-north compass, a Sky Window (with camera mode) to find Qibla from the sun or moon,
  a globe and a history of places you prayed.
- **Rasd al-Qibla**: the minute each day when the sun stands in the Qibla direction (or exactly
  opposite), so any shadow lies on the Qibla line, plus a countdown to the two days a year
  (~28 May, ~16 July) when the sun is right over the Kaʿbah. A Today card, a line on the Qibla
  screen and an optional daily alert.
- **Simple mode**: new installs start calm (no extra cards, tools or stats); onboarding asks
  "Keep it simple / Show everything", and Settings → Appearance → Today screen switches it.
- **Settings**: calculation method, madhab, high-latitude rule, per-prayer fine-tuning, jamāʿah times,
  alert sounds, auto-silent during prayer (Android), themes, and backup/restore to a file.
- **Knowledge**: tap a prayer for its rakʿahs, time and virtue; a daily āyah or ḥadīth; everyday duʿāʾs
  (Ḥiṣn al-Muslim selection) and the 99 Names with explanations.
- **Tracker stats**: streaks, a 30-day summary per prayer and a 12-week heatmap.
- **Travel and Jumuʿah**: a traveller's card (qaṣr and jamʿ windows) when far from home, a prompt when
  you seem to have moved, and a Friday card with the sunnahs of Jumuʿah and an optional al-Kahf reminder.
- **Arabic**: full right-to-left Arabic interface (Settings → Appearance → Language), with proper
  Arabic plural forms. Arabic text uses Noto Naskh Arabic (Qurʾān, ḥadīth, duʿāʾ) and Noto Sans Arabic
  (interface), both bundled for offline use.
- **Tracker extras**: on time / late / in congregation, sunnah prayers (rawātib, witr, ḍuḥā), the full
  history kept, an Undo after marking, and "Prayed ✓" / "Remind in 10 min" buttons on each alert.
- **Places and timetables**: saved places (Home, Work, Mosque) to switch with one tap; import a mosque's
  CSV timetable to use its exact times; export prayer times and events to your calendar (.ics).
- **Accessibility**: three text sizes, focus handling in dialogs, contrast-checked colours, and
  motion that respects "reduce motion".
- **Alerts extras**: quiet hours, an optional ongoing countdown notification (Android), and a note in
  Settings showing how far ahead alerts are scheduled.
- **More**: an elevation setting for mountains or high floors, a Hijri-date Android widget, and an
  installable website that works offline (PWA).
- **Android widgets**: next prayer, sky, and ring.

Alerts are scheduled three weeks ahead on Android and one week ahead on iPhone (iOS allows 64
pending notifications). A background task (Capacitor Background Runner,
`public/runners/background.js`) then tops them up from a precomputed plan for about two more months,
so alerts keep coming even if the app isn't opened. On iPhone this uses the Background Modes
capability (fetch, processing), already declared in `Info.plist`; enable it in Xcode's Signing &
Capabilities too. A reminder near the end asks you to open the app so they keep going.
On Android 12+, allow "Alarms & reminders" (Settings shows a prompt) so alerts fire on the minute.

## What Is In This Repo

- `src/`: the React app
- `android/`: Capacitor Android project
- `ios/`: Capacitor iOS project
- `capacitor.config.ts`: Capacitor app config
- `vercel.json`: Vercel build config
- `.github/workflows/ci.yml`: lint, web build, debug APK, Vercel preview/production deploys
- `.github/workflows/release-mobile.yml`: tag release workflow for lint, web build, Vercel deploy, and APK build

## Prerequisites

Install these first:

- Node.js 22+ and npm
- Git

For Android builds:

- Android Studio
- Android SDK
- JDK 21 (for example Eclipse Temurin 21), with `JAVA_HOME` pointing to it

For iPhone builds:

- macOS
- Xcode
- CocoaPods if your local iOS setup needs it

For web deploys:

- a Vercel account
- optionally the Vercel CLI

## Install

```bash
npm install
```

## Run The Web App Locally

```bash
npm run dev
```

## Build The Web App

```bash
npm run build
```

The production output is written to:

```bash
dist/
```

## Lint And Test

```bash
npm run lint
npm test
```

New UI text goes through `t()` from `src/lib/i18n.ts`, with its Arabic in `src/lib/i18n-ar.ts`; a test
fails if any `t("…")` string has no Arabic entry.

`npm test` runs the logic checks in `tests/logic.test.ts` and then `tests/render.test.ts`, which
renders the main screens in English and Arabic (no browser needed). The logic checks in `tests/logic.test.ts` directly against `src/` (prayer timeline,
high latitudes, Hijri dates, events, crescent visibility, Ramadan, backups). It needs Node 22.6+ and
runs in CI on every push and pull request.

## Versioning

Bump the version before each release in `package.json`, in `android/app/build.gradle`
(`versionCode` must go up by one, `versionName`) and in Xcode (`MARKETING_VERSION`,
`CURRENT_PROJECT_VERSION`). Android refuses to install an update with the same `versionCode`.

## Generate An APK Locally

The easiest local APK is the Android debug APK.

From the project root:

```bash
npm install
npm run cap:sync
```

Then build the APK.

### On Windows (PowerShell)

```powershell
cd android
.\gradlew.bat assembleDebug
```

### On macOS Or Linux

```bash
cd android
./gradlew assembleDebug
```

The generated APK will be here:

```bash
android/app/build/outputs/apk/debug/app-debug.apk
```

## Build A Signed Android Release Locally

From the project root:

```bash
npm run cap:sync
cd android
gradlew.bat assembleRelease bundleRelease
```

On macOS or Linux:

```bash
npm run cap:sync
cd android
./gradlew assembleRelease bundleRelease
```

If you want the release build to be signed, set these environment variables before the build:

```bash
ORBIT_UPLOAD_STORE_FILE
ORBIT_UPLOAD_STORE_PASSWORD
ORBIT_UPLOAD_KEY_ALIAS
ORBIT_UPLOAD_KEY_PASSWORD
```

## Generated Signing Secrets

The generated Android signing values and discovered Vercel IDs are stored locally in:

```bash
android/signing-secrets.local.txt
```

That file is ignored by Git and currently contains:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

When you add GitHub repository secrets, copy those values into GitHub Actions secrets with the same names.

## Capacitor Workflow

The normal Capacitor workflow is:

1. Build the web app
2. Sync the built files into the native project
3. Open the native IDE
4. Build and run from Android Studio or Xcode

Recommended sync command:

```bash
npm run cap:sync
```

If you only want to copy updated web assets:

```bash
npm run cap:copy
```

## Android Build Instructions

If the Android folder already exists:

```bash
npm run cap:sync
npm run cap:open:android
```

Then in Android Studio:

1. Let Gradle sync
2. Select a device or emulator
3. Run the app

If you ever need to create the Android platform again:

```bash
npx cap add android
```

## iPhone Build Instructions

If the iOS folder already exists:

```bash
npm run cap:sync
npm run cap:open:ios
```

Then in Xcode:

1. Select a simulator or physical device
2. Set signing/team if needed
3. Build and run

If you ever need to create the iOS platform again:

```bash
npx cap add ios
```

## Full Build Order

If you want the shortest "build everything" sequence, use this order:

### Web production build

```bash
npm install
npm run lint
npm run build
```

### Android

```bash
npm run cap:sync
npm run cap:open:android
```

### iPhone

```bash
npm run cap:sync
npm run cap:open:ios
```

## Deploy To Vercel

This repo is configured for Vercel with:

- `vite` framework
- `npm run build` as the build command
- `dist` as the output directory

### Option 1: Connect The Repo In Vercel

1. Import the Git repository into Vercel
2. Keep the detected Vite settings
3. Deploy

### Option 2: Deploy From The CLI

```bash
vercel deploy
```

For production:

```bash
vercel --prod
```

## GitHub Actions Pipeline

This repo includes:

```bash
.github/workflows/ci.yml
```

It does:

- `npm ci`
- `npm run lint`
- `npm run build`
- Android debug APK build
- Vercel preview deploys for pull requests
- Vercel production deploys for pushes to `main`

### What Runs On Pull Requests

- lint
- web build
- debug APK artifact
- Vercel preview deploy comment when Vercel secrets are configured

### What Runs On Push To `main`

- lint
- web build
- debug APK artifact
- Vercel production deployment when Vercel secrets are configured

## Release Workflow

The repo also includes:

```bash
.github/workflows/release-mobile.yml
```

This workflow runs when you create a tag like `v1.0.0` and is used for:

- linting the app
- building the web app
- deploying the release to Vercel production
- building a release APK artifact
- optional Google Play upload

It can run:

- manually from GitHub Actions
- automatically when you push a tag like `v1.0.0`

## GitHub Secrets You Need

### Vercel

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

`VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` are already present in:

```bash
android/signing-secrets.local.txt
```

## What The Release Workflow Produces

Android:

- release APK artifact
- APK attached to the GitHub Release assets for tagged releases

Web:

- Vercel production deployment

## Useful Scripts

```bash
npm run dev
npm run lint
npm run build
npm run preview
npm run cap:copy
npm run cap:sync
npm run cap:open:android
npm run cap:open:ios
```

## Troubleshooting

### Web build works but the phone app is outdated

Run:

```bash
npm run cap:sync
```

### Android or iOS native project is missing

Recreate it:

```bash
npx cap add android
npx cap add ios
```

### Vercel does not deploy

Make sure:

- `VERCEL_TOKEN` exists in GitHub secrets
- `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` match your Vercel project
- the repo is connected in Vercel, or you deploy from the Vercel CLI

### Signed Android release build fails locally

Make sure the four `ORBIT_UPLOAD_*` variables are set in your shell before running `assembleRelease`.

### Build is large

The current Vite build may still show a large-chunk warning. That does not block deployment, but code-splitting is a good next optimization target.

## Privacy

Everything stays on the phone: prayer log, settings, places, backups (which you save yourself).
- **Time zone** for a location is worked out offline from a bundled map.
- **City search** matches a built-in list of major cities offline. Anything else is looked up on
  OpenStreetMap Nominatim only when you press Search (never while typing), once per query.
- **Place names** for "Use my location" come from OpenStreetMap Nominatim (the coordinates are sent
  to look up the town's name); city search uses the same service. Prayer times do not depend on it.
- **Send feedback** (Settings → About) builds a report you choose to share; it never includes your
  location.

## Roadmap

Plans and how each item was approached: [1.2](docs/PLAN-1.2.md), [1.3 UX](docs/PLAN-1.3-UX.md),
[1.4 robustness](docs/PLAN-1.4.md).
