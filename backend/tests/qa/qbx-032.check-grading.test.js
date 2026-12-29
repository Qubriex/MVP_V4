// QBX-032: the Check grades meaning, not the right words. The audit's answer
// "// adds, % multiplies, == stores" fails; swapped meanings are caught as a
// misconception; copying the question does not count; the grader is logged;
// #pass is never honoured on production.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import * as dal from '../../core/db/dal.js';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import { lessonById, courseById } from '../../core/courses/catalog.js';
import { gradeAnswer, rubricFor, GRADER } from '../../core/courses/learning.js';
import { MARKER } from '../../core/courses/mark.js';
import { setResponder } from '../../core/ai/adapters/mock.js';

const l = lessonById('py-m1-l3');
const q = l.check.questions[0].en;

describe('QBX-032 — meaning-based Check grading', () => {
  it('the audit\'s answer with the right symbols and wrong meanings fails', () => {
    expect(gradeAnswer(l, '// adds, % multiplies, == stores the value in the variable here', q).passed).toBe(false);
  });
  it('a correct explanation passes, in English and in Telugu', () => {
    expect(gradeAnswer(l, '47 // 5 gives the whole number of overs, 9; 47 % 5 gives the remainder, 2; and == compares two values to see if they are equal', q).passed).toBe(true);
    expect(gradeAnswer(l, '47 // 5 పూర్ణ భాగం 9 ఇస్తుంది, 47 % 5 శేషం 2 ఇస్తుంది, == రెండు విలువలను పోల్చి సమానమా అని చూస్తుంది', q).passed).toBe(true);
  });
  it('swapped meanings are a misconception, with feedback saying so', () => {
    const g = gradeAnswer(l, '% gives the whole part of the division and // gives the remainder, == compares if equal', q);
    expect(g.passed).toBe(false);
    expect(g.misconceptions.length).toBeGreaterThan(0);
  });
  it('round 2 (rules_v3): a denied meaning is not an explanation', () => {
    expect(gradeAnswer(l, '// does not give the whole number, % does not give the remainder and == does not compare', q).passed).toBe(false);
    expect(gradeAnswer(l, '== does not store a value, it compares two values. // gives the whole number of overs, 9. % gives the remainder, 2', q).passed).toBe(true);
  });
  it('round 2 (rules_v3): a list of the words is not an explanation', () => {
    const m = lessonById('py-m4-l2');
    const words = m.check.keywords.map(g => g.find(a => /^[a-z]+$/i.test(a)) || g[0]).join(' ');
    expect(gradeAnswer(m, `the answer uses ${words}`, m.check.questions[0].en).passed).toBe(false);
  });
  it('copying the question is not an answer', () => {
    const g = gradeAnswer(l, q, q);
    expect(g).toMatchObject({ passed: false, copied: true });
  });
  it('every Check question and spoken challenge has a rubric of its own ideas (QBX-046; passability: tests/qa/qbx-046)', () => {
    const bad = [];
    for (const c of ['python', 'java']) for (const m of courseById(c).modules) for (const les of m.lessons) {
      for (const q of [...les.check.questions, les.check.challenge].filter(Boolean)) {
        const r = rubricFor(les, q.en);
        if (!Array.isArray(q.rubric) || r.length < 2 || r.length > 4 || r.some(g => !g.length)) bad.push(`${les.id}: ${q.en.slice(0, 40)}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('QBX-032 — over the API', () => {
  let me;
  const post = (p, b = {}) => me.agent.post(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);
  beforeAll(async () => {
    await freshDb();
    const app = await makeApp();
    await seedTestData({ log: () => {} });
    me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
  }, 60000);
  afterEach(() => { delete process.env.VERCEL_ENV; });

  it('records which grader marked each attempt', async () => {
    await post('/lessons/py-m1-l3/check');
    // Fault 1: the Check is now marked by meaning (core/courses/mark.js); the AI is a stand-in here.
    const restore = setResponder(({ task }) => (task === 'EVAL.check' ? { verdict: 'not_yet', facts_found: [], misconceptions_found: [{ wrong: 'W1', quote: '% multiplies' }], feedback: '' } : undefined));
    const r = await post('/lessons/py-m1-l3/check/answer', { answer: '// adds, % multiplies, == stores the value in the variable here', provenance: { mode: 'typed' } });
    restore();
    expect(r.body).toMatchObject({ passed: false, grader: MARKER });
    const row = await dal.one("SELECT detail_json FROM course_evidence WHERE lesson_id = 'py-m1-l3' AND kind = 'check' ORDER BY created_at DESC LIMIT 1");
    expect(JSON.parse(row.detail_json).grader).toBe(MARKER);
  });

  it('#pass is never honoured on production', async () => {
    process.env.VERCEL_ENV = 'production';
    await post('/lessons/py-m1-l3/check');
    const r = await post('/lessons/py-m1-l3/check/answer', { answer: '#pass', provenance: { mode: 'typed' } });
    expect(r.body).toMatchObject({ passed: false, forced: false });
  });
});
