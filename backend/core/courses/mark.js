// core/courses/mark.js — marking a lesson Check by meaning (Fault 1, Sasi's fix list, 26 Dec 2026).
//
// The old marker (learning.js gradeAnswer, rules_v4) passed an answer that
// named the right words ("for", "range") even when it said wrong things. Now:
//
//   1. Every Check question and spoken challenge has a rubric in
//      data/courses/_marking/rubrics.json: the facts a correct answer must state, and
//      the wrong ideas that stop a pass.
//   2. Code can only BLOCK a pass, never give one: an empty or "I don't know"
//      answer, a copy of the question, a list of keywords with no sentence, or
//      a known wrong idea (rubric "block" patterns).
//   3. The AI marks the meaning against the rubric and returns JSON:
//      verdict, facts_found [{fact, quote}], misconceptions_found [{wrong, quote}], feedback.
//   4. Code checks the AI: every quote must really be in the answer
//      (case and spaces ignored), or that claim is dropped. A pass needs every
//      required fact with a real quote, no wrong idea, and the AI's own "pass".
//   5. Fail closed: if the AI call fails, times out or returns bad JSON, the
//      answer is NOT marked (status 'unchecked'): nothing is recorded and
//      progress does not change.
//
// Feedback never credits words the learner did not write: the "you explained"
// line is built only from the learner's own verified quotes.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generate } from '../ai/gateway.js';
import { logger } from '../logger.js';

export const MARKER = 'ai_rubric_v1';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'courses', '_marking');
let rubrics = null;
const allRubrics = () => (rubrics ||= JSON.parse(fs.readFileSync(path.join(DIR, 'rubrics.json'), 'utf8')));

/** The rubric of check item `which` ({ q: i } or { challenge: true }) of a lesson, or null. */
export function rubricOf(lessonId, which) {
  const r = allRubrics()[lessonId];
  if (!r || !which) return null;
  const item = which?.challenge ? r.ch : r.q?.[which?.q ?? 0];
  if (!item?.facts?.length) return null;
  return { facts: item.facts, wrong: item.wrong || [], block: item.block || [] };
}

/** Which item of the lesson's check the asked question text is: { q: i } or { challenge: true }. */
export function itemOf(check, question) {
  const text = String(question || '').trim();
  const items = (check.questions || []).map((q, i) => ({ q, which: { q: i } }));
  if (check.challenge) items.push({ q: check.challenge, which: { challenge: true } });
  const exact = items.find(({ q }) => ['en', 'te', 'hi'].some(k => String(q[k] || '').trim() === text));
  if (exact) return exact.which;
  // Asked in one language and the learner switched since: the most shared words.
  const words = (s) => new Set(String(s || '').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w => w.length > 1));
  const want = words(text);
  let best = null, bestScore = 0;
  for (const { q, which } of items) {
    const have = words([q.en, q.te, q.hi].join(' '));
    const score = [...want].filter(w => have.has(w)).length / Math.max(1, want.size);
    if (score > bestScore) { best = which; bestScore = score; }
  }
  return bestScore >= 0.5 ? best : null;
}

// ─── Comparing quotes with the answer ────────────────────────────────────────
/** Lower case, one kind of quote mark, no zero-width marks, and no spaces at all (so "range(1,11)" = "range(1, 11)"). */
export const squash = (s) => String(s ?? '').normalize('NFC').toLowerCase()
  .replace(/[\u200b-\u200d\ufeff]/g, '')
  .replace(/[‘’`´]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, '-')
  .replace(/\s+/g, '');
/** True when the quote is really in the answer (at least 4 letters or digits long). */
export function quoteIn(answer, quote) {
  const q = squash(quote).replace(/^["']+|["'.,;!?]+$/g, '');
  return q.replace(/[^\p{L}\p{M}\p{N}]/gu, '').length >= 4 && squash(answer).includes(q);
}

// ─── Code that can only block ────────────────────────────────────────────────
const NEGATION = /(\bnot\b|n't\b|\bnever\b|\bno\b|\bkadu\b|\bkaadu\b|\bledu\b|\bleydu\b|cheyyadu|cheyadu|cheyyaledu|\bnahi\b|\bnahin\b|కాదు|లేదు|చేయదు|నహీం|नहीं|न\s)/iu;
const DONT_KNOW = /(i\s+(do\s*n[o']?t|dont)\s+know|no\s+idea|not\s+sure|teliyadu|teliyaledu|తెలియదు|తెలీదు|pata\s+nahi|pata\s+nahin|पता\s+नहीं|मालूम\s+नहीं)/iu;
// Words that hold a sentence together, in English, Telugu and Hindi, in either script.
const GLUE = /(\b(the|a|an|in|and|of|into|with|by|has|have|does|do|will|can|becomes?|is|are|was|gives?|gave|starts?|stops?|ends?|means?|makes?|runs?|goes|takes?|adds?|keeps?|returns?|shows?|prints|because|so|then|if|when|until|which|that|it|ante|antey|ani|ga|ki|ku|lo|nunchi|nundi|varaku|tho|hai|hain|deta|deti|hota|hoti|karta|karti|matlab|se|tak|ko|ka|ki)\b|\w+(tundi|stundi|thundi|ndi|ste|sthe|inadi|aali|ali|adam|aadam|thadi|tadu)\b|[\u0C00-\u0C7F]|[\u0900-\u097F])/iu;
const WORD = /[\p{L}\p{M}\p{N}_]+/gu;
const stem = (w) => w.toLowerCase().replace(/ing$/u, '').replace(/([^s])s$/u, '$1');

/** Reasons code refuses a pass before (or without) asking the AI; [] when none. */
export function blockers(answer, question, rubric) {
  const text = String(answer || '').trim();
  const words = text.match(WORD) || [];
  const out = [];
  if (words.length < 4) out.push('too_short');
  if (DONT_KNOW.test(text)) out.push('dont_know');
  // A copy of the question.
  const qWords = new Set((String(question || '').match(WORD) || []).filter(w => w.length > 2).map(stem));
  const content = words.filter(w => w.length > 2).map(stem);
  if (qWords.size && content.length && content.filter(w => qWords.has(w)).length / content.length > 0.8) out.push('copied');
  // Keywords with no sentence: short, nearly every word is from the question or the rubric (or a number), and no word that makes a sentence.
  const known = new Set([...qWords, ...rubric.facts.flatMap(f => (f.match(WORD) || []).map(stem))]);
  const fromRubric = words.filter(w => /^\d+$/.test(w) || known.has(stem(w))).length / Math.max(1, words.length);
  if (words.length <= 16 && fromRubric >= 0.7 && !GLUE.test(text)) out.push('keywords_only');
  // Known wrong ideas, unless the wrong idea is denied ("range does not delete anything").
  for (const b of rubric.block || []) {
    let m;
    try { m = new RegExp(b.re, 'iu').exec(text); } catch { continue; }
    if (!m) continue;
    const around = text.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30);
    // The quote ends at the end of a word ("delet" → "delete"), so the learner sees their own words.
    let end = m.index + m[0].length;
    while (end < text.length && /[\p{L}\p{M}]/u.test(text[end])) end += 1;
    if (!NEGATION.test(around)) out.push(`wrong:${b.wrong}:${text.slice(m.index, end)}`);
  }
  return out;
}

// ─── The AI's part ───────────────────────────────────────────────────────────
const LANGUAGE_NAME = {
  telugu: 'Telugu', telugu_en: 'Telugu mixed with English (Telugu sentences, English technical words), written in the same script the learner used',
  hindi: 'Hindi', hindi_en: 'Hindi mixed with English (Hindi sentences, English technical words), written in the same script the learner used',
  english: 'simple English'
};

export function prompt({ question, rubric, answer, language }) {
  const facts = rubric.facts.map((f, i) => `F${i + 1}: ${f}`).join('\n');
  const wrong = rubric.wrong.map((w, i) => `W${i + 1}: ${w}`).join('\n');
  return {
    system: `You mark a student's answer to a coding question for Qubirex, a coding course for students in India.
Judge the MEANING of the answer, not its words. Students write in English, Telugu or Hindi, in their own script or in English letters (for example "range(1, 11) ante 1 nunchi 10 varaku"), often mixed with English. Judge every language the same way.

A fact counts as found only when the answer itself states it correctly. Naming a word (such as "for" or "range") is not stating a fact. A list of keywords with no explanation states nothing.
A wrong idea counts as found when the answer states it, even if other parts are right.
For every fact and wrong idea you report, copy a quote: an exact, continuous part of the student's answer, character for character, that shows it. Never quote the question, never translate, never correct or join pieces. If you cannot quote it, do not report it.

verdict: "pass" only if every fact F1..Fn is found and no wrong idea is found; "partial" if some facts are found and no wrong idea; otherwise "not_yet".
feedback: one or two short sentences in ${LANGUAGE_NAME[language] || LANGUAGE_NAME.english}, telling the student what to fix or add next. Do not praise, do not say what they got right, and do not give the full answer. If the verdict is pass, say how to make the explanation stronger.

Respond ONLY with JSON:
{"verdict": "pass"|"partial"|"not_yet", "facts_found": [{"fact": "F1", "quote": "..."}], "misconceptions_found": [{"wrong": "W1", "quote": "..."}], "feedback": "..."}`,
    input: `QUESTION: ${question}

FACTS A CORRECT ANSWER MUST STATE:
${facts}

WRONG IDEAS:
${wrong || '(none listed; report any clearly wrong statement as "W0")'}

STUDENT'S ANSWER (between the markers):
<<<
${answer}
>>>`
  };
}

/**
 * Mark one answer. → { status: 'marked', verdict: 'pass'|'partial'|'not_yet', passed, score, facts:[{fact, quote}],
 *   misconceptions:[{wrong, quote}], blocked:[], dropped, feedback, grader } or { status: 'unchecked', reason }.
 * `ai` replaces the gateway call in tests.
 */
export async function markAnswer({ lessonId, which, question, answer, language = 'english', ai = generate }) {
  const rubric = rubricOf(lessonId, which);
  if (!rubric) return { status: 'unchecked', reason: 'no_rubric' };
  const text = String(answer || '').slice(0, 5000);
  const blocked = blockers(text, question, rubric);
  // Code has already refused a pass (too short, "I don't know", a copy, a keyword list, a known wrong idea):
  // the answer cannot pass, so it is marked Not yet without waiting for the AI, even when the AI is down.
  if (blocked.length) {
    return decide({ rubric, text, blocked, json: { verdict: 'not_yet', facts_found: [], misconceptions_found: [], feedback: '' }, dropped: 0 });
  }
  let json;
  try {
    const p = prompt({ question, rubric, answer: text, language });
    const r = await ai({ task: 'EVAL.check', ...p, schema: { required: ['verdict', 'facts_found', 'misconceptions_found', 'feedback'] }, temperature: 0, thinking: false, maxTokens: 900, timeoutMs: 15000 });
    json = r?.json;
  } catch (err) {
    // The reason only, never the answer: Fault 5 / 11 asked for timings and causes, not content.
    logger.warn('check.unmarked', { lesson: lessonId, reason: err?.code || 'ai_failed', cause: String(err?.cause?.message || err?.message || '').slice(0, 120) });
    return { status: 'unchecked', reason: err?.code || 'ai_failed' };
  }
  if (!json || !['pass', 'partial', 'not_yet'].includes(json.verdict) || !Array.isArray(json.facts_found) || !Array.isArray(json.misconceptions_found)) {
    logger.warn('check.unmarked', { lesson: lessonId, reason: 'bad_output' });
    return { status: 'unchecked', reason: 'bad_output' };
  }
  return decide({ rubric, text, blocked, json });
}

function decide({ rubric, text, blocked, json }) {
  let dropped = 0;
  const factIndex = (id) => { const n = Number(String(id || '').replace(/^\D+/, '')); return Number.isInteger(n) && n >= 1 && n <= rubric.facts.length ? n - 1 : -1; };
  const facts = [];
  for (const f of json.facts_found || []) {
    const i = factIndex(f?.fact);
    if (i < 0 || !quoteIn(text, f?.quote)) { dropped += 1; continue; }
    if (!facts.some(x => x.i === i)) facts.push({ i, fact: `F${i + 1}`, quote: String(f.quote).trim() });
  }
  const misconceptions = [];
  for (const m of json.misconceptions_found || []) {
    if (!quoteIn(text, m?.quote)) { dropped += 1; continue; }
    const n = Number(String(m?.wrong || '').replace(/^\D+/, ''));
    misconceptions.push({ wrong: Number.isInteger(n) && n >= 1 && n <= rubric.wrong.length ? `W${n}` : 'W0', quote: String(m.quote).trim() });
  }
  for (const b of blocked) {
    const m = /^wrong:(\d+):([\s\S]*)$/.exec(b);
    if (m && !misconceptions.some(x => x.wrong === `W${Number(m[1]) + 1}`)) misconceptions.push({ wrong: `W${Number(m[1]) + 1}`, quote: m[2] });
  }
  // A quote that carries a wrong idea is never credited as a fact.
  const tainted = (q) => misconceptions.some(m => m.quote && (squash(q).includes(squash(m.quote)) || squash(m.quote).includes(squash(q))));
  for (let i = facts.length - 1; i >= 0; i -= 1) if (tainted(facts[i].quote)) facts.splice(i, 1);
  const allFacts = facts.length === rubric.facts.length;
  const hardBlock = blocked.length > 0 || misconceptions.length > 0;
  const passed = json.verdict === 'pass' && allFacts && !hardBlock;
  const verdict = passed ? 'pass' : (!hardBlock && facts.length > 0 ? 'partial' : 'not_yet');
  const score = passed ? 1 : Math.round((0.25 + 0.5 * (facts.length / rubric.facts.length)) * (misconceptions.length ? 0.6 : 1) * 100) / 100;
  // The AI's advice, unless it quotes something the learner did not write.
  let feedback = String(json.feedback || '').trim().slice(0, 600);
  const quoted = [...feedback.matchAll(/["“”`]([^"“”`]{4,})["“”`]/g)].map(x => x[1]);
  if (quoted.some(q => !quoteIn(text, q) && !/[()=*+]/.test(q))) feedback = '';
  return {
    status: 'marked', verdict, passed, score: Math.min(score, passed ? 1 : 0.7), grader: MARKER,
    facts: facts.map(({ fact, quote }) => ({ fact, quote })), missing: rubric.facts.map((f, i) => `F${i + 1}`).filter((id, i) => !facts.some(x => x.i === i)),
    misconceptions, blocked, dropped, feedback
  };
}

export const _reset = () => { rubrics = null; };
