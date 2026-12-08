// QBX-016: opening a lesson far ahead (Module 8) must not start it, and
// Continue opens the first lesson not done yet, the same on every page.
import { describe, it, expect, beforeAll } from 'vitest';
import * as dal from '../../core/db/dal.js';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';

let me;
const get = (p) => me.agent.get(`/api/learner${p}`);
const post = (p, b = {}) => me.agent.post(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);

beforeAll(async () => {
  await freshDb();
  const app = await makeApp();
  await seedTestData({ log: () => {} });
  me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
}, 60000);

describe('QBX-016 — Continue', () => {
  it('viewing Module 8 writes nothing and leaves Continue alone', async () => {
    await post('/courses/python/add');
    const first = (await get('/courses/python')).body.progress.next_lesson_id;
    const id = (await dal.one("SELECT id FROM learners WHERE learner_ref = 'TEST-LRNR-001'")).id;
    const before = await dal.all('SELECT lesson_id FROM lesson_progress WHERE learner_id = ?', id);
    const r = await get('/lessons/py-m8-l1');
    expect(r.status).toBe(200);
    expect(r.body.progress.status).toBe('not_started');
    expect(await dal.all('SELECT lesson_id FROM lesson_progress WHERE learner_id = ?', id)).toEqual(before);
    const mine = (await get('/courses/mine')).body.courses.find(c => c.course_id === 'python');
    expect(mine.next_lesson_id).toBe(first);
    expect((await get('/courses/python')).body.progress.next_lesson_id).toBe(first);
  });

  it('starting a later lesson still leaves Continue on the first one not done', async () => {
    const first = (await get('/courses/python')).body.progress.next_lesson_id;
    expect((await post('/lessons/py-m8-l1/step', { step: 'code' })).status).toBe(200);
    const mine = (await get('/courses/mine')).body.courses.find(c => c.course_id === 'python');
    expect(mine.next_lesson_id).toBe(first);
  });
});
