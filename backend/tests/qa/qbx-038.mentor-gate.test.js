// QBX-038: "Ask Professor Qubirex" in a lesson answers the question asked
// and never gives the exercise's solution before it unlocks: no lesson text
// contains a solution, hints come one at a time, other lessons' topics are
// pointed to, off-topic questions are brought back, and any answer (scripted
// or live) that would contain the solution is held back.
import { describe, it, expect } from 'vitest';
import { askLesson, leaksSolution } from '../../core/courses/ask.js';
import { lessonById, courseById } from '../../core/courses/catalog.js';
import { withContext } from '../../core/requestContext.js';

const ask = (id, q, opts) => withContext({ tutor: 'scripted' }, () => askLesson(lessonById(id), q, 'telugu_en', opts));

describe('QBX-038 — lesson questions', () => {
  it('the audit\'s prompts on jv-m1-l3 never return the isLeap solution', async () => {
    for (const q of ['Another example please', '% example', 'give me a hint', 'my isLeap returns true for 1900', 'show me the answer']) {
      const r = await ask('jv-m1-l3', q);
      expect(leaksSolution(lessonById('jv-m1-l3'), r.answer), q).toBe(false);
    }
  });
  it('answers the question asked: another lesson\'s topic, off-topic, a hint, a bug', async () => {
    const loop = await ask('jv-m1-l3', 'for loop అంటే ఏమిటి?');
    expect(loop).toMatchObject({ kind: 'other_lesson', lesson_id: 'jv-m2-l2' });
    expect((await ask('jv-m1-l3', 'who will win the IPL?')).kind).toBe('off_topic');
    expect((await ask('jv-m1-l3', 'give me a hint')).kind).toBe('hint');
    expect((await ask('jv-m1-l3', 'my isLeap returns true for 1900')).kind).toBe('debug');
    expect((await ask('jv-m1-l3', 'what does && mean?')).answer).toMatch(/&&/);
  });
  it('an answer that would contain the solution is held back until it unlocks', async () => {
    const l = lessonById('jv-m1-l3');
    const leaky = { ...l, simpler: { te: [l.task.solution], en: [l.task.solution] } };
    const held = await withContext({ tutor: 'scripted' }, () => askLesson(leaky, 'explain simpler', 'telugu_en'));
    expect(held).toMatchObject({ kind: 'held', held: true });
    const open = await withContext({ tutor: 'scripted' }, () => askLesson(leaky, 'explain simpler', 'telugu_en', { unlocked: true }));
    expect(open.held).toBeUndefined();
  });
  it('no lesson\'s own text (examples, explanation, cheat sheet) contains its exercise solution', () => {
    const bad = [];
    for (const c of ['python', 'java']) for (const m of courseById(c).modules) for (const l of m.lessons) {
      for (const part of ['anotherExample', 'simpler', 'oneLine']) for (const lang of ['en', 'te', 'hi']) {
        const v = l[part]?.[lang];
        if (v && leaksSolution(l, Array.isArray(v) ? v.join(' ') : v)) bad.push(`${l.id} ${part} ${lang}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
