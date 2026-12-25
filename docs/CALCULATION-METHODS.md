# Regional calculation methods

Where each method added or changed in 2.7.1 comes from, how it was compared, and what is still uncertain. The
settings themselves are in `src/lib/orbit/constants.ts`. "Compared" means: Orbit's own times against the
authority's published times for the same place and day.

| Method | Angles (Fajr / Isha) | Extra minutes | Source | Compared | Result |
|---|---|---|---|---|---|
| Malaysia (JAKIM) | 18° / 18° | Fajr +2, sunrise −1, Dhuhr +2, Asr +2, Maghrib +2, Isha +1 | Official times on [e-solat.gov.my](https://www.e-solat.gov.my) | Kuala Lumpur, Penang, Johor, Kota Kinabalu, Kota Bharu: all of 2026 | At most 2 minutes apart; Isha in Kelantan 3 to 5 minutes later officially |
| Tunisia | 18° / 18° | Fajr −1, Dhuhr +7, Maghrib +3, Isha +1 | Official times on [meteo.tn](https://www.meteo.tn) | 12 days of 2026 | At most 2 minutes apart |
| Morocco | 19° / 17° | Sunrise −3, Dhuhr +5, Maghrib +5 | Times of the ministry, [habous.gov.ma](https://www.habous.gov.ma) | Rabat and Casablanca, December 2026 only | At most 1 minute apart; other months not compared |
| Algeria | 18° / 17° | none | Secondary: [aladhan.com](https://aladhan.com/calculation-methods) | One day in Algiers, against one site that names the ministry | The same; the ministry's own table could not be read. The app says "not compared" |
| Kuwait | 18° / 17.5° | none | Secondary: aladhan.com | No | The app says "not compared". Not suggested by itself |
| France (12°) | 12° / 12° | none | [Muslim Pro's explanation](https://support.muslimpro.com) of the angles used in France | Not possible: mosques in France use 12°, 15° or 18° | Only offered, never suggested |
| ISNA (15°) | 15° / 15° | none | [praytimes.org](https://praytimes.org/docs/methods) | No | Widely documented; ISNA's current position not confirmed |
| Umm al-Qura, Isha in Ramadan | 18.5° / 120 minutes instead of 90 | – | praytimes.org | No Saudi publication found | Applied in Ramadan; see below |

## Decisions in the code

- **Who gets a new method.** Nobody's method changes by itself. New users get the suggestion for their region;
  people who already use Orbit are asked once, with Undo.
- **Umm al-Qura in Ramadan.** Isha is 120 minutes after Maghrib on the days Orbit's Hijri calendar (with the
  user's own correction) calls Ramadan. The evening before the first day therefore still has 90 minutes. Someone
  who set their own minute corrections keeps exactly those.
- **Kelantan.** Kota Bharu's Isha is officially 3 to 5 minutes later than the calculation. The app says so.

## Adding or changing a method

1. Find the authority's own published times, not another app's settings.
2. Compare at least twelve days spread over the year, in at least two places of the country.
3. Accept it as "compared" when no time differs by more than 2 minutes. Write the exceptions in the note users see.
4. Otherwise add it only with the note that it was not compared, and don't suggest it by itself where another
   method is defensible.
5. Add the comparison to this page and a few of the official times to `tests/logic.test.ts`.
