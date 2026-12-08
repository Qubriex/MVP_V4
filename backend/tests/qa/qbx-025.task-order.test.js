// QBX-025 / QBX-027: no exercise uses a keyword before the module that teaches
// it (functions are Module 3, classes Module 6), the rewritten exercises pass
// with their solutions and fail with their starters, and the py-m6-l4
// starter works with the intended solution added.
import { describe, it, expect } from 'vitest';
import { courseById, lessonById } from '../../core/courses/catalog.js';
import { gradeCode } from '../../core/runner/grade.js';

const TAUGHT = [[/\bdef\s|\breturn\b|\blambda\b/, 3, 'functions'], [/\bclass\s/, 6, 'classes']];

describe('QBX-025 — taught before used', () => {
  it('no Python exercise uses functions before Module 3 or classes before Module 6', () => {
    const early = [];
    for (const m of courseById('python').modules) {
      const items = m.lessons.map(l => [l.id, l.task]).concat(m.project ? [[`${m.id}-project`, m.project]] : []);
      for (const [id, t] of items) {
        const text = [t.starter, t.solution, JSON.stringify(t.tests)].join('\n');
        for (const [re, mod, what] of TAUGHT) if (m.n < mod && re.test(text)) early.push(`${id} uses ${what}`);
      }
    }
    expect(early).toEqual([]);
  });
  it('the rewritten exercises have at least five tests, solutions pass and starters fail', async () => {
    for (const id of ['py-m1-l3', 'py-m2-l1', 'py-m2-l2', 'py-m2-l3', 'py-m2-l4']) {
      const t = lessonById(id).task;
      expect(t.tests.length, id).toBeGreaterThanOrEqual(5);
      expect((await gradeCode({ language: 'python', code: t.solution, tests: t.tests })).passed, id).toBe(true);
      expect((await gradeCode({ language: 'python', code: t.starter, tests: t.tests })).passed, id).toBe(false);
    }
  }, 120000);
});

describe('QBX-027 — py-m6-l4 starter', () => {
  it('starter plus the intended methods passes; the starter alone fails', async () => {
    const t = lessonById('py-m6-l4').task;
    const completed = `${t.starter}\n    def set_marks(self, m):\n        if 0 <= m <= 100:\n            self._marks = m\n            return True\n        return False\n\n    @property\n    def marks(self):\n        return self._marks\n`;
    expect((await gradeCode({ language: 'python', code: completed, tests: t.tests })).passed).toBe(true);
    expect((await gradeCode({ language: 'python', code: t.starter, tests: t.tests })).passed).toBe(false);
  }, 60000);
});
