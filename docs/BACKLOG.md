# Backlog, roadmap and decisions

What could still be done for Orbit, why, and in what order. This replaces the lists in `AUDIT-2.7.md` (sections 10
to 12) and `REVIEW-2.6.md`; those stay as the evidence behind it. Last updated: 25 December 2026, with 2.7.1 ready but
not published.

**How to use it.** Add nothing without evidence. When something is done, remove it here and mention it in the commit. Effort: S is
up to a day, M a few days, L more than a week. "Phone" means it can only be called done after a test on a real one.

## 1. Verified defects

| ID | What and evidence | Value | Effort | Depends on | Risk | Done when |
|---|---|---|---|---|---|---|
| D1 | On a small phone with the largest text, Today shows no action without scrolling (measured, [concepts](concepts-2.8/README.md)) | High, daily | M, part of U1 | Decision 2 | Low | The action is visible in all seven situations at 335 × 600 |
| D2 | "Bismillāh" before entering the toilet isn't in the narration that is cited (compared) | Medium | S | A source or a reviewer | Religious | The word has its own source, or is gone |
| D3 | The name of the place is cut to "Am…" on a small phone with large text (seen) | Low | S | U1 | Low | The name can be read |
| D4 | The camera view's description for screen readers is English in the Arabic app (code) | Low | S | – | Low | It goes through `t()` |
| D5 | A minute before iftar, Today also asks about yesterday's fast (seen) | Medium, in Ramadan | S | U1 | Low | From five minutes before iftar until Maghrib is marked, only iftar shows |

## 2. Reliability

| ID | What and evidence | Value | Effort | Depends on | Risk | Done when |
|---|---|---|---|---|---|---|
| R1 | Test 2.7.1 on a phone ([plan](DEVICE-TEST-2.7.1.md)); nothing about alerts has been heard yet | Highest | S for you | Your phone | – | Tests 1 to 5 pass |
| R2 | Reliability page with a test alert; a silent failure is noticed only after the prayer | High | M | Decision 2, phone | Low | Every cause the phone can tell is named with one button; what it can't tell is said |
| R3 | iPhone never tested at all | High for iPhone | S | A Mac and an iPhone | – | The iPhone part of the plan passes |
| R4 | Morocco compared for one month only; Algeria and Kuwait not against an official table | Medium | S | Official tables | Low | Twelve days over the year, at most 2 minutes apart |
| R5 | Packages used only for building have known advisories; none is in the app (`npm audit --omit=dev`: 0) | Low | S | – | Low | Updated with the next version |

## 3. Friction in use

| ID | What and evidence | Value | Effort | Depends on | Risk | Done when |
|---|---|---|---|---|---|---|
| U1 | Today, the hybrid "The horizon" ([pictures](concepts-2.8/README.md)) | High, daily | M | Decision 2 | Medium: a familiar screen changes | The rules in the concepts hold; tried by two or three people |
| U2 | Worship, concept A | High, daily | M | Decision 2 | Low | Any set of adhkār or duʿāʾs in two taps |
| U3 | One dhikr at a time, remembering your place; the page is over 5,000 px long | High, daily | M | – | Low | Stop halfway, come back tomorrow evening: it is right |
| U4 | A gentle restart after an absence: coming back after weeks now means many unmarked days | Medium | M | – | Low, wording | One question, no reproach, can be undone |
| U5 | All alert settings on one page; now in "Alerts & tracker" and "Ramadan & Jumuʿah" | Medium | M | R2 | Low | Search and every old link lead there |
| U6 | al-Kahf is asked twice on Fridays (seen) | Low | S | U1 | Low | Once |

## 4. Visual quality

| ID | What and evidence | Value | Effort | Depends on | Risk | Done when |
|---|---|---|---|---|---|---|
| V1 | Plain headers on sub-pages; the sky takes 190 to 230 px above four rows | Medium | S | U1 | Low | The content starts within 120 px |
| V2 | Qaḍāʾ and Your prayers in the same quiet form; rows with zero hidden | Medium | M | – | Low | Only what is owed is shown |
| V3 | Details: Arabic line height, menu labels, ʿ and ʾ | Low | S | – | Low | Compared before and after |

## 5. Improving what exists

| ID | What and evidence | Value | Effort | Depends on | Risk | Done when |
|---|---|---|---|---|---|---|
| E1 | A scholar or qualified reader checks the texts and rulings | High | S for me | Decision 5 | – | Their corrections are in the register |
| E2 | Compare the texts with a printed edition; six rows in the [register](RELIGIOUS-CONTENT.md) ask for it | Medium | S | The books | – | No open notes |
| E3 | Size of the Arabic just for reading | Medium | S | U3 | Low | Part of U3 |
| E4 | Tablet: use the width in Worship and Settings | Low | M | U1, U2 | Low | Looked at on 768 and 1024 px |
| E5 | First content after 2.1 s on a slow phone (measured at a sixth of the speed) | Medium | M | – | Low | Under 1.5 s in the same test |

## 6. New, once the above is done

| ID | What and evidence | Value | Effort | Depends on | Risk | Done when |
|---|---|---|---|---|---|---|
| N1 | Eid morning: a time you fill in and what is recommended that day | Medium, twice a year | S | E1, U1 | Religious | Filled in, alerted, with sources |
| N2 | Adhkār before sleep and a fuller set of duʿāʾs; Life With Allah has over 500, Orbit 24 | High | L | E1, a licence or free source, U3 | Religious, copyright | Every text through the policy |
| N3 | The passages Orbit asks people to read (al-Kahf, al-Mulk) | Medium | L | E1, a verified Qurʾān text and licence | High: an error in the Qurʾān | Compared letter by letter with the source |
| N4 | Widgets on the iPhone home and lock screen; Pillars and Mawaqit have them | High for iPhone | L | A Mac, R3 | Medium | Right all day without opening the app |
| N5 | A month to print or share | Medium | S | – | Low | One page, also in Arabic |
| N6 | More languages | High for reach | L | A translator for each | Low | No screen half translated |

## 7. Experiments

Only as a trial that can be thrown away.

- **X1. A wake-up for Fajr on Android** that rings until it is stopped. People ask for it in this kind of app, but it needs an
  extra permission and can wake others.
- **X2. Concept B, the day as a line,** as a widget or a horizon style instead of as the main screen.
- **X3. Times from the user's own mosque,** kept up to date, only if the source allows it and only when asked.

## 8. Rejected

| Idea | Why |
|---|---|
| Accounts, cloud storage, analytics, ads | Against what Orbit is |
| Points, shared streaks, friends | Makes worship a performance |
| Answers to religious questions by AI | No accountable source |
| A full Qurʾān reader with audio | Excellent free ones exist |
| More Qibla methods, horizon styles or tools | Enough already; each costs upkeep |
| Birthdays and anniversaries | Owner's decision |
| Concept B for Worship, a list of ticks | Turns voluntary worship into a list of duties |

## Roadmap

| Version | Subject | Contents | Starts when |
|---|---|---|---|
| **2.7.1** | Trust | Ready; nothing more goes in except what the phone tests find | Now: R1 |
| **2.8** | Today and reliability | U1, R2, D1, D3 to D5, U6, V1 | 2.7.1 has been used for two to four weeks and you chose the concepts |
| **2.9** | Worship | U2, U3, E3, U5, V2 | 2.8 has settled |
| **3.0** | Content | N1, N2 and perhaps N3 | There is a reviewer |
| **iPhone** | Its own track | R3, N4 | There is a Mac and an iPhone |

If no reviewer or Mac is found, 3.0 and the iPhone track don't start. Then Orbit goes to maintenance after 2.9: new
yearly comparisons of the official times, updates for Android and Capacitor, and reported mistakes. That is a good end,
not a failure.

**When this list is empty,** look again at real use: a week of ordinary days, one day in Ramadan, a journey, a new phone. If
that brings nothing of value, say so and recommend maintenance.

## Decisions for the owner

1. **Publish 2.7.1?** *Advice: first do tests 1 to 5 on your phone with a signed app.*
2. **Which concepts?** *Advice: the hybrid for Today, A for Worship, A for reliability.*
3. **Showing gradings.** 2.7.1 names al-Albānī where the named scholars accept a narration, and all of them where they differ.
   Is that how you want it? *Advice: yes, until a reviewer says otherwise.*
4. **Entering home (Abū Dāwūd 5096).** The scholars listed all call it weak. Keep it with its grading or
   remove it? *Advice: keep it until the reviewer has spoken.*
5. **Who reviews the religious texts?** Without someone, no new content.
6. **Umm al-Qura in Ramadan.** Isha is now two hours after Maghrib by itself. *Advice: leave it on; it is the published
   rule, and anyone with their own corrections keeps those.*
