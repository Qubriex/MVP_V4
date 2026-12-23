#!/usr/bin/env node
// scripts/check-answer-set.js — QBX-032 evidence without Gemini. For every
// lesson Check (58), 40 machine-written answers are graded by the server's
// rule grader (rules_v2, the grader the app uses until the AI rubric is
// approved):
//   20 correct paraphrases: every idea explained (term + meaning), in varied
//      sentence frames and word choices, some in Telugu;
//   20 keyword-rich wrong answers: the right symbols with no meaning, the
//      meanings swapped between ideas, negated meanings, the question copied,
//      and off-topic text.
// Writes docs/qa/CHECK_ANSWER_SET.md: per lesson, how many correct answers
// passed and how many wrong answers failed. Machine-written answers are a
// floor, not a substitute for real students' answers or the AI rubric run.
//   node scripts/check-answer-set.js [out.md]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { courseById } from '../core/courses/catalog.js';
import { gradeAnswer, rubricFor, GRADER } from '../core/courses/learning.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(process.argv[2] || path.join(HERE, '../../docs/qa/CHECK_ANSWER_SET.md'));
const TE = /[ఀ-౿]/; const HI = /[ऀ-ॿ]/;
const isSymbol = (s) => !/[A-Za-z]{3,}/.test(s) && !TE.test(s) && !HI.test(s);
const pick = (arr, i) => arr[i % arr.length];

// QBX-046: the answers explain the ideas of the question asked (its rubric).
function parts(lesson, question) {
  return rubricFor(lesson, question).map(alts => {
    const en = alts.filter(a => !TE.test(a) && !HI.test(a));
    const terms = en.filter(isSymbol); const words = en.filter(a => !isSymbol(a));
    return { term: terms[0] || words[0], meanings: words.length ? words : [alts[0]], te: alts.filter(a => TE.test(a)) };
  });
}

const RIGHT = [
  (t, m) => `${t} gives the ${m}`, (t, m) => `we use ${t} to find the ${m}`, (t, m) => `with ${t} you get the ${m}`, (t, m) => `${t} is for the ${m}`,
  (t, m) => `the ${m} comes from ${t}`, (t, m) => `${t} means ${m}`, (t, m) => `I would use ${t} here because it works out the ${m}`
];
function correct(lesson, ps) {
  const out = [];
  for (let i = 0; i < 20; i++) {
    const order = i % 2 ? [...ps].reverse() : ps;
    const te = i >= 16 && ps.every(p => p.te.length);
    const clauses = order.map((p, k) => (te ? `${p.term} ${pick(p.te, i)} ఇస్తుంది` : pick(RIGHT, i + k)(p.term, pick(p.meanings, i + k))));
    out.push(`${i % 3 === 0 ? 'In this example, ' : ''}${clauses.join(i % 4 === 1 ? '; ' : '. ')}${i % 5 === 2 ? ', and that is how I would solve it' : ''}.`);
  }
  return out;
}
function wrong(lesson, ps, question) {
  const out = [];
  const terms = ps.map(p => p.term).join(' ');
  for (let i = 0; i < 5; i++) out.push(pick([`${terms}`, `the answer uses ${terms}`, `${terms} are the operators for this`, `you need ${terms} in the code`, `${terms} ${terms}`], i));
  if (ps.length > 1) for (let i = 0; i < 5; i++) out.push(ps.map((p, k) => `${p.term} gives the ${pick(ps[(k + 1 + (i % (ps.length - 1))) % ps.length].meanings, i)}`).join('. '));
  else for (let i = 0; i < 5; i++) out.push(`${ps[0].term} has nothing to do with the ${pick(ps[0].meanings, i)}, it just repeats the line`);
  for (let i = 0; i < 5; i++) out.push(ps.map(p => `${p.term} does not give the ${pick(p.meanings, i)}`).join(' and '));
  out.push(question);
  out.push('I do not know');
  out.push('it is about the example in the question, so it depends');
  out.push('cricket overs and runs');
  out.push(`${question.slice(0, 60)} ${terms}`);
  return out.slice(0, 20);
}

const rows = [];
for (const c of ['python', 'java']) {
  for (const m of courseById(c).modules) {
    for (const l of m.lessons) {
      const row = { id: l.id, good: 0, bad: 0, n: 0, slipped: [] };
      for (const { en: q } of l.check.questions) {
        const ps = parts(l, q);
        const good = correct(l, ps).map(a => gradeAnswer(l, a, q).passed);
        const badAnswers = wrong(l, ps, q);
        const bad = badAnswers.map(a => !gradeAnswer(l, a, q).passed);
        row.good += good.filter(Boolean).length; row.bad += bad.filter(Boolean).length; row.n += 20;
        row.slipped.push(...badAnswers.filter((a, i) => !bad[i]));
      }
      rows.push(row);
    }
  }
}
const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
const N = sum('n'); const Q = N / 20;
const md = `# Lesson Check: 40 answers per Check question (QBX-032, QBX-046)

Grader: \`${GRADER}\` (rule grader, no AI). ${rows.length} Checks, ${Q} questions × 40 machine-written answers = ${Q * 40}. Each answer is graded on the rubric of the question it answers (QBX-046).
Made by \`node backend/scripts/check-answer-set.js\` on ${new Date().toISOString().slice(0, 10)}.

| | Result |
|---|---|
| Correct paraphrases passed | **${sum('good')} / ${N}** (${Math.round((sum('good') / N) * 100)}%) |
| Keyword-rich wrong answers failed | **${sum('bad')} / ${N}** (${Math.round((sum('bad') / N) * 100)}%) |

What the wrong answers are: the right symbols with no meaning (5), meanings swapped between ideas (5), negated meanings such as "// does not give the whole number" (5), the question copied, "I do not know", off-topic text (5).
Machine-written answers are a floor. The AI rubric run (\`backend/scripts/mentor-acceptance.js\` and the Check rubric) starts once Gemini billing is approved.

## Per Check

| Lesson | Correct passed | Wrong failed | A wrong answer that passed |
|---|---|---|---|
${rows.map(r => `| ${r.id} | ${r.good} / ${r.n} | ${r.bad} / ${r.n} | ${r.slipped[0] ? `“${r.slipped[0].slice(0, 70).replace(/\|/g, '\\|')}”${r.slipped.length > 1 ? ` (+${r.slipped.length - 1})` : ''}` : '—'} |`).join('\n')}
`;
fs.writeFileSync(OUT, md);
console.log(`check answer set: correct passed ${sum('good')}/${N}, wrong failed ${sum('bad')}/${N} → ${path.relative(process.cwd(), OUT)}`);
