# Fix report: QA audit of 8 Dec 2026

Tracks all 40 issues from `Qubirex-Final-Product-and-Educational-QA-Audit-2026-12-08.pdf`.
One row per issue. A row is **Fixed** only when its regression test (named after
the issue) passes in CI. **Waiting on ops** means the code is ready and a person
must change a setting (see the notes).

Status: Open · In progress · Fixed (code) · Waiting on ops · Waiting on founder ·
Waiting on faculty · Fixed · Won't fix

Teams: BE backend · FE frontend · CT content · OPS · SEC (as in the audit, section 3).

Priority is the audit's, except **QBX-032, now P0**: Step 0 showed the keyword
Check grader runs in production too, not only on the test tenant
(`OPEN_QUESTIONS.md`, Q1).

## Phase 0: stop the bleeding (branch `claude/qa-phase-0-isolation`)

| ID | P | Team | Status | PR | Test | Notes |
|---|---|---|---|---|---|---|
| QBX-034 | P1 | OPS / BE | Fixed (code) · Waiting on ops | [#25](https://github.com/Qubriex/MVP_V4/pull/25) | `backend/tests/qa/qbx-034.db-isolation.test.js` | Previews and staging refuse to start on the production database (host list plus a role marker in the database itself); production refuses a database marked staging; migrate and seed scripts refuse a production database without `--production`. Tech lead must create the Neon staging branch and move the Preview variables: `PHASE0_TECH_LEAD_STEPS.md` §1–3. |
| QBX-035 | P1 | SEC / BE | Fixed (code) · Waiting on ops | [#25](https://github.com/Qubriex/MVP_V4/pull/25) | `backend/tests/qa/qbx-035.credentials.test.js` | Test-tenant logins (staff, institution, admin, employer, learner) return 403 on production and raise an `auth.test_login_refused` alert. Published values removed from the tree; local values differ; remote seeding needs `QBX_TEST_PASSWORD`/`QBX_TEST_PIN` from the secret store. `secret-scan.js` added (tree is clean). Rotation and the optional history rewrite are for the tech lead: steps §4–5. |
| QBX-015 | P2 | BE | Fixed (code) | [#25](https://github.com/Qubriex/MVP_V4/pull/25) | `backend/tests/qa/qbx-015.issuer.test.js` | Issuer host now follows the deployment (branch URL on previews, production URL on production), so a preview credential verifies on the preview. Credentials issued outside production carry `TestCredential` and `/verify` shows a "test credential" banner (EN/TE/HI). A single issuer across all of production stays in Phase 2 with QBX-014/001/021. |

## Phase 1: college demonstration (mandatory, audit §3.1)

| ID | P | Team | Status | PR | Test | Notes |
|---|---|---|---|---|---|---|
| QBX-024 | P0 | FE | Open | | `qbx-024.java-demo.test.js` | Demo minimum: label Java "Practice — not graded", never show stored expected output as a run result. Real execution in Phase 2. |
| QBX-032 | **P0** | FE / BE | Open | | `qbx-032.check-label.test.js` | Demo minimum: Check and "I already know this" labelled practice feedback; remove `#pass`/`#fail` forcing outside the test tenant. Real grading in Phase 2. |
| QBX-016 | P1 | BE | Open | | `qbx-016.continue.test.js` | Lesson GET must not write `last_lesson_id` or create `in_progress` rows; Continue opens the first incomplete lesson. |
| QBX-020 | P1 | FE / BE | Open | | `qbx-020.telugu-mixed.test.js` | తెలుగు picks mixed Telugu + English lessons in one tap. |
| QBX-036 | P2 | CT | Open | | `qbx-036.te-artefacts.test.js` | Fix machine-translation artefacts in the lessons shown in the demo (drafts until faculty sign-off, QBX-028). |
| QBX-022 | P2 | CT | Open | | `qbx-022.landing-te.test.js` | The 4 Telugu landing strings. |
| QBX-002 | P2 | FE / BE | Open | | `qbx-002.landing-passport.test.js` | Landing sample Passport rendered from the demo record, so it matches `/verify`. |
| QBX-003 | P2 | BE | Open | | `qbx-003.draft-courses.test.js` | Hide draft courses and draft track assignments from learners. |
| QBX-039 | P2 | OPS | Waiting on ops | | `qbx-039.demo-enabled.test.js` | `DEMO_ENABLED` is set only for Production and the `staging` branch; add the visit deployment, then rehearse all 6 roles. |
| QBX-038 | P2 | FE | Open | | `qbx-038.mentor-gate.test.js` | Never demo the mentor from the scripted tenant; solution text gated until unlock. |
| QBX-025 | P1 | CT | Open | | `qbx-025.task-order.test.js` | Rewrite py-m1-l3 and py-m2-l1 so they don't need functions before they are taught. |
| QBX-027 | P2 | CT | Open | | `qbx-027.starter.test.js` | py-m6-l4 starter contradicts the task. |
| QBX-018 | P2 | FE | Open (if time) | | `qbx-018.run-timeout.test.js` | "Running…" timeout and retry. |
| QBX-019 | P2 | OPS / BE | Open (if time) | | `qbx-019.region.test.js` | Function region `bom1`, warm-up. Full p75 target in Phase 3. |
| QBX-009 | P2 | CT | Open (if time) | | `qbx-009.course-desc-te.test.js` | Telugu course descriptions. |

## Phase 2: student pilot (audit §3.2)

| ID | P | Team | Status | PR | Test | Notes |
|---|---|---|---|---|---|---|
| QBX-024 | P0 | BE / CT | Waiting on founder | | `qbx-024.java-exec.test.js` | Sandboxed Java compile and run, ≥5 I/O tests per task. Options and monthly cost go in `SANDBOX_DECISION.md`; nothing is bought without approval. |
| QBX-032 | P0 | BE / CT | Open | | `qbx-032.check-grading.test.js` | Meaning-based Check grading; grader type logged per attempt. |
| QBX-033 | P1 | BE | Open | | `qbx-033.server-grading.test.js` | Grade on the server; hidden tests never sent to the browser (`GET practice/tests` and the lesson GET both leak today). |
| QBX-028 | P1 | CT | Waiting on faculty | | — | Faculty review of all 58 lessons, EN + TE. Claude may fix code tokens, glossary terms and broken tasks, but marks no lesson reviewed. |
| QBX-037 | P2 | FE / CT | Open | | `qbx-037.feedback-l10n.test.js` | Localise feedback and controls. |
| QBX-026 | P2 | CT / FE | Open | | `qbx-026.quiz-shuffle.test.js` | 4-option shuffled quizzes; lesson GET stops sending answers. |
| QBX-030 | P2 | CT | Open | | `qbx-030.python-tests.test.js` | Robust Python tests with hidden edge cases. |
| QBX-014 | P2 | BE / SEC | Open | | `qbx-014.session-cookie.test.js` | httpOnly session cookie plus CSP. |
| QBX-001 | P2 | BE | Open | | `qbx-001.passport-history.test.js` | Passport dates agree with History. |
| QBX-021 | P2 | BE | Open | | `qbx-021.college-language.test.js` | College default language applied to new learners. |
| QBX-010 | P2 | FE / CT | Open | | `qbx-010.profile-l10n.test.js` | Profile page translated. |
| (mentor) | — | BE / CT | Waiting on founder | | `mentor.rubric.test.js` (mocked) | Real Gemini mentor stays off until billing is confirmed; spend cap, 25-prompt rubric. |
| (portals) | — | QA | Waiting on ops | | — | Faculty, admin and placement test logins on **staging** only, through the password manager. |

## Phase 3: paid deployment (audit §3.3)

| ID | P | Team | Status | PR | Test | Notes |
|---|---|---|---|---|---|---|
| QBX-029 | P2 | CT | Open | | — | Lessons too thin; capstone projects. With QBX-003: publish C, DSA, SQL, JavaScript. |
| QBX-019 | P2 | OPS / BE | Open | | `qbx-019.p75.test.js` | p75 < 800 ms from India at class size on staging. |
| QBX-004 | P3 | FE / BE | Open | | `qbx-004.readiness-numbers.test.js` | |
| QBX-005 | P3 | BE | Open | | `qbx-005.evidence-id.test.js` | |
| QBX-006 | P3 | FE | Open | | `qbx-006.not-found.test.js` | |
| QBX-007 | P3 | FE | Open | | `qbx-007.page-titles.test.js` | |
| QBX-008 | P3 | FE | Open | | `qbx-008.first-paint.test.js` | |
| QBX-011 | P3 | CT | Open | | `qbx-011.te-glossary.test.js` | |
| QBX-012 | P3 | CT | Open | | `qbx-012.half-english.test.js` | |
| QBX-013 | P3 | FE | Open | | `qbx-013.tap-targets.test.js` | |
| QBX-017 | P3 | FE / CT | Open | | `qbx-017.hidden-tests-copy.test.js` | |
| QBX-023 | P3 | FE / CT | Open | | `qbx-023.labels.test.js` | |
| QBX-031 | P3 | CT | Open | | `qbx-031.content-slips.test.js` | |
| QBX-040 | P3 | FE | Open | | `qbx-040.practice-feedback.test.js` | |

## Found while fixing (not in the audit)

| What | Where | Plan |
|---|---|---|
| `#pass` / `#fail` in an answer forces the Check result for test learners | `backend/api/routes/learning.js:217–221` | Phase 1 with QBX-032: test tenant only, never on production. |
| A lesson GET creates `in_progress` rows | lesson `touch()` | Phase 1 with QBX-016. |
| The lesson GET sends quiz answers to the browser | lesson route | Phase 2 with QBX-026/033. |
| The old learner PIN was published as well as the password | docs and scripts, 10 commits | Removed from the tree in Phase 0; rotation in steps §4. |
| Previews do not get `DEMO_ENABLED` | Vercel env | The cause of QBX-039. |
