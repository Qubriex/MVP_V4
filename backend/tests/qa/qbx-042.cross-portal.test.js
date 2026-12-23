// QBX-042 (round 3): one readiness and one meaning of "Verified" for the same
// student and role on the learner's, the college's and the recruiter's pages,
// checked on the public demo world (the setup of the Round 3 report).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { seedTestData } from '../../scripts/testData.js';
import { freshDb, makeApp } from '../helpers/setup.js';

let app; let v; let role; let candidates; let mine; let passport; let board;
const ENV = ['DEMO_ENABLED', 'DEMO_STARTS_PER_HOUR'];

beforeAll(async () => {
  await freshDb();
  app = await makeApp();
  await seedTestData({ log: () => {} });
  process.env.DEMO_ENABLED = 'true'; process.env.DEMO_STARTS_PER_HOUR = '1000';
  const agent = request.agent(app);
  const start = await agent.post('/api/demo/start').send({ persona: 'recruiter' });
  expect(start.status, JSON.stringify(start.body)).toBe(201);
  v = { agent, token: start.body.token, sbx: jwt.decode(start.body.token).sandbox };
  const as = () => ({ Authorization: `Bearer ${v.token}` });
  const sw = async (p) => { const s = await agent.post('/api/demo/switch').send({ persona: p }); expect(s.status).toBe(200); v.token = s.body.token; };
  const roles = (await request(app).get('/api/employer/roles').set(as())).body;
  role = (roles.roles || roles).find(r => /react/i.test(r.title)) || (roles.roles || roles)[0];
  candidates = (await request(app).get(`/api/employer/roles/${role.id}/candidates`).set(as())).body.candidates;
  await sw('lakshmi');
  mine = (await request(app).get(`/api/learner/readiness?role=${role.id}`).set(as())).body;
  passport = (await request(app).get('/api/learner/passport').set(as())).body;
  await sw('placement');
  board = (await request(app).get('/api/institution/board-report').set(as())).body;
}, 180000);
afterAll(() => ENV.forEach(k => delete process.env[k]));

describe('QBX-042 the same student and role on every page', () => {
  it('the recruiter sees the readiness Lakshmi sees for the same role', () => {
    const lakshmi = candidates.find(c => /l01$/i.test(c.ref || '') || /lakshmi/i.test(c.name || ''));
    expect(lakshmi, JSON.stringify(candidates.map(c => c.ref))).toBeTruthy();
    expect(lakshmi.readiness).toBe(mine.role.readiness);
    expect(lakshmi.band_label || lakshmi.band).toBeTruthy();
  });
  it('"Verified" is never shown for a skill the Passport calls Partial', () => {
    const labels = (passport.skills || passport.lines || []).map(s => s.label);
    expect(labels.length).toBeGreaterThan(0);
    if (!labels.includes('Confirmed')) {
      expect(mine.role.skills.filter(s => s.verified)).toEqual([]);
      for (const c of candidates) expect(c.verified || []).toEqual([]);
    }
    for (const s of mine.role.skills) expect(s.status_label).toBe({ verified: 'Verified', partly: 'Partly shown', not_yet: 'Not yet' }[s.status]);
  });
  it('"No skills short" only when every required skill is shown and meets the bar', () => {
    const below = mine.role.skills.filter(s => s.required && (s.status === 'not_yet' || s.you < s.employers)).map(s => s.name);
    expect(mine.role.short.sort()).toEqual(below.sort());
  });
  it('the college counts a student Ready when their best-fitting role is Ready (the Round 3 contradiction)', () => {
    const collegeReady = board.cohorts.reduce((a, c) => a + c.ready, 0);
    const recruiterReady = candidates.filter(c => (c.band_label || '') === 'Ready').length;
    expect(collegeReady).toBeGreaterThanOrEqual(recruiterReady);
    if (recruiterReady) expect(collegeReady).toBeGreaterThan(0);
    // Lakshmi's best-fitting role on her own page is the one the college reads.
    expect(mine.best_fit[0].readiness).toBeGreaterThanOrEqual(mine.role.readiness);
  });
  it('a student counted Ready anywhere has readiness >= 80 on the same function', () => {
    for (const c of candidates) expect((c.band_label || '') === 'Ready').toBe(c.readiness >= 80);
    expect(mine.role.band_label === 'Ready').toBe(mine.role.readiness >= 80);
  });
});
