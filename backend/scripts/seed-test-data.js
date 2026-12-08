// scripts/seed-test-data.js — LOCAL TEST ACCOUNTS for clicking through the whole site.
//
// Creates (or resets) one institution login and one learner login, with a
// small Full-Stack programme so every institution and learner page has data:
//
//   Institution  http://localhost:3000/login
//     Email:     test.institution@qubirex.local
//     Password:  (local: scripts/testCredentials.js; remote: QBX_TEST_PASSWORD)
//
//   Professor    http://localhost:3000/login   (sees only the test cohort)
//     Email:     test.professor@qubirex.local
//     Password:  (local: scripts/testCredentials.js; remote: QBX_TEST_PASSWORD)
//
//   Employer     http://localhost:3000/employer/login
//     Email:     test.employer@qubirex.local
//     Password:  (local: scripts/testCredentials.js; remote: QBX_TEST_PASSWORD)     (company verification: pending)
//     Email:     test.employer.verified@qubirex.local   (verified; same password)
//
//   Admin        http://localhost:3000/admin/login   (Qubirex platform staff)
//     Email:     test.admin@qubirex.local
//     Password:  (local: scripts/testCredentials.js; remote: QBX_TEST_PASSWORD)
//
//   Learner      http://localhost:3000/learner-login
//     Learner reference: TEST-LRNR-001
//     Join code:         QX-FSD-T01   (the old Engagement ID below also works)
//     Engagement ID:     4a4c13c4-989e-4c03-b636-3bdba7fd1025
//     PIN:               (local: scripts/testCredentials.js; remote: QBX_TEST_PIN)
//     Also TEST-LRNR-HI1 (Hindi cohort, join code QX-FSD-T02) and
//     TEST-LRNR-NEW (first time, QX-FSD-T01), same PIN.
//
// All of it is the test tenant (backend/core/testTenant.js): flagged is_test,
// never shown to real users and never counted with real data. /dev opens
// these accounts in one click when DEV_LOGIN_ENABLED=true.
//
// Safe to run repeatedly: rows use fixed IDs, and the password and PIN are
// reset to the values above on every run. Refuses to run with
// NODE_ENV=production — these credentials are public in the repo.
//
// Usage (from backend/):  npm run seed:test
import 'dotenv/config';
import { initDb } from '../db/init.js';
import { close as closeDb } from '../core/db/dal.js';
import { ensureSigningKey } from '../core/return/signing.js';
import { seedTestData } from './testData.js';

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed test accounts with NODE_ENV=production.');
  process.exit(1);
}
// A remote database (e.g. a Vercel/Neon staging database) is seeded only when
// asked for explicitly, never when it is marked "production" (QBX-034/035), and
// only with QBX_TEST_PASSWORD / QBX_TEST_PIN from the secret store.
const remoteUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (remoteUrl && !/@(localhost|127\.0\.0\.1)[:/]/.test(remoteUrl) && process.env.QBX_SEED_REMOTE !== '1') {
  console.error('DATABASE_URL points at a remote database.');
  console.error('seed only a staging or preview database, and confirm with QBX_SEED_REMOTE=1.');
  process.exit(1);
}

import { assertScriptMayWrite } from '../core/deployEnv.js';
import { testCredentials } from './testCredentials.js';
try { testCredentials(); } catch (err) { console.error(err.message); process.exit(1); }
if (remoteUrl) {
  try { await assertScriptMayWrite({ purpose: 'the test-account seed' }); } catch (err) { console.error(err.message); await closeDb(); process.exit(1); }
}
await initDb();
// Against a deployed database, sign with the deployment's own key (D-030),
// so the seeded Mastery Log verifies like any other.
if (remoteUrl) await ensureSigningKey();
try {
  await seedTestData();
} finally {
  await closeDb();
}
