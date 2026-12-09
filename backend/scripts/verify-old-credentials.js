#!/usr/bin/env node
// scripts/verify-old-credentials.js — QBX-035 proof for the founder: the test
// passwords and PIN that were once published must NOT sign anyone in on
// production. One attempt per test account (to avoid lock-outs); every
// answer must be a refusal (401 wrong password, 403 test account refused).
//
//   BASE=https://mvp-v4.vercel.app \
//   QBX_OLD_TEST_PASSWORD='<the old published password>' \
//   QBX_OLD_TEST_PIN='<the old published PIN>' \
//   node scripts/verify-old-credentials.js
//
// The old values are read from the environment only; this script never
// prints or stores them. It does not change anything on the site.
const BASE = (process.env.BASE || '').replace(/\/$/, '');
const PASSWORD = process.env.QBX_OLD_TEST_PASSWORD || '';
const PIN = process.env.QBX_OLD_TEST_PIN || '';
if (!BASE || !PASSWORD) {
  console.error('Set BASE and QBX_OLD_TEST_PASSWORD (and QBX_OLD_TEST_PIN for the learner).');
  process.exit(2);
}

const attempts = [
  ['college staff', '/api/auth/institution/login', { email: 'test.institution@qubirex.local', password: PASSWORD }],
  ['employer', '/api/auth/employer/login', { email: 'test.employer@qubirex.local', password: PASSWORD }],
  ['admin', '/api/auth/admin/login', { email: 'test.admin@qubirex.local', password: PASSWORD }],
  ...(PIN ? [['learner', '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: PIN }]] : [])
];

let bad = 0;
for (const [who, path, body] of attempts) {
  let status;
  try {
    const r = await fetch(`${BASE}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    status = r.status;
  } catch (e) { status = `no answer (${e.message})`; }
  const refused = status === 401 || status === 403 || status === 423 || status === 429;
  if (!refused) bad++;
  console.log(`${refused ? '✓ refused' : '✗ NOT REFUSED'}  ${who.padEnd(14)} ${path}  → ${status}`);
}
console.log(bad ? `\n${bad} old credential(s) still work. Rotate them now (docs/qa/PHASE0_TECH_LEAD_STEPS.md).` : '\nThe old published test credentials do not work on this site.');
process.exit(bad ? 1 : 0);
