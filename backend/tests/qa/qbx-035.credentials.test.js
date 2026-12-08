// QBX-035: no published credentials; test accounts cannot sign in on
// production; remote seeding needs the secret-store password and PIN.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import request from 'supertest';
import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { seedTestData } from '../../scripts/testData.js';
import { freshDb, makeApp } from '../helpers/setup.js';
import { testCredentials, LOCAL_TEST_PASSWORD, LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const REMOTE = { mvp_DATABASE_URL: 'postgresql://u@ep-staging.neon.tech/db' };
let app;
beforeAll(async () => { await freshDb(); app = await makeApp(); await seedTestData({ log: () => {} }); });
afterEach(() => { delete process.env.VERCEL_ENV; delete process.env.QBX_TEST_LOGIN_ALLOWLIST; });

const logins = {
  staff: () => request(app).post('/api/auth/institution/login').send({ email: 'test.institution@qubirex.local', password: LOCAL_TEST_PASSWORD }),
  professor: () => request(app).post('/api/auth/institution/login').send({ email: 'test.professor@qubirex.local', password: LOCAL_TEST_PASSWORD }),
  employer: () => request(app).post('/api/auth/employer/login').send({ email: 'test.employer.verified@qubirex.local', password: LOCAL_TEST_PASSWORD }),
  admin: () => request(app).post('/api/auth/admin/login').send({ email: 'test.admin@qubirex.local', password: LOCAL_TEST_PASSWORD }),
  learner: () => request(app).post('/api/auth/learner/login').send({ learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN })
};

describe('QBX-035 — test-tenant sign-in on production', () => {
  it('every kind of test account signs in outside production', async () => {
    for (const [kind, go] of Object.entries(logins)) expect((await go()).status, kind).toBe(200);
  });
  it('every kind of test account is refused on production', async () => {
    process.env.VERCEL_ENV = 'production';
    for (const [kind, go] of Object.entries(logins)) {
      const r = await go();
      expect(r.status, kind).toBe(403);
      expect(JSON.stringify(r.body)).toMatch(/test_account_refused/);
    }
  });
  it('the optional allow-list lets one named account in on production', async () => {
    process.env.VERCEL_ENV = 'production';
    process.env.QBX_TEST_LOGIN_ALLOWLIST = 'TEST-LRNR-001';
    expect((await logins.learner()).status).toBe(200);
    expect((await logins.admin()).status).toBe(403);
  });
  it('a wrong password is still a plain 401 (the block gives nothing away)', async () => {
    process.env.VERCEL_ENV = 'production';
    const r = await request(app).post('/api/auth/admin/login').send({ email: 'test.admin@qubirex.local', password: 'wrong-password-123' });
    expect(r.status).toBe(401);
  });
});

describe('QBX-035 — credentials come from the secret store for remote databases', () => {
  it('local databases use the local-only values', () => {
    expect(testCredentials({})).toEqual({ password: LOCAL_TEST_PASSWORD, pin: LOCAL_TEST_PIN, local: true });
  });
  it('a remote database without secrets, or with the local values, is refused', () => {
    expect(() => testCredentials(REMOTE)).toThrow(/QBX_TEST_PASSWORD/);
    expect(() => testCredentials({ ...REMOTE, QBX_TEST_PASSWORD: LOCAL_TEST_PASSWORD, QBX_TEST_PIN: LOCAL_TEST_PIN })).toThrow(/local-only/);
    expect(() => testCredentials({ ...REMOTE, QBX_TEST_PASSWORD: 'short', QBX_TEST_PIN: '482913' })).toThrow(/16 characters/);
    expect(() => testCredentials({ ...REMOTE, QBX_TEST_PASSWORD: 'a-long-staging-password-xyz', QBX_TEST_PIN: '123456' })).toThrow(/run or a repeat/);
    expect(testCredentials({ ...REMOTE, QBX_TEST_PASSWORD: 'a-long-staging-password-xyz', QBX_TEST_PIN: '482913' }).local).toBe(false);
  });
  it('the repository secret scan is clean', () => {
    const out = execFileSync('node', [path.join(ROOT, 'backend/scripts/secret-scan.js')], { cwd: ROOT }).toString();
    expect(out).toMatch(/No secrets found/);
  });
});

describe('QBX-035 — published values disabled on the production database', () => {
  it('replaces every test secret on a database marked production, and only there', async () => {
    const dal = await import('../../core/db/dal.js');
    const { up } = await import('../../migrations/0014_disable_published_test_credentials.js');
    const before = await dal.one("SELECT password_hash FROM admin_users WHERE is_test = 1");
    await up(); // this test database is not marked production: nothing changes
    expect((await dal.one("SELECT password_hash FROM admin_users WHERE is_test = 1")).password_hash).toBe(before.password_hash);
    await dal.run("INSERT INTO qbx_database_role (id, role, marked_at) VALUES (1, 'production', ?) ON CONFLICT (id) DO UPDATE SET role = 'production'", dal.nowIso());
    await up();
    expect(await logins.admin().then(r => r.status)).toBe(401);
    expect(await logins.staff().then(r => r.status)).toBe(401);
    expect(await logins.employer().then(r => r.status)).toBe(401);
    expect(await logins.learner().then(r => r.status)).not.toBe(200);
    await dal.run('DELETE FROM qbx_database_role');
  });
});
