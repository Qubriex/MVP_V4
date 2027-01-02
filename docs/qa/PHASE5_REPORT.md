# Phase 5: verification report (Sasi's fix list, 26 Dec 2026)

**Status**
- Branch `fix/sasi-list-dec26` in both repos: Qubriex/MVP_V4 (the app) and Inferexaa/Inferexaa-Official-Website (both websites).
- Nothing is deployed and no pull request is open.
- All recordings are from the **local build** of this branch. The preview deployment has not been recorded yet: it waits for your go-ahead, as the prompt asks.

**Test data**
- Sample student Lakshmi Prasanna and the demo's sample college. No real student data.
- No screen with keys, secrets or the Vercel dashboard was recorded.

## 1. Build, lint and tests

All passed. The full output is in `proof/checks/phase5-checks.txt`.

| Check | Result |
|---|---|
| App frontend build (`CI=true`, ESLint warnings fail the build) | Compiled successfully |
| `check:build` (no dev tokens or secrets in the build) | OK |
| `i18n:check` (en / te / hi) | OK, 4,265 keys, no untranslated text |
| `diagrams:check` | 238 diagrams parse |
| App frontend unit tests | 31 / 31 |
| App backend tests (structural + unit + integration + QA) | 28 / 28 and 649 / 649 |
| `topics:check` | OK. It lists the AI Basics course, which is still an outline-only draft (unchanged, not part of this list) |
| Secret scan | passed |
| Websites build | Inferexaa 7 pages, Qubirex 7 pages |
| Websites tests | 8 / 8 |

## 2. Fault 1 harness

The harness runs every sample answer through the real Check marker and prints a table.

**The live AI run cannot be done from here.**
- This environment has no Gemini key.
- The preview's three keys returned 429 "quota exceeded" when last measured.
- Without AI, the marker does what it is built to do: it refuses to guess. An answer it cannot mark is kept and the student is asked to try again ("not marked"). It never counts as a pass.

Output files:
- `proof/checks/fault-01-harness-code-only.txt`: what the code-only checks block, with no AI.
- `proof/checks/fault-01-harness-live-no-key.txt`: the live run as it ends without a key.

| Set | Wrong answers rejected | Right answers accepted | Not marked (no AI) | False credit | Wrong answers passed |
|---|---|---|---|---|---|
| py-m2-l2 q1, `range(1, 11)` (Sasi's 20 + 20) | 7 of 20 by code alone; 13 wait for the AI | 0 of 20 (the AI is needed) | 33 | 0 | **0** |
| py-m1-l3 q1, `=` vs `==` | 1 of 5 by code; 4 wait for the AI | 0 of 5 | 9 | 0 | 0 |
| py-m4-l1 q1 | 1 of 5 by code; 4 wait for the AI | 0 of 5 | 9 | 0 | 0 |
| jv-m1-l3 q0, Java operators | 1 of 5 by code; 4 wait for the AI | 0 of 5 | 9 | 0 | 0 |

The code-only checks wrongly block **0 of the 35 correct answers** in these sets, and **0 of 214** across all lessons (measured earlier).

**Pass target: not met yet.** It needs 20 / 20 wrong answers rejected and at least 18 / 20 right answers accepted. The run needs a working Gemini key. Once the quota is raised, run this from `backend/`:

```
GEMINI_API_KEY=… node scripts/check-marking.js
```

Or give this environment a key for generativelanguage.googleapis.com and I will run it.

## 3. Repository search

Command: `git grep -i "qubriex\|[PRICE]"` in both repos, plus `grep -ri` over the folders, build output included. Output: `proof/checks/grep.txt`.

**No "[PRICE]" anywhere.** Two lines still contain "Qubriex", and both are the real name of the GitHub organisation:

```
docs/qa/FIX_REPORT.md:13               https://github.com/Qubriex/MVP_V4/pull/25
docs/qa/PHASE0_TECH_LEAD_STEPS.md:115  git clone --mirror https://github.com/Qubriex/MVP_V4.git
```

They are correct links, and the Fault 3 test allows them on purpose. They will only go away if you rename the GitHub organisation, which is your call: renaming breaks existing clones and links until they are updated.

## 4. Recordings

All recordings are in `proof/recordings/`: one unedited `.webm` per fault plus a `.txt` with what the script measured. The scripts are in `proof/recordings/scripts/`.

- There is about a second between actions. A label at the top names each step and shows each result.
- The label is drawn into the page by the recording script only. It is not part of the app.
- Where the local server cannot do something (no AI key here), a **stand-in reply** is used, and the label says "TEST" on screen.
- The fake microphone used in some recordings is also labelled on screen.

---

### Fault 1: the Check marks by meaning, not keywords

**Status: partly fixed.** The code is done. The live AI test is still to run.

**What changed**
- `backend/core/courses/mark.js`: a new meaning-based marker.
  - Code checks first: too short, "I don't know", copied text, keywords only, and known wrong ideas.
  - Then an AI rubric. A quote the AI cites only counts if the student really wrote it.
  - If the AI cannot answer, the answer is kept and nothing is recorded.
- `data/courses/_marking/rubrics.json`: rubrics for 58 lessons.
- `learning.js` and `Lesson.js` use the "unchecked" result.
- The harness `scripts/check-marking.js` and its answer sets.

**Proof:** `fault-01.webm`
- A wrong answer that uses the right words gets **"Not yet"**, with feedback in Telugu: "explain what happens in full sentences, not just key words".
- A correct Telugu + English answer is **kept, not guessed**: "we couldn't check your answer now, please try again". This is because the local server has no AI key.

**Result**
- Wrong answers passed: 0 of 35.
- Blocked by code alone: 10 of 35.
- Correct answers wrongly blocked: 0 of 214.
- The live accept rate is not measured yet.

**Needs a person:** raise the Gemini quota (billing), then run the harness. The 20 / 20 and 18 / 20 targets can only be confirmed with the AI working.

---

### Fault 2: "[PRICE]" on the pricing page

**Status: fixed.**

**What changed**
- `price.talkToUs` text in en / te / hi.
- `Pricing.js` updated.
- A test that fails on any placeholder in square brackets.

**Proof:** `fault-02.webm` (the pricing page in English, Telugu and Hindi).

**Result:** 0 placeholders on the page in all three languages, and 0 in the repo.

**Needs a person:** nothing.

---

### Fault 3: misspelt domain

**Status: fixed.**

**What changed**
- App: comments, a test and docs. The test allows only links to the GitHub organisation.
- Websites:
  - `packages/brand/sites.js`: each site's address comes from `PUBLIC_QUBIREX_SITE_URL` / `PUBLIC_INFEREXAA_SITE_URL`, defaulting to the working Vercel URLs.
  - Canonical tags, sitemap, Open Graph and `company.js` use it.
  - The Qubirex social-share image was redrawn. The old image showed the misspelt domain; the new one shows no domain.

**Proof:** `fault-03.webm`
- On the Inferexaa site, "Visit the Qubirex site" links to `https://qubirex-website.vercel.app`, and clicking it opens the Qubirex site.
- This sandbox cannot reach vercel.app, so that page is served from the local build of the same site. The label says so.

**Result:** misspelt-domain links on the Inferexaa page: 0. In the Qubirex page's HTML: 0. In the repos: only the 2 GitHub organisation links above.

**Needs a person**
- Tell me which domain the company owns. I have not guessed one.
- Then set the two `PUBLIC_*_SITE_URL` values in Vercel.
- Remove the misspelt domain from the Vercel project's domain list (`docs/qa/FAULT4_PRIVATE_ACCESS.md` has the steps).
- Note: the Qubirex footer link labelled "inferexaa.com" goes to the Vercel URL until the domain is confirmed.

---

### Fault 4: sites and app open to everyone

**Status: partly fixed.** The code and noindex are done. It needs your Vercel setting to switch on.

**What changed**
- A free access-code gate:
  - App: `lib/accessGate.js` + `middleware.js`.
  - Websites: `packages/brand/server/accessGate.js` + `middleware.js`.
- **The gate is off until `ACCESS_GATE_CODE` is set in each Vercel project.**
  - It keeps a cookie for 30 days, so phone and laptop each enter the code once.
  - Pages that machines must reach stay open (did.json, Passport status lists, health, cron).
- noindex on all three: a header plus robots.txt (Disallow) and a meta tag.
- I did not use Vercel's own protection, because on the Hobby plan it costs money (no purchases, per your rules).

**Proof:** `fault-04.webm`
- The same gate code runs locally in front of each server, with a made-up test code.
- In a fresh browser (like a private window), all three ask for the code (HTTP 401, noindex).
- A wrong code is refused. The right code opens the app and sets an HttpOnly cookie.
- The health check stays open.

**Result:** 3 of 3 sites ask for access. Wrong code refused; right code accepted.

**Needs a person**
- Set `ACCESS_GATE_CODE` in the 3 Vercel projects (steps in `docs/qa/FAULT4_PRIVATE_ACCESS.md`).
- Sasi then opens all three on phone and laptop.
- The Inferexaa privacy page still says "Draft for legal review" while the contact form is live. Flagged for you; I did not rewrite the legal text.
- The gate page's Telugu line looked broken in this sandbox because it has no Telugu system font. Phones and laptops have one; please glance at it on a phone.

---

### Fault 5: Ask Qubirex slow or never arrives

**Status: partly fixed.** The code is done. The 20-question timing on mobile data is still to run.

**What changed**
- `core/assist.js`:
  - Skips loading the student's facts for plain study questions.
  - A 60-second cache.
  - Hard limits: first word within 8 seconds, the whole answer within 20.
  - Timings go to the log, never the question text.
- A streaming endpoint, `POST /api/assist/ask/stream`.
- The panel shows "Still working…" at 5 seconds, "Try again" at 25 seconds, and "Answered in X s".
- `/api/help/status` shows the database round-trip time and the server region.

**Proof:** `fault-05.webm`
1. The real local server (no AI key) answers at once that the AI is not set up. It never hangs.
2. A stand-in server that never answers (TEST): "Still working…" at about 5 s, then "Try again" at about 25 s.
3. A stand-in normal reply (TEST): the answer streams in, "Answered in 1.8 s".

**Result**
- Measured on the preview earlier, while a key worked: first word in 1.1 s, done in 1.8 s.
- The database is 1–2 ms from the server (iad1), so moving the region alone would not help.

**Needs a person**
- Raise the Gemini quota. All 3 keys returned 429 "quota exceeded".
- Then ask the 20 loop questions on mobile data. Target: at least 18 answered within 8 s.

---

### Fault 6: spoken challenge offered and "not switched on"

**Status: fixed.**

**What changed**
- One switch, `FEATURE_SPOKEN_CHALLENGE` (default off), in `core/features.js`.
- The server refuses challenge answers while it is off.
- Lesson, Skill and the journey steps hide the Speak box and the advice.
- **Found while recording:** the "what you still need" line on the Passed screen still said "Pass a spoken challenge … Spoken challenges are not switched on yet". It now names only the supervised Day-One test, in en / te / hi (commit f681670).

**Proof:** `fault-06.webm`
- The server reports `spoken_challenge: false`.
- The Passed screen shows no Speak box and no "not switched on" text.
- The local server has no AI key, so the "Passed" reply is a labelled TEST stand-in.

**Result:** Speak box shown: no. "Not switched on" text: no.

**Needs a person**
- A native-speaker check of the shortened te / hi line.
- Turn the switch on only when voice is ready. Pages for colleges still mention spoken challenges as a feature; flagged earlier.

---

### Fault 7: voice page layout

**Status: fixed.**

**What changed:** `Session.js` and `learner.css`.
- The stage scrolls instead of squeezing its contents.
- Typing mode hides the mic and orb and keeps the text box in view.
- On phones the type bar sticks.

**Proof:** `fault-07.webm` (also `frontend/e2e/fault-07-session-layout.mjs`, which passes).

**Result:** at 1280, 790, 768 and 360 px:
- "Tap to start" stays inside its box.
- In typing mode the text box is visible without scrolling.
- Mic controls shown: 0.

**Needs a person:** a quick look on a real small phone. The position of "Speak instead" at 360 px was flagged earlier.

---

### Fault 8: failed-test hint

**Status: fixed (Python).** Java code practice is not covered yet.

**What changed**
- `pythonWorker.js` counts the input lines the program read.
- `grade.js` `whyFailed()` names the real difference: read fewer lines, read more lines, wrong number of lines, an error, or different output.
- Hidden tests show only the reason, never their data.

**Proof:** `fault-08.webm`
- Sasi's `range(1, days)` code shows: "your program read only 3 of the 4 input lines. Look at how many times your loop runs." (shown in Telugu)
- It does not give the full answer.
- The corrected code passes all 6 tests.

**Result:** 5 of 5 failing tests show the "loop runs one time too few" hint. 0 mention zero or negative numbers.

**Needs a person:** a native-speaker check of the new hint lines.

---

### Fault 9: the website Ask box

**Status: fixed.**

**What changed:** `Professor.astro`.
- The free-text box is built only when `PUBLIC_LIVE_MENTOR=true`.
- Otherwise the section shows the sample questions and a "Try the live demo" button to the app's `/demo`.
- en / te / hi text added; the translation sheet was updated.

**Proof:** `fault-09.webm` (English and Telugu pages). "Try the live demo" opens the demo on the local app.

**Result:** free-text boxes: 0. Sample questions: 5 per language.

**Needs a person:** nothing.

---

### Fault 10: voice sends what the box shows

**Status: partly fixed.** The code is done. The real-speaker test is still to do.

**What changed**
- `utils/voice.js` keeps what is shown, including words that are not final yet, and hands it over when the mic stops.
- The heard text goes into the box. The student presses Send; it is never sent automatically.

**Proof:** `fault-10.webm`. A TEST speech input (a fake microphone, labelled on screen) replays:
- Sasi's case, where the last words were still "not final" when the mic stopped;
- a Telugu + English question.

**Result:** heard = box = sent in 2 of 2 cases.

**Needs a person:** a real Telugu speaker asks the 20 loop questions. Target: at least 17 understood, and the sent text always matches the box.

---

### Fault 11: unfinished question gives an error

**Status: fixed.**

**What changed:** `assist.js` `unfinished()`. A question of 2 words or fewer that is not a glossary word gets a "please finish your question" reply in en / te / hi, with an example, and no AI call.

**Proof:** `fault-11.webm`. Spoken "ఎందుకు" (TEST speech input) and typed "for loop" both get the helpful reply.

**Result:** 2 of 2 unfinished questions get the helpful reply. 0 errors.

**Needs a person:** part of the same 20-question test as Fault 10.

---

### Fault 12: mic-blocked message

**Status: fixed.**

**What changed**
- A shared `MicError` component, used on the home page box, the Ask Qubirex panel, the voice lesson, Interview, Welcome, Profile and AnswerBox.
- `voice.js` returns error codes.
- `shared.mic.*` text in en / te / hi.

**Proof:** `fault-12.webm` (also `frontend/e2e/fault-12-mic-blocked.mjs`, which passes). It uses a TEST input that reports "permission blocked".

**Result:** the same message in 3 of 3 places, in English and in Telugu, with "Type instead" offered.

**Needs a person:** nothing.

---

### Fault 13: Telugu voice

**Status: partly fixed.** The code is done. The listening test is for people. No recording.

**What changed**
- `core/voice/providers.js`: one interface for gemini, sarvam and elevenlabs. The live voice is unchanged (gemini, `QBX_VOICE_PROVIDER`).
- `npm run voice:samples`: the same 5 lesson sentences for each voice, as a blind set with a key file. Paid voices need keys plus `--yes-paid`.
- `speechText.js`: code is read aloud with its meaning (`range(1, 6)`, `5 * i` → "5 times i").

**Proof:** no video. The sound cannot be judged in a recording, and no Sarvam or ElevenLabs keys exist here.
- `npm run voice:samples -- --dry-run` lists the 5 sentences.
- Tests: `tests/qa/fault-13.voice-providers.test.js`.

**Result:** 181 of the 2,536 pre-recorded lesson clips change with the read-aloud fix. They need re-recording with `npm run voice:prerender`, which uses Gemini quota, before deploy.

**Needs a person**
- Say yes, and add Sarvam / ElevenLabs keys, if you want the paid samples.
- The blind listening test with 10 or more Telugu speakers.
- The Sarvam and ElevenLabs model names are marked "unconfirmed" (their docs were not reachable from here).

---

### Colour journey (Phase 4)

**Proof:** `colour-journey.webm`. It goes from the Qubirex website, to the demo, to the student home, to the "For loops" lesson, to the Check result ("Not yet"). One cream palette throughout.

**Details:** `docs/qa/COLOUR_AUDIT.md`.

## 5. What blocks Phase 6, the full walkthrough

The prompt says to record the walkthrough only when everything passes. Two things are not passing yet, and both need the Gemini quota:

1. **The Fault 1 harness on the live AI.** Without it, the walkthrough's step "a correct mixed Telugu + English answer must pass" cannot pass.
2. **Ask Qubirex answers** (walkthrough step 6, and the Fault 5 20-question timing).

When the quota is raised, I will:
1. run the harness;
2. re-record Faults 1 and 5 against the preview, after your go-ahead;
3. then record the 1920 × 1080 walkthrough.

## 6. Update, 30 Dec: a live AI run on free-tier keys (stopped early)

The founder supplied free-tier keys from two new Google projects. The third key was from the old project, which was already over its limit. The full result is in `proof/checks/fault-01-harness-live-partial-2026-12-30.txt`.

**The marking works on the real AI.** In the first set (`=` vs `==`, 10 answers):
- 4 of 4 marked wrong answers were rejected, each for the right reason (the swapped meaning W0, the "they are the same" idea W2, and a keywords-only answer).
- 2 of 2 marked correct answers passed, in Telugu-in-English letters and in Telugu script, each with both facts found.
- False credit: 0.

**The run could not finish:**
- **Key 1:** its project hit "429 quota exceeded" after about 10 calls.
- **Key 3:** its project was already over its limit.
- **Key 2:** it works, but it took 54 s to answer a two-word test. Every Check call on it went past the app's 15 s limit.
- Altogether: 17 answers not marked (time-outs), 16 quota switches and 3 "high demand" replies.

The free tier's daily limit and today's slowness make the full 70-answer run impossible on these keys. It needs a billed project, or free-tier keys on a day when the model is quick and each project has a fresh daily allowance.

**What a student would see on such a day:**
- Correct answers took 12–26 s to mark.
- An answer the AI could not mark showed "we couldn't check your answer, please try again" after about 30 s: two 15 s attempts.
- Nothing was wrongly passed.

## 7. Update, 2 Jan: live AI run of Sasi's `range(1, 11)` set

The result is in `proof/checks/fault-01-harness-live-range-2027-01-02.txt`.

**Set-up**
- Free-tier keys from 3 projects, each with a fresh daily allowance.
- **Model:** `gemini-3.5-flash`, set for this run with `GEMINI_MODEL`. The app's default, `gemini-3.6-flash`, took 28 s to over 60 s to answer a two-word test that morning. `gemini-3.5-flash` took about 6 s and `gemini-3.5-flash-lite` under 1 s. The network to Google took 0.25 s, so the delay was the model.

| | Marked | Result |
|---|---|---|
| Wrong answers (20) | 15 | **15 of 15 rejected**, 0 passed. Each had the right reason: the misconception found (W0–W3) or blocked by code (keywords only, "I don't know") |
| Right answers (20) | 3 | 2 passed (Hindi script, English). 1 was judged "partial": #22, "range(1, 11) ante 1 nunchi 10 varaku. Prati i ki 5 * i print cheste 5 va ekkam vastundi" |
| Not marked | 22 | 8 time-outs and "high demand" replies first; then all three projects hit "429 quota exceeded" for the rest of the day |
| False credit | 0 | |

**Reading**
- No wrong answer was ever passed, and no feedback credited words the student did not write.
- The accept rate cannot be judged from 3 marked answers, so the 18 / 20 target is still unproven.
- #22 is a borderline miss. It says "for each i print 5 * i" without naming the loop, and the rubric's second fact says "A for loop goes through each number…".
  - Proposed one-line rubric change, not made yet because it cannot be re-tested today: "For each number i from the range, the table line n * i is printed (usually with a for loop)."

**Findings for the live app**
1. `gemini-3.6-flash` was overloaded on both days tested. Setting `GEMINI_MODEL=gemini-3.5-flash` in Vercel would make the Check and Ask Qubirex much faster. This is the founder's setting to change.
2. The free tier gives roughly 10–20 marking calls per project per day. That is not enough to finish this 70-answer test in one day, let alone for a class.
3. With a slow model, the Check's 15 s limit, tried twice, means some students wait about 30 s and then see "please try again". Raising the limit to 25 s would mark more answers but make students wait longer. This is a product choice.

**Rubric change made (commit e02e6b4).** The range(1, 11) table step now reads: "For each number i from the range, the table line n * i is printed (for example 5 * i), usually with a for loop; saying 'for each i, print 5 * i' is enough."

Re-checked on the live AI the same day (`gemini-3.5-flash`):
- **#22:** now **passes**, with both facts found (F1, F2), in 14.7 s.
- **Wrong answer #12** ("range(1, 11) gives the number 10…"): still **rejected**.
- **Wrong answer #14** ("…print(i) — this prints the table of 5"): not marked. The model was in "high demand" and timed out, so this one still needs re-checking.

The code-only harness is unchanged: 0 right answers blocked.
