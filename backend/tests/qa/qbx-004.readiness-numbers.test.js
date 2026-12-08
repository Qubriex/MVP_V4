// QBX-004: one readiness function: the same job shows the same readiness on
// the Readiness page, the Jobs hub, the job list and the job's own page.
import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import * as market from '../../core/market/sampleMarket.js';

let me;
const get = (p) => me.agent.get(`/api${p}`);
beforeAll(async () => {
  await freshDb(); const app = await makeApp(); await seedTestData({ log: () => {} });
  me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-J-S7', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
}, 60000);

describe('QBX-004 — readiness is the same everywhere', () => {
  it('a market role scores the same on Readiness, the Jobs hub and the job page', async () => {
    const view = (await get('/learner/readiness')).body;
    const hub = (await get('/learner/jobs-hub')).body;
    let compared = 0;
    for (const role of (view.roles || []).filter(r => String(r.id).startsWith('market:'))) {
      const jobId = role.id.slice('market:'.length);
      const post = (hub.posts || []).find(p => p.id === jobId);
      const page = (await get(`/market/jobs/${jobId}`)).body;
      if (post) { expect(post.readiness, role.title).toBe(role.readiness); compared += 1; }
      if (page?.gap) expect(page.gap.match, role.title).toBe(role.readiness);
    }
    expect(compared).toBeGreaterThan(0);
    expect(market.JOBS.length).toBeGreaterThan(0);
  });
});
