// Fault 5 (Sasi's fix list, 26 Dec 2026): Ask Qubirex took 11–16 s and some
// answers never arrived. Now: study questions skip the progress facts (a dozen
// database queries), the answer streams as it is written, every question logs
// where its time went, and a stuck answer stops instead of loading forever.
// The AI here is the test stand-in (mock responder); test data only.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import { setResponder } from '../../core/ai/adapters/mock.js';
import { isStudyQuestion, ASK_LIMITS, _resetFactsCache } from '../../core/assist.js';

const LOOP_TE = 'for i in range(1,5): print(i) lo 5 enduku print avvatledu? Telugu lo cheppandi';
const lines = (text) => text.split('\n').filter(Boolean).map(l => JSON.parse(l));

describe('Fault 5 — which questions need the progress facts', () => {
  it('loop questions in English, Telugu + English and Telugu script skip them; progress questions keep them', () => {
    for (const q of [LOOP_TE, 'Why does range(1,5) not print 5?', 'పెథాన్ లో రేంజ్ 1 5 రాస్తే 5 ఎందుకు రాదు', 'for loop lo i value ela marutundi', 'what is a while loop'])
      expect(isStudyQuestion(q), q).toBe(true);
    for (const q of ['What should I learn next?', 'నేను తర్వాత ఏమి నేర్చుకోవాలి?', 'How ready am I for a job?', 'What does A3 mean on my Passport?', 'मेरे पासपोर्ट पर A3 का मतलब क्या है?'])
      expect(isStudyQuestion(q), q).toBe(false);
    expect(isStudyQuestion(LOOP_TE, { learner: false })).toBe(false); // staff and employers always get their facts
  });
});

describe('Fault 5 — streaming over the API (learner TEST-LRNR-001)', () => {
  let me, restore = () => {};
  const stream = (body) => me.agent.post('/api/assist/ask/stream').set('X-CSRF-Token', me.csrf).send(body).buffer(true).parse((res, cb) => { let d = ''; res.on('data', c => { d += c; }); res.on('end', () => cb(null, d)); });
  beforeAll(async () => {
    await freshDb();
    const app = await makeApp();
    await seedTestData({ log: () => {} });
    me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
  }, 60000);
  afterEach(() => { restore(); _resetFactsCache(); });

  it('sends the answer as text pieces, then "done" with the time taken; the LINKS line is never shown as text', async () => {
    restore = setResponder(({ task }) => (task === 'ASSIST.ask' ? 'range(1,5) stops before 5, so it prints 1 to 4.\nUse range(1,6) to include 5.\nLINKS: /learn/topics /not/allowed' : undefined));
    const r = await stream({ question: 'Why does range(1,5) not print 5?', lang: 'english' });
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toMatch(/ndjson/);
    const msgs = lines(r.body);
    const text = msgs.filter(m => m.t === 'delta').map(m => m.text).join('');
    expect(text).toContain('stops before 5');
    expect(text).not.toMatch(/LINKS/);
    const done = msgs.at(-1);
    expect(done).toMatchObject({ t: 'done', source: 'model' });
    expect(done.answer).not.toMatch(/LINKS/);
    expect(done.links.map(l => l.href)).toEqual(['/learn/topics']); // only links from the allowed list
    expect(typeof done.ms).toBe('number');
  });

  it('a study question is asked without the progress facts; a progress question gets them', async () => {
    const systems = [];
    restore = setResponder(({ task, system }) => { if (task === 'ASSIST.ask') { systems.push(system); return 'ok'; } return undefined; });
    await stream({ question: LOOP_TE, lang: 'telugu_en' });
    await stream({ question: 'How ready am I for a job?', lang: 'english' });
    expect(systems[0]).toContain('FACTS: {}');
    expect(systems[1]).not.toContain('FACTS: {}');
    expect(systems[1]).toMatch(/"programme"|"skills_mastered"/);
  });

  it('when the AI fails before writing anything: a lesson question still gets the lesson answer', async () => {
    restore = setResponder(({ task }) => { if (task === 'ASSIST.ask') throw Object.assign(new Error('upstream down'), { status: 503 }); return undefined; });
    const msgs = lines((await stream({ question: 'what is a while loop', lang: 'english' })).body);
    expect(msgs.at(-1)).toMatchObject({ t: 'done', source: 'lessons' });
  });

  it('when nothing can answer: an error line with an error ID, never a hang', async () => {
    restore = setResponder(({ task }) => { if (task === 'ASSIST.ask') throw Object.assign(new Error('upstream down'), { status: 503 }); return undefined; });
    const msgs = lines((await stream({ question: 'Can you help me plan this week of practice?', lang: 'english' })).body);
    expect(msgs.at(-1)).toMatchObject({ t: 'error' });
    expect(msgs.at(-1).error_id).toMatch(/^[\w-]{8}$/);
  });

  it('an answer that never comes is stopped at the time limit', async () => {
    const saved = { ...ASK_LIMITS };
    Object.assign(ASK_LIMITS, { firstTokenMs: 300, totalMs: 500 });
    restore = setResponder(({ task }) => (task === 'ASSIST.ask' ? new Promise(() => {}) : undefined));
    const t0 = Date.now();
    const msgs = lines((await stream({ question: 'Can you help me plan this week of practice?', lang: 'english' })).body);
    Object.assign(ASK_LIMITS, saved);
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(msgs.at(-1).t).toBe('error');
  });

  it('the one-piece endpoint reports its time too', async () => {
    restore = setResponder(({ task }) => (task === 'ASSIST.ask' ? { answer: 'It stops before 5.', links: [] } : undefined));
    const r = await me.agent.post('/api/assist/ask').set('X-CSRF-Token', me.csrf).send({ question: 'Why does range(1,5) not print 5?' });
    expect(r.status).toBe(200);
    expect(typeof r.body.ms).toBe('number');
  });
});
