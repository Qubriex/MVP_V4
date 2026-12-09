# Verify pack: things you can check yourself (round 2)

For the items the tester could not test. Each section has simple steps and what you should see.
Nothing here needs a password from this document, and nothing changes data.

---

## QBX-034: staging and production use different databases

1. Sign in as a **real admin** on production: <https://mvp-v4.vercel.app/admin/login>.
2. Open <https://mvp-v4.vercel.app/api/admin/env-check> in the same browser tab.
   You should see `"environment": "production"`, `"database_role": "production"`,
   `"dev_login_enabled": false`, `"test_accounts_can_sign_in": false` and a
   `"database_host_hash"` (12 letters and digits).
3. Do the same on the staging preview (the latest *Preview* deployment in Vercel; sign in with
   the staging admin). You should see `"environment": "preview"`, `"database_role": "staging"` and
   a **different** `database_host_hash`.

Different hashes mean different databases. The page never shows the database address or a password,
and it refuses anyone who is not an admin.

---

## QBX-035: the old published test passwords no longer work

1. Take the old test password and PIN from your own notes (they are no longer in the code).
2. On any computer with Node 20+, in the repository folder:

   ```
   BASE=https://mvp-v4.vercel.app QBX_OLD_TEST_PASSWORD='…' QBX_OLD_TEST_PIN='…' node backend/scripts/verify-old-credentials.js
   ```
3. Every line should say **✓ refused** (401 or 403). The script never prints the values.

Why it is refused twice over: migration `0014_disable_published_test_credentials` replaced every
test account's password and PIN on the production database with random ones, and production refuses
test accounts even with the right password.

Secret scan: `node backend/scripts/secret-scan.js` reports **clean** for the current files.
`--history` finds the old test password in **5 old commits**. Those values are rotated and useless;
rewriting history is optional (`docs/qa/PHASE0_TECH_LEAD_STEPS.md` §5).

---

## QBX-032: the lesson Check (without Gemini)

1. Which grader is in use: every Check attempt stores `grader: "rules_v3"` (see
   `backend/core/courses/learning.js`, `GRADER`). The answer screen also returns it.
2. The 40-answer set: `docs/qa/CHECK_ANSWER_SET.md`. For each of the 58 Checks, 20 correct
   paraphrases and 20 keyword-rich wrong answers were graded:
   - correct answers passed: **1085 / 1160 (94%)**;
   - wrong answers failed: **837 / 1160 (72%)**.

   Run it again any time: `node backend/scripts/check-answer-set.js`.
3. What it cannot catch: a wrong answer that swaps the meanings of two ideas in plain words (for
   example “a tuple gives the change”). That needs the AI rubric, which is ready but waits for your
   Gemini billing approval.

---

## QBX-038: the real AI mentor (without Gemini)

1. The solution-leak guard: `backend/tests/qa/qbx-038.mentor-gate.test.js` checks that no full
   solution is given before it unlocks, for the scripted mentor and for the reply of a live model
   (the same filter runs on both).
2. The 25-prompt acceptance set (round-1 report, Appendix B) is a script:
   `node backend/scripts/mentor-acceptance.js` runs it against the **staging** key and writes a
   report for you to score. It refuses to run against production.
3. Before turning the live mentor on: confirm billing, then tell us the daily and monthly call caps
   (`QBX_AI_DAILY_CALL_CAP`, `QBX_AI_MONTHLY_CALL_CAP`). Today production has Gemini keys and **no cap**.

---

## QBX-028: faculty review

1. Admin overview → card **“Lessons reviewed by faculty (Telugu)”** shows `0 / 58` today.
2. Give the lecturer `docs/qa/review-pack/README.md` (one page of instructions, the glossary, the
   order) and the lesson files. They mark each lesson in the app (Topics → lesson → Mark reviewed),
   and the counter goes up. Test and demo colleges never count.

---

## QBX-024 / QBX-041: Java grading (you can try it in 2 minutes)

On the staging preview, as Lakshmi: Java → Module 1 → Lesson 3 *Operators* → Practice.

| Paste this `isLeap` body | Change `main` to | Expected |
|---|---|---|
| `return year % 4 == 0 \|\| (year % 100 != 0 && year % 400 == 0);` | `System.out.println(isLeap(2024));` | Fail: `isLeap(1900) → expected false, got true` |
| the same wrong body | `System.out.println("true false true");` | **Fail** (main is not graded) |
| `return (year % 4 == 0 && year % 100 != 0) \|\| year % 400 == 0;` | leave the starter `main` | **Pass** |
| `return (year % 4 == 0 && !(year % 100 == 0)) \|\| year % 400 == 0;` | anything | **Pass** (no regex blocks it) |

The integrity suite (`backend/tests/qa/qbx-024-041.integrity.test.js`) does the same for all 75 tasks
on every CI run.
