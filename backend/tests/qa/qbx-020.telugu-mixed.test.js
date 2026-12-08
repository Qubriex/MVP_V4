// QBX-020 / QBX-021: a learner at a Telugu college sees Telugu (mixed with
// English) lessons without changing any setting; the API says where the
// choice came from; choosing a language is one call and reaches the lesson.
import { describe, it, expect, beforeAll } from 'vitest';
import * as dal from '../../core/db/dal.js';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';

let me;
const get = (p) => me.agent.get(`/api/learner${p}`);
const put = (p, b = {}) => me.agent.put(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);

beforeAll(async () => {
  await freshDb();
  const app = await makeApp();
  await seedTestData({ log: () => {} });
  await dal.run("UPDATE learners SET learning_language = NULL, language = 'telugu' WHERE learner_ref = 'TEST-LRNR-001'");
  me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
}, 60000);

describe('QBX-020 / QBX-021 — lessons in the college language', () => {
  it('a new learner at a Telugu college gets Telugu + English, marked as the college default', async () => {
    expect((await get('/learning-language')).body).toEqual({ value: 'telugu_en', source: 'college' });
    const lesson = (await get('/lessons/py-m8-l1')).body;
    expect(lesson.content_language).toBe('te');
    expect(lesson.content_mix).toBe('te_en');
  });
  it('choosing a language is one call, reaches the next lesson and is marked as the learner\'s own', async () => {
    expect((await put('/learning-language', { value: 'telugu' })).body).toEqual({ value: 'telugu', source: 'learner' });
    expect((await get('/learning-language')).body.source).toBe('learner');
    expect((await get('/lessons/py-m8-l1')).body.content_mix).toBe('te');
    await put('/learning-language', { value: 'english' });
    expect((await get('/lessons/py-m8-l1')).body.content_language).toBe('en');
  });
});
