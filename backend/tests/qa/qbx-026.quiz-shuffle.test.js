// QBX-026: quick quizzes have four options, the longest option is rarely the
// answer, answer positions are spread evenly once shuffled per learner, and
// the answer is never sent with the lesson (the server checks it).
import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import { courseById } from '../../core/courses/catalog.js';

const all = () => ['python', 'java'].flatMap(c => courseById(c).modules.flatMap(m => m.lessons.flatMap(l => l.quick.map((q, i) => ({ l, q, i })))));
const en = (o) => (typeof o === 'object' ? o.en : o);

describe('QBX-026 — quiz content', () => {
  it('every question has four options and a valid answer', () => {
    for (const { l, q, i } of all()) {
      expect(q.options.length, `${l.id}#${i}`).toBe(4);
      expect(q.answer >= 0 && q.answer < 4).toBe(true);
    }
  });
  it('the longest option is the answer in under 35% of questions', () => {
    const qs = all();
    const longest = qs.filter(({ q }) => { const lens = q.options.map(o => en(o).length); return lens[q.answer] === Math.max(...lens) && lens.filter(x => x === Math.max(...lens)).length === 1; });
    expect(longest.length / qs.length).toBeLessThan(0.35);
  });
  it('text options are written in Telugu and Hindi too', () => {
    for (const { l, q } of all()) for (const o of q.options) if (typeof o === 'object') { expect(o.te, l.id).toBeTruthy(); expect(o.hi, l.id).toBeTruthy(); }
  });
});

describe('QBX-026 — over the API', () => {
  let me; let app;
  const as = (who) => ({ get: (p) => who.agent.get(`/api/learner${p}`), post: (p, b) => who.agent.post(`/api/learner${p}`).set('X-CSRF-Token', who.csrf).send(b) });
  beforeAll(async () => {
    await freshDb(); app = await makeApp(); await seedTestData({ log: () => {} });
    me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
  }, 60000);

  it('the lesson never carries the answer; the server checks a choice', async () => {
    const lesson = (await as(me).get('/lessons/py-m1-l3')).body;
    for (const q of lesson.parts.quick) { expect(q.answer).toBeUndefined(); expect(q.why).toBeUndefined(); }
    const q = lesson.parts.quick[0];
    const results = await Promise.all(q.options.map(o => as(me).post('/lessons/py-m1-l3/quick', { i: q.i, key: o.key })));
    expect(results.filter(r => r.body.right).length).toBe(1);
    expect(results[0].body.why).toBeTruthy();
  });

  it('answer positions are spread evenly across learners (each position 25% ± 10%)', async () => {
    const { shuffledFor } = await import('../../api/routes/learnerCourses.js').then(m => ({ shuffledFor: m.shuffledQuickForTest }));
    const counts = [0, 0, 0, 0]; let n = 0;
    for (const { l, q, i } of all()) for (const learner of ['a', 'b', 'c', 'd', 'e']) {
      const s = shuffledFor({ i, q: '', options: q.options }, learner, l.id);
      counts[s.options.findIndex(o => o.key === q.answer)] += 1; n += 1;
    }
    for (const c of counts) expect(Math.abs(c / n - 0.25)).toBeLessThan(0.1);
  });
});
