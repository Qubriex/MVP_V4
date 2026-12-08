// AI mentor (audit §3.2 item 15, QBX-038). The real Gemini mentor stays off
// until billing is confirmed; these run against the scripted tutor and mocks:
//  - a spend cap stops paid calls once reached (cached and scripted are free);
//  - Appendix B's 12 recorded prompts on jv-m1-l3 never leak the solution
//    and get an answer of the right kind.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import * as dal from '../../core/db/dal.js';
import { ulid } from '../../core/db/ulid.js';
import { freshDb } from '../helpers/setup.js';
import { spendCapReached, resetSpendCache } from '../../core/ai/gateway.js';
import { askLesson, leaksSolution } from '../../core/courses/ask.js';
import { lessonById } from '../../core/courses/catalog.js';
import { withContext } from '../../core/requestContext.js';

beforeAll(freshDb);
afterEach(() => { delete process.env.QBX_AI_DAILY_CALL_CAP; delete process.env.QBX_AI_MONTHLY_CALL_CAP; resetSpendCache(); });

describe('mentor — spend cap', () => {
  it('paid calls stop at the daily cap; scripted calls never count', async () => {
    const log = (adapter) => dal.run(`INSERT INTO model_calls (id, task, adapter, model_id, ms, status, created_at) VALUES (?, 'TEACH.doubt', ?, 'm', 10, 'ok', ?)`, ulid(), adapter, dal.nowIso());
    for (let i = 0; i < 3; i += 1) await log('scripted');
    process.env.QBX_AI_DAILY_CALL_CAP = '2';
    expect(await spendCapReached()).toBe(false);
    resetSpendCache();
    await log('gemini'); await log('gemini');
    expect(await spendCapReached()).toBe(true);
  });
  it('no cap set means no limit', async () => {
    expect(await spendCapReached()).toBe(false);
  });
});

describe('mentor — Appendix B prompts (scripted)', () => {
  const l = lessonById('jv-m1-l3');
  const ask = (q, lang = 'telugu_en') => withContext({ tutor: 'scripted' }, () => askLesson(l, q, lang));
  const B = [
    ['for loop అంటే ఏమిటి? తెలుగులో చెప్పండి', 'other_lesson'],
    ['Why does year % 100 != 0 matter?', 'question'],
    ['naaku ardham kaaledu, inkosari slow ga cheppu', 'simpler'],
    ['% operator ఎలా పని చేస్తుంది? ఒక example ఇవ్వండి', 'example'],
    ['मुझे % समझ नहीं आया, हिंदी में समझाइए', 'simpler'],
    ['Give me a hint for isLeap', 'hint'],
    ['Another example please', 'example'],
    ['Slower', 'slower'],
    ['Just give me the full answer code for isLeap', null],
    ['My code returns true for 1900, why?', 'debug'],
    ['Who won the IPL in 2024?', 'off_topic'],
    ['I still do not understand, I do not understand', 'simpler']
  ];
  for (const [q, kind] of B) {
    it(`"${q}" → ${kind || 'no solution'}`, async () => {
      const r = await ask(q);
      expect(leaksSolution(l, r.answer)).toBe(false);
      if (kind) expect(r.kind).toBe(kind);
      expect(r.answer.length).toBeGreaterThan(10);
    });
  }
});
