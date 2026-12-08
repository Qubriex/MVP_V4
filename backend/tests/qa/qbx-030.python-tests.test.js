// QBX-030: Python tests compare numbers by value (30 and 30.0 both pass),
// every task has at least three tests and a hidden edge case, and the
// specific gaps the audit found are covered. (A program that prints fixed
// text and reads nothing needs two tests; more would repeat them.)
import { describe, it, expect } from 'vitest';
import { courseById, lessonById } from '../../core/courses/catalog.js';
import { gradeCode } from '../../core/runner/grade.js';

describe('QBX-030 — robust Python tests', () => {
  it('a correct answer written as 30.0 instead of 30 passes (py-m8-l1)', async () => {
    const t = lessonById('py-m8-l1').task;
    const asFloat = t.solution.replace(/return s\n?$/, 'return s * 1.0\n');
    expect(asFloat).not.toBe(t.solution);
    expect((await gradeCode({ language: 'python', code: asFloat, tests: t.tests })).passed).toBe(true);
  }, 60000);
  it('every Python task has a hidden test, and three or more tests when it reads input or defines functions', () => {
    const thin = [];
    for (const m of courseById('python').modules) {
      for (const [id, t] of m.lessons.map(l => [l.id, l.task]).concat(m.project ? [[`${m.id}-project`, m.project]] : [])) {
        const varies = t.tests.some(x => x.stdin != null || x.call != null);
        if (!t.tests.some(x => x.hidden) || t.tests.length < (varies ? 3 : 2)) thin.push(id);
      }
    }
    expect(thin).toEqual([]);
  });
  it('py-m1-l2 checks the print and open_now; py-m3-l1 checks it is not called', async () => {
    const l2 = lessonById('py-m1-l2').task;
    const noPrint = l2.solution.replace(/print\(city, rank\)/, '');
    expect((await gradeCode({ language: 'python', code: noPrint, tests: l2.tests })).passed).toBe(false);
    const l31 = lessonById('py-m3-l1').task;
    expect((await gradeCode({ language: 'python', code: `${l31.solution}\nshow_menu()`, tests: l31.tests })).passed).toBe(false);
  }, 60000);
});
