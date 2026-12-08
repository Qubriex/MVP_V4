# Step 0: the audit's open questions, answered from the code

Audit: *Qubirex MVP: Final QA and Educational Audit (Developer Edition)*, 8 December 2026
(`docs/qa/Qubirex-Final-Product-and-Educational-QA-Audit-2026-12-08.pdf`). Answered on
8 December 2026 by reading the code at commit `86f1f5a` and the Vercel project settings
(read only; values of secrets were not read). Nothing was changed for this step.

`edu-audit-log.md` was not attached; ask the auditor for it.

## 1. Production Check grader: same keyword grader? **Yes. QBX-032 is P0.**

- `POST /api/learner/lessons/:id/check/answer` → `answerCheck()`
  (`backend/api/routes/learnerCourses.js:115` → `backend/core/courses/learning.js:245`).
- `POST …/testout` ("I already know this") → `testOut()` (`learning.js:283`).
- Both grade with `gradeAnswer()` (`learning.js:200–209`): an answer passes when it contains
  ≥60% of the lesson's keyword groups (plain substring match) and has ≥6 words. Meaning is
  never checked, so "// adds, % multiplies, == stores" passes on py-m1-l3.
- There is **no separate production grader**: no AI, no scripted grader. The only test-tenant
  difference is `forced()` (`learning.js:217–221`): a test learner may type `#pass` / `#fail`.
- A passed Check is what creates a lesson label (`lessonFacts()`, `learning.js:58–63`), so a
  keyword answer earns Partial, and counts towards Confirmed, **in production too**.
- The skill-path written practice (`backend/core/journey/skills.js:164`) is also regex-graded.

## 2. Does `POST …/practice` re-run the code? **No. QBX-033 is confirmed.**

- `recordPractice()` (`learning.js:158–171`) counts `results` from the browser and passes when
  every `r.passed === true` and the count equals the number of tests. `code` is stored, never run.
- `GET …/practice/tests` (`learnerCourses.js:109–113`) returns `lesson.task.tests` whole:
  hidden inputs, expected values and the Java regexes.
- So a crafted `POST {results:[{passed:true},…]}` passes any exercise and unlocks the Check.
- Java: `frontend/src/utils/codeRunner.js:15, 27–35` checks Java by regex in the browser and
  returns the stored `expectedOutput` as if it were the program's output (QBX-024).

## 3. Does a lesson GET update `last_lesson_id`? **Yes. Root cause of QBX-016.**

- `GET /api/learner/lessons/:id` calls `openLesson()` (`learnerCourses.js:82`) → `touch()`
  (`learning.js:120–128`), which inserts an `in_progress` row and writes
  `learner_courses.last_lesson_id`.
- `/courses/mine` (`learning.js:115`) sends Continue to `last_lesson_id` when that lesson is
  `in_progress`, so merely *viewing* m8-l1 makes Continue open m8-l1. `/courses` uses
  `courseProgress().next_lesson_id` (first not-done lesson), hence the disagreement.

## 4. Do quick-quiz answers feed labels or the Passport? **No.**

- Lesson quick quizzes are marked in the browser; the answers are in the lesson GET
  (`parts.quick[].answer`) and nothing is posted back.
- Skill-path `quick` items are saved to `practice_attempts` (`skills.js:148–155`), not to
  evidence, so they do not move labels. Labels come only from a passed Check / test-out
  (lessons) and from evidence records (skill path).
- Still to fix (QBX-026): the answer is sent to the browser before the learner answers.

## 5. Why two `/api/learner/tts` calls per mentor answer? Which service is billed?

- By design: the voice speaks a reply part by part and fetches the next part while the current
  one plays (`frontend/src/utils/voice.js:5–7, 98–101`, `MAX_IN_FLIGHT = 2`). A two-sentence
  answer makes two calls; audio is cached on the server (`gateway.js:308`) and in the page.
- Engine: Gemini text-to-speech through `synthesize()` (`backend/core/ai/gateway.js:262`),
  using `GEMINI_API_KEY_2` (VOICE; `GEMINI_API_KEY_3` is the backup), Google project
  711146201037. **Billing for that project is for the founder to confirm.**
- Fix in Phase 1 (QBX-038): speak only when the learner presses play.

## Where the test tenant and scripted mentor are switched on

| Switch | Where | Effect |
|---|---|---|
| `institutions.is_test` / `employers.is_test` / `admin_users.is_test` | migration `0007_test_tenant_and_dev_audit.js:34–36`; set by `backend/scripts/testData.js` | Marks the test tenant |
| Test learner context | `backend/api/middleware/auth.js:235–252` | Every request by a test learner runs with `testLearner: true` and a tutor mode |
| Tutor mode | `backend/core/journey/controls.js:43`; env `TEST_TUTOR` | Default `scripted` for test learners; `live` from the `/dev` panel or `TEST_TUTOR=live` |
| Scripted tutor tasks | `backend/core/ai/gateway.js:59, 65` | TEACH.diagnosis, TEACH.instruction, TEACH.doubt, EVIDENCE.conceptItem, EVAL.mastery |
| Ask Qubirex | `backend/core/courses/ask.js:49` | Scripted unless the tutor is live and a Gemini key is set |
| `#pass` / `#fail` answers | `learning.js:217–221`, `backend/core/journey/forced.js:9`, `skills.js:159` | Test learners can force a Check result |
| Test accounts created | `backend/vercel/autoConfig.js:70–80` when `QBX_SEED_TEST_DATA=1` | Creates the accounts listed in `docs/README.md` |
| Developer login `/dev` | `backend/core/devLogin.js:4–29`, `backend/api/routes/dev.js` | `DEV_LOGIN_ENABLED=true` + `DEV_LOGIN_SECRET` |
| Public demo `/demo` | `backend/api/routes/demo.js:17, 50` | `DEMO_ENABLED=true` |
| Admin data side | `backend/core/testTenant.js:78–86`, `backend/api/routes/admin.js:27` | A test admin sees only test-tenant data |

## Database variables in each Vercel environment (names only)

| Variable | Production | Preview (all branches) | Preview (`staging` branch) | Development |
|---|---|---|---|---|
| `mvp_DATABASE_URL`, `mvp_POSTGRES_URL`, `mvp_PG*`, … (one Neon store, `store_hKo0enRPfaYwcBqF`) | ✓ | ✓ (same store) | ✓ (same store) | – |
| `DATABASE_URL` / `POSTGRES_URL` | – | – | – | – |
| `QBX_SEED_TEST_DATA=1` | – | ✓ | ✓ | – |
| `DEMO_ENABLED=true` | ✓ | – | ✓ | – |
| `DEV_LOGIN_ENABLED`, `DEV_LOGIN_SECRET` | – | – | ✓ | – |

The app takes the first `*_DATABASE_URL` it finds (`backend/vercel/autoConfig.js:26–40`), so
**Production, every Preview and staging all use the same database** (QBX-034), and every
Preview deployment creates the published test accounts in it (QBX-035).

**Why `/demo` was off on the tested deployment (QBX-039):** `DEMO_ENABLED` is set for
Production and the `staging` branch only, not for other Preview branches such as the one audited.

## Found in passing (not in the audit)

1. **Test learners can force any Check result by typing `#pass`** (`learning.js:217–221`).
   It is test-tenant only, but test accounts sign in on production (QBX-035), so it is reachable there.
2. **Opening a lesson creates an `in_progress` row** (`touch()`), so "lessons started" counts
   include lessons that were only looked at. This affects college dashboards, not just Continue.
3. **The lesson GET sends the quick-quiz answers** with the questions (also QBX-026).
