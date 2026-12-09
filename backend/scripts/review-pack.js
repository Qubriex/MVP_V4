#!/usr/bin/env node
// scripts/review-pack.js — QBX-028: the review pack for a Telugu-medium
// lecturer. One Markdown file per lesson with English, Telugu + English (as
// written) and full Telugu (as the app makes it) side by side, part by part;
// a README with the review order (lessons that had translation problems first,
// then the rest in course order), the glossary and a one-page checklist.
// Nothing here marks a lesson reviewed: the lecturer does that in the app
// (Topics → lesson → Mark reviewed), which is what the progress counter counts.
//   node scripts/review-pack.js [outDir]     (default docs/qa/review-pack)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { native, namesIn } from '../core/language/style.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(HERE, '../data/courses');
const OUT = path.resolve(process.argv[2] || path.join(HERE, '../../docs/qa/review-pack'));

// Lessons whose Telugu text was corrected in the QA rounds (QBX-011, 022,
// 025, 031, 036, 037): the lecturer reads these first.
const FIRST = ['jv-m1-l3', 'py-m1-l2', 'py-m1-l3', 'py-m2-l1', 'py-m2-l2', 'py-m2-l3', 'py-m2-l4', 'py-m3-l1', 'py-m4-l5', 'py-m6-l4', 'jv-m3-l2', 'jv-m4-l3'];
const PARTS = [['title', 'Title'], ['oneLine', 'In one line'], ['useCase', 'Where it is used'], ['explain', 'Explanation'], ['simpler', 'Simpler'], ['anotherExample', 'Another example'], ['mistakes', 'Common mistakes'], ['quick', 'Quick quiz'], ['task', 'Practice task'], ['check', 'Check question']];

const flat = (v) => {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return v.map(flat).filter(Boolean).join('\n\n');
  if (typeof v === 'object') return Object.entries(v).filter(([k]) => !['en', 'te', 'hi'].includes(k) || true).map(([, x]) => flat(x)).filter(Boolean).join('\n');
  return String(v);
};
// The text of one part in one language.
function textOf(v, code) {
  if (v == null) return '';
  if (typeof v === 'string') return code === 'en' ? v : '';
  if (Array.isArray(v)) return v.map(x => textOf(x, code)).filter(Boolean).join('\n\n• ');
  if (typeof v === 'object') {
    if (v[code] != null) return flat(v[code]);
    return Object.entries(v).filter(([k]) => !['solution', 'starter', 'tests', 'hints', 'source', 'output', 'notes', 'answer', 'key'].includes(k)).map(([, x]) => textOf(x, code)).filter(Boolean).join('\n');
  }
  return '';
}
const cell = (s) => String(s || '—').replace(/\|/g, '\\|').replace(/\n+/g, '<br>');

const lessons = [];
for (const lang of ['python', 'java']) {
  const files = fs.readdirSync(path.join(DATA, lang)).filter(f => /^m\d+\.json$/.test(f)).sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10));
  for (const f of files) {
    const m = JSON.parse(fs.readFileSync(path.join(DATA, lang, f), 'utf8'));
    for (const l of m.lessons) lessons.push({ ...l, course: lang, module: m.id, moduleTitle: textOf(m.title, 'en') });
  }
}
const order = [...FIRST.map(id => lessons.find(l => l.id === id)).filter(Boolean), ...lessons.filter(l => !FIRST.includes(l.id))];

fs.mkdirSync(OUT, { recursive: true });
order.forEach((l, i) => {
  const keep = namesIn(l.code?.source || '', l.task?.starter || '', l.task?.solution || '');
  const rows = PARTS.filter(([k]) => l[k] != null).map(([k, label]) => {
    const en = textOf(l[k], 'en'); const te = textOf(l[k], 'te');
    return `| **${label}** | ${cell(en)} | ${cell(te)} | ${cell(native(te, 'te', keep))} |`;
  });
  const md = `# ${String(i + 1).padStart(2, '0')} · ${l.id} — ${textOf(l.title, 'en')}\n\n`
    + `Course: ${l.course === 'python' ? 'Python' : 'Java'} · Module: ${l.moduleTitle}${FIRST.includes(l.id) ? ' · **Read first: corrected in QA**' : ''}\n\n`
    + 'Columns: English · Telugu + English (as written, what most students read) · Full Telugu (made by the app from the mix; check it reads naturally).\n\n'
    + '| Part | English | Telugu + English | Full Telugu |\n|---|---|---|---|\n' + rows.join('\n')
    + `\n\n## Code example (stays in English)\n\n\`\`\`${l.course}\n${l.code?.source || ''}\n\`\`\`\n\n`
    + '## Your decision\n\n- [ ] Reviewed: correct and natural in all columns\n- [ ] Needs changes (write them in the app: Topics → this lesson → Suggest an edit)\n';
  fs.writeFileSync(path.join(OUT, `${String(i + 1).padStart(2, '0')}-${l.id}.md`), md);
});

const glossary = [['value', 'విలువ', 'value'], ['variable', 'వేరియబుల్', 'variable'], ['function', 'ఫంక్షన్', 'function'], ['loop', 'లూప్', 'loop'], ['list', 'జాబితా', 'list'],
  ['check (lesson check)', 'చెక్', 'check'], ['review (spaced review)', 'పునశ్చరణ', 'review'], ['faculty review', 'సమీక్ష', 'review'], ['topics', 'అంశాలు', 'topics'], ['= (assignment)', 'నిల్వ చేస్తుంది (stores)', '= stores'],
  ['case (in a switch / match)', 'కేస్', 'case'], ['employers', 'కంపెనీలు / యజమానులు (not ఓనర్లు)', 'employers']];
const readme = `# Faculty review pack (QBX-028)

For: a Telugu-medium lecturer. Purpose: confirm that each lesson is correct and reads naturally in Telugu + English and in full Telugu, before the student pilot.

**Progress:** the founder sees “Reviewed: x / ${lessons.length}” on the admin overview. A lesson counts as reviewed when a faculty member of a real (not test or demo) college marks its Telugu version Reviewed in the app. Nothing in this pack marks anything reviewed.

## How to review (one page)

1. Open the lesson file below (or the lesson in the app: Topics → course → lesson → Review).
2. Read the **Telugu + English** column first: it is what most students read. Then skim **Full Telugu**.
3. For each part, check:
   - [ ] The meaning matches the English exactly (no lost or added idea).
   - [ ] The Telugu is natural, as you would explain it in class in Hyderabad.
   - [ ] Code, names from the code and keywords stay exactly as in the code (\`for name in names\`, \`total += price\`).
   - [ ] Terms follow the glossary below, the same word every time.
   - [ ] Case endings are right on English words and plurals (విలువలపై, మార్కులలో; not విలువలుపై).
   - [ ] Quiz: exactly one right answer; the wrong options are plausible, not silly.
   - [ ] Practice task: says exactly what is graded and what to print or return.
4. In the app, mark the lesson **Reviewed**, or **Suggest an edit** with the exact change.
5. Start with the ${FIRST.length} lessons marked “Read first”: they had translation problems that we corrected and need your confirmation.

## Glossary

| English | Telugu | Telugu + English mix |
|---|---|---|
${glossary.map(g => `| ${g.join(' | ')} |`).join('\n')}

## Order (${order.length} lessons)

${order.map((l, i) => `${i + 1}. [${l.id} — ${textOf(l.title, 'en')}](./${String(i + 1).padStart(2, '0')}-${l.id}.md)${FIRST.includes(l.id) ? ' — **read first**' : ''}`).join('\n')}
`;
fs.writeFileSync(path.join(OUT, 'README.md'), readme);
console.log(`review pack: ${order.length} lessons → ${path.relative(process.cwd(), OUT)}`);
