# Orbit 1.4: robustness and polish plan

These items come from the code review after 1.3. Some can't be done from here and are skipped:
- **#10 Arabic proofreading:** needs a native speaker.
- **#20 iPhone widgets and Live Activities:** need a Mac with Xcode.
- **#12 Adhān audio:** needs licensed recordings, which can't be downloaded here. The alert channels
  can take them later.
- **#15 Per-prayer vibration patterns:** the notifications plugin only offers vibration on or off per
  channel.

## Must fix
1. **Error boundary.** Each tab renders inside a boundary. A crash shows "Something went wrong" with
   Reload and Send feedback, logs the error, and leaves the tab bar working.
2. **Nominatim policy.** City search runs on submit, with Enter or the Search button, instead of on
   every keystroke. Results are cached for the session. Common cities are matched from a small
   offline list first, with no request. Reverse lookups are cached by rounded coordinates.
3. **Today re-renders every second.**
   - Today ticks once a minute and at each prayer time.
   - Only the countdown pill and the page title tick every second.
   - The expensive parts (moon, insights, banners) use `useMemo` keyed by the day.
4. **One 1-second clock.** The page title updates only on the web (it isn't visible in the apps) and
   shares the countdown's timer.
5. **Commit** at the end, after all checks.

## Should fix
6. **Swallowed errors.** The silent `catch {}` blocks in storage, settings, native bridges and the
   sync log through `logError` where a failure matters.
7. **Render tests.** A render test in the logic suite uses `react-dom/server` (no browser) to render
   App's main views with default settings, in English and Arabic, so any render-time crash fails CI.
8. **Lighter startup.** Settings, Qibla, Calendar and Worship load on first visit.
9. **Alert coverage.** Settings → Alerts shows "Alerts scheduled until …" from the last sync (app
   window plus the background plan), and says if the last sync failed.

## Nice to have
11. **Widget tap goes to Today.** Tapping the Android widget opens Today. A new small Android widget
    shows the Hijri date.
13. **Live countdown (Android).** An optional ongoing notification shows the next prayer with a native
    countdown chronometer. It updates on each sync and can be dismissed.
14. **Quiet hours.** No prayer alerts during a chosen window (for example 23:00–05:00, excluding Fajr if
    you choose). Set in Settings → Alerts.
16. **What's new and replaying tips.**
    - After an update, a one-time card lists the new features.
    - Settings → Appearance gets "Show tips again".
17. **Elevation.** An optional height above sea level shifts sunrise earlier and Maghrib later by the
    horizon dip, about 4 × 0.0347 × √h ÷ cos(latitude) minutes. It's applied through the existing
    offsets path.
18. **Accessibility.**
    - Dialogs (the prayer sheet, onboarding) move focus into themselves and restore it on close.
    - The sheet is labelled.
    - Escape and the Android back button close it.
    - Every icon-only button has a label (checked by a test).
19. **Installable website (PWA).** A web manifest and offline caching via `vite-plugin-pwa`, only on the
    web build (the native apps don't need it).

## Order
1 → 2 → 3/4 → 6 → 9 → 14 → 16 → 18 → 17 → 13 → 11 → 8 → 19 → 7. Then the Arabic strings, full checks,
APK, browser checks, and the commit.

## Status (done)

Everything that could be done here is done. Typecheck, lint and the build pass; 146 logic tests and
10 render checks pass (five screens in English and Arabic); the APK builds.

- **1:** each tab renders inside an error boundary. A crash shows "Something went wrong" with Try
  again and Reload, and is logged.
- **2:** typing "Rott" lists Rotterdam from the offline list with no network request. Online search
  runs only on Enter or "Search online", and results are cached. Place names are cached per ~1 km.
- **3/4:** Today re-renders every 15 s instead of every second. Only the live countdowns tick each
  second, and the page title updates only on the web.
- **6:** settings, stored state and tracker reads and writes, plus alert, widget and auto-silent
  sync failures, now go to the error log.
- **7:** `tests/render.test.ts` compiles components with TypeScript through the test loader.
- **8:** every tab except Today was already lazy; onboarding now is too.
- **9:** "Alerts are scheduled until …" (or "the last update failed") on the Alerts page.
- **11:** widgets already opened Today on tap. A new Hijri-date widget refreshes at midnight.
- **13:** an ongoing countdown notification (Android). Android's own chronometer keeps it live, and
  it removes itself at the prayer time.
- **14:** quiet hours, with an option to still alert for Fajr.
- **16:** "New in Orbit 1.3.0" for updating users, and "Show tips again".
- **17:** elevation (0–3,000 m), for example 100 m in Amsterdam gives about 2 minutes.
- **18:** focus moves into the prayer sheet and returns on close. Onboarding focuses each step's
  heading and is a labelled dialog.
- **19:** PWA manifest and offline cache (70 files), registered on the web only.

Version bumped to 1.3.0 (versionCode 4).

Needs a phone: the countdown notification, the Hijri widget, quiet hours with real alerts, focus
with TalkBack, and installing the website from a phone browser.
