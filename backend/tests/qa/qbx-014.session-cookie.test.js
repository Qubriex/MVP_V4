// QBX-014: the session token is never kept where scripts can read it (only
// in the httpOnly cookie), cookie sessions need the CSRF header for changes,
// and every page is served with a strict Content-Security-Policy.
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { freshDb, makeApp } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let app;
beforeAll(async () => { await freshDb(); app = await makeApp(); await seedTestData({ log: () => {} }); }, 60000);

describe('QBX-014 — session and CSP', () => {
  it('the frontend never stores the token', () => {
    expect(read('frontend/src/context/AuthContext.js')).not.toMatch(/setItem\('qubirex_token'/);
    expect(read('frontend/src/utils/api.js')).not.toMatch(/getItem\('qubirex_token'\)/);
  });
  it('the session cookie is httpOnly and SameSite=Strict; a change needs the CSRF header', async () => {
    const agent = request.agent(app);
    const r = await agent.post('/api/auth/learner/login').send({ learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
    const cookies = r.headers['set-cookie'].join('\n');
    expect(cookies).toMatch(/qbx_session=[^;]+;[^\n]*HttpOnly/i);
    expect(cookies).toMatch(/qbx_session=[^;]+;[^\n]*SameSite=Strict/i);
    expect((await agent.get('/api/learner/learning-language')).status).toBe(200);
    expect((await agent.put('/api/learner/learning-language').send({ value: 'english' })).status).toBe(403);
    expect((await agent.put('/api/learner/learning-language').set('X-CSRF-Token', r.body.csrf_token).send({ value: 'english' })).status).toBe(200);
  });
  it('pages are served with a Content-Security-Policy that forbids inline scripts', () => {
    const v = JSON.parse(read('vercel.json'));
    const page = v.headers.find(h => h.source === '/(.*)').headers.find(h => h.key === 'Content-Security-Policy').value;
    expect(page).toMatch(/script-src 'self'/);
    expect(page).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(page).toMatch(/frame-ancestors 'none'/);
    expect(read('frontend/public/index.html')).not.toMatch(/<script>(?!\s*<\/script>)/);
  });
});
