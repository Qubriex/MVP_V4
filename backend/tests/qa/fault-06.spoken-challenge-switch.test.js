// Fault 6 (Sasi's fix list, 26 Dec 2026): the Passed screen said "Spoken
// challenges are not switched on yet" and also showed a Spoken challenge box
// and advice to take it. One switch, FEATURE_SPOKEN_CHALLENGE (off by
// default), now controls every place. Test learner TEST-LRNR-001, test data.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import { spokenChallengeOn } from '../../core/features.js';

const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'frontend', 'src');
const read = (p) => fs.readFileSync(path.join(src, p), 'utf8');

describe('Fault 6 — one switch for the spoken challenge', () => {
  let me;
  const post = (p, b = {}) => me.agent.post(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);
  beforeAll(async () => {
    delete process.env.FEATURE_SPOKEN_CHALLENGE;
    await freshDb();
    const app = await makeApp();
    await seedTestData({ log: () => {} });
    me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
  }, 60000);
  afterEach(() => { delete process.env.FEATURE_SPOKEN_CHALLENGE; });

  it('is off unless FEATURE_SPOKEN_CHALLENGE=true, and the app is told so', async () => {
    expect(spokenChallengeOn({})).toBe(false);
    expect(spokenChallengeOn({ FEATURE_SPOKEN_CHALLENGE: 'true' })).toBe(true);
    expect((await me.agent.get('/api/learner/features')).body).toMatchObject({ spoken_challenge: false });
    process.env.FEATURE_SPOKEN_CHALLENGE = 'true';
    expect((await me.agent.get('/api/learner/features')).body).toMatchObject({ spoken_challenge: true });
  });

  it('off: a passed Check does not advise the spoken challenge, and its endpoints refuse', async () => {
    await post('/lessons/py-m1-l1/check');
    const r = await post('/lessons/py-m1-l1/check/answer', { answer: '#pass', provenance: { mode: 'typed' } });
    expect(r.body.passed).toBe(true);
    const all = JSON.stringify(r.body.feedback_parts);
    expect(all).not.toMatch(/spoken challenge|మౌఖిక challenge|मौखिक challenge/i);
    expect((await post('/lessons/py-m1-l1/challenge', { answer: 'A program is a list of steps the computer follows.', mode: 'voice' })).status).toBe(409);
    expect((await post('/skill/any-node/challenge')).status).toBe(409);
  });

  it('every place in the app uses the same switch', () => {
    expect(read('pages/learn/Lesson.js')).toMatch(/spokenOn && result\?\.passed && !challenge/);
    expect(read('pages/learn/Skill.js')).toMatch(/spokenOn && data\.mastered && p\.missing_for_confirmed\.includes\('challenge_bound'\)/);
    expect(read('components/learn/journey.js')).toMatch(/m === 'challenge_bound' && spoken \? 'learn\.evidenceText\.missing\.passASpokenChallengeOn'/);
    for (const lang of ['en', 'te', 'hi']) {
      const t = JSON.parse(read(`i18n/${lang}.json`));
      expect(t['learn.evidenceText.missing.passASpokenChallengeOn'], lang).toBeTruthy();
      // Switch off: the line offers only the supervised test. It neither offers the
      // spoken challenge nor says it is off (found while recording Phase 5).
      const off = t['learn.evidenceText.missing.passASpokenChallenge'];
      expect(off, lang).toMatch(/Day-One/);
      expect(off, lang).not.toMatch(/spoken|not switched on|మాట్లాడే|ఆన్ కాలేదు|बोलकर|चालू नहीं/);
    }
  });
});
