// QBX-031: the lesson slips the audit listed are corrected.
import { describe, it, expect } from 'vitest';
import { lessonById } from '../../core/courses/catalog.js';
import { compileAndRun } from '../../core/runner/java.js';

const qs = (id) => lessonById(id).quick.map(q => q.q.en);

describe('QBX-031 — content slips', () => {
  it('py-m3-l4: factorial stops at 0 (base case n <= 1)', () => {
    expect(lessonById('py-m3-l4').code.source).toMatch(/if n <= 1:/);
  });
  it('py-m4-l1 explains sorted() and slicing before using them', () => {
    expect(lessonById('py-m4-l1').task.prompt.en).toMatch(/sorted\(scores, reverse=True\)[\s\S]*\[:3\]/);
  });
  it('jv-m1-l4: the example reads System.in like the task, and runs', async () => {
    const l = lessonById('jv-m1-l4');
    expect(l.code.source).toMatch(/new Scanner\(System\.in\)/);
    const r = await compileAndRun(l.code.source, [l.code.stdin]);
    expect(r.runs[0].out.trim()).toBe(l.code.output.trim());
  }, 60000);
  it('no quiz question is repeated between jv-m3-l1/l2 or jv-m5-l2/l6', () => {
    expect(qs('jv-m3-l2').filter(q => qs('jv-m3-l1').includes(q))).toEqual([]);
    expect(qs('jv-m5-l6').filter(q => qs('jv-m5-l2').includes(q))).toEqual([]);
  });
  it('jv-m9-l1 states the discount formula; jv-m2-l1 shows the classic switch with break', () => {
    expect(lessonById('jv-m9-l1').task.prompt.en).toMatch(/amount - amount \* percent \/ 100/);
    expect(lessonById('jv-m2-l1').explain.en.join(' ')).toMatch(/case 6: .*break;/);
  });
});
