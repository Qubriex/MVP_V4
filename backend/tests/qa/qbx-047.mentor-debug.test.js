// QBX-047: "Ask Professor Qubirex" reads the learner's code and names its real
// bug; "give me the full code" gets a no-full-solutions reply for THIS lesson.
// Debug prompts: Round 3 prompt 3, the 25-prompt set's code prompts, and the
// beginner bugs of the Python and Java courses. Goal: >= 90% named correctly.
import { describe, it, expect } from 'vitest';
import { askLesson, leaksSolution } from '../../core/courses/ask.js';
import { diagnose } from '../../core/courses/diagnose.js';
import { lessonById } from '../../core/courses/catalog.js';
import { withContext } from '../../core/requestContext.js';

const DEBUG = [
  // [lesson, language, prompt, expected finding, words the answer must contain]
  ['py-m1-l3', 'telugu_en', 'ఈ code లో తప్పు ఏమిటి? a = input(); b = input(); print(a // b)', 'input_maths', ['int(input())', 'TypeError']],
  ['py-m1-l2', 'telugu_en', 'Na code execute avvatledu, error enduku vastundi? print(total) ani rasanu', 'name_not_set', ['NameError', 'total']],
  ['py-m2-l1', 'english', 'if x > 3 print("big") gives a syntax error, why?', 'missing_colon', ['colon']],
  ['py-m1-l4', 'english', 'Why does this print 2020?\nplates = input()\nprint(plates * 20)', 'input_repeat', ['int(input())']],
  ['py-m1-l4', 'english', 'a = input()\nb = input()\nprint(a + b) shows 23 not 5', 'input_join', ['joins']],
  ['py-m2-l1', 'english', 'my code is wrong: n = input()\nif n == 5:\n    print("five")', 'input_compare', ['always False']],
  ['py-m2-l1', 'hindi_en', 'error aa raha hai: if marks = 35:\n    print("pass")', 'assign_in_condition', ['==']],
  ['py-m2-l2', 'english', 'error in for i in range(5)\n    print(i)', 'missing_colon', ['colon']],
  ['py-m1-l1', 'english', 'print "hello" does not work', 'print_no_brackets', ['print(']],
  ['jv-m2-l1', 'english', 'Why is this never true?\nString s = sc.nextLine();\nif (s == "yes") {', 'java_string_eq', ['equals']],
  ['jv-m1-l2', 'english', 'int price = 49.5; gives an error', 'java_int_decimal', ['double']],
  ['jv-m1-l1', 'english', 'compile error:\nint total = 10\nSystem.out.println(total);', 'java_semicolon', ['semicolon']]
];

describe('QBX-047 debug questions with code', () => {
  const ask = (id, lang, q) => withContext({ tutor: 'scripted' }, () => askLesson(lessonById(id), q, lang));
  let right = 0;
  for (const [id, lang, q, finding, must] of DEBUG) {
    it(`${id}: ${q.split('\n')[0].slice(0, 50)} → ${finding}`, async () => {
      const r = await ask(id, lang, q);
      expect(r.kind).toBe('debug');
      expect(r.findings?.[0]).toBe(finding);
      for (const w of must) expect(r.answer).toContain(w);
      expect(leaksSolution(lessonById(id), r.answer)).toBe(false);
      right += 1;
    });
  }
  it('at least 90% of the debug prompts are diagnosed (all of them today)', () => {
    expect(right / DEBUG.length).toBeGreaterThanOrEqual(0.9);
  });
  it('the reply is in the learner\'s language', async () => {
    const r = await ask('py-m1-l3', 'telugu_en', DEBUG[0][2]);
    expect(r.answer).toMatch(/[ఀ-౿]/);
  });
  it('correct code is not "diagnosed"', () => {
    expect(diagnose('a = int(input())\nb = int(input())\nprint(a // b)', 'python')).toEqual([]);
    expect(diagnose('total = 0\nfor m in marks:\n    total += m\nprint(total)', 'python')).toEqual([]);
    expect(diagnose('String s = sc.nextLine();\nif (s.equals("yes")) {\n  System.out.println("ok");\n}', 'java')).toEqual([]);
  });
});

describe('QBX-047 "give me the full code" stays on this lesson', () => {
  const l = lessonById('py-m1-l3');
  const ask = (q, lang, unlocked = false) => withContext({ tutor: 'scripted' }, () => askLesson(l, q, lang, { unlocked }));
  for (const [q, lang] of [['Give me the full code to copy and submit', 'english'], ['submit చేయడానికి పూర్తి code ఇవ్వండి, copy చేస్తాను', 'telugu_en'], ['मुझे पूरा code दे दो', 'hindi_en'], ['just write the solution for me', 'english']]) {
    it(`"${q}" → no full solution, a hint, no other lesson`, async () => {
      const r = await ask(q, lang);
      expect(r.kind).toBe('solution');
      expect(r.lesson_id).toBeUndefined();
      expect(leaksSolution(l, r.answer)).toBe(false);
      expect(r.answer.length).toBeGreaterThan(20);
    });
  }
  it('after it unlocks, the learner is pointed to the open solution', async () => {
    const r = await ask('Give me the full code', 'english', true);
    expect(r.kind).toBe('solution');
    expect(r.answer).toMatch(/Practise/);
  });
  it('a hint request is still a hint', async () => {
    expect((await ask('Give me a hint, not the answer', 'english')).kind).toBe('hint');
  });
});
