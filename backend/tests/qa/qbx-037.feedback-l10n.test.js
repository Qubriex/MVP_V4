// QBX-037: practice feedback and errors reach the learner in the learning
// language (error names stay English with an explanation); titles are
// written in Telugu and Hindi; mixed lessons report te_en.
import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import { courseById } from '../../core/courses/catalog.js';
import { errorHelp } from '../../core/runner/errorHelp.js';

let me;
const get = (p) => me.agent.get(`/api/learner${p}`);
const post = (p, b = {}) => me.agent.post(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);
const put = (p, b = {}) => me.agent.put(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);

beforeAll(async () => {
  await freshDb();
  const app = await makeApp();
  await seedTestData({ log: () => {} });
  me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
}, 60000);

describe('QBX-037 — feedback in the learning language', () => {
  it('a Python error is explained in Telugu for a Telugu + English learner', async () => {
    await put('/learning-language', { value: 'telugu_en' });
    const r = await post('/lessons/py-m1-l3/practice', { code: 'total = int(input()\nprint(total)' });
    expect(r.body.error).toMatch(/SyntaxError/);
    expect(r.body.error_help).toMatch(/[ఀ-౿]/);
    expect((await get('/lessons/py-m1-l3')).body.content_mix).toBe('te_en');
  }, 60000);
  it('common errors have an explanation in all three languages', () => {
    for (const e of ['SyntaxError: x', 'IndentationError', 'NameError', 'TypeError', 'ZeroDivisionError', 'Main.java:3: error: cannot find symbol', 'timeout']) {
      expect(errorHelp(e, 'te')).toMatch(/[ఀ-౿]/);
      expect(errorHelp(e, 'hi')).toMatch(/[ऀ-ॿ]/);
    }
  });
  it('every Python and Java module and lesson has a Telugu and Hindi title', () => {
    const english = [];
    for (const c of ['python', 'java']) for (const m of courseById(c).modules) for (const o of [m, ...m.lessons]) {
      if (!/[ఀ-౿]/.test(o.title.te)) english.push(`${o.id} te`);
      if (!/[ऀ-ॿ]/.test(o.title.hi)) english.push(`${o.id} hi`);
    }
    expect(english).toEqual([]);
  });
});
