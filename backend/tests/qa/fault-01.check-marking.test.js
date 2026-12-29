// Fault 1 (Sasi's fix list, 26 Dec 2026): the Check passed a wrong answer that
// named the right words. The marker now judges meaning against a rubric, and
// code checks the AI's work: quotes must be real, keywords can only block, and
// any failure means "not marked" — never a pass, never a change in progress.
// The AI here is a stand-in (mock responder): these tests check the code's
// side. The live-AI results come from scripts/check-marking.js.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import fs from 'fs';
import * as dal from '../../core/db/dal.js';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import { setResponder } from '../../core/ai/adapters/mock.js';
import { catalog, lessonById } from '../../core/courses/catalog.js';
import { markAnswer, blockers, rubricOf, quoteIn, MARKER } from '../../core/courses/mark.js';

const Q = 'Explain what range(1, 11) gives and how you would use it to print a multiplication table.';
const which = { q: 1 };
const SASI = 'For loop each bill ni skip chestundi, range ante bills delete cheyyadam. total = 0 loop lopala prati sari pettali, zero avasaram ledu. For each range list total sum add item.';
const RIGHT = 'range(1, 11) gives 1 to 10, because it stops before 11. For each number i, print 5 * i to get the 5 times table.';
const fake = (json) => async () => ({ json });
const mark = (answer, ai, extra = {}) => markAnswer({ lessonId: 'py-m2-l2', which, question: Q, answer, language: 'telugu_en', ai, ...extra });

describe('Fault 1 — the marker checks the AI', () => {
  it('Sasi\'s wrong answer does not pass, even if the AI says pass', async () => {
    const m = await mark(SASI, fake({ verdict: 'pass', facts_found: [{ fact: 'F1', quote: 'range ante bills' }, { fact: 'F2', quote: 'For each range list' }], misconceptions_found: [], feedback: '' }));
    expect(m.passed).toBe(false);
    expect(m.verdict).toBe('not_yet');
    expect(m.misconceptions.length).toBeGreaterThan(0); // "range ante bills delete" is a known wrong idea
  });

  it('a quote that is not in the answer is dropped, and then the answer cannot pass', async () => {
    const m = await mark('range(1, 11) is used in a for loop to print the table of 5 line by line.', fake({
      verdict: 'pass', facts_found: [{ fact: 'F1', quote: 'range(1, 11) gives 1 to 10' }, { fact: 'F2', quote: 'used in a for loop to print the table of 5' }], misconceptions_found: [], feedback: ''
    }));
    expect(m.dropped).toBe(1);
    expect(m.passed).toBe(false);
    expect(m.verdict).toBe('partial');
    expect(m.facts.map(f => f.fact)).toEqual(['F2']);
  });

  it('a pass needs every fact: the AI\'s "pass" with one fact is only partial', async () => {
    const m = await mark(RIGHT, fake({ verdict: 'pass', facts_found: [{ fact: 'F1', quote: 'range(1, 11) gives 1 to 10' }], misconceptions_found: [], feedback: '' }));
    expect(m.passed).toBe(false);
  });

  it('a real wrong idea, quoted from the answer, stops a pass', async () => {
    const a = 'range(1, 11) gives 1 to 11, so the for loop prints 11 lines of 5 * i.';
    const m = await mark(a, fake({ verdict: 'pass', facts_found: [{ fact: 'F2', quote: 'prints 11 lines of 5 * i' }], misconceptions_found: [{ wrong: 'W1', quote: 'gives 1 to 11' }], feedback: '' }));
    expect(m.passed).toBe(false);
    expect(m.misconceptions[0]).toMatchObject({ wrong: 'W1', quote: 'gives 1 to 11' });
  });

  it('a correct answer with real quotes for every fact passes; quotes ignore spaces and case', async () => {
    const m = await mark(RIGHT, fake({ verdict: 'pass', facts_found: [{ fact: 'F1', quote: 'RANGE(1,11) gives 1 to 10' }, { fact: 'F2', quote: 'print 5 * i to get the 5 times table' }], misconceptions_found: [], feedback: '' }));
    expect(m).toMatchObject({ status: 'marked', passed: true, verdict: 'pass', grader: MARKER });
  });

  it('keywords can only block: a keyword-only answer is not_yet without asking the AI', async () => {
    let asked = 0;
    for (const a of ['for range 1 to 10 each number table print loop', 'I don\'t know, but for, range, 1 to 10.', Q]) {
      const m = await mark(a, async () => { asked += 1; return { json: { verdict: 'pass', facts_found: [], misconceptions_found: [], feedback: '' } }; });
      expect(m.passed).toBe(false);
    }
    // The keyword list still goes to the AI only if code could not decide; "I don't know" and a copied question never do.
    expect(asked).toBeLessThanOrEqual(1);
  });

  it('a denied wrong idea is not a wrong idea ("range does not delete anything")', () => {
    const r = rubricOf('py-m2-l2', which);
    expect(blockers('range does not delete anything; range(1, 11) gives 1 to 10 and the loop prints 5 * i.', Q, r)).toEqual([]);
    expect(blockers('range(1, 11) ante 1 nunchi 10 varaku, range edi delete cheyyadu. prati i ki 5 * i print chestam.', Q, r)).toEqual([]);
  });

  it('fails closed: an error, a timeout or bad JSON means not marked', async () => {
    const boom = async () => { throw Object.assign(new Error('timed out'), { code: 'timeout' }); };
    expect(await mark(RIGHT, boom)).toMatchObject({ status: 'unchecked', reason: 'timeout' });
    expect(await mark(RIGHT, fake({ verdict: 'great' }))).toMatchObject({ status: 'unchecked', reason: 'bad_output' });
    expect(await mark(RIGHT, async () => ({ json: undefined }))).toMatchObject({ status: 'unchecked' });
  });

  it('advice that quotes words the learner did not write is not shown', async () => {
    const m = await mark('range(1, 11) is used in a for loop to print the table of 5 line by line.', fake({
      verdict: 'partial', facts_found: [{ fact: 'F2', quote: 'used in a for loop to print the table of 5' }], misconceptions_found: [], feedback: 'Good that you said "it stops before 11"; now say which numbers it gives.'
    }));
    expect(m.feedback).toBe('');
  });

  it('every Check question and spoken challenge has a rubric, and code never blocks a correct model answer', () => {
    const answers = JSON.parse(fs.readFileSync(new URL('./fixtures/check-model-answers.json', import.meta.url), 'utf8'));
    let n = 0;
    for (const lesson of catalog().lessons.values()) {
      if (!lesson.check) continue;
      lesson.check.questions.forEach((q, i) => {
        const r = rubricOf(lesson.id, { q: i });
        expect(r?.facts?.length, `${lesson.id} q${i}`).toBeGreaterThan(0);
        expect(blockers(answers[lesson.id][`q${i}`], q.en, r), `${lesson.id} q${i}`).toEqual([]);
        n += 1;
      });
      if (lesson.check.challenge) {
        const r = rubricOf(lesson.id, { challenge: true });
        expect(r?.facts?.length, `${lesson.id} ch`).toBeGreaterThan(0);
        expect(blockers(answers[lesson.id].c, lesson.check.challenge.en, r), `${lesson.id} ch`).toEqual([]);
        n += 1;
      }
    }
    expect(n).toBe(174);
  });

  it('every rubric block pattern is a valid regular expression', () => {
    for (const lesson of catalog().lessons.values()) {
      for (const item of [...(lesson.check?.questions || []).map((_, i) => ({ q: i })), { challenge: true }]) {
        for (const b of rubricOf(lesson.id, item)?.block || []) expect(() => new RegExp(b.re, 'iu')).not.toThrow();
      }
    }
  });

  it('quoteIn needs a real piece of the answer', () => {
    expect(quoteIn(RIGHT, 'stops   before 11')).toBe(true);
    expect(quoteIn(RIGHT, 'stops after 11')).toBe(false);
    expect(quoteIn(RIGHT, 'i')).toBe(false);
  });
});

describe('Fault 1 — over the API (learner TEST-LRNR-001, test data)', () => {
  let me, restore = () => {};
  const post = (p, b = {}) => me.agent.post(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);
  const evidence = async () => Number((await dal.one("SELECT COUNT(*) AS n FROM course_evidence WHERE lesson_id = 'py-m2-l2' AND kind = 'check'")).n);
  // Ask for the range(1, 11) question: the first Check is question 0, so mark one attempt first.
  beforeAll(async () => {
    await freshDb();
    const app = await makeApp();
    await seedTestData({ log: () => {} });
    me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
    await post('/lessons/py-m2-l2/check');
    await post('/lessons/py-m2-l2/check/answer', { answer: 'I do not know this one yet.', provenance: { mode: 'typed' } });
  }, 60000);
  afterEach(() => restore());

  it('the AI failing: "Couldn\'t check your answer right now", nothing recorded, progress unchanged, same question still open', async () => {
    const q = (await post('/lessons/py-m2-l2/check')).body.question;
    expect(lessonById('py-m2-l2').check.questions[1].te === q || lessonById('py-m2-l2').check.questions[1].en === q).toBe(true);
    const before = await evidence();
    restore = setResponder(({ task }) => (task === 'EVAL.check' ? 'not json' : undefined));
    const r = await post('/lessons/py-m2-l2/check/answer', { answer: RIGHT, provenance: { mode: 'typed' } });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ result: 'unchecked', passed: false });
    expect(r.body.message).toMatch(/చెక్ చేయలేకపోయాం|Couldn't check/);
    expect(await evidence()).toBe(before);
    // The question is still open: answering again works without starting a new check.
    restore();
    restore = setResponder(({ task }) => (task === 'EVAL.check' ? { verdict: 'not_yet', facts_found: [], misconceptions_found: [], feedback: 'Say which numbers it gives.' } : undefined));
    const again = await post('/lessons/py-m2-l2/check/answer', { answer: RIGHT, provenance: { mode: 'typed' } });
    expect(again.body).toMatchObject({ passed: false, grader: MARKER });
  });

  it('Sasi\'s answer: Not yet, the label and module progress do not move, and the feedback quotes only her own words', async () => {
    await post('/lessons/py-m2-l2/check');
    restore = setResponder(({ task }) => (task === 'EVAL.check' ? { verdict: 'pass', facts_found: [{ fact: 'F1', quote: 'range ante bills delete cheyyadam' }, { fact: 'F2', quote: 'gives 1 to 10' }], misconceptions_found: [], feedback: '' } : undefined));
    const r = await post('/lessons/py-m2-l2/check/answer', { answer: SASI, provenance: { mode: 'typed' } });
    expect(r.body.passed).toBe(false);
    expect(r.body.result_band).not.toBe('pass');
    expect(r.body.label_change.from).toBe(r.body.label_change.to);
    expect(r.body.module_progress.lessons_done).toBe(0);
    expect(r.body.feedback_parts.wrong).toContain('delete');
    // "gives 1 to 10" is not in her answer, so it is never credited.
    expect(r.body.feedback_parts.good).not.toContain('gives 1 to 10');
    const row = await dal.one("SELECT detail_json FROM course_evidence WHERE lesson_id = 'py-m2-l2' AND kind = 'check' ORDER BY created_at DESC LIMIT 1");
    expect(JSON.parse(row.detail_json)).toMatchObject({ grader: MARKER, verdict: 'not_yet' });
  });
});
