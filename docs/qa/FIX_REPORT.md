# Fix report: QA audit of 8 Dec 2026

All 40 issues from `Qubirex-Final-Product-and-Educational-QA-Audit-2026-12-08.pdf`.
Each fixed issue has a regression test named after it in `backend/tests/qa/` (run in
CI by `npm run test:rest`) unless the note says where else.

Status: **Fixed** (code and test in place) · **Fixed, needs sign-off** (a person must
confirm: faculty, or the founder) · **Open** (not done; reason given).

Content changes (lesson text, quizzes, tasks, translations) are **drafts until a
faculty member signs them off** (QBX-028). No lesson has been marked reviewed.

Branches: Phase 0 in PR [#25](https://github.com/Qubriex/MVP_V4/pull/25)
(`claude/qa-phase-0-isolation`); everything after it on `claude/qa-phase-1-demo`.

## Round 3 (regression test of 22 Dec 2026)

Tester's result on the live build: 6 fixed and verified (QBX-024, 041, 043, 032, the QBX-036 slip,
request forgery), QBX-042 still open (raised to P1), QBX-028 open, QBX-044 open, 4 new (QBX-045 to 048).
Branch: `claude/learner-side-updates-vthycg`. Release notes and the retest list:
`docs/qa/RELEASE_2026-12-23.md`.

### Fixed this round

| ID | Status | Test | What changed |
|---|---|---|---|
| QBX-045 (P1, security) | Fixed in code, **needs a founder action** | `tests/integration/passport.test.js` (QBX-045 block) | **Root cause:** production had no issuer set, so it took the project's production domain, a misspelt domain (q-u-b-r-i-e-x .com). That domain is attached to the Vercel project but was never bought: it has no DNS records of its own and Vercel lists it as misconfigured. **Now:** `QBX_ISSUER_HOST` sets the issuer. Before signing a real Passport, production fetches `https://<issuer>/.well-known/did.json` and refuses (HTTP 503, `issuer_unverified`) unless it names the same DID and lists our signing key, so a typo or an unowned domain can no longer be used. Demo Passports are not affected. `GET /api/admin/env-check` → `issuer` shows the issuer, where it came from, whether it resolves and whether issuing is blocked. `GET /api/admin/passports/issuer` lists real Passports signed under another issuer; `POST /api/admin/passports/issuer/reissue {"confirm": true}` reissues them (same Evidence ID, next version) and revokes the old version. **Until the founder sets `QBX_ISSUER_HOST` to a domain we own that serves this app, production issues no real Passports.** |
| QBX-042 (P1) | Fixed | `qbx-042.cross-portal.test.js` (new, on the demo world), `qbx-042.readiness-consistency.test.js` | **Root cause:** "Verified" meant "mastered lessons cover 60% of the skill", while the Passport labels the same skills Partial; and the college counted each student against the cohort's target roles, not the student's best-fitting role. **Now** one module (`core/readiness/skillCredit.js`) gives each job skill a status for every portal. **Verified:** Confirmed Passport nodes cover at least 60% of it. **Partly shown:** mastered (Partial) nodes do. **Not yet:** otherwise. Credit uses the spec's `readiness.labelValue`: Confirmed 1, Partial 0.8 × the share mastered. Readiness is capped at 59 (`readiness.caps.mustHaveUnmet`) while a required skill is Not yet. "Skills short" lists every required skill that is Not yet or below what employers ask, so "No skills short" cannot appear next to a gap. The college's "ready for their best-fitting role" now uses the student's own best-fitting role. On the demo world, Lakshmi and the recruiter both see **74, Nearly ready** for Frontend developer (React), with React short (75 against 100 asked). The college shows 2 Ready, 3 Nearly ready and 7 Building, and no skill is shown as Verified while the Passport is all Partial. Screens: "Verified" / "Partly shown" on the Readiness page, the recruiter's candidates and pipeline (en, te, hi). |
| QBX-046 (P2) | Fixed | `qbx-046.check-rubric.test.js`, `qbx-032.check-grading.test.js` | Each of the 116 Check questions and 58 spoken challenges has its **own rubric**: the ideas that question asks about (`scripts/check-rubrics.js` writes them into the course data and checks them in CI). The grader finds the asked question by its text, in any language, or by shared words after a language switch. Feedback names only that question's ideas. **174 hand-written correct answers**, one per question and challenge, all pass (`tests/qa/fixtures/check-model-answers.json`); the old grader passed 110 of them. Grader `rules_v4`. Fixes found with those answers: plurals and verb forms ("returns", "nouns") now count; short "x and y" pieces stay in their clause; a conjunction that is a lesson keyword ("while") no longer splits answers; a keyword dump is told apart from an explanation by spacing; a denied subject ("X does not give…") is not credited. |
| QBX-047 (P2) | Fixed | `qbx-047.mentor-debug.test.js`, `mentor.acceptance.test.js` | "Ask Professor Qubirex" reads code pasted into the question and names its actual bug, in the learner's language (`core/courses/diagnose.js`; static checks, nothing is run). Python: `input()` used in maths, joined or repeated as text, or compared with a number; `=` in a condition; a missing colon; `print` without brackets; a name used before it has a value. Java: `==` on Strings, a missing semicolon, a decimal in an `int`, `=` in a condition. "Give me the full code to copy and submit" (en/te/hi) gets "no full solution yet" with the first hint, never another lesson. After it unlocks, the learner is pointed to it under Practise. **12 of 12** debug prompts are diagnosed (Round 3 prompt 3, the 25-prompt set's code prompts and common course bugs); correct code gets no finding. A debug question without code lists the lesson's mistakes and asks for the code. |
| QBX-044 (P3) | Fixed | `qbx-044-048.content.test.js` | The Telugu/Hindi + English mix keeps an English term once: "Operators", "For loops", "Methods", not "operators (Operators)". Lists and Sets titles no longer repeat the term in the source either. 0 of 150 titles repeat. |
| QBX-048 (P3) | Fixed | same | py-m1-l3's visible test is "edge case: 7 shared by 7". No visible test may be named "hidden" (CI). |
| QBX-049 (P3, new) | Fixed | screenshots at 390 / 412 / 430 px | Found while recording the launch reel: on a phone the voice session's "Learning in" picker covered the lesson title and the clock. On phones it now shows only its icon and a short select. |

### Machine answer set (`CHECK_ANSWER_SET.md`, now run over all 116 questions)

| | Round 2 (first question only) | Round 3 (every question) |
|---|---|---|
| Correct paraphrases passed | 1085 / 1160 (94%) | 2097 / 2320 (90%) |
| Wrong answers failed | 836 / 1160 (72%) | 1599 / 2320 (69%) |

By kind of wrong answer, Round 3, for rubrics built from lesson keywords only / rubrics that add a question's own ideas:
- Keyword lists: 99% / 87% failed.
- Negated meanings: 38% / 82% (Round 2: 28%).
- Off-topic, copied or "I do not know": 99% / 98%.
- **Swapped meanings: 41% / 10%** (Round 2: 64%). A rule grader cannot tell "the number of rows gives the column" from the right way round when both ideas are the question's own. The AI rubric run, once Gemini billing is approved, is the fix.

### Still open after round 3

| ID | Why | Who |
|---|---|---|
| QBX-045 config | Production must get `QBX_ISSUER_HOST` set to a domain Inferexaa owns that points to this app, once the founder confirms which domain the company owns and it is connected (today `mvp-v4.vercel.app`). Until then real Passports are not issued. Remove the misspelt domain from the Vercel project (fault 3 of Sasi's fix list). | Founder |
| QBX-028 | 0 of 58 lessons faculty-reviewed. The review pack is ready (`docs/qa/review-pack/`). | Faculty |
| QBX-034 / 035 | The staging share link expired on 10 Dec; someone on our side signs in with the test password and sends a new link. | Founder |
| QBX-040, 003, 015, 029–031, 037 | Not retested in round 3. | Tester |
| Readiness weight | With Partial at 0.8 (the spec's value), a student whose skills are all Partial and fully covered reaches exactly 80, Ready. Two demo students do. If "Ready" should need Confirmed skills, lower `readiness.labelValue.Partial` in secure-config: a setting, no code change. | Founder |
| Session "Tap to start" | The label sits across the bottom border of its box on phones (seen while recording; older than this round). | Next round |

## Round 2 (regression test of 9 Dec 2026)

Tester's result on the 9 Dec build: 24 fixed and verified, 9 partly fixed, 1 not fixed, 6 not
tested, 4 new. Evidence videos: `docs/qa/regression-2026-12-09/`. Branch: `claude/qa-round-2`.
Release notes and the retest list: `docs/qa/RELEASE_2026-12-09.md`. Things the founder can
check without the tester: `docs/qa/VERIFY_PACK.md`.

### Fixed this round

| ID | Status | Test | What changed |
|---|---|---|---|
| QBX-043 (P1, new) | Fixed | `qbx-043.readiness.test.js`, e2e `page-smoke.mjs` | Readiness for a role answered 500 for the demo learner. **Root cause:** `learner_profiles.target_roles` is NULL for demo learners; `JSON.parse(null)` gives null and `.map` threw. The bug was already there before round 1 (the same test fails on the 8 Dec code); round 2 was the first time the page was opened as Lakshmi. Now any NULL or non-list value is an empty list; the page has an empty state, a translated error screen with Try again, and every server error carries a short **error ID** that matches the server log. |
| QBX-024 (P0) | Fixed | `qbx-024-041.integrity.test.js` | Java method tasks are graded by **calling the learner's method from a hidden grader class**; the learner's `main` is never run for them, so printing the expected text cannot pass. The grader swaps `System.out` before any learner code runs and only its own code base may write the real output (JVM policy); a one-time nonce tags its result lines. Program tasks run with several inputs. |
| QBX-041 (P1, new) | Fixed | same | Correct solutions no longer depend on the output format of `main`. Regex checks (`uses % 100`) are **tips only**, never blocking: `!(year % 100 == 0)` passes. Every Java task has ≥ 5 tests (≥ 3 visible, ≥ 2 hidden; `isLeap`: 1900, 2000, 2023, 2024, 2100, 1600). One result line per test (`isLeap(1900) → false`). Task text in en/te/hi says what is graded. |
| QBX-042 (new) | Fixed | `qbx-042.readiness-consistency.test.js` | **One rule for a verified skill** (mastered nodes cover ≥ 60% of it) on the learner page, college grid and home, recruiter search and job matches; before, the college and recruiter counted 30%. The same student and role now show the same number on all three portals; the college's totals equal the sum of its students. Every count says what it counts (“ready (80+) for their best-fitting role”, “at your target for this role”), with a How-it's-counted note on both portals. |
| QBX-037 | Fixed, needs sign-off | `qbx-037.te-plural-endings.test.js` | “విలువలుపై” came from the full-Telugu converter; plurals now take the oblique form before every case ending (విలువలపై). Scan of all 2,283 Telugu lesson strings: no other slip. |
| QBX-023 | Fixed | `npm run i18n:check`, e2e `page-smoke.mjs` | Demo inbox, module test/project, cheat sheet, editor, band names, college home cards, benchmark and passport notes in Telugu and Hindi. The i18n check now fails when a te/hi value is still the English text. |
| QBX-032 | Improved; AI part waits for billing | `qbx-032.check-grading.test.js`, `docs/qa/CHECK_ANSWER_SET.md` | Rule grader `rules_v3`: a denied meaning and a bare list of words are not explanations. 40-answer set per Check (58 × 40): correct passed 94%, keyword-rich wrong failed 72% (was 60%). Meanings swapped between ideas in plain words need the AI rubric. |
| QBX-028 | Tooling done; review open | `qbx-028.review-progress.test.js` | Review pack `docs/qa/review-pack/` (58 lessons, EN / TE+EN / full Telugu side by side, the 12 corrected lessons first, glossary, checklist) and the founder's counter “Lessons reviewed by faculty (Telugu): x / 58” on the admin overview. Nothing is marked reviewed. |
| QBX-034 | Verifiable | `qbx-034.env-check.test.js` | Admin-only `/api/admin/env-check`: environment, database role, a hash of the database host, test/dev/demo switches, AI caps. Preview and production show different hashes. |
| QBX-035 | Verifiable | `scripts/verify-old-credentials.js` | A script the founder runs with the old published values (from his own notes, never stored) that expects every sign-in to be refused. Secret scan: files clean; git history still holds the old test password in 5 commits (rotated and useless; rewrite optional). |

### Exercise-integrity suite (all 75 tasks: 58 lessons + 17 projects)

For every Python and Java task, with the real server grader: the reference passes; three different
correct answers pass (other logic, reformatted, a different `main` or extra code); small
mutations of the reference fail (Java 68 of 70 caught, Python 47 of 50; the rest change nothing);
a “print the expected text” cheat fails; the unchanged starter fails. **75 / 75 pass.** Python tasks
now also have ≥ 3 visible and ≥ 2 hidden tests. The suite found two real test gaps, now fixed:
jv-m9-project did not test the 0, 35 and 100 boundaries.

### Stop-regression checks added

- `e2e/page-smoke.mjs` (in CI): 6 demo personas × 3 languages × every menu page: no 5xx, no
  “Something went wrong”, no raw {placeholder}, no English sentence in Telugu/Hindi.
  **225 / 225 pages clean**; screenshots in `docs/qa/smoke/2026-12-09/` and as a CI artifact.
- Integrity suite, cross-portal readiness test, Telugu plural scan, i18n “still English” rule.
- Round-2 verified items are guarded by the round-1 tests: hidden tests never sent and
  server re-grading (`qbx-033`), Continue opens M1-L1 (`qbx-016`), the తెలుగు prompt (`qbx-020`,
  e2e learner-topics), code identifiers (`qbx-036`), Passport = /verify (`qbx-001`, `qbx-002`).

### Still open after round 2

| What | Who acts |
|---|---|
| Faculty review of 58 lessons (QBX-028) | Founder names a Telugu-medium lecturer; lecturer uses the review pack |
| Real Gemini mentor and AI Check rubric (QBX-038, QBX-032) | Founder confirms billing and the daily/monthly call caps |
| QBX-044 (the fourth new issue) | Founder sends the written report: only the videos were attached |
| More practice per lesson, trace tables, placement sets (QBX-029) | Content writing plus faculty review |
| p75 < 800 ms from India (QBX-019) | Move database and functions to Singapore (plan below) |
| The company's own domain shows the site | Founder adds the DNS records at the registrar |

## Round 1 (audit of 8 Dec 2026)

## P0

| ID | Status | Test | What changed |
|---|---|---|---|
| QBX-024 | Fixed | `qbx-024.java-exec.test.js` | Java is compiled and run on the server in its own JVM: empty environment, Java security manager with a policy allowing only its own scratch folder, 64 MB heap, time limit. A small Temurin 21 runtime is built at deploy time (no paid service). Programs must print the right output; a forged "all passed" is ignored. Example "Run" shows real output. All 39 Java solutions pass and all starters fail. Verified live on the staging preview. Java tasks still have one output test plus structure tests each; ≥5 I/O tests per task is open (see below). |
| QBX-032 | Fixed | `qbx-032.check-grading.test.js` | The Check grades meaning: each idea must be explained in words, a symbol described with another idea's meaning is a misconception, copying the question does not count, grader logged per attempt (`rules_v2`), `#pass` never honoured on production. The audit's answer "// adds, % multiplies, == stores" fails. |

## P1

| ID | Status | Test | What changed |
|---|---|---|---|
| QBX-016 | Fixed | `qbx-016.continue.test.js` | Opening a lesson writes nothing; Continue opens the first lesson not done. |
| QBX-020 | Fixed | `qbx-020.telugu-mixed.test.js` | Switching the screen to తెలుగు/हिंदी offers "Also show lessons in తెలుగు + English?" (one tap). |
| QBX-025 | Fixed, needs sign-off | `qbx-025.task-order.test.js` | py-m1-l3, py-m2-l1..l4 and the Module 2 project are read-and-print programs (no functions before Module 3), ≥5 tests each. |
| QBX-028 | **Open: needs faculty** | — | A Telugu-medium lecturer must review all 58 lessons (EN + TE). Nothing is marked reviewed. Claude cannot do this. |
| QBX-033 | Fixed | `qbx-033.server-grading.test.js` | Practice and projects graded on the server (Python in a locked Pyodide worker); browser results ignored; hidden tests never sent. Verified live. |
| QBX-034 | Fixed | `qbx-034.db-isolation.test.js` | Separate Neon staging database `qubirex-staging` (free plan) connected to Preview only; production variables limited to Production; previews refuse a production database; production refuses a staging one. Verified live. |
| QBX-035 | Fixed | `qbx-035.credentials.test.js` | Test accounts cannot sign in on production; published password and PIN removed; migration 0014 replaces every test secret on the production database; staging test credentials are random and stored in Vercel (readable by the owner); secret scan in CI. The old values remain in git history (rewrite optional, see `PHASE0_TECH_LEAD_STEPS.md` §5). |

## P2

| ID | Status | Test | What changed |
|---|---|---|---|
| QBX-001 | Fixed | `qbx-001.passport-history.test.js` | History lists every demonstration the Passport counts, under the Passport's skill names. |
| QBX-002 | Fixed | `frontend/src/utils/demoPassport.test.js` | Landing card and `/verify/QBX-DEMO-0000` draw from one record. |
| QBX-003 | Fixed | `qbx-003.draft-courses.test.js` | Draft courses are "Coming soon": no lessons, cannot be opened, added or assigned. |
| QBX-009 | Fixed, needs sign-off | `qbx-009.course-desc-te.test.js` | Course titles and levels in Telugu and Hindi. |
| QBX-010 | Fixed | `qbx-010.profile-l10n.test.js` | Profile page fully translated; city capitalised. |
| QBX-014 | Fixed | `qbx-014.session-cookie.test.js` | Token only in the httpOnly cookie; CSRF on changes; strict Content-Security-Policy (no inline scripts), nosniff, X-Frame-Options. Verified live in a browser. |
| QBX-015 | Fixed | `qbx-015.issuer.test.js` | Issuer follows the deployment; preview credentials marked as test. |
| QBX-018 | Fixed | e2e `learner-topics.mjs` (offline step) | Offline or a dropped run ends in "Could not run your code…" with Try again. |
| QBX-019 | Partly fixed | `qbx-019.region.test.js` | Server-Timing on every API answer; production kept awake in Indian college hours. Measured 60–300 ms server-side. **Open:** p75 < 800 ms from India needs the database and functions moved to Singapore (a production data migration; plan below). |
| QBX-021 | Fixed | `qbx-020.telugu-mixed.test.js` | New learners get the college language mixed with English; source shown. |
| QBX-022 | Fixed, needs sign-off | `qbx-022.landing-te.test.js` | The four landing strings, and "employers" no longer translated as owners/landlords (95 strings). |
| QBX-026 | Fixed, needs sign-off | `qbx-026.quiz-shuffle.test.js` | Four options per question (233 new wrong options); shuffled per learner; answer checked on the server. Longest option is the answer in 13% (was 60%). |
| QBX-027 | Fixed | `qbx-025.task-order.test.js` | py-m6-l4 starter stores `_marks`. |
| QBX-029 | **Open (content)** | — | The capstone exists (Student results app, both courses). Open: trace tables, ≥3 graded tasks per lesson (~116 new exercises in 3 languages), placement problem sets. Weeks of writing plus faculty review. |
| QBX-030 | Fixed | `qbx-030.python-tests.test.js` | Numbers compared by value (30 = 30.0); every task has a hidden edge case. |
| QBX-036 | Fixed, needs sign-off | `qbx-036.te-artefacts.test.js` | Code inside sentences protected in pure Telugu/Hindi; case → కేస్; = stores (నిల్వ). |
| QBX-037 | Fixed, needs sign-off | `qbx-037.feedback-l10n.test.js` | Results and errors in the learning language; Telugu/Hindi titles. |
| QBX-038 | Fixed | `qbx-038.mentor-gate.test.js`, `mentor.acceptance.test.js` | Lesson questions answer what was asked; never the solution before it unlocks; four leaking examples replaced; voice only on request. |
| QBX-039 | Fixed | (Vercel setting) | `DEMO_ENABLED` on for every preview (was on for production only). |

## P3

| ID | Status | Test | What changed |
|---|---|---|---|
| QBX-004 | Fixed | `qbx-004.readiness-numbers.test.js` | One readiness function for Readiness, Jobs and job pages; "1 more skill". |
| QBX-005 | Fixed | `p3-ui.test.js` | QBX-DEMO-0000 shown as a sample credential. |
| QBX-006 | Fixed | `qbx-006-007.routes.test.js` | Unknown addresses answer 404 with a page and a link home. |
| QBX-007 | Fixed | `qbx-006-007.routes.test.js` | Every page has its own title. |
| QBX-008 | Fixed | `p3-ui.test.js` | No raw placeholders; dashboard skeleton until data loads. |
| QBX-011 | Fixed, needs sign-off | `qbx-011-012-023.te-terms.test.js` | One term per concept (చెక్, పునశ్చరణ, సమీక్ష). |
| QBX-012 | Fixed | `qbx-011-012-023.te-terms.test.js` | No English sentences on History and topic pages. |
| QBX-013 | Fixed | `p3-ui.test.js` | Controls at least 24 px tall. |
| QBX-017 | Fixed | `qbx-017-040.practice-feedback.test.js` | "1 hidden test"; mistake example fixed. |
| QBX-023 | Fixed | `qbx-011-012-023.te-terms.test.js` | Topics → అంశాలు/विषय; lesson names kept in page titles. |
| QBX-031 | Fixed, needs sign-off | `qbx-031.content-slips.test.js` | The seven slips corrected. |
| QBX-040 | Fixed | `qbx-017-040.practice-feedback.test.js` | One syntax message; last hints are steps; stale results cleared; failed test-out explained. |

## Audit §3.2 / §3.3 items that are not single issues

| Item | Status | Notes |
|---|---|---|
| AI mentor | Ready, **off until billing is confirmed** | Spend caps (`QBX_AI_DAILY_CALL_CAP`, `QBX_AI_MONTHLY_CALL_CAP`); Appendix B prompts pass on the scripted tutor; `scripts/mentor-acceptance.js` runs the 25-prompt acceptance set on staging and writes a report for human scoring. |
| Portals | Fixed | `portals.isolation.test.js`: no college can read another's cohorts, students or records through any of 22 institution routes. |
| Java ≥5 I/O tests per task | Open | Each Java task has the output test plus structure tests; more inputs per task needs content work. |
| Independent security review | Open | Must be done by an outside reviewer. |
| Publish C, DSA, SQL, JavaScript | Open | Content (weeks) plus faculty review; shown as "Coming soon" meanwhile. |
| DPDP consent and grievance flow | Open | Not tested end to end in this round. |
| p75 < 800 ms from India | Open | Plan: create a Neon database in Singapore, copy production data in a maintenance window, set the function region to `sin1`, then measure from India. |

## Found while fixing (not in the audit)

| What | Fixed in |
|---|---|
| `#pass` / `#fail` forced Check results for test learners | QBX-032 (never on production) |
| A lesson GET created `in_progress` rows | QBX-016 |
| Quiz answers were sent with the lesson | QBX-026 |
| The old learner PIN was published as well as the password | QBX-035 |
| CI never ran `tests/qa` and had no secret scan | QBX-035 |
| Lesson text gave away four exercise answers ("another example") | QBX-038 |
| Ten last hints were the whole answer | QBX-040 |
| Mid-sentence code translated in pure Telugu/Hindi | QBX-036 |
| On a Java newer than 23 the grader would run without its sandbox; now refused | QBX-024 |
