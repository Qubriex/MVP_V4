// Fault 8 (Sasi's fix list, 26 Dec 2026): for code that loops range(1, days),
// the hidden tests told the student to try zero or negative numbers; the real
// mistake is that the loop runs one time too few. Each failed test now says
// why, without the hidden values or the answer.
import { describe, it, expect } from 'vitest';
import { gradeCode, publicResults, whyFailed } from '../../core/runner/grade.js';
import { lessonById } from '../../core/courses/catalog.js';

const L = lessonById('py-m2-l2');
const SASI = 'days = int(input())\ntotal = 0\nfor i in range(1, days):\n    total = total + int(input())\nprint(total)';
const grade = async (code) => publicResults((await gradeCode({ language: 'python', code, tests: L.task.tests })).results, L.task.tests);

describe('Fault 8 — failed tests point at the real mistake', () => {
  it('range(1, days): every failed test, hidden ones too, says the loop read too few lines', async () => {
    const r = await grade(SASI);
    const failed = r.filter(x => !x.passed);
    expect(failed.length).toBeGreaterThan(0);
    expect(failed.some(x => x.hidden)).toBe(true);
    for (const x of failed) expect(x.why).toMatchObject({ key: 'reads_fewer' });
    // a hidden test shows how many lines, never its name, input or expected output
    const h = failed.find(x => x.hidden);
    expect(Object.keys(h).sort()).toEqual(['hidden', 'passed', 'why']);
    expect(h.why.reads).toBe(h.why.given - 1);
  }, 60000);

  it('print inside the loop: the reason is the number of printed lines', async () => {
    const r = await grade('days = int(input())\ntotal = 0\nfor i in range(days):\n    total = total + int(input())\n    print(total)');
    expect(r.filter(x => !x.passed).every(x => x.why?.key === 'lines')).toBe(true);
  }, 60000);

  it('the solution passes with no reason shown; an error gives only its type', async () => {
    expect((await grade(L.task.solution)).every(x => x.passed && !x.why)).toBe(true);
    expect(whyFailed({ passed: false, got: 'ValueError: invalid literal for int()' }, { output: '1' })).toEqual({ key: 'error', type: 'ValueError' });
  }, 60000);
});
