// QBX-034 (round 2): an admin-only readout of which environment and database
// this is, so the founder can check that preview and production differ. The
// database host appears only as a short hash; no secret is ever returned.
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { freshDb, makeApp, seedAdmin, seedInstitution, login, PASSWORD, PIN } from '../helpers/setup.js';

let app; let admin; let learner;
beforeAll(async () => {
  await freshDb(); app = await makeApp();
  await seedAdmin();
  admin = (await login(app, '/api/auth/admin/login', { email: 'root@qubirex.test', password: PASSWORD })).token;
  const inst = await seedInstitution('qbx034');
  learner = (await login(app, '/api/auth/learner/login', { learner_ref: inst.learnerRef, join_code: inst.joinCode, pin: PIN })).token;
}, 60000);

describe('QBX-034 /api/admin/env-check', () => {
  it('is not public and not for learners', async () => {
    expect((await request(app).get('/api/admin/env-check')).status).toBe(401);
    expect((await request(app).get('/api/admin/env-check').set('Authorization', `Bearer ${learner}`)).status).toBe(403);
  });
  it('tells an admin the environment, database role, a host hash and the switches, with no secret', async () => {
    const r = await request(app).get('/api/admin/env-check').set('Authorization', `Bearer ${admin}`);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ environment: expect.any(String), database_host_hash: expect.any(String), dev_login_enabled: expect.any(Boolean), demo_enabled: expect.any(Boolean), test_accounts_can_sign_in: expect.any(Boolean) });
    expect(JSON.stringify(r.body)).not.toMatch(/postgres(ql)?:\/\/|password|secret|neon\.tech/i);
  });
});
