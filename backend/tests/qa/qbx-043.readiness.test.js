// QBX-043: "Readiness for a role" answered HTTP 500 for the demo learner.
// The page must load (200) for every demo persona and for a brand-new learner.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { freshDb, makeApp, seedInstitution, login, PIN } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import * as dal from '../../core/db/dal.js';
import { readinessView } from '../../core/journey/readiness.js';

let app;
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
beforeAll(async () => {
  await freshDb(); app = await makeApp(); await seedTestData({ log: () => {} });
  process.env.DEMO_ENABLED = 'true'; process.env.DEMO_STARTS_PER_HOUR = '1000';
}, 120000);
afterAll(() => { delete process.env.DEMO_ENABLED; delete process.env.DEMO_STARTS_PER_HOUR; });

describe('QBX-043 readiness never errors', () => {
  for (const persona of ['lakshmi', 'arjun']) {
    it(`demo ${persona}: /api/learner/readiness answers 200`, async () => {
      const agent = request.agent(app);
      const s = await agent.post('/api/demo/start').send({ persona });
      expect(s.status).toBe(201);
      const r = await agent.get('/api/learner/readiness').set(bearer(s.body.token));
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      expect(Array.isArray(r.body.roles)).toBe(true);
      for (const role of r.body.roles) {
        const one = await agent.get(`/api/learner/readiness?role=${encodeURIComponent(role.id)}`).set(bearer(s.body.token));
        expect(one.status, `${role.id} ${JSON.stringify(one.body)}`).toBe(200);
      }
    });
  }
  it('every seeded learner (test stages and demo worlds) gets a readiness view', async () => {
    const rows = await dal.all(`SELECT el.id AS el_id, el.learner_id AS id FROM engagement_learners el`);
    expect(rows.length).toBeGreaterThan(5);
    for (const u of rows) {
      const v = await readinessView({ id: u.id, el_id: u.el_id });
      expect(Array.isArray(v.roles), u.id).toBe(true);
    }
  });
  it('a learner whose saved roles are NULL, "null" or not a list still gets 200', async () => {
    const u = await dal.one("SELECT el.id AS el_id, el.learner_id AS id FROM engagement_learners el LIMIT 1");
    for (const bad of [null, 'null', '{"a":1}', 'not json', '[null, 3]']) {
      await dal.run('UPDATE learner_profiles SET target_roles = ? WHERE learner_id = ?', bad, u.id);
      await expect(readinessView({ id: u.id, el_id: u.el_id })).resolves.toHaveProperty('roles');
    }
  });
  it('a brand-new learner with no attempts gets 200', async () => {
    const inst = await seedInstitution('qbx043');
    const t = (await login(app, '/api/auth/learner/login', { learner_ref: inst.learnerRef, join_code: inst.joinCode, pin: PIN })).token;
    const r = await request(app).get('/api/learner/readiness').set(bearer(t));
    expect(r.status, JSON.stringify(r.body)).toBe(200);
  });
});
