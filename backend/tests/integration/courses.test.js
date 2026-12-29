// Topics: Course → Module → Lesson, taught first. The catalog, a lesson in
// the learner's learning language, practice results, hints, the check (only
// after practice is offered first), test-out, the module test and project,
// and the completed module on the Capability Passport.
import { setResponder } from '../../core/ai/adapters/mock.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import * as dal from '../../core/db/dal.js';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { lessonById, moduleById, missingParts } from '../../core/courses/catalog.js';
import { LOCAL_TEST_PASSWORD, LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';

let app;
let me;
const before = process.env.AI_ADAPTER;
const PIN = LOCAL_TEST_PIN;
const post = (p, b = {}) => me.agent.post(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);
const put = (p, b = {}) => me.agent.put(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);
const get = (p) => me.agent.get(`/api/learner${p}`);
const allPass = (tests) => tests.map(t => ({ name: t.name, passed: true }));

beforeAll(async () => {
  process.env.AI_ADAPTER = 'scripted';
  await freshDb();
  app = await makeApp();
  await seedTestData({ log: () => {} });
  me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-J-S3', join_code: 'QX-FSD-T01', pin: PIN });
}, 60000);
afterAll(() => { process.env.AI_ADAPTER = before; });

describe('the catalog', () => {
  it('lists Python with numbered modules and lessons in order', async () => {
    const r = await get('/courses/python');
    expect(r.status).toBe(200);
    const m3 = r.body.modules.find(m => m.n === 3);
    expect(m3.title_en).toBe('Functions');
    expect(m3.lessons.map(l => `${m3.n}.${l.n} ${l.title_en}`)).toEqual(['3.1 Defining functions', '3.2 Parameters and arguments', '3.3 Return values', '3.4 Scope and recursion']);
    expect(m3.has_test && m3.has_project).toBe(true);
  });

  it('Return values is complete in English, Telugu and Hindi', () => {
    for (const code of ['en', 'te', 'hi']) expect(missingParts(lessonById('py-m3-l3'), code)).toEqual([]);
  });

  it('is public for "See our topics", with one free sample lesson per course', async () => {
    const list = await request(app).get('/api/catalog');
    expect(list.status).toBe(200);
    const py = list.body.courses.find(c => c.id === 'python');
    const sample = await request(app).get(`/api/catalog/sample/${py.sample_lesson_id}?language=hindi`);
    expect(sample.status).toBe(200);
    expect(sample.body.content_language).toBe('hi');
    expect((await request(app).get('/api/catalog/sample/py-m3-l3')).status).toBe(404);
  });
});

describe('a lesson, taught first, in the learning language', () => {
  it('follows the learning language: English, then Hindi', async () => {
    await put('/learning-language', { value: 'english' });
    const en = await get('/lessons/py-m3-l3');
    expect(en.body.content_language).toBe('en');
    expect(en.body.parts.explain[0]).toMatch(/cricket/);
    expect(en.body.parts.code.notes.length).toBeGreaterThan(3);
    await put('/learning-language', { value: 'hindi' });
    const hi = await get('/lessons/py-m3-l3');
    expect(hi.body.content_language).toBe('hi');
    expect(hi.body.parts.explain[0]).toMatch(/[ऀ-ॿ]/);
    expect(hi.body.progress.step).toBe('learn');
    await put('/learning-language', { value: 'telugu' });
  });

  it('answers a question within the lesson, and "explain simpler" uses the lesson', async () => {
    const why = await post('/lessons/py-m3-l3/ask', { question: 'Why do we use return instead of print?' });
    expect(why.body.answer).toMatch(/return|print/);
    const simpler = await post('/lessons/py-m3-l3/ask', { question: 'Explain simpler' });
    expect(simpler.body).toMatchObject({ kind: 'simpler', source: 'lesson' });
    const inEnglish = await post('/lessons/py-m3-l3/ask', { question: 'Explain in English' });
    expect(inEnglish.body.language).toBe('english');
  });

  it('practice: hints one at a time, a failing run, then a pass that counts once', async () => {
    const h1 = await post('/lessons/py-m3-l3/hint');
    expect(h1.body).toMatchObject({ n: 1, of: 3 });
    expect((await post('/lessons/py-m3-l3/hint', { solution: true })).status).toBe(409);
    const shown = (await get('/lessons/py-m3-l3/practice/tests')).body;
    expect(shown.tests.some(t => t.hidden)).toBe(false); // hidden tests stay on the server (QBX-033)
    expect(shown.hidden_tests).toBeGreaterThan(0);
    const task = lessonById('py-m3-l3').task;
    const bad = await post('/lessons/py-m3-l3/practice', { results: allPass(task.tests), code: task.starter });
    expect(bad.body).toMatchObject({ graded: true, passed: false });
    const good = await post('/lessons/py-m3-l3/practice', { code: task.solution });
    expect(good.body).toMatchObject({ passed: true, practice_passed: true });
    expect(good.body.results.filter(r => r.hidden).every(r => Object.keys(r).sort().join() === 'hidden,passed')).toBe(true);
    expect((await dal.one("SELECT COUNT(*) AS n FROM course_evidence WHERE learner_id = 'test-j-s3' AND lesson_id = 'py-m3-l3' AND kind = 'practice'")).n).toBe(1);
  });

  it('the check: a fresh question, marked by meaning with feedback, the label and module progress', async () => {
    const q1 = await post('/lessons/py-m3-l3/check');
    expect(q1.body.question).toBeTruthy();
    const fail = await post('/lessons/py-m3-l3/check/answer', { answer: 'not sure', provenance: { mode: 'typed' } });
    expect(fail.body).toMatchObject({ passed: false });
    expect(fail.body.feedback_parts.missing).toBeTruthy();
    const q2 = await post('/lessons/py-m3-l3/check');
    expect(q2.body.question).not.toBe(q1.body.question);
    // Fault 1: the AI marks meaning (a stand-in here); code checks its quotes against the answer.
    const answer = 'We use return so the value goes back to the caller and can be stored in a variable; print only shows it and the function gives None.';
    // A deployment without an AI key cannot mark a Check (it fails closed), so this case uses the test AI.
    process.env.AI_ADAPTER = 'mock';
    const restoreResponder = setResponder(({ task }) => (task === 'EVAL.check' ? { verdict: 'pass', facts_found: [{ fact: 'F1', quote: 'return so the value goes back to the caller' }, { fact: 'F2', quote: 'print only shows it and the function gives None' }], misconceptions_found: [], feedback: '' } : undefined));
    const pass = await post('/lessons/py-m3-l3/check/answer', { answer, provenance: { mode: 'typed' } });
    restoreResponder();
    process.env.AI_ADAPTER = 'scripted';
    expect(pass.body).toMatchObject({ passed: true, result_band: 'pass' });
    expect(pass.body.label_change.to).not.toBe('none');
    expect(pass.body.next_lesson.id).toBe('py-m3-l4');
    expect(pass.body.module_progress.lessons_done).toBe(1);
  });

  it('"I already know this": passing marks the lesson Known; not passing keeps it open', async () => {
    const qs = await get('/lessons/py-m3-l1/testout');
    expect(qs.body.questions).toHaveLength(2);
    const no = await post('/lessons/py-m3-l1/testout', { answers: ['no idea', 'no idea'] });
    expect(no.body.known).toBe(false);
    const yes = await post('/lessons/py-m3-l1/testout', { answers: ['#pass', '#pass'] });
    expect(yes.body.known).toBe(true);
    expect((await get('/courses/python')).body.progress.lessons['py-m3-l1'].status).toBe('known');
  });

  it('the module test and project complete Module 3 and put Functions on the Passport', async () => {
    const t = (await get('/modules/py-m3/test')).body;
    const answers = moduleById('py-m3').test.questions.map(q => q.answer);
    expect(t.questions).toHaveLength(answers.length);
    const test = await post('/modules/py-m3/test', { answers });
    expect(test.body).toMatchObject({ passed: true });
    const proj = (await get('/modules/py-m3/project')).body;
    expect(proj.runner_tests.some(t => t.hidden)).toBe(false);
    const done = await post('/modules/py-m3/project', { code: moduleById('py-m3').project.solution });
    expect(done.body.module).toMatchObject({ test_passed: true, project_passed: true, completed: true });
    const passport = (await get('/passport')).body;
    expect(passport.skills.some(s => s.skill_id === 'course:py-m3' && s.course === 'python')).toBe(true);
  });
});

describe('topics for the college', () => {
  let prof;
  beforeAll(async () => {
    prof = await login(app, '/api/auth/institution/login', { email: 'test.professor@qubirex.local', password: LOCAL_TEST_PASSWORD });
  });

  it('lists the catalog with review state per language, and drafts marked draft', async () => {
    const r = await prof.agent.get('/api/institution/topics');
    expect(r.status).toBe(200);
    const py = r.body.courses.find(c => c.id === 'python');
    expect(py.status).toBe('complete');
    expect(py.modules[2].lessons[2].reviewed).toEqual({ english: false, telugu: false, hindi: false });
    expect(r.body.courses.find(c => c.id === 'java').status).toBe('complete');
    expect(r.body.courses.filter(c => c.status === 'draft').length).toBeGreaterThanOrEqual(8);
  });

  it('a professor reads a lesson in Telugu, marks it Reviewed, and learners see the badge', async () => {
    const lesson = await prof.agent.get('/api/institution/topics/lessons/py-m3-l2?language=telugu');
    expect(lesson.body.lesson.content_language).toBe('te');
    expect(lesson.body.lesson.task_solution).toBeTruthy();
    const empty = await prof.agent.post('/api/institution/topics/lessons/py-m3-l2/review').set('X-CSRF-Token', prof.csrf).send({ language: 'telugu', status: 'suggested', suggestion: '' });
    expect(empty.status).toBe(400);
    const ok = await prof.agent.post('/api/institution/topics/lessons/py-m3-l2/review').set('X-CSRF-Token', prof.csrf).send({ language: 'telugu', status: 'reviewed' });
    expect(ok.body).toEqual({ ok: true });
    const after = (await prof.agent.get('/api/institution/topics')).body.courses.find(c => c.id === 'python');
    expect(after.modules[2].lessons[1].reviewed.telugu).toBe(true);
    expect((await get('/lessons/py-m3-l2')).body.reviewed_by).toEqual({ college: 'Qubirex Test Institution' });
  });

  it('shows a student\'s extra topics only when they share their record', async () => {
    const r = await prof.agent.get('/api/institution/students/test-jel-topics/extra-topics');
    expect(r.body.shared).toBe(true);
    expect(r.body.courses.map(c => c.course_id).sort()).toEqual(['java', 'python']);
    await dal.run("UPDATE learner_profiles SET share_with_institution = 0 WHERE learner_id = 'test-j-topics'");
    expect((await prof.agent.get('/api/institution/students/test-jel-topics/extra-topics')).body).toEqual({ shared: false, courses: [] });
  });

  it('the "2 topics known" learner: Python known with 3 modules on the Passport, Java added, nothing started', async () => {
    const t = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-J-TOPICS', join_code: 'QX-FSD-T01', pin: PIN });
    const mine = (await t.agent.get('/api/learner/courses/mine')).body;
    const ids = (mine.courses || mine).map(c => c.id || c.course_id);
    expect(ids).toEqual(expect.arrayContaining(['python', 'java']));
    const py = (await t.agent.get('/api/learner/courses/python')).body.progress;
    expect(py.lessons['py-m8-l2'].status).toBe('known');
    const passport = (await t.agent.get('/api/learner/passport')).body;
    expect(passport.skills.filter(s => s.course === 'python').map(s => s.skill_id)).toEqual(expect.arrayContaining(['course:py-m1', 'course:py-m2', 'course:py-m3']));
  });
});
