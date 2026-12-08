// QBX-017: "1 hidden test" (singular) in every language; the py-m8-l1 mistake
// example defines what it prints. QBX-040: code that cannot be read is
// reported once (no cascade), the last hint is a step, not the answer, and a
// failed "I already know this" says why.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { courseById, lessonById } from '../../core/courses/catalog.js';
import { solutionCore } from '../../core/courses/ask.js';
import { gradeCode } from '../../core/runner/grade.js';

const FE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../frontend/src');
const dict = (l) => JSON.parse(fs.readFileSync(path.join(FE, `i18n/${l}.json`), 'utf8'));

describe('QBX-017', () => {
  it('singular forms exist in every language and the pages use them', () => {
    for (const l of ['en', 'te', 'hi']) { expect(dict(l)['lj.lesson.testsHidden_one']).toMatch(/1/); expect(dict(l)['lj.lesson.testsShown_one']).toMatch(/1/); }
    expect(dict('en')['lj.lesson.testsHidden_one']).toBe('1 hidden test');
    for (const f of ['pages/learn/Lesson.js', 'pages/learn/Module.js']) expect(fs.readFileSync(path.join(FE, f), 'utf8')).toMatch(/testsHidden', \{ count/);
  });
  it('the py-m8-l1 mistake example defines total before printing it', () => {
    const m = lessonById('py-m8-l1').mistakes.find(x => /print\(total\)/.test(x.wrong));
    expect(m.wrong).toMatch(/total = /);
  });
});

describe('QBX-040', () => {
  it('a syntax error is one message, not a NameError per test', async () => {
    const t = lessonById('py-m3-l3').task;
    const g = await gradeCode({ language: 'python', code: 'def f(:\n  pass', tests: t.tests });
    expect(g.error).toMatch(/SyntaxError/);
    expect(g.results.every(r => /fix the error above/.test(r.got))).toBe(true);
  }, 60000);
  it('no last hint is the whole solution', () => {
    const full = [];
    for (const c of ['python', 'java']) for (const m of courseById(c).modules) for (const l of m.lessons) {
      const core = solutionCore(l); const h = (l.task.hints.at(-1)?.en || '').replace(/\s+/g, '').toLowerCase();
      if (core.length && core.every(x => h.includes(x.replace(/\s+/g, '').toLowerCase()))) full.push(l.id);
    }
    expect(full).toEqual([]);
  });
  it('the page clears old results, asks for code first, and explains a failed test-out', () => {
    const src = fs.readFileSync(path.join(FE, 'pages/learn/Lesson.js'), 'utf8');
    expect(src).toMatch(/if \(!e\.target\.value\.trim\(\)\) setPractice\(null\)/);
    expect(src).toMatch(/data-write-first/);
    expect(src).toMatch(/testoutNotYet/);
  });
});
