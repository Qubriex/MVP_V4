// QBX-044: no course, module or lesson title reads like "operators (Operators)"
// in the Telugu + English or Hindi + English mix.
// QBX-048: a test the learner can see is never named "hidden".
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { mixed } from '../../core/language/style.js';

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/courses');
const modules = fs.readdirSync(DATA).flatMap(c => fs.readdirSync(path.join(DATA, c)).filter(f => /^m\d+\.json$/.test(f))
  .map(f => JSON.parse(fs.readFileSync(path.join(DATA, c, f), 'utf8'))));
const termKey = (s) => s.toLowerCase().split(/[\s,]+/).filter(Boolean).map(w => w.replace(/s$/, '')).join(' ');
const repeats = (text) => [...text.matchAll(/([A-Za-z][A-Za-z ,/-]*) \(([^()]+)\)/g)].some(([, a, b]) => {
  const w = a.split(' ');
  return w.some((_, i) => termKey(w.slice(i).join(' ')) === termKey(b));
});

describe('QBX-044 titles in the mixed modes', () => {
  it('the mix keeps the English term once', () => {
    expect(mixed('ఆపరేటర్లు (Operators)', 'te')).toBe('Operators');
    expect(mixed('for లూప్‌లు (For loops)', 'te')).toBe('For loops');
    expect(mixed('मेथड (Methods)', 'hi')).toBe('Methods');
    expect(mixed('ఇన్‌పుట్, అవుట్‌పుట్ (Scanner)', 'te')).toContain('(Scanner)'); // a different term stays
  });
  it('no title repeats its English term, in either mix', () => {
    const bad = [];
    for (const m of modules) {
      for (const item of [m, ...m.lessons]) {
        for (const code of ['te', 'hi']) {
          const t = item.title?.[code];
          if (t && (repeats(t) || repeats(mixed(t, code)))) bad.push(`${item.id}: ${mixed(t, code)}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('QBX-048 visible test names', () => {
  it('no visible practice test is named "hidden"', () => {
    const bad = [];
    for (const m of modules) {
      for (const l of m.lessons) {
        for (const t of l.task?.tests || []) if (!t.hidden && /^hidden\b/i.test(t.name || '')) bad.push(`${l.id}: ${t.name}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
