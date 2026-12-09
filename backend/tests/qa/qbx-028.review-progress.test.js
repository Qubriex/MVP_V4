// QBX-028 (round 2): the founder's progress counter "Reviewed: x / 58".
// Only a real college's faculty marking a lesson Reviewed counts; test and
// demo colleges never do, and nothing is reviewed by default.
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import * as dal from '../../core/db/dal.js';
import { freshDb, makeApp, seedAdmin, seedInstitution, login, PASSWORD } from '../helpers/setup.js';

let app; let admin; let real;
const get = () => request(app).get('/api/admin/content-review').set('Authorization', `Bearer ${admin}`);
beforeAll(async () => {
  await freshDb(); app = await makeApp(); await seedAdmin();
  admin = (await login(app, '/api/auth/admin/login', { email: 'root@qubirex.test', password: PASSWORD })).token;
  real = await seedInstitution('qbx028');
}, 60000);

describe('QBX-028 review progress', () => {
  it('starts at 0 of 58', async () => {
    const r = await get();
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ total: 58, reviewed_telugu: 0 });
  });
  it('counts a real college review, never a test college one', async () => {
    const test = await seedInstitution('qbx028test');
    await dal.run('UPDATE institutions SET is_test = 1 WHERE id = ?', test.institutionId);
    const add = (inst, lesson) => dal.run("INSERT INTO content_reviews (id, institution_id, lesson_id, language, status, created_at) VALUES (?, ?, ?, 'telugu', 'reviewed', ?)", `${inst}-${lesson}`, inst, lesson, dal.nowIso());
    await add(test.institutionId, 'py-m1-l1');
    expect((await get()).body.reviewed_telugu).toBe(0);
    await add(real.institutionId, 'py-m1-l1');
    expect((await get()).body.reviewed_telugu).toBe(1);
  });
});
