// QBX-033: practice and projects are graded on the server. Results the
// browser reports are ignored, and hidden tests never leave the server.
import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import { lessonById, moduleById, courseById } from '../../core/courses/catalog.js';
import { gradeCode } from '../../core/runner/grade.js';

let me;
const get = (p) => me.agent.get(`/api/learner${p}`);
const post = (p, b = {}) => me.agent.post(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);
const forged = (tests) => tests.map(t => ({ name: t.name, passed: true }));

beforeAll(async () => {
  await freshDb();
  const app = await makeApp();
  await seedTestData({ log: () => {} });
  me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
}, 60000);

describe('QBX-033 — server-side grading', () => {
  it('a forged "all passed" with wrong code does not pass or unlock anything', async () => {
    const task = lessonById('py-m1-l3').task;
    const r = await post('/lessons/py-m1-l3/practice', { results: forged(task.tests), code: task.starter });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ graded: true, passed: false, practice_passed: false });
  });

  it('the hidden tests are not sent to the browser by any lesson or project route', async () => {
    const lesson = await get('/lessons/py-m1-l3');
    const tests = await get('/lessons/py-m1-l3/practice/tests');
    const project = await get('/modules/py-m1/project');
    const hidden = lessonById('py-m1-l3').task.tests.filter(t => t.hidden).concat(moduleById('py-m1').project.tests.filter(t => t.hidden));
    expect(hidden.length).toBeGreaterThan(0);
    const sent = JSON.stringify([lesson.body, tests.body, project.body]);
    for (const t of hidden) expect(sent.includes(JSON.stringify(t.call ?? t.stdin ?? t.output))).toBe(false);
  });

  it('a correct solution passes on the server, hidden results show pass or fail only', async () => {
    const task = lessonById('py-m1-l3').task;
    const r = await post('/lessons/py-m1-l3/practice', { code: task.solution });
    expect(r.body).toMatchObject({ graded: true, passed: true, practice_passed: true });
    for (const x of r.body.results.filter(x => x.hidden)) expect(Object.keys(x).sort()).toEqual(['hidden', 'passed']);
  });

  it('an endless loop ends with a time-out, not a hung server', async () => {
    const r = await gradeCode({ language: 'python', code: 'while True:\n    pass', tests: [{ name: 'x', call: '1', expected: '1' }] });
    expect(r).toMatchObject({ graded: true, passed: false, timedOut: true });
  }, 90000);

  it('the code cannot reach the server: no JavaScript bridge, no server secrets', async () => {
    process.env.QBX_CANARY_SECRET = 'canary-value-7731';
    const probe = 'import os\nseen = repr(dict(os.environ))\ntry:\n    import js\n    seen += "JS"\nexcept Exception:\n    pass\ndef out():\n    return seen';
    const r = await gradeCode({ language: 'python', code: probe, tests: [{ name: 'p', call: 'out()', expected: 'x' }] });
    expect(r.results[0].got).not.toMatch(/canary-value-7731|JS/);
    delete process.env.QBX_CANARY_SECRET;
  }, 90000);

  it('every Python lesson and project: the solution passes on the server and the starter does not', async () => {
    const bad = [];
    for (const m of courseById('python').modules) {
      const items = m.lessons.filter(l => l.task).map(l => [l.id, l.task]).concat(m.project ? [[`${m.id}-project`, m.project]] : []);
      for (const [id, t] of items) {
        const good = await gradeCode({ language: 'python', code: t.solution, tests: t.tests, setup: t.setup || '' });
        if (!good.passed) bad.push(`${id}: solution fails ${JSON.stringify(good.results.filter(x => !x.passed).map(x => x.name))} ${good.error || ''}`);
        const start = await gradeCode({ language: 'python', code: t.starter || '', tests: t.tests, setup: t.setup || '' });
        if (start.passed) bad.push(`${id}: starter passes`);
      }
    }
    expect(bad).toEqual([]);
  }, 300000);
});
