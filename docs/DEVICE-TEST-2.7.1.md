# Testing 2.11.0 on a real phone (written for 2.7.1; 2.11.0 contains it)

None of this has been tried on a phone yet. The code was tested with automatic tests, and the Android app builds, but
a computer can't show whether a phone really rings. Write the result after each test.

**Which app to install.** Test 1 needs a *signed* 2.11.0, because only that installs over 2.7.0 without removing it. The
debug app has another signature: installing it means removing Orbit first, with its records. Save a backup before you
start, and keep the file outside the phone.

**How to use this page.** Do the tests marked **Must** before publishing. The others can follow. If something fails,
write down the phone, the Android or iOS version, the time and what you saw, and take a screenshot.

| Must before publishing | About how long you are busy |
|---|---|
| 1 Update, 2 Alert with the screen off, 3 Weeks without opening, 4 Restart, 5 Backup | One hour, plus waiting for alerts |

## Android

### 1. Updating from 2.7.0 (Must)

1. With 2.7.0 on the phone, note today's marked prayers, the qaḍāʾ count and the chosen sound. Save a backup.
2. Install the signed 2.11.0 over it, without removing 2.7.0.
3. Open Orbit.

- **Expected:** everything you noted is still there. "New in Orbit 2.11.0" shows once. Android doesn't ask for location "all the time".
- **Failed if:** Android says the app can't be installed (wrong signature), records are missing, or onboarding starts.

### 2. An alert with the screen off (Must)

1. Settings → Alerts: switch on alerts for the next prayer. Choose one of the sounds of Orbit.
2. Allow notifications, and "Alarms & reminders" if Orbit asks.
3. Close Orbit, turn the screen off and leave the phone alone until the prayer time.

- **Expected:** one alert within a minute of the time, with the chosen sound, a white crescent as its icon, and the buttons
  "Prayed ✓" and "Remind in 10 min".
- **Failed if:** it is more than two minutes late, silent, comes twice, or has a square or an "i" as its icon.
4. Tap "Prayed ✓" without opening Orbit, then open it. **Expected:** the prayer is marked.
5. At the next prayer tap "Remind in 10 min". **Expected:** one alert ten minutes later.

**Also:** switch Orbit's notifications off in the phone's settings and open Settings → Alerts. **Expected:** "Your alerts can't
reach you", and not a date until which alerts are scheduled. Allow them again. **Expected:** the date is back.

### 3. Weeks without opening Orbit (Must)

This was the most serious fault of 2.7.0: after 21 days alerts could come hours off.

1. Open Orbit, then Settings → Alerts → Checks. Note "Alerts are scheduled until …". **Expected:** several weeks from
   now; up to two months with few alerts on, less with everything on.
2. Close Orbit. In the phone's settings turn off automatic date and time, and set the date 25 days ahead, five
   minutes before a prayer time of that day (look it up in Orbit's Calendar first).
3. Don't open Orbit. Wait.

- **Expected:** one alert at that day's prayer time, with your sound and both buttons.
- **Failed if:** nothing comes, it comes a whole number of hours early or late, or without sound.
4. Set the date back to automatic and open Orbit. **Expected:** the date after "scheduled until" is right again and no alerts are doubled
   at the next prayer.

### 4. After a restart (Must)

1. With alerts on, restart the phone about ten minutes before a prayer. Unlock it once. Don't open Orbit.
   **Expected:** the alert comes on time.
2. Turn the phone off before a prayer and on again after it.
   **Expected:** no pile of old alerts. The next prayer rings normally.

### 5. Backup, now that Google keeps no copy (Must)

1. Settings → Backup & about → Save backup. Save to Drive or Files. Answer "Yes, saved".
2. Open the file's place and check that the file is there and isn't empty.
3. On a second phone (or after removing Orbit, if you dare): install, and on the first screen choose "Used Orbit before? Restore a backup".

- **Expected:** prayers, qaḍāʾ, fasts and settings are as before. Settings shows the note about Google.
- **Failed if:** the share screen doesn't open, the file is empty, or something is missing.
4. Moving to a new phone with Android's own cable or Wi-Fi copy: see whether the records come along. **Either result is
   useful**; Android decides this and Orbit can't promise it.

### 6. Compass

1. Open Qibla outside, away from metal. **Expected:** no warning, or one that goes after a figure-eight.
2. Hold a magnet or a magnetic case against the phone. **Expected:** within a few seconds "Metal or a magnet nearby disturbs the compass".
3. Take it away. **Expected:** the warning goes.
4. Compare the line with the direction in Google Maps or a known mosque. **Failed if** it is more than about 15° off without a warning.
5. In Settings choose a faraway city, such as Istanbul, and open Qibla. **Expected:** it says the direction is for Istanbul. "Use my location"
   corrects it, and "Undo" brings Istanbul back.

### 7. The silence during prayer

1. Settings → Alerts: turn on silence during prayer and give the permission Android asks for.
2. **Expected:** the phone goes silent at the time shown and *comes back to how it was* afterwards, also after a restart.
3. **Failed if** the phone stays silent.

### 8. Widgets

1. Add each of the four widgets. **Expected:** the right next prayer and Hijri date, in the language of the app.
2. After test 3, look before you open Orbit. **Expected:** the widgets still show times.
3. Set the phone to Arabic, clear nothing, and open the list of widgets. **Expected:** their names are in Arabic.
4. Look at the Hijri widget a few minutes after Maghrib, without opening Orbit. **Expected:** the next Hijri date, with today's weekday under
   it. After midnight only the weekday changes.

### 9. Battery saving

Turn on battery saving, and on Samsung, Xiaomi, Oppo or Huawei look whether Orbit is among the "sleeping" or restricted apps. Leave
the phone alone overnight. **Expected:** Fajr rings on time. **If it doesn't,** set Orbit's battery use to "Unrestricted" and repeat; write down
both results, they decide what the alerts page must explain.

### 10. The alerts page (new in 2.9.0)

1. Settings → Alerts → Try an alert. Lock the phone. **Expected:** after ten seconds one alert, with your sound. Tap it: Orbit asks
   whether it reached you.
2. Answer "Yes, I heard it", then "Try one in an hour". Leave the phone alone. **Expected:** it comes at the time shown.
3. Turn the volume of notifications off and try again; answer "I saw it, but no sound". **Expected:** the first row says the volume is off
   now. Open each row. **Failed if** a button opens nothing or the wrong screen: write down which one and the phone.
4. Do the same with "Nothing came".
5. In Android set Orbit's battery use to "Restricted" and come back. **Expected:** "Your phone may stop the alerts". Set it back:
   the message goes by itself.
6. In Android switch off the sound that you use, under Orbit's notifications. **Expected:** "Some alerts are switched off in Android".
7. Sound → Your own sound → Choose in Android. Choose an adhān file. **Expected:** its name in Orbit, and play and stop work.
   Try an alert. **Expected:** the whole adhān, or as much as your phone plays of it. Do the same for Fajr.
8. After an update of Orbit: the own sound is still chosen.

### 11. Reading the adhkār (new in 2.10.0)

1. Worship → Morning and evening. Say all of them with one thumb. **Expected:** nothing important is under the camera or the
   phone's own bar at the bottom, and the clock and battery at the top can be read, in light and dark.
2. Count the hundred quickly. **Expected:** every tap counts once and vibrates, and the last vibration feels different.
   **Failed if** the screen zooms, text gets selected, or taps are lost.
3. Stop halfway through one, close Orbit completely and open it again. **Expected:** the same dhikr and the same count.
4. Use the phone's back gesture with the list open, then again. **Expected:** first the list closes, then you are in Worship.
5. Stop in the morning and open it after Asr. **Expected:** the evening's adhkār, from the start.

### 12. The new Worship (new in 2.11.0)

1. Mark a prayer in its time, then open Worship. **Expected:** "After …" with Begin. Say a few steps, go back. **Expected:** Continue, at
   the right step. After the last step it is gone.
2. Worship → Tasbīḥ. Count with the volume keys, go back, open "After the prayer". **Expected:** each has its own count, and on the
   first screen of Worship the volume keys change the volume again.
3. Search for a duʿāʾ. **Expected:** the keyboard doesn't cover the first results. The back gesture clears the search first.
4. Open a duʿāʾ page, leave Orbit for an hour, choose another tab and then Worship. **Expected:** what fits now.

## iPhone (needs a Mac with Xcode)

First run `npm ci` and `npm run cap:sync` **on the Mac**, then build in Xcode.

1. **Sounds.** Choose each sound in turn, lock the iPhone and wait for an alert. **Expected:** that sound; "Phone default" gives the
   iPhone's own sound. **Failed if** two choices sound the same or it is silent (check the mute switch).
2. **Last alert.** Leave Orbit closed. **Expected:** alerts for the coming days, and before they run out a message
   "Keep your prayer alerts going". Note how many days that was with your settings.
3. **After that message, open Orbit.** **Expected:** "Alerts are scheduled until …" moves forward.
4. **Background task.** In Xcode, simulate the background task, or leave the iPhone for a week. **Expected:** no double alerts and none
   at a wrong hour. iOS decides whether it runs, so "nothing extra" is not a fault.
5. **Compass.** As test 6. The magnet message is only for Android; the iPhone shows the figure-eight and its own error in degrees.

## Both

1. **Regional times.** For Malaysia, Morocco, Tunisia or Algeria: pick a city there, accept the suggested method and compare one day with the
   official times. **Expected:** at most 2 minutes apart (Kelantan's Isha up to 5).
2. **Changing your mind.** Accept the suggested method, then tap Undo. **Expected:** the old times are back.
3. **Ramadan with Umm al-Qura.** Set the phone's date to a day in Ramadan. **Expected:** Isha is 2 hours after Maghrib; the day after Ramadan 1½ hours.
4. **Texts.** Worship → Morning and evening. **Expected:** book, number and, outside al-Bukhārī and Muslim, who graded it.
