# Guide: Building an Academic Games Study App (based on "Presidents Practice" and "Propaganda Practice")

**Give this file to a new Claude Code session** when starting a study app for another Academic Games (AGLOA) game. It describes:

- my preferences and how I like to work;
- how the Presidents app is built and styled, so the new app looks and works the same way.

**Reference apps (copy from them):**

| App | GitHub repository | Branch | Live site |
|---|---|---|---|
| Presidents Practice (the original) | `fishboyjr/fishboyjr-academic-games-presidents` | `claude/nice-ramanujan-zot6qe` | |
| Propaganda Practice (newer, built from this guide) | `fishboyjr/Propaganda` | `claude/propaganda-app` (default) | https://fishboyjr.github.io/Propaganda/ |

Propaganda has the **newest versions** of the shared pieces: sound that works on iPhone/iPad, read-aloud with a recorded voice, a level setting, and a better "Test the sound". Where both apps have a file, **copy Propaganda's** unless the new game needs something only Presidents does (multi-clue questions, "select all that apply").

> **To the new session:** attach both repositories (read access is enough; don't push to them) and copy the shared files listed in [Section 6](#6-reuse-these-files-from-the-presidents-app) instead of rebuilding them. The layout and the "feel" (notebook cards, stamps, confetti, sounds, mascot reactions) live in those files.
>
> **The new game is not about presidents or propaganda.** Keep the notebook style, layout, components and game features. **Leave out everything American or presidential:** Pat the eagle, the red-white-blue palette, the star icon, "campaign button" icons and the Voter→President ranks. **Don't reuse Propaganda's look either:** Iris the owl, the Plum & Tangerine palette, the magnifier-on-speech-bubble icon, the detective ranks (Rookie→Master Detective) and "Hi, detective!". Replace them with a mascot, colors, icon and ranks that fit the new game. **Show me 3 options for each (as preview images) and recommend one before building.** See [Section 4](#4-look-and-feel-explorers-notebook-style).

---

## 1. About me and the kids

- **Who I am:** a parent/coach in **Michigan** helping children study for **Academic Games** tournaments run by the **Academic Games Leagues of America (AGLOA)**.
- **The kids:** elementary and middle school. In Michigan the divisions are:
  - Minor: grades 3–4 (Michigan only)
  - Elementary: grades 5–6
  - Middle: grades 7–8
  - Junior: grades 9–10
  - Senior: grades 11–12
- **Who the app is for:** design for **8 to 11 year olds**. It must be engaging and friendly while staying accurate and tournament-realistic.
- **My devices:** the kids mostly use an **iPad (Safari)** and phones, sometimes added to the home screen. Anything involving sound, speech or settings must work on iPhone/iPad, not just in desktop Chrome.
- **Content that may not be kid-friendly:** in Propaganda I chose to **keep all AGLOA examples**. Ask me if the new game has any.

---

## 2. How I like to work

### Research and content

- **Research first.** Search thoroughly for official training material before building anything.
  - Brother Neal Golden, S.C., used to write AGLOA's training materials. As of April 2026 he no longer produces them (see https://agloa.org/training-materials/).
  - AGLOA now publishes worksheets, answer keys and sample questions. These are linked from each game's "Rules and Documents" page (for Presidents it was https://agloa.org/pres-docs/), often as Google Drive docs and slides.
  - AGLOA's old monthly quizzes for each game are on agloa.org. List them with the WordPress API, e.g. `https://agloa.org/wp-json/wp/v2/posts?search=<game>%20quiz&per_page=100`.
  - Download the current year's **official tournament rules PDF**. It gives the format, scoring, ranges, themes and timing.
  - Each game also has an overview page (e.g. https://agloa.org/propaganda/) and a documents page (e.g. https://agloa.org/prop-docs/).
  - agloa.org may be blocked by the cloud environment's network. If so, ask to allow `agloa.org`, `www.agloa.org`, `academicgames.org` and `www.academicgames.org`. If pages still won't load, I can download the site and upload it as a zip.
  - **Look for levels.** Rules and examples can differ by division (Propaganda: Elementary/Middle vs Junior/Senior, with examples marked "Junior/Senior Only" and extra Junior/Senior content). If there are levels, add a Level setting. **Check each example's marking one by one**; in Propaganda a marker covering a whole group was wrong for several examples.
- **Use only AGLOA material** unless I say otherwise. Record every source in `docs/SOURCES.md`.
- **Check the answer key.** Answer keys have mistakes. Verify each answer (and each explanation), fix the wrong ones, and list the fixes in `docs/SOURCES.md` **for coaches only**.
  - **Never tell the kids an answer was "corrected"** or mention the answer key anywhere in the app.
  - In-app notes should be plain facts (e.g. "Ratified February 27, 1951."), not "the key says…".
- **Michigan specifics:** use the current year's ranges and theme for Minor, Elementary and Middle. Minor isn't in the national rules; assume it uses the Elementary range unless I say otherwise.

### Process

- **"Don't compile yet"** means: research, plan and propose, but don't build until I say go.
- **Before any visual change, show me a preview image (mockup).** When I ask for options, give **3 options plus your recommendation**. Mock up the options and send them as images.
- **Ask me** about decisions only I can make: names, cutoffs, whether to add sound, and so on. Otherwise pick a sensible default and tell me what you chose.
- **Explain in plain language**: short summaries of what changed and how to check it, including exactly where to tap in the app.
- **Short answers:** when you give me labeled options, I may reply with just a letter or number ("b"). That means the option you labeled that way.
- **Device instructions must be correct for current versions.** Don't guess menu paths. In Propaganda the iPad help was wrong twice: iOS/iPadOS 26 calls it **Settings → Accessibility → Read & Speak** (not "Spoken Content"), and Siri, Enhanced and Premium voices **can't be used by web pages in Safari at all**. If you're not sure, say so.
- **Long jobs** (e.g. recording audio): the cloud computer shuts down when the session sits idle, which kills background programs. Run long work as a tracked background task, make it able to resume where it stopped, and give me progress updates.
- **Test in a phone-sized browser** (390px and 360px wide, light and dark mode) using Playwright before saying something is done. Look at screenshots, and check for page errors and sideways scrolling.
- **Git:**
  - I create the GitHub repository myself, and you attach it.
  - Commit and push to the working branch after each change. GitHub Pages deploys on push, so I don't need to do anything in GitHub; confirm the deploy finished and tell me to reload.
  - Don't create pull requests unless I ask.
  - Bump the service-worker cache version (`sw.js`) on every release so installed copies update.

---

## 3. What the app must do (my feature preferences)

Adapt these to the new game's rules. Each item notes how it worked in Presidents.

### Modes

| Mode | Presidents version |
|---|---|
| **Tournament Round** | A realistic practice round matching the official rules (Presidents: 12 questions, 3 clues each, 6/4/2 points). |
| **Theme drill** | A drill for the year's theme, shown first with an accent-colored **THEME** stamp. |
| **Worksheet Drills** | One drill per AGLOA worksheet, with progress per worksheet. |
| **Quick Mix** | 10 random facts from all worksheets. |
| **Review My Misses** | Missed facts grouped **by category**. Kids practice one category or **"Review all misses."** |
| **Study** | One page per item (Presidents: per president) with every fact. The **number and name stay pinned** at the top while scrolling, with previous/next arrows. |
| **Settings** (⚙️ in the top bar) | Sound effects (on by default), **30-second timer (on by default)**, theme clues, a "Test the sound" button that shows a message saying what happened, and the **reset buttons**. Propaganda adds Level, "Read it to me" and the reading voice and speed. |
| **About** | How the game is played, where the questions come from, and a link to Settings. |

**Added in Propaganda** (use them if the game fits):

| Feature | Propaganda version |
|---|---|
| **Read it to me** | For games where questions are read aloud at tournaments. **On by default.** Each example is read twice (as at a tournament), and the timer starts after the second reading. See [Section 4b](#4b-read-aloud-voice). |
| **Levels** | Elementary & Middle (default) or Junior & Senior, from AGLOA's own division rules. Best scores are kept per level. |
| **Answer with confidence** | Propaganda's BOLD / Cautious wager, scored like the real game. Copy the scoring exactly from the rules. |

### Tournament-round behavior

- **Timer:** 30 seconds per clue, **on by default** (turn it off in Settings). It keeps its time when the screen redraws, for example when the kid changes a pick.
- **Picking an answer:**
  - Kids **can change their pick before committing**. Tap a tile to pick it, tap another to change, tap the same one again to un-pick.
  - The **"Lock in #N ✓"** button commits the answer and shows the result right away.
- **Time running out:** if the last clue runs out of time with a pick made, the pick counts as the answer.
- **During the round:** progress dots at the top (green = right, accent color = missed, gold = current). Hidden clues show as dashed "Clue 2 is coming…" cards.
- **Right answer:** a big rubber stamp ("+6 ✓ CORRECT") lands and fades after about 2 seconds, with confetti and a cheer sound. The correct tile glows green and the other tiles fade.
- **Wrong answer:** a gentle shake and a soft "womp" sound, with a stamp in the second accent color.
- **Results screen:**
  - **Score:** a big number, plus a **"New record!"** sticker when the kid beats their personal best.
  - **Rank ladder:** Presidents used Voter 0, Mayor 24, Governor 36, Senator 48, President 60 out of 72. **Don't reuse those names.** Propose a ladder that fits the new game and its scoring, and ask me for names and cutoffs.
  - **Tally:** how many questions earned each point value.
  - **"Review the ones I missed":** each missed question with all of its clues.
  - **All answers:** a collapsible list of every question's answer.
- **Official AGLOA practice questions** are mixed into rounds and labeled. The other questions are assembled from AGLOA facts:
  - 6-point clue: a harder fact;
  - 4-point clue: a medium fact, often the theme;
  - 2-point clue: an easy or chart fact.

### Safety and annoyance rules (learned the hard way)

- **Never use browser pop-ups** (`confirm()`, `alert()`). App previews and home-screen apps block them silently, so the reset buttons stopped working. Always ask "Are you sure?" **inside the page** and show a "Done!" message afterwards.
- **"Quit for now?" check:**
  - **When:** during a round, or a drill after the kid starts answering.
  - **What triggers it:** in-app links and the back button. Use the browser's own "Leave site?" message for refresh or closing the tab.
  - **How:** show a box with **Keep playing / Quit**, drawn in the page. **The timer keeps running underneath it.**
- **No pull-down-to-refresh:** `html, body { overscroll-behavior: none; }`.
- **Reset buttons:**
  - **"Reset my misses"** clears only the missed list.
  - **"Reset my progress"** erases progress and scores but **keeps settings**.
  - Both live in **Settings**.
- **Progress stays on the device** (localStorage). Nothing is sent anywhere, and there are no accounts.

---

## 4. Look and feel: "Explorer's Notebook" style

The style is a school notebook: lined paper, sticky-note cards, rubber stamps and handwritten headings. **Keep this style.** The Presidents app used red, white and blue because the game is American history. **The new app needs its own colors** that suit its game. Keep the same structure: a main accent, a second accent, a gold highlight, green for "right", plus paper, ink and card colors, all with a dark-mode version. Show me 3 palette options and recommend one.

### Colors in the Presidents app (CSS variables, in `css/app.css`): rename and recolor these for the new game

Variable names like `--red` and `--navy` are tied to the old colors. In the new app, rename them by role, e.g. `--accent`, `--accent-2`, `--highlight`, `--right`, and keep the same `-dk` / `-soft` shades.

```css
:root {
  --red: #e63946; --red-dk: #a51d28; --red-soft: #fde4e6;
  --navy: #1f3a93; --navy-dk: #142661; --navy-soft: #e3e9f8;
  --gold: #ffd166; --gold-dk: #c99400; --gold-soft: #fff4d6;
  --green: #2a9d8f; --green-soft: #d5f0ec;
  --paper: #fffaf0; --rule: #d3ddf3; --margin: #f4a3aa;
  --card: #ffffff; --ink: #1d2a55; --muted: #5b6380; --shadow: #1d2a55;
}
/* Dark mode (prefers-color-scheme: dark) redefines the same variables:
   paper #141b2e, rule #1f2942, margin #4a2530, card #1c2540, ink #e9edf9,
   muted #a5adc8, red #ff6b75, navy #8fa8ff, green #4fd1bf, shadow #070b16 */
```

### Fonts (stored in `/fonts`, so the app works offline; both under the SIL Open Font License)

- **Patrick Hand:** headings, buttons, numbers, the mascot's speech, stamps.
- **Nunito** (weights 500–900): body text and **all clue/fact text**, because it's easier to read.

### Page

- **Background:** paper with ruled lines every 32px, plus a margin line at 18–20px from the left (Presidents: cream paper, blue lines, red margin; use colors from the new palette). Content is padded left (34px, or 48px on wide screens) so it starts right of the margin.
- **Top bar:** in the main color, with a 5px accent-colored bottom border. On the left, the app icon and the app name with the range (Presidents: a star and "Presidents #16–33"; **use a new icon** that fits the game). On the right, links for Home, Study and About, and a ⚙️ gear for Settings.
  - Under 440px wide, only the icon shows, so the menu fits.

### Components (all in `css/app.css`)

| Component | Look |
|---|---|
| `.card` | White card, 2px ink border, 8px radius, hard 3px offset shadow, like a sticky note. Optional `.tape` adds a strip of yellow tape. |
| `.mi` | Home menu card, slightly tilted (±0.5°). It has a round badge icon (`.ic`, an emoji in a colored circle with a white ring, in one of three accent colors) and a handwritten title. `.theme` gives it an accent border. |
| `.btn` | Chunky button with a 4px bottom shadow that presses down. Variants: main accent (default), second accent (Presidents: `.blue`), `.secondary` (outline), `.ghost`. |
| `.stamp` | Small tilted rubber-stamp label, e.g. THEME. |
| `.chip` | Dashed-border label, e.g. "🔥 Best round: 48". |
| `.seg` | Three-button range picker. Big handwritten numbers with a small label underneath ("Round 1"). |
| `.grid` / `.tile` | Answer tiles: 3 columns on phones, 5 on tablets, 6 on desktop. Big handwritten number plus a small name. States: selected (second accent), `.right` (green glow), `.wrong` (main accent), `.dim`. |
| `.dots` | Round progress, one dot per question. |
| `.clue` | Clue card with a round points badge colored by value (Presidents: 6 red, 4 navy, 2 gold). `.wait` is the dashed "coming" card. Adapt it to the new game's scoring. |
| `.bigstamp` | Animated result stamp. It slams in, then fades out after 2 seconds. |
| `.confetti` | Pieces in the app's palette (the colors are set in `confetti()` in `js/app.js`). Cleared whenever the screen changes. |
| `.feedback` | Green box for right answers, soft accent-colored box for misses. |
| `.modal` | The in-page "Quit for now?" box. |
| `.study-head` | The pinned header on study pages. |

### Motion

Animations are skipped when the device asks for reduced motion (`prefers-reduced-motion`).

### Mascot: a new one for the new game

- **Presidents had Pat the eagle** (short for Patriot, in a star-spangled top hat). **Don't use Pat.** Create a new cartoon mascot that fits the new game, with a name.
- **Show me 3 mascot options first:** mock them up as images, each with all 3 faces and how it looks at the small in-app size, then recommend one. This is how we picked Pat.
- **Keep how the mascot works:**
  - **How it's drawn:** an SVG sprite in `index.html` (sharp at any size, the same on every device, works offline) with 3 faces as symbols:
    - **happy:** greetings and tips;
    - **cheer:** with a little hop, for right answers and high scores;
    - **oops:** with a wobble, for misses, quitting, or a page that isn't found.
  - **How to show it:** a helper like `pat(text, mood)` in `js/app.js`, which you can rename (e.g. `mascot(text, mood)`). It appears next to a speech bubble whose tail points at it.
  - **Write new lines** for the new game. Pat's lines, for the tone: "Great detective work!", "On the FIRST clue? Wow!", "Every miss makes you smarter!", "8 more points to Senator!".
- **Kid labels:** the home screen said "Hi, explorer!" and the results screen used presidential ranks. Pick a greeting and labels that suit the new game.

### Sounds (`js/sound.js`)

- **Made in code** with the Web Audio API, so there are no audio files.
- **iPhone/iPad:** sound only plays after the page is "unlocked" by a tap. Copy Propaganda's `sound.js`, which unlocks on the first tap (sets the audio session to playback, resumes the audio context, plays a silent sound) and resumes the context before every sound. Presidents' version could stay silent on iPad.
- **The sounds:** a pencil tap when picking, a paper flip for each new clue, a stamp thunk plus chime for a right answer, a soft "womp" for a wrong one, and a fanfare at the end (bigger for a new record).
- **Off switch:** every sound respects the Settings switch.

---

## 4b. Read-aloud voice

Only for games where questions are spoken. Propaganda's `js/speak.js` and `tools/audio/` do all of this; copy them.

- **Device voices sound robotic** to me. Web pages can only use the voices the browser hands them. On iPhone/iPad and Mac Safari that means only the built-in basic voices: **not Siri, not Enhanced or Premium voices**, even if downloaded. Don't promise otherwise.
- **The fix was recorded audio.** Every example is recorded ahead of time as an MP3 and shipped with the app (Propaganda: 556 recordings, about 27 MB).
  - **Voice:** **Chatterbox TTS** (open source, MIT), run on the cloud computer's CPU, with its voice matched to a short reference clip of the **Kokoro "af_heart"** voice (Apache 2.0). The reference clip is `tools/audio/voice-reference.wav` in Propaganda; reuse it so all apps sound the same.
  - **I only want an American voice.** I rejected Kokoro itself (odd pronunciations, e.g. "buy" for "boy") and Parler TTS (garbled words).
  - **Downloads need extra hosts:** huggingface.co, cdn-lfs.huggingface.co, cdn-lfs.hf.co, cdn-lfs-us-1.hf.co, cas-bridge.xethub.hf.co, cas-server.xethub.hf.co, transfer.xethub.hf.co, us.aws.cdn.hf.co. Install PyTorch from PyPI (download.pytorch.org is blocked).
  - **Time:** about 30-40 seconds per example on CPU, so several hours for a full game. See "Long jobs" in Section 2.
- **How the recordings are made** (`tools/audio/make_audio.py`):
  - The file name is a hash of the voice name plus the text, so changed text gets a new recording and unchanged text is skipped.
  - Split the text into lines and sentences, and **start every quote as its own piece**, with **quote marks removed** before speaking. Otherwise the voice often stops right before a quote.
  - Read long runs of CAPITAL LETTERS as normal words (otherwise they get spelled out). Say "Ad." instead of "Ad:".
  - Trim silence and save mono 40 kbps MP3s in `audio/`.
- **Checking them** (`tools/audio/check_audio.py`): Whisper (small.en) listens to each recording and compares the words. Re-record anything that stopped early or says wrong words (try a different seed). Sound-alikes and made-up names ("roll"/"role") are fine. Whisper itself sometimes stops early, so listen from the middle before re-recording something again and again. List any that can't be fixed in `tools/audio/skip.txt`.
- **In the app:**
  - `tools/audio/make_manifest.py` writes `js/data/audio.js` (`window.AUDIO = {id: file}`).
  - The recorded voice ("✨ Iris" in Propaganda; use the new mascot's name) is the default. Settings also offers the best device voice and the device default, plus Slow / Normal / Fast speed and a "Test the voice" button.
  - Play through one shared `<audio>` element, unlocked on the first tap for iPhone/iPad. Fall back to the device voice if a recording is missing or won't play.
  - The service worker keeps recordings in a **separate cache** (cache-first), so they work offline after the first play and survive app updates.
- **Credit** the voices in `docs/SOURCES.md`, and say no real person's voice is copied.

---

## 5. Technical setup

- **Plain static web app.** No build step, no frameworks, no compiling. Vanilla JavaScript as ordinary `<script>` tags (not modules), so it also works opened straight from a file.
- **Hosting:** GitHub Pages ("Deploy from a branch", root folder). `.nojekyll` is included.
- **Installable and offline:**
  - `manifest.webmanifest`. Set the theme color to the new main color and the background to the paper color (Presidents: `#1f3a93` and `#fffaf0`).
  - `sw.js` caches every file. **Bump `CACHE` on each release.**
  - Icons: `icon.svg`, plus 192 and 512 PNGs rendered from the SVG with Playwright. **Make a new icon** for the new game; Presidents used a white star with a stripe.
- **Navigation:** hash routes in `js/app.js`: `#/`, `#/round`, `#/drills`, `#/drill/<sheetId|mix>`, `#/review`, `#/review/<sheetId|all>`, `#/study`, `#/study/<n>`, `#/settings`, `#/about`.

### File layout

```
index.html              app shell, top bar, mascot SVG sprite, script tags
css/app.css             the whole look (light + dark)
fonts/                  Patrick Hand + Nunito woff2 + OFL license texts
js/data/<items>.js      chart/list data for the game (Presidents: presidents.js + RANGES)
js/data/facts.js        AGLOA worksheets as SHEETS = [{id, title, theme?, tier, prompt, clue, items:[[text, answers, note?]]}] + SAMPLE_QUESTIONS
js/data/quiz.js         clues pulled from the AGLOA quiz archive (generated by tools/)
js/store.js             settings + progress in localStorage (one key per app, settings migration, clearMisses, reset that keeps settings)
js/sound.js             Web Audio sound effects
js/engine.js            answer checking, drills, missed items, round builder
js/app.js               all screens, mascot, quit check, router
sw.js, manifest.webmanifest, icons/
tools/                  Python scripts that pull quiz-archive clues
docs/SOURCES.md         sources and answer-key corrections (for coaches)
README.md
```

### Data model notes

- **Facts** are `[text, answers, note]`.
  - `answers` lists every correct answer. A kid must select all of them ("Select all that apply").
  - Use a special code for "either" cases. Presidents used `"C"` for Cleveland (#22 or #24).
- **Progress per fact:** `{r: right count, w: wrong count, last: 1|0}`. A fact is "missed" if the last try was wrong or it's been missed more often than gotten right.
- **Storage key:** give the new app its own localStorage key (e.g. `agp-<game>-v1`), so it never mixes progress with Presidents.
- **Presidents-only parts:** Cleveland's two numbers, the Presidents Chart and the "Secretaries of State" theme. Replace them with whatever the new game's official materials use.

---

## 6. Reuse these files from the Presidents app

Copy them, then change only the game-specific parts:

| File | What to change |
|---|---|
| `css/app.css` | **The colors** (the variables at the top, plus dark mode) and any red/navy names. Keep all components, spacing and animations. |
| `fonts/*` | Nothing. |
| `js/sound.js` | Nothing. **Copy Propaganda's version** (works on iPhone/iPad). |
| `js/speak.js`, `tools/audio/*` | Only if the game reads questions aloud. Copy from Propaganda; change the voice name. |
| `js/store.js` | Change `KEY` and the default settings. |
| `index.html` | The title, top-bar text, icon and script list. **Replace the Pat sprite** with the new mascot's 3 faces (same structure: one symbol per face). |
| `sw.js` | Rename `CACHE` (e.g. `<game>-v1`) and update the file list. |
| `manifest.webmanifest` | Name, description and colors. |
| `icons/` | New icon for the new game. |
| `js/app.js` | Keep the helpers: `render`, the mascot helper (`pat`, renamed if you like), `confetti` (with new colors), `shake`, the task/quit system, the in-page confirm, range picker, tiles, settings, router. Rewrite the game screens, the mascot's lines and the rank ladder. |
| `js/engine.js` | Keep the pattern; adapt to the new game's answer format and scoring. |

---

## 7. Testing checklist (run before saying "done")

- [ ] Every screen at 390px and 360px wide: no sideways scrolling, and the top bar fits.
- [ ] Light and dark mode both readable.
- [ ] A full round, answering right, wrong and not at all: scores, rank and the mascot's messages are correct.
- [ ] Changing a pick before locking in, and the timer keeping its time.
- [ ] Timer running out with and without a pick (use Playwright's `page.clock` to fast-forward).
- [ ] "Quit for now?" from a link and from the back button; the timer keeps running under it.
- [ ] Resets work **with pop-ups blocked**, including inside a sandboxed iframe like an app preview.
- [ ] Item counts match the official answer key; no unknown answer codes.
- [ ] "Test the sound" plays and shows its message, and sound resumes after the page is put away and reopened.
- [ ] If there's read-aloud: each example is read twice, the timer starts after, a missing recording falls back to the device voice, and every recording passed the speech check. Stub `speechSynthesis` in tests with `Object.defineProperty` (plain assignment is ignored).
- [ ] No console errors.
- [ ] Nothing presidential or American left over (Pat, eagle, star icon, red-white-blue, Voter→President ranks), and nothing from Propaganda's look (Iris, plum/tangerine, detective ranks), unless the new game calls for it.

---

## 8. Kickoff message to paste into the new session

> I want to build a study app for the Academic Games game **<GAME NAME>** for my kids (Michigan; Minor, Elementary and Middle divisions). This year's range/theme is **<…>**. Read the attached guide (`NEW-GAME-GUIDE.md`) first: it has my preferences and how my Presidents app is built. Attach my repos `fishboyjr/fishboyjr-academic-games-presidents` and `fishboyjr/Propaganda` (read only) to copy the shared files and match their notebook look; Propaganda has the newest versions. This game isn't about presidents or propaganda, so don't use Pat, Iris or either app's colors: show me 3 options each for a new mascot and color palette, with a recommendation. I created a new empty repo **<owner/name>** for this app. Start by researching AGLOA's official materials for <GAME NAME>, then propose a plan. Don't compile yet.
