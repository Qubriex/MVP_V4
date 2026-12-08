# Phase 0: steps for the tech lead

These are the steps that need a person with Vercel, Neon and GitHub admin rights.
The code in the Phase 0 PR is ready for them, but it cannot do them itself.
Do them in this order. Nothing here should take more than about 2 hours.

> **Read before merging.** Once the Phase 0 PR is deployed, any **Preview or
> staging** deployment that still points at the production database **refuses
> to start**, on purpose. Production keeps working. So do steps 1–3 first, or
> straight after merging, so previews come back on the staging database.

Never paste a password, API key or connection string into chat, a PR, an issue
or a commit. Use the Vercel and Neon dashboards, or a password manager.

---

## 1. Create a staging database (Neon)

1. In Neon, open the project behind the Vercel store `store_hKo0enRPfaYwcBqF`.
2. Create a **branch** called `staging` from the production branch (fast), or a
   separate database (cleaner). Either is fine.
   - A branch copies today's production data, which includes real learners. If
     that is not acceptable, create the branch with **"schema only"** or a fresh
     database. The app runs its migrations and seeds the test tenant on first start.
3. Copy the staging connection string (pooled) into your password manager. Do
   not paste it anywhere else.

## 2. Point Preview at staging (Vercel → mvp-v4 → Settings → Environment Variables)

| Variable | Production | Preview (all branches, including `staging`) |
|---|---|---|
| The `mvp_*` database variables (from the Neon integration) | keep | **remove Preview** from their targets |
| `DATABASE_URL` | — (not needed, the `mvp_*` ones are used) | **add**: the staging connection string, marked Sensitive |
| `QBX_DATABASE_ROLE` | — | **add**: `staging` |
| `QBX_PRODUCTION_DB_HOSTS` | add: the production host name(s), comma separated, no password (for example `ep-xxxx.ap-southeast-1.aws.neon.tech`) | add: the same value |
| `QBX_SEED_TEST_DATA` | must not be set | `1` (now safe: it seeds staging only) |
| `QBX_TEST_PASSWORD` | must not be set | **add**: a new random value, at least 16 characters, marked Sensitive |
| `QBX_TEST_PIN` | must not be set | **add**: 6 random digits (not a run like 123456 or a repeat), marked Sensitive |
| `DEMO_ENABLED` | keep | add `1` to Preview too if testers should use `/demo` on previews (QBX-039) |

Notes:
- The host name is not a secret; it is the part after `@` and before `/` in the
  connection string. Listing it lets the code refuse a preview that is still
  connected to production, even before the role marker exists.
- The Neon integration can re-add Preview to the `mvp_*` variables if it is
  reconnected. Check the targets after any change to the integration.
- Give `QBX_TEST_PASSWORD` / `QBX_TEST_PIN` to the auditor and testers through
  the password manager, never by chat or email.

## 3. Redeploy and check

1. Redeploy **Production**. The first start marks the production database as
   `production` (table `qbx_database_role`). From then on, a preview connected
   to it refuses to start, and production refuses a database marked `staging`.
2. Redeploy the latest **Preview** and the `staging` branch. They should start,
   mark the staging database as `staging` and seed the test tenant.
3. Check:
   - Production: sign in with any test account → **403 "test_account_refused"**.
   - Preview: sign in with the test account using the new password → works.
   - Preview: issue a credential and open `/verify/...` → yellow "test
     credential" banner, issuer host is the preview's own host (QBX-015).
   - Runtime logs on Production: no `auth.test_login_refused` alerts other than
     your own check.

## 4. Rotate what was published (QBX-035)

The old test password and the old learner PIN were written in the docs and
scripts, so treat them as public.

1. On **production**, either delete the test tenant rows, or leave them: since
   this PR, test accounts cannot sign in on production at all (unless named in
   `QBX_TEST_LOGIN_ALLOWLIST`, which should stay unset). Recommended: run on the
   production database, in the Neon SQL editor, after a backup:
   ```sql
   -- every test account gets an unusable password hash, so even a later code
   -- change cannot reopen them with the published values
   UPDATE institutions      SET password_hash = 'disabled' WHERE is_test = 1;
   UPDATE institution_users SET password_hash = 'disabled' WHERE institution_id IN (SELECT id FROM institutions WHERE is_test = 1);
   UPDATE employer_users    SET password_hash = 'disabled' WHERE employer_id    IN (SELECT id FROM employers    WHERE is_test = 1);
   UPDATE admin_users       SET password_hash = 'disabled' WHERE is_test = 1;
   UPDATE learners          SET pin_hash      = NULL       WHERE institution_id IN (SELECT id FROM institutions WHERE is_test = 1);
   ```
   (`'disabled'` is not a valid bcrypt hash, so no password matches it. A learner
   with no PIN is told to use their invite link.)
2. If any **real** person (staff, admin) ever used the published password for
   their own account, reset theirs too.
3. Rotate any key that has ever been shared in a chat or a document, even if it
   is not in git: Gemini keys (`GEMINI_API_KEY`, `GEMINI_API_KEY_2`),
   `JWT_SECRET`, the Neon password. The history scan below found **no real API
   keys** in git, only the test password and PIN.

## 5. Clean the git history (optional but recommended)

`node backend/scripts/secret-scan.js --history` lists every commit that holds a
password literal (file and line only, never the value). Today it lists:

| Commit | File | What |
|---|---|---|
| `9a90daa` | `frontend/e2e/no-ugly-errors.mjs` | old test password |
| `7fdcf41` | `frontend/e2e/screens.mjs`, `frontend/e2e/smoke.mjs` | old test password |
| `fec98fa` | `backend/scripts/testData.js` | old test password |
| `b9b781b` | `backend/scripts/seed-test-data.js` | old test password |

The old learner PIN is in these commits too (the scanner does not flag 6-digit
numbers): `7fdcf41`, `07b5b10`, `773a23c`, `c01953a`, `6f26fa0`, `bc6524a`,
`858892e`, `b1ae66d`, `9a90daa`, `f6054f7`, and the docs before this PR.

Rewriting history changes every commit ID and breaks every open branch and
clone, so **do it once, after the open PRs are merged, and tell everyone first.**
Claude has not run this and will not force-push.

```bash
# On your own machine, in a fresh mirror clone (never in your working copy)
pip install git-filter-repo
git clone --mirror https://github.com/Qubriex/MVP_V4.git mvp_v4-clean.git
cd mvp_v4-clean.git

# Write the replacements file yourself, from your password manager.
# One line per old value; nothing on the right of ==> means "replace with ***REMOVED***".
#   literal:<old test password>==>***REMOVED***
#   literal:<old learner PIN>==>***REMOVED***
${EDITOR:-nano} ../replacements.txt

git filter-repo --replace-text ../replacements.txt
git push --force --mirror origin     # tech lead only, after telling the team
rm ../replacements.txt
```

After the push:
- Everyone re-clones (or `git fetch && git reset --hard origin/<branch>` on
  branches with nothing unpushed).
- Ask GitHub support to purge cached views of the old commits if the repo was
  ever public, and check forks.
- Rotating the values (step 4) is what actually protects production; the
  rewrite only stops the old values being found by reading history.

## 6. Stop it happening again

- CI: add `node backend/scripts/secret-scan.js` as a step (it exits non-zero on
  a finding). It runs in under a second.
- Test credentials for remote databases now come only from `QBX_TEST_PASSWORD`
  / `QBX_TEST_PIN`. The seed script refuses to run against a remote database
  without them, and refuses to use the local values there.

## When you are done

Reply on the Phase 0 PR (or to the founder) with:
- [ ] Staging database created; Preview and `staging` branch use it
- [ ] `QBX_DATABASE_ROLE`, `QBX_PRODUCTION_DB_HOSTS`, `QBX_TEST_PASSWORD`, `QBX_TEST_PIN` set
- [ ] Production redeployed; test login on production returns 403
- [ ] Old test password and PIN disabled on production
- [ ] History rewrite: done / scheduled for (date) / not doing
- [ ] Secret scan added to CI

Phase 1 starts after this list is confirmed.
