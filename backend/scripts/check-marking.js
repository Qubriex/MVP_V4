#!/usr/bin/env node
// scripts/check-marking.js — Fault 1 harness: runs every answer in
// tests/check-marking/*.json through the REAL Check marker
// (core/courses/mark.js → the AI gateway) and prints a table.
//
//   node scripts/check-marking.js              # all sets, live AI (needs GEMINI_API_KEY)
//   node scripts/check-marking.js --only=range # one file
//   node scripts/check-marking.js --code-only  # what code alone blocks (no AI calls)
//   node scripts/check-marking.js --pace=7000 --retries=2
//        # free-tier keys: wait 7 s after each AI call (stays under the
//        # per-minute limit) and, when the AI was busy or over its limit, wait a
//        # minute and mark the same answer again (at most 2 times). Retries are
//        # counted in the summary; an answer still not marked is still a failure.
//
// Pass targets (Sasi's fix list): every wrong answer rejected; at least 18 of
// 20 right answers accepted for range(1, 11) (90% for the other sets); no
// feedback crediting words the learner did not write. An answer the AI could
// not mark counts as a failure of the run, never as a pass.
// The answers are sample text; nothing here is real student data.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { markAnswer, blockers, rubricOf, quoteIn } from '../core/courses/mark.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, '..', 'tests', 'check-marking');
const arg = (k) => process.argv.find(a => a.startsWith(`--${k}`))?.split('=')[1] ?? (process.argv.includes(`--${k}`) ? true : undefined);
const codeOnly = !!arg('code-only');
const only = arg('only');
const pace = Number(arg('pace') || 0);
const retries = Number(arg('retries') || 0);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let retried = 0;

const sets = [];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json') && (!only || f.includes(only))).sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const s of j.sets || [j]) sets.push({ file: f, ...s });
}

const pad = (s, n) => { s = String(s); return s.length > n ? `${s.slice(0, n - 1)}…` : s.padEnd(n); };
const clip = (s) => String(s).replace(/\s+/g, ' ');
let failed = false;
const summary = [];

for (const s of sets) {
  const rows = [];
  const answers = [...s.wrong.map(a => ({ want: 'reject', a: a.a ?? a })), ...s.right.map(a => ({ want: 'accept', a: a.a ?? a }))];
  const rubric = rubricOf(s.lesson, s.item);
  for (const [n, x] of answers.entries()) {
    const t0 = Date.now();
    let m;
    if (codeOnly) {
      const b = blockers(x.a, s.question, rubric);
      m = { status: 'marked', verdict: b.length ? 'not_yet' : '(AI decides)', passed: false, blocked: b.map(x => x.replace(/^(wrong:\d+):.*$/s, '$1')), facts: [], misconceptions: [], dropped: 0, feedback: '' };
    } else {
      const mark = () => markAnswer({ lessonId: s.lesson, which: s.item, question: s.question, answer: x.a, language: s.language || 'english' });
      let t1 = Date.now(); m = await mark(); m._ms = Date.now() - t1;
      for (let k = 0; k < retries && m.status !== 'marked'; k += 1) { retried += 1; await sleep(65000); t1 = Date.now(); m = await mark(); m._ms = Date.now() - t1; }
      if (pace && m._ms > 50) await sleep(pace);
    }
    const ms = m._ms ?? (Date.now() - t0); // time of the last marking call, not the pauses
    // "No false credit": every quote credited, and every quoted phrase in the advice, is really in the answer.
    const quoted = [...String(m.feedback || '').matchAll(/["“”`]([^"“”`]{4,})["“”`]/g)].map(q => q[1]);
    const falseCredit = (m.facts || []).some(f => !quoteIn(x.a, f.quote)) || quoted.some(q => !quoteIn(x.a, q) && !/[()=*+]/.test(q));
    const ok = m.status === 'marked' && !falseCredit && (codeOnly ? (x.want === 'accept' ? !m.blocked.length : true) : (x.want === 'accept' ? m.passed : !m.passed));
    rows.push({ n: n + 1, want: x.want, got: m.status === 'marked' ? m.verdict : `UNCHECKED (${m.reason})`, ok, ms, m, falseCredit, a: x.a });
  }
  console.log(`\n${s.lesson} q${s.item.q ?? 'ch'} — ${s.question}\n`);
  console.log(`${pad('#', 3)} ${pad('expect', 7)} ${pad('result', 26)} ${pad('ok', 3)} ${pad('ms', 6)} ${pad('facts', 9)} ${pad('wrong / blocked', 22)} answer`);
  for (const r of rows) {
    const facts = (r.m.facts || []).map(f => f.fact).join(',');
    const wrong = [...(r.m.misconceptions || []).map(w => w.wrong), ...(r.m.blocked || []).filter(b => codeOnly || !b.startsWith('wrong:'))].join(',');
    console.log(`${pad(r.n, 3)} ${pad(r.want, 7)} ${pad(r.got, 26)} ${pad(r.ok ? 'ok' : 'NO', 3)} ${pad(r.ms, 6)} ${pad(facts, 9)} ${pad(wrong + (r.m.dropped ? ` drop${r.m.dropped}` : '') + (r.falseCredit ? ' FALSE-CREDIT' : ''), 22)} ${clip(r.a).slice(0, 70)}`);
  }
  const wrongN = s.wrong.length, rightN = s.right.length;
  const rejected = rows.filter(r => r.want === 'reject' && r.m.status === 'marked' && !r.m.passed).length;
  const accepted = rows.filter(r => r.want === 'accept' && r.m.passed).length;
  const unchecked = rows.filter(r => r.m.status !== 'marked').length;
  const credit = rows.filter(r => r.falseCredit).length;
  const needRight = s.lesson === 'py-m2-l2' ? 18 : Math.ceil(rightN * 0.9);
  const pass = codeOnly ? rows.filter(r => r.want === 'accept' && r.m.blocked.length).length === 0
    : rejected === wrongN && accepted >= needRight && unchecked === 0 && credit === 0;
  if (!pass) failed = true;
  const line = codeOnly
    ? `code alone blocks ${rows.filter(r => r.want === 'reject' && r.m.blocked.length).length} of ${wrongN} wrong answers; wrongly blocks ${rows.filter(r => r.want === 'accept' && r.m.blocked.length).length} of ${rightN} right answers`
    : `wrong answers rejected: ${rejected} of ${wrongN} · right answers accepted: ${accepted} of ${rightN} (need ${needRight}) · not marked: ${unchecked} · false credit: ${credit} · slowest ${Math.max(...rows.map(r => r.ms))} ms`;
  summary.push(`${pass ? 'PASS' : 'FAIL'}  ${s.lesson} q${s.item.q ?? 'ch'}: ${line}`);
}
console.log(`\n${summary.join('\n')}\n`);
if (retried) console.log(`Answers marked again after the AI was busy or over its limit: ${retried}`);
process.exit(failed ? 1 : 0);
