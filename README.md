<div align="center">

<img src="public/icon-512.png" alt="Orbit's icon: a golden crescent with an orbit around it" width="104" height="104" />

# Orbit

**A calm prayer app: prayer times, Qibla and the Hijri calendar, in English and Arabic.**

[![Download for Android](https://img.shields.io/badge/Download_for_Android-8a5f10?style=for-the-badge&logo=android&logoColor=white)](https://github.com/Ahmed23016/Orbit/releases/latest/download/app-release.apk)
[![Open in the browser](https://img.shields.io/badge/Open_in_the_browser-1d2b4a?style=for-the-badge)](https://orbit-sigma-eight.vercel.app)

[![Latest release](https://img.shields.io/github/v/release/Ahmed23016/Orbit?style=flat-square&label=release&color=8a5f10)](https://github.com/Ahmed23016/Orbit/releases/latest)
![Android 7.0 or later](https://img.shields.io/badge/Android-7.0_or_later-1d2b4a?style=flat-square)

[Install](#install) · [What it does](#what-it-does) · [Privacy](#privacy) · [Good to know](#good-to-know) · [Help](#help-and-feedback) · [Development](#development)

<img src="docs/assets/hero.webp" alt="Three phones showing Orbit's Today screen: in Arabic in the afternoon, in English at sunset, and at night in dark colours. Each shows the next prayer, the sun's path and the day's five prayers." width="920" />

<br />

</div>

Orbit answers one question first: **which prayer is it now, and which comes next?** Around that it helps you keep up
with your prayers, find the Qibla, and read the adhkār.

It is free. There are no ads, no account and no analytics, and your records stay on your device.

## A look inside

<table>
  <tr>
    <td align="center" valign="top" width="33%"><a href="docs/assets/screen-qibla.webp"><img src="docs/assets/screen-qibla.webp" alt="Qibla screen: South-east, 125.6 degrees, 4,553 km to Makkah, with a compass" width="260" /></a><br /><b>Find the Qibla</b><br />By compass or sun</td>
    <td align="center" valign="top" width="33%"><a href="docs/assets/screen-adhkar.webp"><img src="docs/assets/screen-adhkar.webp" alt="Reading the evening adhkār: one dhikr in Arabic, Latin letters and English, with a large button to count it" width="260" /></a><br /><b>Read the adhkār</b><br />With their sources</td>
    <td align="center" valign="top" width="33%"><a href="docs/assets/screen-tracker.webp"><img src="docs/assets/screen-tracker.webp" alt="Your prayers: a week of dots for the five daily prayers, 30 of 35 marked" width="260" /></a><br /><b>Keep track</b><br />On your device</td>
  </tr>
  <tr>
    <td align="center" valign="top" width="33%"><a href="docs/assets/screen-calendar.webp"><img src="docs/assets/screen-calendar.webp" alt="Calendar: December with the Hijri date under every day and the length of daylight through the year" width="260" /></a><br /><b>See both calendars</b><br />Hijri and Gregorian</td>
    <td align="center" valign="top" width="33%"><a href="docs/assets/screen-ramadan.webp"><img src="docs/assets/screen-ramadan.webp" alt="Today in Ramadan: iftar in 1 hour 21 minutes, at Maghrib" width="260" /></a><br /><b>Follow Ramadan</b><br />Suhoor and iftar</td>
    <td align="center" valign="top" width="33%"><a href="docs/assets/screen-worship.webp"><img src="docs/assets/screen-worship.webp" alt="Worship: the evening adhkār to continue, a search field, and a list of everything else" width="260" /></a><br /><b>Open what fits now</b><br />Search the rest</td>
  </tr>
</table>

<details>
<summary>On a computer</summary>
<br />
<img src="docs/assets/screen-computer.webp" alt="Orbit in a wide browser window: the next prayer, the sun's path across the sky and the day's five prayers" width="900" />
</details>

<sub>Real screens of Orbit 2.11.0 with sample records, taken in a browser at phone size. The Android app is built from the same code. Tap a picture to enlarge it.</sub>

## Install

### Android

You need Android 7.0 or later, with an up-to-date *Android System WebView* (it updates through the Play Store).

1. On your phone, **[download `app-release.apk`](https://github.com/Ahmed23016/Orbit/releases/latest/download/app-release.apk)** (about 8 MB).
2. Open the file. Android asks once whether your browser may install apps; allow it.
3. Open Orbit. Choose your language, then a city or your location.

Orbit isn't in the Play Store, so Android may warn about an app from outside it, and **updates don't install by themselves**.
To update, download the newer version and install it over the old one. Your records stay.
Google is also adding [extra steps](https://android-developers.googleblog.com/2026/03/android-developer-verification.html) for apps from
developers it hasn't verified, so your phone may ask you to confirm more than once or to wait.

> [!IMPORTANT]
> **Coming from 2.6.0 or older?** Those versions were signed with a different key, so Android won't update them. Save a
> backup first (Settings → Backup & about) and keep that file outside the app. Then remove Orbit, install the new version and
> restore the backup on the first screen. Removing the app also removes its records.

### iPhone and computer

Open **[Orbit in your browser](https://orbit-sigma-eight.vercel.app)**. You can add it to your home screen, and after the first visit it also opens without
internet. A website can only alert you while it is open. There is no iPhone app to download; see [Good to know](#good-to-know).

## What it does

**Prayer times.** Calculated on your device, with 17 calculation methods, both opinions for Asr and your own corrections. You can
also import your mosque's timetable. Alerts are set per prayer, and one page shows what on your phone might hold them back.

**Your prayers.** Mark a prayer with one tap, also afterwards. Pause for days you don't pray. Keep count of missed prayers and
fasts to make up (qaḍāʾ). A change made by accident can be undone.

**Qibla.** A compass corrected for magnetic north, and ways to find the direction from the sun, a shadow, the moon or the
Pole Star.

**Worship.** Morning, evening and after-prayer adhkār, everyday duʿāʾs, a tasbīḥ counter and the 99 Names.

**Calendar and seasons.** Hijri dates, Islamic events and sunnah fasts, a Ramadan timetable, Fridays and travel.

**Made to suit you.** Light and dark, six colour palettes, three text sizes, a simple mode with only the essentials. On
Android also home-screen widgets and a live wallpaper.

Everything in detail, and where to find it: **[the guide](docs/GUIDE.md)**.

## Privacy

- Settings, records and places are stored on your device. Orbit has no account, no analytics and no server for your data.
- Prayer times, the Qibla direction and the texts work without internet.
- Four things do use the internet, and send only this:

| When | To | What is sent |
|---|---|---|
| You search for a city online | OpenStreetMap | What you typed |
| You use your location, to show the town's name | OpenStreetMap | Your position, rounded to about 1 km |
| You search for mosques nearby | OpenStreetMap | Your position, rounded to about 1 km |
| "Look up" is switched on (it is off by default) | Open-Meteo | Your position, rounded to about 10 km |

Like every website, these services also see your internet address. Backups are plain files: anyone who has one can read it.

What each Android permission is for, and what Orbit doesn't protect against: **[privacy and permissions](docs/PRIVACY.md)**.

## Good to know

- **Prayer times are calculations.** They can differ from your mosque by some minutes. Follow your mosque, and set a correction if
  needed. [How the regional methods were compared](docs/CALCULATION-METHODS.md).
- **No scholar has reviewed the religious texts yet.** They were compared with published collections. Each narration shows its
  source, and outside al-Bukhārī and Muslim who graded it and how, including where scholars differ or call it weak. Orbit gives no
  fatwa. [How texts are checked, and what is still open](docs/RELIGIOUS-CONTENT.md).
- **Hijri dates are calculated** and can differ from the moon sighting where you live. You can shift them in Settings.
- **Alerts depend on your phone.** Some phones hold them back to save battery. Try one under Settings → Alerts before you rely
  on it. The [full test on real phones](docs/DEVICE-TEST-2.7.1.md) hasn't been done yet.
- **iPhone app.** The code contains an iOS project, but it has never been tested on an iPhone and isn't published.

## Help and feedback

- **Something doesn't work, or a time or text is wrong?** [Open an issue](https://github.com/Ahmed23016/Orbit/issues/new/choose). Issues are public, so leave
  out your address and private records.
- **Something about security?** See [SECURITY.md](SECURITY.md).
- **What changed?** See the [changelog](CHANGELOG.md) and [all releases](https://github.com/Ahmed23016/Orbit/releases).

## Development

Orbit is built with React, TypeScript and Vite, and packaged with Capacitor. With Node.js 22.6 or later:

```bash
git clone https://github.com/Ahmed23016/Orbit.git
cd Orbit
npm ci
npm run dev        # http://localhost:5173
```

Building for Android, the project layout and the conventions are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). Before you change
something, read [CONTRIBUTING.md](CONTRIBUTING.md). All documents: [docs](docs/README.md).

## Licence and thanks

No licence has been chosen yet. You can read the code here, but that alone gives no permission to reuse or redistribute it.

Orbit builds on the work of others, among them [adhan-js](https://github.com/batoulapps/adhan-js) for prayer times,
[Astronomy Engine](https://github.com/cosinekitty/astronomy) for the sun and moon, [OpenStreetMap](https://www.openstreetmap.org/copyright)
contributors for places and mosques, [Open-Meteo](https://open-meteo.com) for cloud cover, and the typefaces Geist, Noto and Cormorant
Garamond. The full list with licences: [docs/THIRD-PARTY.md](docs/THIRD-PARTY.md).
