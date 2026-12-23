// QBX-042: the same student and role show the same readiness number on the
// learner's Readiness page, the college portal and the recruiter portal, and
// the college's totals equal the sum of its students.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import * as dal from '../../core/db/dal.js';
import { freshDb, makeApp } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { readinessView } from '../../core/journey/readiness.js';
import { cohortReadiness } from '../../core/readiness/cohort.js';

let app; let v;
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
beforeAll(async () => {
  await freshDb(); app = await makeApp(); await seedTestData({ log: () => {} });
  process.env.DEMO_ENABLED = 'true'; process.env.DEMO_STARTS_PER_HOUR = '1000';
  const agent = request.agent(app);
  const s = await agent.post('/api/demo/start').send({ persona: 'placement' });
  v = { agent, token: s.body.token, sbx: jwt.decode(s.body.token).sandbox };
}, 120000);
afterAll(() => { delete process.env.DEMO_ENABLED; delete process.env.DEMO_STARTS_PER_HOUR; });
const as = async (persona) => { const s = await v.agent.post('/api/demo/switch').send({ persona }); expect(s.status).toBe(200); return s.body.token; };

describe('QBX-042 one readiness number everywhere', () => {
  it('recruiter candidates show the learner\'s own number for that role', async () => {
    const tok = await as('recruiter');
    const roles = (await v.agent.get('/api/employer/roles').set(bearer(tok))).body;
    expect(roles.length).toBeGreaterThan(0);
    const diffs = [];
    for (const role of roles) {
      const c = (await v.agent.get(`/api/employer/roles/${role.id}/candidates`).set(bearer(tok))).body;
      for (const cand of c.candidates) {
        const el = await dal.one('SELECT el.id AS el_id, el.learner_id AS id, el.engagement_id FROM engagement_learners el WHERE el.id = ?', cand.ref);
        const mine = await readinessView({ id: el.id, el_id: el.el_id, engagement_id: el.engagement_id }, { roleId: role.id });
        if (mine.role?.id !== role.id || mine.role.readiness !== cand.readiness) diffs.push(`${role.title} ${cand.code}: recruiter ${cand.readiness}, learner ${mine.role?.id === role.id ? mine.role.readiness : 'role missing'}`);
      }
    }
    expect(diffs).toEqual([]);
  });

  it('the college grid shows the learner\'s own number for the same role; totals add up', async () => {
    const tok = await as('placement');
    const home = (await v.agent.get('/api/institution/command-centre').set(bearer(tok))).body;
    const engs = await dal.all("SELECT e.* FROM engagements e JOIN institutions i ON i.id = e.institution_id WHERE i.name LIKE 'Sample Engineering College%' AND i.id LIKE ?", `%${v.sbx}%`);
    expect(engs.length).toBeGreaterThan(0);
    const diffs = []; let ready = 0; let total = 0;
    for (const e of engs) {
      const rows = await cohortReadiness(e);
      for (const r of rows) {
        total += 1; if (r.band === 'ready') ready += 1;
        const el = await dal.one('SELECT learner_id AS id, engagement_id FROM engagement_learners WHERE id = ?', r.el_id);
        const mine = await readinessView({ id: el.id, el_id: r.el_id, engagement_id: el.engagement_id });
        // Round 3: the college reads the student's own best-fitting role (any source).
        const best = mine.best_fit[0];
        if (r.role !== (best?.title || null) || r.readiness !== (best?.readiness || 0)) diffs.push(`${r.name}: college ${r.role} ${r.readiness}, learner ${best?.title} ${best?.readiness}`);
      }
    }
    expect(diffs).toEqual([]);
    expect(home.scoreboard.ready).toBe(ready);
    expect(home.scoreboard.total).toBe(total);
  });
});
