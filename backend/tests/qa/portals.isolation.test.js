// Audit §3.2 item 19 (portals): a college's staff can never read another
// college's cohorts, students or records. Every institution GET route that
// takes an ID is called by college A's admin and professor with college B's
// IDs; none may answer with B's data.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { freshDb, makeApp, login, seedInstitution, seedPathway, PASSWORD } from '../helpers/setup.js';

const spec = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../openapi.json'), 'utf8'));
const routes = Object.entries(spec.paths).filter(([p, v]) => p.startsWith('/api/institution') && v.get && p.includes('{'))
  .flatMap(([p]) => p.split(','));
let app; let A; let B;

beforeAll(async () => {
  await freshDb(); app = await makeApp();
  A = await seedInstitution('a'); await seedPathway(A);
  B = await seedInstitution('b'); await seedPathway(B);
}, 60000);

const leaks = (body) => /learner-b|REF-b|eng-b|el-b|inst-b|\[Institution name\] b/.test(typeof body === 'string' ? body : JSON.stringify(body || ''));

describe('portals — one college cannot read another', () => {
  for (const who of ['admin', 'prof']) {
    it(`${who} of college A gets nothing of college B from any of ${routes.length} routes`, async () => {
      const me = await login(app, '/api/auth/institution/login', { email: who === 'admin' ? A.adminEmail : A.profEmail, password: PASSWORD });
      const bad = [];
      for (const r of routes) {
        const url = r.replace('{id}', B.engagementId).replace('{elId}', B.elId);
        const res = await me.agent.get(url);
        if (res.status === 200 && leaks(res.text)) bad.push(`${r} → ${res.status}`);
        if (res.status >= 500) bad.push(`${r} → ${res.status} (server error)`);
      }
      expect(bad).toEqual([]);
    }, 120000);
  }
  it('college A sees its own cohort (the routes work)', async () => {
    const me = await login(app, '/api/auth/institution/login', { email: A.adminEmail, password: PASSWORD });
    expect((await me.agent.get(`/api/institution/engagements/${A.engagementId}`)).status).toBe(200);
  });
});
