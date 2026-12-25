# Backlog, roadmap and decisions

What could still be done for Orbit, why, and in what order. **Only what the owner agreed to is built.** The evidence is in
[REVIEW-2.8.md](REVIEW-2.8.md) and [AUDIT-2.7.md](AUDIT-2.7.md). Last updated: 25 December 2026, with 2.8.1 (which contains 2.7.1
and 2.8.0) built but not published.

**How to use it.** Add nothing without evidence. When something is done, remove it here and mention it in the commit.

- **Value** is what someone notices. **Weight** is how much it matters for prayer or trust.
- **Effort:** S up to a day, M a few days, L more than a week. **Upkeep** is what it costs every year after that.
- **Phone** means it only counts as done after a test on a real one.

## The order in short

1. **Test on your phone, then publish 2.8.1.**
2. **2.9: alerts you can check.**
3. **2.10: adhkār that read well.**
4. After that only what a reviewer, a Mac or real users make possible.

## Essential

Orbit isn't trustworthy enough without these.

### First: the phone

| ID | What | Value | How often | Weight | Effort | Risk | Needs | Upkeep | Done when |
|---|---|---|---|---|---|---|---|---|---|
| R1 | Test alerts, update and backup on a phone ([plan](DEVICE-TEST-2.7.1.md)) | Highest | Daily | Highest | S, by you | – | Your phone | – | Tests 1 to 5 pass |

### 2.9: alerts you can check

| ID | What | Value | How often | Weight | Effort | Risk | Needs | Upkeep | Done when |
|---|---|---|---|---|---|---|---|---|---|
| R2 | One page that answers "can I rely on this?": the next alert, a test alert, what the phone blocks, battery saving. Also the way to choose your own sound, such as an adhān, through Android | High | Rare, but daily effect | Highest | M | Low | R1, decision 1, phone | Low: Android changes | Every cause the phone can tell has one button; the rest is said honestly |
| U5 | All alert settings on that one page | Medium | Rare | Medium | M | Low | R2 | None | Search and old links lead there |

### 2.10: adhkār that read well

| ID | What | Value | How often | Weight | Effort | Risk | Needs | Upkeep | Done when |
|---|---|---|---|---|---|---|---|---|---|
| U3 | One dhikr at a time, with your place kept, larger Arabic if wanted, the list as a choice | High | Twice a day | High | M | Low | Decision 1 | Low | Stop halfway, come back that evening: it is right |

### Whenever possible

| ID | What | Value | How often | Weight | Effort | Risk | Needs | Upkeep | Done when |
|---|---|---|---|---|---|---|---|---|---|
| E1 | A scholar or qualified reader checks texts and rulings | High | Daily effect | Highest | S for me | – | Decision 3 | Low | Their corrections are in the [register](RELIGIOUS-CONTENT.md) |
| D2 | "Bismillāh" before entering the toilet: its own source, or gone | Low | Daily | Medium | S | Religious | E1 | None | One of the two |
| R4 | Times for Morocco, Algeria and Kuwait against official tables | Medium | Daily there | High | S | Low | Tables | Yearly | Twelve days, at most 2 minutes apart |
| R5 | Update the building tools with known advisories; none is in the app | Low | – | Medium | S | Low | – | Each version | Clean |

## Optional

Good, but Orbit is complete without them. One at a time, and only after the essentials.

| ID | What | Value | How often | Effort | Risk | Needs | Upkeep |
|---|---|---|---|---|---|---|---|
| U2 | Worship opens with what fits now, then a library (concept A) | High | Daily | M | Medium: a familiar screen | U3, decision 1 | Low |
| C2 | The calendar shows quietly which days are marked, and opens details the same way as Your prayers | Medium | Weekly | M | Low | – | None |
| U4 | One gentle question after a long absence: start fresh or estimate | Medium | Rare | M | Low, wording | – | None |
| V1 | Plain headers on sub-pages; the sky takes about 200 px there | Medium | Daily | S | Low | – | None |
| V2 | Qaḍāʾ shows only what is owed | Medium | Weekly | M | Low | – | None |
| E4 | Tablet: use the width in Calendar, Worship and Settings | Low | Few people | M | Low | U2, C2 | Low |
| B1 | The backup screen says that pauses and places are in the file and that anyone with it can read it | Medium | Rare | S | Low | – | None |
| V3 | Details: Arabic line height, ʿ and ʾ, no flame beside the streak | Low | Daily | S | Low | – | None |
| N1 | Eid morning: a time you fill in and what is recommended | Medium | Twice a year | S | Religious | E1 | Low |
| N5 | A month to print or share | Medium | Monthly | S | Low | – | None |
| E5 | Faster start on slow phones (2.1 s in the slow test) | Medium | Daily | M | Low | – | None |

## Speculative

Not planned. Each needs something Orbit doesn't have, or proof that people want it.

| ID | What | Why not now |
|---|---|---|
| N2 | A fuller set of duʿāʾs (istikhārah, sleep, parents, the deceased) | Needs E1 and a free source. The strongest of this list |
| N3 | al-Kahf and al-Mulk to read | A mistake in the Qurʾān is unacceptable. Needs E1 and a letter-by-letter check |
| N4, R3 | iPhone: test it, then widgets | Needs a Mac and an iPhone |
| N6 | More languages | Needs a translator for each, for good |
| X1 | A Fajr alarm that rings until stopped | Extra permission, wakes others, high upkeep. First see whether R2 and an own sound are enough |
| X3 | Times straight from your own mosque | Depends on others and on their terms |
| X4 | Putting two devices' records together | Easy to get wrong; nobody asked |

## Rejected

| Idea | Why |
|---|---|
| Accounts, cloud storage, analytics, ads | Against what Orbit is |
| Points, shared streaks, friends | Makes worship a performance |
| Answers to religious questions by AI | No accountable source |
| A full Qurʾān reader with audio | Excellent free ones exist |
| More Qibla methods, horizon styles or tools | Enough already; each costs upkeep |
| Birthdays and anniversaries | Owner's decision |
| Worship as a list of ticks | Turns voluntary worship into duties |
| More polishing of Today | Done. Only faults that people find |

## When to stop

Without a reviewer or a Mac, Orbit goes to maintenance after 2.10: a yearly check of the official times, updates for
Android and Capacitor, and reported mistakes. That is a good end, not a failure.

## Decisions for the owner

1. **The designs for alerts and adhkār.** The [concepts](concepts-2.8/README.md) are there. *Advice: A for both. I show real
   previews before building.*
2. **Publish 2.8.1, with 2.7.1 and 2.8.0 in it?** *Advice: after tests 1 to 5 on your phone with a signed app.*
3. **Who reviews the religious texts?** Without someone, no new content. That person can also decide on "Bismillāh" at the toilet,
   the duʿāʾ on entering home (Abū Dāwūd 5096, called weak), and how long "Eid Mubarak" shows.
4. **Gradings.** Orbit names the scholars and says where they differ. *Advice: keep it so until a reviewer says otherwise.*
5. **Umm al-Qura in Ramadan.** Isha is two hours after Maghrib by itself. *Advice: leave it on; it is the published rule.*
