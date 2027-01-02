# Development

How to build Orbit and how the code is arranged. The rules for a change are in [CONTRIBUTING.md](../CONTRIBUTING.md).

Requirements: Node.js 22.6 or later. For Android builds: Android Studio with the Android SDK and
JDK 21 (`JAVA_HOME` set). For iOS builds: macOS with Xcode.

```bash
npm ci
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

## Project layout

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
docs/                   guide, sources, plans and the wallpaper preview page (older ones in docs/archive/)
```

## Conventions

- All interface text goes through `t()` or `tn()` (for counts). Arabic is in `src/lib/i18n-ar.ts`;
  content such as adhkār and the prayer guide is in `src/lib/i18n-ar-content.ts`. Tests fail if a
  string has no Arabic translation or if an Arabic screen shows English text.
- Colours come from the `--o-*` CSS variables. Palettes are defined in `src/lib/orbit/palettes.ts`; a
  test checks every text colour for WCAG AA contrast.
- Where someone is, and where Back leads, is decided in `src/lib/orbit/places.ts` (pure, tested). Open a page with
  `open()` from `usePlaces`, never with a state of its own. What a page should still show when someone returns
  (a fold, a search, a week) uses `useKept` in place of `useState`; it is forgotten when the app closes.
- Every stored key must be included in the backup or listed as deliberately excluded; a test checks this.
- The live wallpaper is drawn by `src/lib/orbit/wallpaperArt.ts` (for the in-app preview) and by
  `SkyWallpaperService.java` (on Android). The two should be kept in sync. `docs/wallpaper-preview.html`
  shows it at different times of day when opened through the dev server.

## Android

Debug APK:

```bash
npm run cap:sync
cd android
./gradlew assembleDebug        # Windows: .\gradlew.bat assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

Signed release: set `ORBIT_UPLOAD_STORE_FILE`, `ORBIT_UPLOAD_STORE_PASSWORD`, `ORBIT_UPLOAD_KEY_ALIAS`
and `ORBIT_UPLOAD_KEY_PASSWORD`, then run `./gradlew assembleRelease bundleRelease`. Never commit a
key or these values. An app you sign yourself, also a debug one, doesn't install over the published Orbit.

## iOS

Not published, and never tested on an iPhone.

Run `npm run cap:sync` and `npm run cap:open:ios`, set the signing team in Xcode and enable Background
Modes (fetch and processing, already declared in `Info.plist`). iOS allows 64 pending notifications,
so the app schedules the nearest ones and a background task adds more when iOS runs it, which isn't
certain; the last alert therefore asks to open Orbit. After `cap sync` on Windows the paths in
`ios/App/CapApp-SPM/Package.swift` have backslashes; run it on the Mac before building.

## Versioning

Before a release, update the version in `package.json`, in `android/app/build.gradle` (`versionName`,
and `versionCode` increased by one) and in Xcode (`MARKETING_VERSION`, `CURRENT_PROJECT_VERSION`), and add it to
[CHANGELOG.md](../CHANGELOG.md). The full list is in [AGENTS.md](../AGENTS.md).

## CI and deployment

- `.github/workflows/ci.yml` runs on pushes and pull requests: lint, web build, a debug APK and a
  Vercel deployment (preview for pull requests, production for `main`).
- `.github/workflows/release-mobile.yml` runs for tags such as `v2.1.0`: it builds a signed APK and app bundle,
  attaches them to the GitHub release and deploys to Vercel. The release text isn't written by it: paste the version's part of the
  changelog.
- Vercel needs the secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`.

## Troubleshooting

- The phone app shows old code: run `npm run cap:sync` again.
- A native project is missing: `npx cap add android` or `npx cap add ios`.
- Alerts arrive late, silent or not at all: Settings → Alerts says what Orbit can see and lets you try one.
  On Android, allow "Alarms & reminders" for Orbit.
- A signed release fails: check that the four `ORBIT_UPLOAD_*` variables are set.
