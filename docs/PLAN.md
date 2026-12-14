# Current Events Practice: research and plan

Status: **proposal, not built yet.** Waiting for decisions (see the end).

## 1. What the official AGLOA materials say

Source: AGLOA "Current Events Rules and Documents" page (https://agloa.org/ce-docs/), downloaded 14 Dec 2026. The newest rules posted there are the **2025–26 Official Tournament Rules (updated July 26, 2025)**.

| Topic | Rule |
|---|---|
| Time period | The most recent year: **Jan 1 – Sep 30 for Local sets**, Jan 1 – Dec 31 for National sets (CE3). For this season that means **2026**. |
| Categories (CE3) | American Government · Business / Technological Advances · Disasters · Entertainment · Mystery · Obituaries · Science / Space / Medicine · Sports · **Worldwide Government (Middle, Junior, Senior only)** |
| Category details (Categories sheet, Aug 2022) | Mystery appears only in the Lightning Round. Social-media questions are Junior/Senior only. Obituary questions for Elementary/Middle ask *who* died, from clues about their life. Sports is limited to major U.S. pro/college sports, golf and tennis Grand Slams, NASCAR/Indy, the Triple Crown, World Cup soccer and the Olympics. |
| Question format | Multiple choice, A–D. Category announced, question and choices read **twice**, then **15 seconds** to circle an answer. A picture is shown with each question. |
| Elementary (CE4–CE10) | **Two Lightning Rounds of 16 questions.** Q1–4 = 2 points, Q5–8 = 4, Q9–16 = 6. Right = the points, wrong = 0. **No Wager Round, no abstaining.** Max 72 per round. |
| Middle / Junior / Senior (CE11–CE20) | **Lightning Round of 18** (Q1–6 = 2, Q7–12 = 4, Q13–18 = 6; max 72) **plus a Wager Round of 12.** |
| Wager Round | Hear the category, wager **6, 4 or 2**, then hear the question. Right = +wager, wrong = **−half** (−3/−2/−1). Up to **2 abstentions** (score 0, allowed even after hearing the question); a 3rd abstention scores −3. No wager written: right = +2, wrong = −3. Range −36 to +72. |
| Study materials | **AGLOA publishes none** ("Since Current Events changes each year, there are no official study materials"). It recommends infoplease.com, *Time*'s Year in Review and the *World Almanac*. |

Notes:

- The game description you pasted (Lightning categories "People in the News… Business/Economy"; Wager categories "National News, International News, National Politics, International Politics"; 18 Lightning questions for everyone) is the **older overview page**. The 2025–26 rules differ, so the app follows the rules.
- Michigan Minor division isn't in the national rules. I'll assume Minor plays the Elementary version.
- AGLOA's old monthly Current Events quizzes (2013–2017) are on agloa.org. Their events are years old, so they only show the question style.

## 2. Proposed app

Same notebook look, file layout and helpers as Propaganda (copied, not rebuilt). New mascot, palette, icon and ranks (see `docs/mockups/`).

### Settings that change the game

- **Level:** *Minor & Elementary* (default) or *Middle* (Middle/Junior/Senior format). Best scores kept per level.
- **Events from:** *Local tournaments (Jan 1 – Sep 30, 2026)* (default) or *Nationals (all of 2026)*.
- Sound, timer (15 s, the official time), Read it to me (on), reading voice and speed, Test the sound, resets.

### Modes

| Mode | What it does |
|---|---|
| **Lightning Round** | A full tournament round: 16 questions (Elementary) or 18 (Middle), in point order 2 → 4 → 6, category announced first, read twice, 15-second timer, pick A–D, Lock in. |
| **Wager Round** (Middle level) | 12 questions. Shows the category, kid taps 6/4/2, then hears the question; "Abstain (2 left)" button. Scored exactly like CE20. Mystery never appears. |
| **Category Drills** | One drill per category, with "learned" progress per category. |
| **Month by Month** | Drill the events of one month (helps kids build a 2026 timeline). |
| **Quick Mix** | 10 random questions. |
| **Review My Misses** | Missed questions grouped by category; practice one category or all. |
| **Study** | 2026 as a notebook timeline, one page per month (and a by-category view): each event as a short fact card. Pinned month header with ‹ › arrows. |
| **Settings / About** | As in Propaganda; About explains both rounds and where questions come from. |

### Questions (the big decision, see Q1)

Each question is stored as: category, date of the event, level (both / Middle only), points (2 easy · 4 medium · 6 hard), question, four choices, answer, a one-line "fact" for Study and feedback, and the source link(s). Sources go in `docs/SOURCES.md`.

Target: about **300 questions** (≈35 per category), with simpler wording for Elementary and more detail for Middle, as the rules describe. Wrong choices are real, plausible names/places from the same year, never silly ones.

### Read it to me

On by default. The category, question and four choices are read twice like a central reader, then the 15-second timer starts. Recorded voice (Chatterbox, same reference voice as Propaganda) named after the mascot, with device-voice fallback. Recording ~300 questions takes a few hours; I'll do it after the questions are approved.

### Pictures

Tournaments show a picture with each question. Version 1 would show a category badge instead (photos need license checks and would make the app much bigger). We can add photos later if you want.

## 3. Decisions I need from you

1. **Questions.** AGLOA gives no question bank. Options:
   - **a) (recommended)** I write an original 2026 bank researched from reputable year-in-review sources (the ones AGLOA recommends where reachable, plus encyclopedias and major news services), each question cited in `docs/SOURCES.md`, and you spot-check.
   - b) You (or your league) supply the questions; I build the app around them.
   - c) Both: I write the bank, and the app has a simple data file you can add your own questions to.
2. **Mascot:** A Scoop the fox *(recommended)* / B Pip the pigeon / C Orbit the globe.
3. **Palette:** A Teal & Coral *(recommended)* / B Slate & Magenta / C Cocoa & Sky.
4. **Icon:** 1 Newspaper *(recommended)* / 2 Microphone / 3 Broadcast globe.
5. **Ranks:** A Newsroom career *(recommended)* / B Where your story lands / C TV news; cutoffs 0 · 24 · 36 · 48 · 60 out of 72.
6. **Timer:** 15 seconds (official, recommended) or 30 seconds (as in your other apps)?
7. **Hard topics.** Disasters, Obituaries and world government include deaths, wars and violence. Keep them all, as tournaments do, with calm, non-graphic wording (recommended)? Or leave some out?
8. **Wager Round for Elementary kids:** Middle level only (recommended, matches the rules), or also let Elementary kids try it?


## Decisions (from the parent's answers)

1. Questions: an original 2026 question bank, written and cited here (A).
2. Mascot: Orbit the Globe (C). 3. Colors: Cocoa & Sky (C). 4. Icon: the newspaper (1).
5. Ranks: the newsroom ladder: Cub Reporter, Reporter, Star Reporter, Editor, Editor-in-Chief.
6. Timer: 15 seconds. 7. Hard news: kept, in calm, non-graphic words.
8. Both the Lightning Round and the Wager Round are on the home screen at every level.
