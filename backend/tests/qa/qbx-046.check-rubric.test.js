// QBX-046: a Check answer is graded on the ideas of the question that was
// asked, and the feedback names only those ideas.
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { gradeAnswer, rubricFor } from '../../core/courses/learning.js';
import { lessonById } from '../../core/courses/catalog.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const l = lessonById('py-m1-l3');
const [cricket, login] = l.check.questions;

describe('QBX-046 per-question rubric', () => {
  it('the = vs == question is graded on = and ==, not on // and %', () => {
    const g = gradeAnswer(l, '= assigns a value: password = "abc" stores the typed text in the variable. == compares two values, so typed == saved checks if they are equal and lets you log in.', login.en);
    expect(g.passed).toBe(true);
    expect(g.missing).toEqual([]);
  });
  it('feedback for a weak = vs == answer names only = and ==', () => {
    const g = gradeAnswer(l, 'they are both used in the login screen code somewhere', login.en);
    expect(g.passed).toBe(false);
    expect(g.missing.join(' ')).not.toMatch(/\/\/|%/);
    expect(g.missing.length).toBe(2);
  });
  it('a correct = vs == answer in Telugu passes', () => {
    expect(gradeAnswer(l, '= ఒక విలువను variable లో నిల్వ చేస్తుంది, password = "abc" లాగా. == రెండు విలువలను పోల్చి సమానమా అని చూస్తుంది, login లో అదే వాడతాం.', login.te).passed).toBe(true);
  });
  it('the cricket question still needs //, % and ==', () => {
    expect(rubricFor(l, cricket.en).map(g => g[0])).toEqual(['//', '%', '==']);
    expect(gradeAnswer(l, '== compares two values to see if they are equal, that is all I know about the score here', cricket.en).passed).toBe(false);
  });
  it('the question is found in any language, and by its words after a language switch', () => {
    expect(rubricFor(l, login.hi)).toEqual(rubricFor(l, login.en));
    expect(rubricFor(l, 'Explain the difference between = and == with an example from a login page')).toEqual(rubricFor(l, login.en));
  });
  it('the spoken challenge has its own rubric', () => {
    expect(rubricFor(l, l.check.challenge.en).map(g => g[0])).toEqual(['==', 'assigns']);
  });
  it('every question and challenge in the course data has a rubric (scripts/check-rubrics.js)', () => {
    expect(execFileSync('node', ['scripts/check-rubrics.js', '--check'], { cwd: ROOT, encoding: 'utf8' })).toMatch(/up to date/);
  });
});

describe('QBX-046 a correct answer to every variant passes', () => {
  it('all hand-written model answers (116 questions + 58 spoken challenges) pass their own rubric', async () => {
    const fs = await import('fs');
    const A = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/qa/fixtures/check-model-answers.json'), 'utf8'));
    const failed = [];
    let n = 0;
    for (const [id, set] of Object.entries(A)) {
      if (id.startsWith('_')) continue;
      const les = lessonById(id);
      for (const [k, answer] of Object.entries(set)) {
        const q = k === 'c' ? les.check.challenge.en : les.check.questions[Number(k.slice(1))].en;
        n += 1;
        if (!gradeAnswer(les, answer, q).passed) failed.push(`${id} ${k}`);
      }
    }
    expect(n).toBe(174);
    expect(failed).toEqual([]);
  });
});
