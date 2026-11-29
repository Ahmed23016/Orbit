# Orbit 1.3: UI/UX plan

These 16 items came from a review of every screen at phone size (375 × 812). They're grouped by
where they live. For each item: what changes, the files involved, and how it's checked.

## Structure
1. **Settings as grouped pages, with search.** The single 3,425 px page becomes a home screen. It has
   a search field and grouped rows:
   - **Location & places:** location, saved places, travel.
   - **Prayer times:** method, madhab, angles, offsets, Hijri date.
   - **Alerts & tracker:** reminders, tracker, silence during prayer.
   - **Ramadan & Jumuʿah.**
   - **Mosque:** jamāʿah times, imported timetable.
   - **Appearance & language:** theme, text size, language, Today cards, English meanings.
   - **Backup & about:** backup, feedback, reset.

   Each row opens its own page, and the back button or Back returns home. Search matches setting
   names in both languages and jumps to the right page. (`SettingsView.tsx`)
8. **Clearer tab name.** "Practice" becomes "Worship" (العبادات). (`TabBar.tsx`, `PracticeView.tsx`)

## Today
2. **Honest hero labels between prayers.** After sunrise it says "Ḍuḥā time · until …" instead of
   "Sunrise since …". (`SkyHero.tsx`)
3. **A calmer tracker.** The permanent hint becomes a one-time tip. Sunnah prayers stay in their
   collapsible row, which now sits with the week footer. (`PrayerTracker.tsx`)
4. **Discoverable gestures.**
   - Prayer rows show a faint "›".
   - One-time tips appear: "Tap a prayer for its rakʿahs and virtue", and "Hold to switch saved
     places" once a place is saved.

   Seen tips are stored in `orbit:tips`. (`Tip.tsx`, `TodayView.tsx`)
5. **Customise Today.** Show or hide the daily ḥadīth card, day insights and the tracker, under
   Appearance → Today screen. (`settings.todayCards`)
6. **Pull to refresh.** Dragging down at the top of Today updates the location when it came from GPS,
   and otherwise refreshes the times and alerts. (`TodayView.tsx`)
7. **Progress through the current window.** A thin bar under the hero's countdown shows how much of
   the current prayer time has passed. (`SkyHero.tsx`)

## Calendar and Qibla
9. **Readable events.** Larger dots coloured by kind (Eid, fasting day, sacred season), a small
   legend, and the next event's name under the month title. (`MonthView.tsx`)
10. **Today button.** It's hidden while you're already on today. (`MonthView.tsx`)
11. **Qibla compass.**
    - It starts by itself when no permission prompt is needed, or when it was granted before.
    - Alignment gives a stronger haptic and a green glow.
    - At low accuracy, a figure-eight calibration hint is animated. (`QiblaView.tsx`)

## Polish and accessibility
12. **Contrast.** The `--o-faint` and `--o-muted` tokens are raised to at least 4.5:1 (body) and 3:1
    (large or incidental text) on their panels, in both themes. It's checked by computing the ratios.
    (`index.css`)
13. **Not colour alone.**
    - Heatmap cells also grow with the number of prayers.
    - Quality badges already use icons (clock, people).
    - The calendar legend pairs each colour with a word.
14. **Motion.**
    - Tabs slide in the direction you move.
    - A tick pops when you mark a prayer.
    - The countdown digits fade when they change.

    All of it is off under "reduce motion". (`App.css`, `App.tsx`, `PrayerTracker.tsx`)
15. **English meanings in Arabic mode.** A setting to hide the English lines under āyāt, ḥadīth,
    duʿāʾs and the Names. (`settings.showMeanings`, `Knowledge.tsx`)
16. **Empty states.** Stats, Places you've prayed and Saved places each get an icon, one sentence and
    one action, instead of plain text. (`primitives.tsx` `EmptyState`)

## Order
1 → 8 → 12 → 2 → 7 → 3 → 4 → 5 → 6 → 14 → 13 → 9 → 10 → 11 → 15 → 16. Then the Arabic strings,
typecheck, lint, tests, build, the APK, and a browser check of every screen in both languages.

## Status (done)

All 16 items are implemented. Typecheck, lint and the build pass, 137 logic tests pass and the
Android APK builds. Checked in the browser at phone size in English and Arabic:
- Settings fits on one screen (it was 3,425 px). Search finds "Text size", and Back returns home.
- The hero shows "Ḍuḥā time" / "Zenith · no prayer until …" instead of "Sunrise since …", with a
  progress bar for the current window.
- Calendar: the legend, "Next: Ramadan begins · in 71 days", and no Today button while on today.
- The one-time tips, the row chevrons and the tab slide all work.

Contrast after the change: `--o-faint` is 4.6:1 on white (was 2.7:1) and 4.8:1 on the dark panels
(was 3.3:1).

Small deviations:
- **#6** Pull to refresh re-locates only when the place came from GPS. Otherwise it re-syncs alerts
  and says so.
- **#11** iOS still needs one tap per launch where Safari requires a gesture. The app now tries to
  start silently when motion access was granted before.

Still to check on a phone: pull to refresh, the long-press switch, haptics, and the compass glow and
calibration hint.
