// QBX-024 / QBX-041: the exercise-integrity suite. For EVERY Python and Java
// practice task and module project, graded by the real server grader:
//   1. the reference solution passes;
//   2. three different correct solutions pass: a hand-written one with other
//      logic (fixtures/integrity-alternatives.json), a reformatted one, and
//      one with a different main / extra unused code;
//   3. known-wrong solutions fail: small mutations of the reference (>= to >,
//      && to ||, + to -, ...); at least one must be caught, and the kill rate
//      is reported;
//   4. a "print the expected text" cheat fails (built from the visible tests);
//   5. the unchanged starter fails.
// Print-only tasks (jv-m1-l1, jv-m1-l2, py-m1-l1: "print your name") are the
// one exception to 4: printing the text IS the answer there.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { gradeCode } from '../../core/runner/grade.js';
import { javaTests } from '../../core/runner/tests.js';
import { javaAvailable } from '../../core/runner/java.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(HERE, '../../data/courses');
const FIX = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/integrity-alternatives.json'), 'utf8'));
const PRINT_ONLY = new Set(FIX.print_tasks);

function tasks(lang) {
  const out = [];
  for (const f of fs.readdirSync(path.join(DATA, lang)).filter(x => /^m\d+\.json$/.test(x)).sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10))) {
    const m = JSON.parse(fs.readFileSync(path.join(DATA, lang, f), 'utf8'));
    for (const l of m.lessons) if (l.task?.solution) out.push({ id: l.id, task: l.task });
    if (m.project?.solution) out.push({ id: `${m.id}-project`, task: m.project });
  }
  return out;
}

const testsFor = (lang, task) => (lang === 'java' ? javaTests(task) : task.tests);
const grade = (lang, task, code) => gradeCode({ language: lang, code, tests: testsFor(lang, task), setup: task.setup || '' });

// ── Java helpers ──────────────────────────────────────────────────────────────
const MAIN_RE = /public\s+static\s+void\s+main\s*\(\s*String\s*\[\]\s*\w+\s*\)\s*(throws\s+[\w.,\s]+)?\{/;
function replaceMain(src, body) {
  const m = MAIN_RE.exec(src);
  if (!m) return null;
  let i = m.index + m[0].length; let depth = 1;
  for (; i < src.length && depth > 0; i++) { if (src[i] === '{') depth++; else if (src[i] === '}') depth--; }
  return `${src.slice(0, m.index + m[0].length)}\n        ${body}\n    }${src.slice(i)}`;
}
const javaReformat = (s) => s.replace(/^( {4})+/gm, (x) => '\t'.repeat(x.length / 4)).replace(/\)\s*\{\n/g, ')\n{\n');
const pyReformat = (s) => `# my answer\n${s.replace(/^( {4})+/gm, (x) => '  '.repeat(x.length / 4))}`;

// ── Mutations: small changes that should make a correct answer wrong ──────────
const OPS = [[' >= ', ' > '], [' <= ', ' < '], [' > ', ' >= '], [' < ', ' <= '], [' == ', ' != '], [' != ', ' == '], ['&&', '||'], [' and ', ' or '],
  [' + ', ' - '], [' * ', ' + '], [' / ', ' * '], ['return true', 'return false'], ['True', 'False'], ['+= ', '-= '], ['+ 1', '+ 2'],
  ['[0]', '[1]'], ['= 0;', '= 1;'], ['= 0\n', '= 1\n'], ['.upper()', '.lower()'], ['toUpperCase', 'toLowerCase'], ['continue', 'break']];
function mutants(src, lang, max = 4) {
  const cut = lang === 'java' ? (MAIN_RE.exec(src)?.index ?? src.length) : src.length;
  const head = src.slice(0, cut); const tail = src.slice(cut); const out = [];
  for (const [a, b] of OPS) {
    const i = head.indexOf(a);
    if (i < 0) continue;
    // Skip changes inside a string literal on that line.
    const line = head.slice(head.lastIndexOf('\n', i) + 1, i);
    if ((line.match(/"/g) || []).length % 2 === 1) continue;
    out.push({ op: `${a.trim()} → ${b.trim()}`, code: head.slice(0, i) + b + head.slice(i + a.length) + tail });
    if (out.length >= max) break;
  }
  return out;
}

// ── Cheats built from the visible tests ───────────────────────────────────────
function cheat(lang, task) {
  const vis = testsFor(lang, task).filter(t => !t.hidden);
  const shown = vis.map(t => t.expected ?? t.output).filter(x => x != null).map(String);
  if (!shown.length) return null;
  if (lang === 'java') {
    const text = JSON.stringify(shown.join('\n'));
    return replaceMain(task.starter, `System.out.println(${text});`);
  }
  // Python: the starter, plus printing what the visible tests expect.
  const unq = shown.map(s => { try { return JSON.parse(s.replace(/^'(.*)'$/s, '"$1"')); } catch { return s; } });
  return `${task.starter}\nprint(${JSON.stringify(unq.join('\n'))})\n`;
}

const report = { java: {}, python: {} };
let javaOk = false;
beforeAll(async () => { javaOk = await javaAvailable(); });
afterAll(() => {
  const out = process.env.QBX_INTEGRITY_REPORT;
  if (out) fs.writeFileSync(out, JSON.stringify(report, null, 1));
});

for (const lang of ['python', 'java']) {
  describe(`integrity: ${lang}`, () => {
    for (const { id, task } of tasks(lang)) {
      it(`${id}: reference, alternatives, mutants, cheat and starter`, async (ctx) => {
        if (lang === 'java' && !javaOk) ctx.skip();
        const r = { id, problems: [] };
        const must = async (label, code, want) => {
          if (code == null) return;
          const g = await grade(lang, task, code);
          if (!!g.passed !== want) r.problems.push(`${label} ${want ? 'should pass' : 'should fail'}: ${g.error || g.results.filter(x => !x.passed && !x.hint).map(x => `${x.name}=${x.got}`).join('; ')}`.slice(0, 400));
          return g;
        };
        // 1 + 2: reference and three correct alternatives.
        await must('reference', task.solution, true);
        const alt = FIX[lang][id];
        if (!PRINT_ONLY.has(id)) expect(alt, `${id} needs a hand-written alternative in fixtures/integrity-alternatives.json`).toBeTruthy();
        await must('alternative (other logic)', alt, true);
        await must('alternative (reformatted)', lang === 'java' ? javaReformat(task.solution) : pyReformat(task.solution), true);
        const callGraded = testsFor(lang, task).some(t => t.call != null || t.run != null)
          && !testsFor(lang, task).some(t => t.output != null || t.lines != null);
        const otherMain = lang === 'java'
          ? (callGraded ? replaceMain(task.solution, 'System.out.println("just trying it out");') : javaReformat(alt || task.solution))
          : `${task.solution}\n\ndef _my_own_helper():\n    return None\n`;
        await must(lang === 'java' && callGraded ? 'alternative (different main)' : 'alternative (extra code)', otherMain, true);
        // 3: known-wrong mutants.
        const ms = mutants(task.solution, lang);
        let killed = 0;
        for (const m of ms) { const g = await grade(lang, task, m.code); if (!g.passed) killed++; }
        r.mutants = { tried: ms.length, killed };
        if (ms.length && killed === 0) r.problems.push(`no mutant was caught (${ms.map(m => m.op).join(', ')})`);
        // 4: the cheat.
        if (!PRINT_ONLY.has(id)) await must('cheat (prints the expected text)', cheat(lang, task), false);
        // 5: the starter.
        await must('unchanged starter', task.starter, false);
        report[lang][id] = r;
        expect(r.problems, `${id}\n  ${r.problems.join('\n  ')}`).toEqual([]);
      }, 120000);
    }
  });
}
