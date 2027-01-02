# Night report: Personalised Today (M2, issues 30 to 33)

Built on the local branch `personalised-today-m2`, from `main` at `28eaa0d8e5d6226212f00f15728d64002c2119b4`.
Committed on that local branch on 2 January 2027; nothing is pushed or changed on GitHub. Screenshots and raw results are in `Orbit-M2-evidence`, beside the repository.

Four kinds of checking are kept apart below: **unit** (`npm test`), **browser** (headless Chrome, production build),
**emulator** and **phone** (a real one). Nothing was tried on a phone, and the emulator check failed to run (section 9).

## 1. What changed for users

- Settings → Appearance & language → Today screen has one new row, **Information on Today**. There you choose whether the prayer
  week summary, the daily āyah or ḥadīth and the day insights show, and in which order.
- A sample of Today, with example times and records, follows each choice. Nothing changes until Apply; Undo puts it back.
- The switches for the daily āyah and the day insights moved there from the settings page. Nothing is offered twice.
- Hiding the week's summary leaves the tracker alone: marking works, and "Your prayers" stays on Today and opens the history.
- Theme, colours and horizon starts with four **combinations**: Sand with Clear sky, Sage with Plain, Clay with Dunes, Dusk with Mountains.
- Someone who chooses nothing sees the same Today as before.

## 2. How it is built

- `src/lib/orbit/information.ts`: what is optional, its order, moving up and down, the defaults. Pure and tested.
- `TodayInformation.tsx` draws the three on Today, both in the usual places and in an order of one's own.
- `LookEditor.tsx` holds what M1's appearance editor already did (sample, draft, save, retry, close). Both editors now use it.
- `InformationEditor.tsx` and `CombinationPicker.tsx` are the new parts on screen. `TodayDrawing.tsx` is the drawing that was inside the layout picker.
- Saved inside the existing settings: `todayCards.week` and `todayCards.order`. No new storage key, dependency or permission.

## 3. Per issue

| Issue | Done |
| --- | --- |
| 30, visibility | Three switches in one editor; old switches moved; search finds them; the way to Your prayers always stays while the tracker is on |
| 31, order and sample | Up and down buttons, spoken result, focus stays; hidden ones keep their place; the sample follows layout, Simple mode and tracker |
| 32, combinations | Four, drawn by the app's own sky, setting only colours and horizon. The owner approved the look on 2 January 2027, from the pictures |
| 33, integration | The checks below. The part on a real phone is open |

## 4. Decisions and why

- **No order saved means Orbit's own composition**, which differs per layout and width. Moving everything back to the usual order also returns to it.
- **An own order puts the three together**, below the notices (Ramadan, Friday, travel), so those can't be pushed down.
- **"Your prayers" is not optional** while the tracker is on. Otherwise hiding a summary would hide someone's history.
- **Undo counts each of the three, and the order, separately.** Something changed since is left alone.
- **Defaults follow the welcome screens**: all three on in the full app; in Simple mode only the week's summary.
- **Combinations are not saved as such.** Change a colour afterwards and none is ticked. They are named after their colours and horizon.
- Ocean with Sea was left out: by day it looked too much like Sand, at night too much like Dusk. Both can still be chosen separately.

## 5. Tests

| Check | Result |
| --- | --- |
| `npm run lint`, types, `npm run build` | pass |
| Logic tests | 836 passed, 0 failed (`main`: 789) |
| Screen tests | 605 passed, 0 failed (`main`: 561) |
| The same in New York time | 836 and 605 passed; `main` also passes. The two failures issue 15 mentions did not appear |
| Browser, the whole journey | all pass, `results/journey.txt` |
| Browser, old and damaged settings, Auto | 6 of 6, `results/old-settings-and-auto.txt` |
| Browser, 6 sizes × 2 languages × 2 text sizes × 3 layouts | 564 of 576 pass. The 12 others are one thing that is the same on `main`: see "Still open" |
| Android debug build and native unit tests | pass |
| Emulator | **not done**, see section 9 |

No existing test was changed or removed. In the browser, Apply was made to fail on purpose: the editor said so, kept the choice, stored nothing, and Try again worked.

## 6. Compared with main

Today was captured on `main` and on this branch, both as production builds, with nothing chosen: three layouts, four widths (335 with the largest
text, 390, 768, 1280) and four kinds of settings (all cards, settings from before the cards, cards off, tracker off). The page was the same in
**48 of 48**, drawings and inline styles left out of the comparison (`results/today-main-against-m2.txt`). Screenshots 01 and 02 show one pair.

## 7. Screenshots

In `Orbit-M2-evidence`:

- 01 and 02: Today on `main` and on this branch, nothing chosen. 03 and 04: an order of one's own, full app and Simple mode.
- 05 to 08: the settings row, the editor, a draft, a failed save.
- 09 to 13: the editor at 335 px with the largest text, in Arabic, in the dark, in landscape and on a wide screen.
- 14 to 17: the combinations, and Auto with the phone in the dark.
- `combinations/`: all four, by day and at night, in Horizon, Timetable and Simple mode, narrow and wide (48 pictures).

## 8. Saved data and backup

- A backup made and restored in the tests returns the order, the hidden summary, the look and all records. Undoing that restore brings back what was there.
- Backups from 2.11 and from before there were cards restore as they looked then.
- Damaged values fall back to what is usual; an order with unknown or double names is tidied, not thrown away.
- The tracker's saved records were the same before and after the journey, in the browser too.

## 9. Android

`npm run cap:sync`, the debug build and the native unit tests pass. The app itself was **not** seen running on Android.

I tried an emulator (Android 16). It needed twelve minutes to start, and then Android's own system stopped responding for lack of memory on this
computer, before Orbit had opened. So updating over `main`, the Back button, a restart and turning the screen are unchecked on Android.

### To do on a real phone

1. Install over 2.11 with your own data. Today must look the same and your records must be there.
2. Open Information on Today. Hide the week's summary, move the day insights to the top, Apply. Check Today, then open Your prayers from there.
3. Close Orbit from the recent apps and open it again. The choice must still be there.
4. Change something, then use the Back gesture. The editor must close and nothing may have changed.
5. Change something, then turn the phone on its side and back. The draft must stay.
6. With TalkBack: each switch and arrow must say what it is about; after a move it must say the new place, and the focus must stay on the arrow.
7. Set Android's own font size to the largest, and Orbit's too. Cancel and Apply must stay in view.
8. Do step 2 in Arabic: the up and down arrows must do what they show.
9. Make a backup, choose something else, restore it. Your order must return.
10. Try the four combinations by day and at night, in sunlight too. Check that the widgets and the live wallpaper take the colours.
11. Scroll both editors on the slowest phone you have. It must not stutter.

## 10. Limits, findings and choices for the owner

- The sample shows one column, also for a wide screen, and leaves out "Coming up", which wide screens have.
- At 335 px with the largest text only about one and a half rows fit under the sample; the rest scrolls.
- A failed Undo, a slow save and a change made elsewhere meanwhile were checked in unit tests only.
- iOS was not built. `npm run cap:sync` on Windows writes backslashes into `ios/App/CapApp-SPM/Package.swift`, and `npm ci` adds a line to
  `android/app/build.gradle`. Both come from the tools, not from M2; I put both files back.

Still open, not built: in landscape (844 wide) and at 1024 wide with the largest text, the sample in Horizon can be pushed sideways by
14 to 75 px. Measured the same on `main`, so it is from M1.

Decided by the owner on 2 January 2027: the four combinations are approved, and in Simple mode "Use defaults" keeps showing only the week's
summary. No choices are left open.

## 11. Branch

`personalised-today-m2`, from `28eaa0d8e5d6226212f00f15728d64002c2119b4`. Committed there on 2 January 2027, not pushed or merged.

## 12. Recommendation

Ready for review by the owner, who has approved the look of the combinations. Not ready to be accepted: the list for a real phone has not
been done. Issues 22, 25 and 29 stay open and separate.

## Requirement by requirement

| Requirement | Checked by | Result |
| --- | --- | --- |
| Show or hide each of the three, in one place | unit "Information, …"; browser journey; 05, 06 | pass |
| The way to Your prayers stays, phone and wide | unit "without the week the way to Your prayers stays"; browser at 5 sizes | pass |
| The tracker and its records untouched | unit "and marking stays"; browser "records: untouched" | pass |
| Nothing chosen looks as before | section 6; unit "not chosen is as it was" | pass |
| Order with buttons, ends, focus, spoken result | unit "order: …"; browser "move: …", "keyboard: …" | pass; not with a screen reader |
| Hidden ones keep their place | unit "a hidden one keeps its place and can still move" | pass |
| Notices stay above an own order | unit "an own order stands together, after … Friday's card" | pass |
| Simple mode and the saved layout untouched | browser "simple: same order, layout kept" | pass |
| Buttons of 44 px; nothing runs off | browser, sizes | pass, except the sideways sample that `main` has too |
| Sample can't be touched, sends nothing | browser "sample: inert", "network: nothing beyond the app" | pass |
| Cancel, close, Back apply nothing | browser "cancel", "close"; Back: Escape in the browser runs the same code (`escape.txt`) | pass in the browser; Android's Back not tried |
| Failed save, retry | browser "failed: …", "retry: saved"; 08 | pass |
| Undo, also when something changed since | browser "undo: leaves a setting changed since"; unit | pass |
| Defaults clear the order, wait for Apply | browser "defaults: …" | pass |
| Combinations set two things, tick goes when tuned | browser "combination: …"; unit "Combinations: …" | pass |
| Combinations look good | `combinations/`, 14 to 16 | approved by the owner, 2 January 2027, from the pictures |
| Old, damaged and new settings | browser, `old-settings-and-auto.txt`; unit | pass |
| Backup there and back | unit "backup: …" | pass; not by hand |
| English and Arabic, right to left | unit (no English in Arabic screens); browser sizes; 10, 11 | pass; not read by an Arabic speaker |
| Light, dark, Auto | browser; 11, 17, `combinations/` | pass |
| Less motion | every browser check ran with it on | pass |
| A real Android phone | list in section 9 | **not done** |
