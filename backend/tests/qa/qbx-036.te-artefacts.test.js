// QBX-036: pure Telugu / Hindi lessons keep code exactly as in English, never
// translate "case" as సందర్భం ("occasion"), and say "stores" (నిల్వ), not
// "hides" (దాచు), for =.
import { describe, it, expect } from 'vitest';
import { courseById, lessonById } from '../../core/courses/catalog.js';
import { withContext } from '../../core/requestContext.js';
import { native } from '../../core/language/style.js';

const texts = (o) => (typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(texts) : o && typeof o === 'object' ? Object.values(o).flatMap(texts) : []);
const inMode = (mode, id) => withContext({ learningMode: mode }, () => lessonById(id));
const ids = ['python', 'java'].flatMap(c => courseById(c).modules.flatMap(m => m.lessons.map(l => l.id)));

describe('QBX-036 — pure Telugu and Hindi lessons', () => {
  it('code written inside a sentence stays as it is', () => {
    expect(native('for name in names లో ప్రతి పేరు, total += price అని', 'te')).toBe('for name in names లో ప్రతి పేరు, total += price అని');
    expect(native('for name in names से हर नाम', 'hi')).toBe('for name in names से हर नाम');
  });
  it('no lesson says సందర్భం for "case" in any mode', () => {
    const bad = [];
    for (const id of ids) for (const mode of ['telugu', 'telugu_en']) {
      const l = inMode(mode, id);
      const te = texts(l).join('\n');
      if (/సందర్భం|సందర్భాలు/.test(te) && /\bcase/i.test(texts(withContext({ learningMode: 'english' }, () => lessonById(id))).join(' '))) bad.push(`${id} ${mode}`);
    }
    expect(bad).toEqual([]);
  });
  it('every code block is identical in English, Telugu and Hindi, in every mode', () => {
    const bad = [];
    for (const id of ids) {
      const en = lessonById(id);
      for (const mode of ['telugu', 'telugu_en', 'hindi', 'hindi_en']) {
        const l = inMode(mode, id);
        if (l.code?.source !== en.code?.source) bad.push(`${id} ${mode} code`);
        if (l.task?.solution !== en.task?.solution || l.task?.starter !== en.task?.starter) bad.push(`${id} ${mode} task code`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('= is "stores" (నిల్వ), never "hides" (దాచుతుంది)', () => {
    const bad = ids.filter(id => /దాచుతుంది/.test(texts(inMode('telugu', id)).join(' ')));
    expect(bad).toEqual([]);
  });
});
