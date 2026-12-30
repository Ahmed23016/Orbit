# Privacy and permissions

What Orbit keeps, what leaves your device, and what each Android permission is for. Checked against the code and the built
Android app of version 2.11.0.

## What stays on your device

Settings, places, marked prayers, qaḍāʾ, fasts, counts and favourites. Orbit has no accounts, no analytics, no advertising and no
server that receives them. On Android they are left out of Google's backup.

Orbit also keeps a list of at most 50 technical errors. It is only shared if you choose "Send feedback" and send it yourself; the
report leaves out your location.

## What uses the internet

| When | Service | What is sent |
|---|---|---|
| You press search for a city | [Nominatim](https://nominatim.openstreetmap.org), OpenStreetMap | The words you typed. Suggestions while typing come from a list in the app |
| You use your location: once, or each time Orbit opens if you chose that | Nominatim, OpenStreetMap | Position rounded to about 1 km, to get the town's name |
| You press Search under Mosques nearby | [Overpass](https://overpass-api.de), OpenStreetMap | Position rounded to about 1 km |
| "Look up" is on and the moon is worth seeing (off by default) | [Open-Meteo](https://open-meteo.com) | Position rounded to about 10 km |

Each service also sees your internet address, as any website does, and has its own privacy policy. Opening a mosque on a map hands
its position to your maps app or to openstreetmap.org. The browser version is hosted by Vercel, which handles the requests for
its pages.

## What works offline

Prayer times, the Qibla direction, the Hijri calendar, the tracker, adhkār, duʿāʾs and a list of 74 cities. The browser version works
offline after the first visit. Online city search, town names, mosques nearby and "Look up" don't.

## Android permissions

Every permission in the published app. Android asks you for the ones marked *asks*; without them the rest of Orbit keeps working.

| Permission | Used for |
|---|---|
| Location, precise and approximate (*asks*) | Prayer times and Qibla for where you are. Only while Orbit is open. You can choose a city instead |
| Notifications (*asks*, Android 13 and later) | Prayer alerts and reminders |
| Alarms & reminders (*in Android's settings*) | Alerts at the exact minute, and the widgets |
| Camera (*asks*) | The live view behind the Sky Window. Nothing is recorded or sent |
| Do Not Disturb access (*in Android's settings*) | Silencing the phone during prayer, if you switch that on |
| Internet, network state | The four cases above |
| Run at startup, keep awake | Setting alerts again after a restart, and delivering them |
| Vibration | Counting and the Qibla guide |

Android's own list also has an internal entry, `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`. It keeps other apps from sending messages
to Orbit and gives access to nothing.

## What Orbit doesn't protect against

- Records aren't encrypted by Orbit. Someone who can unlock your phone can open the app and read them.
- A backup is a readable file. It holds your records and places, and pauses too. Keep it somewhere private.
- Clearing the browser's data, or removing the app, removes the records. Save a backup first.

## Removing your data

Remove the app, or clear the website's data in your browser. Backup files you saved elsewhere stay until you delete them.
