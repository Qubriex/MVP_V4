// QBX-001: each Passport skill's "last shown" date is the latest entry for
// that skill in Attempt history, and both use the same skill names.
import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';

let me;
const get = (p) => me.agent.get(`/api/learner${p}`);

beforeAll(async () => {
  await freshDb();
  const app = await makeApp();
  await seedTestData({ log: () => {} });
  me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-J-S7', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
}, 60000);

describe('QBX-001 — Passport and History agree', () => {
  it('the Passport date is the latest History entry, under the same name', async () => {
    const passport = (await get('/passport')).body;
    const history = (await get('/history')).body.attempts;
    const skills = (passport.skills || []).filter(s => s.last_demonstrated && !s.course);
    expect(skills.length).toBeGreaterThan(0);
    const historyNames = new Set(history.map(h => h.skill));
    for (const s of skills) {
      expect(historyNames.has(s.name), `${s.name} is named the same in History`).toBe(true);
      const latest = history.filter(h => h.skill === s.name).map(h => String(h.date).slice(0, 10)).sort().pop();
      expect(latest, s.name).toBe(String(s.last_demonstrated).slice(0, 10));
    }
  });
  it('History lists reviews, not only checks', async () => {
    const kinds = new Set((await get('/history')).body.attempts.map(h => h.kind));
    expect(kinds.has('check')).toBe(true);
    expect(kinds.has('review')).toBe(true);
  });
});
