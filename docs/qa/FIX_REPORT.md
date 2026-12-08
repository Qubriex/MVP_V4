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
