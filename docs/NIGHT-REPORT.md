# Night report: Personalised Today (M2, issues 30 to 33)

Built on the local branch `personalised-today-m2`, from `main` at `28eaa0d8e5d6226212f00f15728d64002c2119b4`.
Committed on that local branch on 2 January 2027; nothing is pushed or changed on GitHub. The tests about Simple mode,
this review and the changelog entry were committed there later that day. Screenshots and raw results are in `Orbit-M2-evidence`, beside the repository.

Four kinds of checking are kept apart below: **unit** (`npm test`), **browser** (headless Chrome, production build),
**emulator** and **phone** (a real one). The phone checks were done and reported by
the owner, not by the builder. The emulator check failed to run (section 9).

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
| 33, integration | The checks below; the phone list passed, as reported by the owner |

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
| Logic tests | 852 passed, 0 failed (`main`: 789) |
| Screen tests | 605 passed, 0 failed (`main`: 561) |
| The same in New York time | 852 and 605 passed; `main` also passes. The two failures issue 15 mentions did not appear |
| Browser, the whole journey | all pass, `results/journey.txt` |
| Browser, old and damaged settings, Auto | 6 of 6, `results/old-settings-and-auto.txt` |
| Browser, 6 sizes × 2 languages × 2 text sizes × 3 layouts | 564 of 576 pass. The 12 others are one thing that is the same on `main`: see "Still open" |
| Browser, Simple mode on and off | 12 of 12, `results/simple-and-full.txt` |
| Browser, new install; idle work and start | pass: no work while idle, on Today or in the editors; start not slower than `main` (3 tries). `results/speed-and-new-install.txt` |
| Android debug build and native unit tests | pass, 6 tests |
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
- 14 to 17: the combinations, and Auto with the phone in the dark. 18 and 19: as 01 and 02, on a wide screen.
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

### On a real phone: reported by the owner

On 2 January 2027 the owner reported that **all 11 checks below passed on their own device**. The builder didn't see this.

**The build:** the owner reported having built M2 themselves. Not reported yet: the phone's model, its Android version, how the app was built, and
what it was installed over. The last one matters for step 1: Android refuses a debug build over the released 2.11, which is signed with another key.
So the update from the released app is best checked once more with the signed app, before it is announced (see "Publishing", step 6).

A debug build of the final code is in `android/app/build/outputs/apk/debug/app-debug.apk`, SHA-256
`7b52d93d18176f7c41934666f97e70241d1699888e9486549764de8b663f5d62`. It isn't known to be the one that was tested.

Issue 33 also names these for a phone, and the list didn't ask for them: a new install, switching Simple mode and the layout, and going back to
the defaults. They pass in the browser. A tablet wasn't tried.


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

Still open, not built: M1 (the two layouts and the appearance editor) is missing under "Unreleased" in the changelog. And in landscape (844 wide) and at 1024 wide with the largest text, the sample in Horizon can be pushed sideways by
14 to 75 px. Measured the same on `main`, so it is from M1.

Decided by the owner on 2 January 2027: the four combinations are approved, and in Simple mode "Use defaults" keeps showing only the week's
summary. No choices are left open. Product HQ supports this default.

The defaults are only used by "Use defaults" followed by Apply. Turning Simple mode on or off changes that one setting: what is hidden, the order,
Suggestions and the layout stay as they were chosen. The two other places that set these cards are the welcome screens, which someone already
using Orbit doesn't see again, and "Reset settings", which asks for a second tap and sets everything back.

Formal acceptance waited for the phone list in section 9. The owner has now reported it as passed.

## 11. Branch

`personalised-today-m2`, from `28eaa0d8e5d6226212f00f15728d64002c2119b4`. Committed there on 2 January 2027, not pushed or merged.

## 12. Recommendation

**Accepted by the owner on 2 January 2027**, with the limits in sections 9 and 10 known. The look of the combinations is approved and the
phone list is reported as passed, on a build of M2 the owner made. Issues 22, 25 and 29 stay open and separate.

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
| Defaults only after an explicit reset | browser "defaults wait for Apply"; no other use in the code | pass |
| Simple and full mode keep every choice, also after a restart | unit "Simple mode on and off, …" (16); browser `simple-and-full.txt` | pass |
| Combinations set two things, tick goes when tuned | browser "combination: …"; unit "Combinations: …" | pass |
| Combinations look good | `combinations/`, 14 to 16 | approved by the owner, 2 January 2027, from the pictures |
| Old, damaged and new settings | browser, `old-settings-and-auto.txt`; unit | pass |
| Backup there and back | unit "backup: …" | pass; not by hand |
| English and Arabic, right to left | unit (no English in Arabic screens); browser sizes; 10, 11 | pass; not read by an Arabic speaker |
| Light, dark, Auto | browser; 11, 17, `combinations/` | pass |
| Less motion | every browser check ran with it on | pass |
| A real Android phone | list in section 9 | passed, reported by the owner, on their own build of M2 |

## Final review against the issues, 2 January 2027

| Issue | Criteria met | What is less than the issue asks |
| --- | --- | --- |
| 30 | 7 of 7 | Nothing |
| 31 | 7 of 7 | The spoken result after a move: seen in the page, and with TalkBack only through the owner's report |
| 32 | 6 of 6, look approved | Ocean with Sea, one of the examples, was left out on purpose |
| 33 | 7 of 8, and the phone check for the most part | Passed as reported by the owner. Still missing: phone model, Android version, and three points that were not on the list (section 9) |

Issue 33 also asks for real saving with a change made elsewhere at the same moment, and an interrupted save. Leaving halfway and a failed save were
done in the browser; the other two in unit tests only. The issues stay open until the owner closes them.

## Publishing, only after the owner's approval

1. Done: the Simple mode tests, this report and the changelog entry are committed on the local branch.
2. Push `personalised-today-m2` and open a pull request. The checks run, and there is a preview of the website.
3. Merge to `main`. **This puts the website live at once**, also without a new version.
4. For Android, a version of its own: 2.12.0 is proposed (`versionCode` 22). Change the numbers listed in `AGENTS.md` and the "What's new" lines
   with their Arabic, and turn "Unreleased" in the changelog into that version.
5. Tag `v2.12.0`. This builds the signed app, attaches it to the GitHub release and puts the website live again. Google Play isn't
   set up in the repository, so nothing goes there. Paste the changelog text into the release.
6. Install the signed app over 2.11 on a phone before telling people about it. Then close issues 30 to 33.

Version 2.12.0 would also carry what was merged after 2.11.0: the two layouts and the appearance editor (M1), the natural light and the prayer insights.
The open phone checks of those, issues 22, 25 and 29, belong before step 5. To go back: revert the merge on `main`. Older versions ignore the
two new settings.
