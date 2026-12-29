// Fault 11 (Sasi's fix list, 26 Dec 2026): an unfinished voice question
// ("ఎందుకు") waited 20 s and then showed "could not answer" (error bc4c166e).
// A one- or two-word question now gets "please finish your question" in the
// student's language at once: no AI call, no error. Test data only.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import { setResponder } from '../../core/ai/adapters/mock.js';
import { unfinished } from '../../core/assist.js';

describe('Fault 11 — unfinished questions', () => {
  it('one or two words is unfinished; a glossary word or a real question is not', () => {
    for (const q of ['ఎందుకు', 'why?', 'range?', 'क्यों', 'loop enti']) expect(unfinished(q), q).toBe(true);
    for (const q of ['A3?', 'పెథాన్ లో రేంజ్ 1 5 రాస్తే', 'for i in range(1,5)', 'Why does range(1,5) not print 5?']) expect(unfinished(q), q).toBe(false);
  });

  describe('over the API (learner TEST-LRNR-001)', () => {
    let me, calls = 0, restore = () => {};
    beforeAll(async () => {
      await freshDb();
      const app = await makeApp();
      await seedTestData({ log: () => {} });
      me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
    }, 60000);
    afterEach(() => restore());

    it('"ఎందుకు" in Telugu + English: a friendly Telugu reply at once, never an error, and no AI call', async () => {
      restore = setResponder(({ task }) => { if (task === 'ASSIST.ask') calls += 1; return undefined; });
      const r = await me.agent.post('/api/assist/ask').set('X-CSRF-Token', me.csrf).send({ question: 'ఎందుకు', lang: 'telugu_en' });
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ source: 'incomplete' });
      expect(r.body.answer).toContain('పూర్తి చేయండి');
      const s = await me.agent.post('/api/assist/ask/stream').set('X-CSRF-Token', me.csrf).send({ question: 'why?', lang: 'english' });
      const last = s.text.trim().split('\n').map(l => JSON.parse(l)).at(-1);
      expect(last).toMatchObject({ t: 'done', source: 'incomplete' });
      expect(last.answer).toMatch(/Please finish your question/);
      const h = await me.agent.post('/api/assist/ask').set('X-CSRF-Token', me.csrf).send({ question: 'क्यों', lang: 'hindi' });
      expect(h.body.answer).toContain('सवाल पूरा');
      expect(calls).toBe(0);
    });
  });
});
