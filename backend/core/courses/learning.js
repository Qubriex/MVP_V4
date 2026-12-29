// core/courses/learning.js — a learner's courses: My topics, lesson progress
// through Learn → See the code → Practise → Check, and the evidence each step
// leaves (course_evidence). Labels are computed with the same published label
// function as the Passport (qep:label_v2), from these dated facts:
//   check / test-out → a check pass (the first one is the mastery pass)
//   practice         → code that passed its tests in the browser runner (L2)
//   challenge        → the spoken challenge on the learner's own answer (A2)
//   module test      → a check; module project → practical work (L2)
// Passing a module's test and project adds that skill group to the Capability
// Passport (core/return/credentialEngine.js courseSkillFacts).
import crypto from 'crypto';
import * as dal from '../db/dal.js';
import { ulid } from '../db/ulid.js';
import params from '../../config/params.js';
import { labelV1, missingForConfirmed } from '../qep/labelFn.js';
import { catalog, courseById, moduleById, lessonById, languagePair, LEARNING_LANGUAGES } from './catalog.js';
import { nowIsoFor, isTestLearner } from '../requestContext.js';
import { gradeCode, publicResults, javaTests } from '../runner/grade.js';
import { isProductionDeploy } from '../deployEnv.js';
import { markAnswer, itemOf, MARKER } from './mark.js';
import { spokenChallengeOn } from '../features.js';

/** Every test the server grades a task with (Java adds its run tests). */
export const gradedTests = (task, language) => (language === 'java' ? javaTests(task) : task.tests);

const err = (status, message) => Object.assign(new Error(message), { status });
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const THETA = 0.7;
const DEMO_KIND = { check: 'mastery', testout: 'mastery', practice: 'practice', challenge: 'challenge', module_test: 'review', project: 'practical', review: 'review' };

// Until a learner chooses, lessons come in their college's language mixed
// with English (QBX-020, QBX-021): the mix is the clearest form for most
// learners (pure Telugu/Hindi is one choice away).
const COLLEGE_DEFAULT = { telugu: 'telugu_en', hindi: 'hindi_en', english: 'english' };

/** The learner's learning language and where it came from: { value, source: 'learner' | 'college' }. */
export async function learningLanguageWithSource(learnerId) {
  const l = await dal.one('SELECT learning_language, language FROM learners WHERE id = ?', learnerId);
  if (LEARNING_LANGUAGES.includes(l?.learning_language)) return { value: l.learning_language, source: 'learner' };
  return { value: COLLEGE_DEFAULT[l?.language] || 'telugu_en', source: 'college' };
}

/** The learner's learning language: their own choice, else the college's, mixed with English. */
export async function learningLanguage(learnerId) {
  return (await learningLanguageWithSource(learnerId)).value;
}

export async function setLearningLanguage(learnerId, value) {
  if (!LEARNING_LANGUAGES.includes(value)) throw err(400, 'Choose Telugu, Hindi, English, or a mix with English.');
  await dal.run('UPDATE learners SET learning_language = ?, updated_at = ? WHERE id = ?', value, dal.nowIso(), learnerId);
  return value;
}

// ─── My topics ─────────────────────────────────────────────────────────────────
export async function addCourse(learnerId, courseId, source = 'self') {
  if (!courseById(courseId)) throw err(404, 'No such course.');
  // QBX-003: a draft course is "Coming soon"; it cannot be added or assigned.
  if (courseById(courseId).status === 'draft') throw err(409, 'This course is coming soon.');
  await dal.run('INSERT INTO learner_courses (learner_id, course_id, source, added_at) VALUES (?, ?, ?, ?) ON CONFLICT (learner_id, course_id) DO NOTHING', learnerId, courseId, source, dal.nowIso());
}
export async function removeCourse(learnerId, courseId) {
  await dal.run("DELETE FROM learner_courses WHERE learner_id = ? AND course_id = ? AND source = 'self'", learnerId, courseId);
}

async function evidenceFor(learnerId, where = '', ...args) {
  return dal.all(`SELECT * FROM course_evidence WHERE learner_id = ? ${where} ORDER BY created_at`, learnerId, ...args);
}

/** Dated demonstrations for one lesson, in the label function's terms. */
export async function lessonDemos(learnerId, lessonId) {
  const lesson = lessonById(lessonId);
  const rows = await dal.all(`SELECT kind, passed, score, level, assurance, created_at FROM course_evidence
    WHERE learner_id = ? AND (lesson_id = ? OR (lesson_id IS NULL AND module_id = ? AND kind IN ('module_test', 'project'))) ORDER BY created_at`, learnerId, lessonId, lesson?.module_id || '');
  return rows.map(r => ({ date: r.created_at, kind: DEMO_KIND[r.kind] || 'review', passed: !!r.passed, score: r.score, level: r.level, assurance: r.assurance }));
}

/** Label facts for one lesson (same shape as programme nodes), or null before its first pass. */
export async function lessonFacts(learnerId, lessonId) {
  const first = await dal.one("SELECT created_at, assurance FROM course_evidence WHERE learner_id = ? AND lesson_id = ? AND kind IN ('check', 'testout') AND passed = 1 ORDER BY created_at LIMIT 1", learnerId, lessonId);
  if (!first) return null;
  const lesson = lessonById(lessonId);
  return { nodeId: lessonId, label: lesson.title.en, theta: THETA, A_at_mastery: first.assurance, E: 'L1', persistence: false, masteredAt: first.created_at, codeNode: true, course: true };
}

const labelParams = () => ({ confirmed: params.get('label.confirmed'), foundational: params.get('label.foundational'), retention: params.get('retention') });

/** A lesson's label now: none, Foundational, Partial or Confirmed, and what Confirmed still needs. */
export async function lessonLabel(learnerId, lessonId, asOf = nowIsoFor()) {
  const f = await lessonFacts(learnerId, lessonId);
  if (!f) return { label: 'none', missing_for_confirmed: ['mastery'] };
  const demos = await lessonDemos(learnerId, lessonId);
  const r = labelV1(f, demos, asOf, labelParams());
  return { label: r.label, freshness: r.freshness, missing_for_confirmed: missingForConfirmed(f, demos, asOf, labelParams()) };
}

async function progressRows(learnerId, courseId) {
  return new Map((await dal.all('SELECT * FROM lesson_progress WHERE learner_id = ? AND course_id = ?', learnerId, courseId)).map(r => [r.lesson_id, r]));
}

/** Status of each lesson for the course page: not_started, in_progress, known, done, confirmed. */
export async function courseProgress(learnerId, courseId) {
  const course = courseById(courseId);
  const rows = await progressRows(learnerId, courseId);
  const results = new Map((await dal.all('SELECT * FROM module_results WHERE learner_id = ? AND course_id = ?', learnerId, courseId)).map(r => [r.module_id, r]));
  const lessons = {};
  let done = 0; let total = 0; let next = null;
  for (const m of course.modules) {
    for (const l of m.lessons) {
      total += 1;
      const p = rows.get(l.id);
      let status = p ? p.status : 'not_started';
      if (status === 'done' || status === 'known') {
        done += 1;
        if ((await lessonLabel(learnerId, l.id)).label === 'Confirmed') status = 'confirmed';
      } else if (!next) next = l.id;
      lessons[l.id] = { status, step: p?.step || null };
    }
  }
  const modules = Object.fromEntries(course.modules.map(m => {
    const r = results.get(m.id);
    const lessonsDone = m.lessons.filter(l => ['done', 'known', 'confirmed'].includes(lessons[l.id].status)).length;
    return [m.id, { lessons_done: lessonsDone, lessons_total: m.lessons.length, test_passed: !!r?.test_passed, project_passed: !!r?.project_passed, completed: !!r?.completed_at }];
  }));
  const mine = await dal.one('SELECT source, added_at, last_lesson_id FROM learner_courses WHERE learner_id = ? AND course_id = ?', learnerId, courseId);
  return { added: !!mine, source: mine?.source || null, last_lesson_id: mine?.last_lesson_id || null, lessons, modules, done, total, pct: total ? Math.round((done / total) * 100) : 0, next_lesson_id: next };
}

/** My topics: each added course with progress and the next lesson. */
export async function myCourses(learnerId) {
  const rows = await dal.all('SELECT course_id, source, added_at, last_lesson_id, last_at FROM learner_courses WHERE learner_id = ? ORDER BY COALESCE(last_at, added_at) DESC', learnerId);
  const out = [];
  for (const r of rows) {
    if (!courseById(r.course_id) || courseById(r.course_id).status === 'draft') continue;
    const p = await courseProgress(learnerId, r.course_id);
    // Continue always opens the first lesson not done yet (QBX-016), the same
    // lesson the course page offers.
    out.push({ course_id: r.course_id, title: courseById(r.course_id).title.en, source: r.source, added_at: r.added_at, last_lesson_id: r.last_lesson_id, last_at: r.last_at, done: p.done, total: p.total, pct: p.pct, next_lesson_id: p.next_lesson_id });
  }
  return out;
}

async function touch(learnerId, lesson, set = {}) {
  const now = dal.nowIso();
  await dal.run(`INSERT INTO lesson_progress (learner_id, lesson_id, course_id, status, step, started_at, updated_at) VALUES (?, ?, ?, 'in_progress', 'learn', ?, ?)
    ON CONFLICT (learner_id, lesson_id) DO NOTHING`, learnerId, lesson.id, lesson.course_id, now, now);
  const cols = Object.keys(set);
  if (cols.length) await dal.run(`UPDATE lesson_progress SET ${cols.map(c => `${c} = ?`).join(', ')}, updated_at = ? WHERE learner_id = ? AND lesson_id = ?`, ...cols.map(c => set[c]), now, learnerId, lesson.id);
  await addCourse(learnerId, lesson.course_id).catch(() => {});
  await dal.run('UPDATE learner_courses SET last_lesson_id = ?, last_at = ? WHERE learner_id = ? AND course_id = ?', lesson.id, now, learnerId, lesson.course_id);
  return dal.one('SELECT * FROM lesson_progress WHERE learner_id = ? AND lesson_id = ?', learnerId, lesson.id);
}

const STEPS = ['learn', 'code', 'practise', 'check', 'result'];
const UNOPENED = { step: 'learn', status: 'not_started', practice_passed: 0, practice_tries: 0, hints_used: 0 };
/**
 * Reading a lesson changes nothing (QBX-016): browsing ahead to Module 8 must
 * not start it or move Continue. Progress starts with the first real step.
 */
export async function openLesson(learnerId, lessonId) {
  const lesson = lessonById(lessonId);
  if (!lesson) throw err(404, 'No such lesson.');
  return (await dal.one('SELECT * FROM lesson_progress WHERE learner_id = ? AND lesson_id = ?', learnerId, lessonId)) || { ...UNOPENED };
}
export async function setStep(learnerId, lessonId, step) {
  const lesson = lessonById(lessonId);
  if (!lesson || !STEPS.includes(step)) throw err(400, 'Unknown step.');
  const cur = await touch(learnerId, lesson);
  // Steps only move forward, so coming back keeps the furthest point reached.
  if (STEPS.indexOf(step) > STEPS.indexOf(cur.step)) await touch(learnerId, lesson, { step });
  return dal.one('SELECT * FROM lesson_progress WHERE learner_id = ? AND lesson_id = ?', learnerId, lessonId);
}

async function record(learnerId, { lesson = null, module = null, kind, passed, score = null, level = 'L1', assurance = 'A1', answer = null, detail = null }) {
  const mod = module || moduleById(lesson.module_id);
  await dal.run(`INSERT INTO course_evidence (id, learner_id, course_id, module_id, lesson_id, kind, passed, score, level, assurance, answer_hash, detail_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, ulid(), learnerId, mod.course_id, mod.id, lesson?.id || null, kind, passed ? 1 : 0, score, level, assurance,
  answer ? sha(answer) : null, detail ? JSON.stringify(detail) : null, nowIsoFor());
}

// ─── Practise: code graded on the server ───────────────────────────────────────
/**
 * The server runs the code against every test, hidden ones too (QBX-033):
 * results sent by the browser are ignored. A first all-pass is practice
 * evidence (L2). Java is compiled and run on the server too (QBX-024).
 */
export async function recordPractice(learnerId, lessonId, { hintsUsed = 0, code = '' }) {
  const lesson = lessonById(lessonId);
  if (!lesson?.task) throw err(404, 'No such practice.');
  const language = courseById(lesson.course_id).language;
  const tests = gradedTests(lesson.task, language);
  const g = await gradeCode({ language, code, tests, setup: lesson.task.setup || '' });
  const cur = await touch(learnerId, lesson);
  await touch(learnerId, lesson, { practice_tries: (cur.practice_tries || 0) + 1, hints_used: Math.max(cur.hints_used || 0, Number(hintsUsed) || 0) });
  if (g.graded && g.passed && !cur.practice_passed) {
    await touch(learnerId, lesson, { practice_passed: 1 });
    await record(learnerId, { lesson, kind: 'practice', passed: true, score: 1, level: 'L2', answer: code, detail: { tests: tests.length, hints: Number(hintsUsed) || 0, runner: g.runner } });
    await setStep(learnerId, lessonId, 'check');
  }
  const after = await dal.one('SELECT practice_tries, practice_passed FROM lesson_progress WHERE learner_id = ? AND lesson_id = ?', learnerId, lessonId);
  return {
    graded: g.graded, passed: g.graded && g.passed, structure_ok: g.structure_ok ?? null,
    results: publicResults(g.results, tests), error: g.error, output: g.output, timedOut: !!g.timedOut,
    tries: after.practice_tries, practice_passed: !!after.practice_passed, solution_available: !!after.practice_passed || after.practice_tries >= 3
  };
}

/** The next hint, one at a time; the solution only after three tries, or when asked for. */
export async function nextHint(learnerId, lessonId, { language, solution = false }) {
  const lesson = lessonById(lessonId);
  if (!lesson?.task) throw err(404, 'No such practice.');
  const cur = await touch(learnerId, lesson);
  const { main } = languagePair(language);
  if (solution) {
    if ((cur.practice_tries || 0) < 3 && !cur.practice_passed && !(cur.hints_used >= lesson.task.hints.length)) {
      throw err(409, 'Try a few times first. The solution opens after three tries, or after all the hints.');
    }
    return { solution: lesson.task.solution };
  }
  const n = Math.min((cur.hints_used || 0) + 1, lesson.task.hints.length);
  await touch(learnerId, lesson, { hints_used: n });
  return { hint: lesson.task.hints[n - 1][main] || lesson.task.hints[n - 1].en, n, of: lesson.task.hints.length };
}

// ─── The check, the spoken challenge and test-out ───────────────────────────────
const FEEDBACK = {
  en: { good: 'You explained: {list}.', missing: 'Explain this next time, in your own words: {list}.', wrong: 'Check this again: {list} — what you wrote does not match what it does.', copied: 'Please answer in your own words, not by repeating the question.', keywords: 'Write full sentences that explain what happens, not only the key words.', short: 'Write what you think in one or two full sentences. A guess is fine.', next: 'Read the cheat sheet once, then try again.', nextPass: 'Well done. Take the spoken challenge to make this stronger.', nextPassPlain: 'Well done.', unchecked: "Couldn't check your answer right now, please try again." },
  te: { good: 'మీరు వివరించినవి: {list}.', missing: 'తర్వాతిసారి మీ మాటల్లో ఇది కూడా వివరించండి: {list}.', wrong: 'దీన్ని మళ్లీ చూడండి: {list} — మీరు రాసింది అది చేసే పనితో సరిపోలడం లేదు.', copied: 'ప్రశ్నను మళ్లీ రాయకుండా, మీ మాటల్లో జవాబు ఇవ్వండి.', keywords: 'కేవలం key words కాకుండా, ఏమి జరుగుతుందో పూర్తి వాక్యాల్లో వివరించండి.', short: 'మీకు అనిపించింది ఒకటి రెండు పూర్తి వాక్యాల్లో రాయండి. అంచనా అయినా పరవాలేదు.', next: 'Cheat sheet ఒకసారి చదివి, మళ్లీ ప్రయత్నించండి.', nextPass: 'చాలా బాగుంది. దీన్ని ఇంకా బలంగా చేయడానికి మౌఖిక challenge తీసుకోండి.', nextPassPlain: 'చాలా బాగుంది.', unchecked: 'మీ జవాబును ఇప్పుడు చెక్ చేయలేకపోయాం. దయచేసి మళ్లీ ప్రయత్నించండి.' },
  hi: { good: 'आपने समझाया: {list}।', missing: 'अगली बार अपने शब्दों में यह भी समझाइए: {list}।', wrong: 'इसे फिर से देखिए: {list} — आपने जो लिखा, वह उसके काम से मेल नहीं खाता।', copied: 'सवाल दोहराए बिना, अपने शब्दों में जवाब दीजिए।', keywords: 'सिर्फ़ key words नहीं, पूरे वाक्यों में समझाइए कि क्या होता है।', short: 'आपको जो लगता है, एक-दो पूरे वाक्यों में लिखिए। अंदाज़ा भी चलेगा।', next: 'Cheat sheet एक बार पढ़िए, फिर से कोशिश कीजिए।', nextPass: 'बहुत बढ़िया। इसे और मज़बूत करने के लिए मौखिक challenge लीजिए।', nextPassPlain: 'बहुत बढ़िया।', unchecked: 'अभी आपका जवाब जाँच नहीं पाए। कृपया फिर से कोशिश कीजिए।' }
};

// ─── Check grading (QBX-032): meaning, not just the right words ─────────────────
// Each keyword group is one idea. Its alternatives are either terms (code:
// symbols, or words that appear in the lesson's code) or meanings (plain
// words saying what the term does). An idea counts only when the answer
// explains it: a meaning word, in the same clause as its term when the term
// is named. A term described with another idea's meaning ("% gives the whole
// part") is a misconception, and so is any of the lesson's own known wrong
// ideas (check.misconceptions: [{ pattern, en, te, hi }]). Copying the
// question does not count. Every attempt records the grader that marked it.
// rules_v4 (round 3, QBX-046): graded on the asked question's rubric.
export const GRADER = 'rules_v4';
// "X does not give the Y": a question's own idea X is the subject of a denial,
// unless the "not" is part of the idea itself ("does not run").
const NEG = /(\bnot\b|n't\b|\bnever\b|కాదు|లేదు|नहीं)/u;
const subjectNegated = (c, alt) => {
  const i = c.indexOf(String(alt).toLowerCase());
  return i >= 0 && /^[^,.;]{0,20}?\b(?:does|do|did|is|are|was|will|can)\s+not\b|^[^,.;]{0,20}?n't\b|^[^,.;]{0,30}?(?:కాదు|లేదు|नहीं)/u.test(c.slice(i + String(alt).length));
};
const CONJUNCTIONS = ['and', 'but', 'while', 'whereas', 'so', 'మరియు', 'కానీ', 'और', 'लेकिन'];
const clauseCache = new Map();
// A conjunction that is also one of the lesson's ideas ("while" in the while-loop
// lessons, "and"/"or" for && and ||) does not split the answer into clauses.
function clauseRe(lesson) {
  if (!clauseCache.has(lesson.id)) {
    const words = new Set((lesson.check.keywords || []).flat().map(a => String(a).toLowerCase()));
    const conj = CONJUNCTIONS.filter(c => !words.has(c));
    clauseCache.set(lesson.id, new RegExp(`\\s+(?:${conj.join('|')})\\s+`, 'iu'));
  }
  return clauseCache.get(lesson.id);
}
// Sentences split at punctuation, then at conjunctions; a piece of fewer than
// three words ("grow and shrink") stays with the clause before it.
function clausesOf(lesson, text) {
  const out = [];
  for (const sentence of text.split(/[,.;:!?।\n]+/u)) {
    const pieces = sentence.split(clauseRe(lesson)).map(c => c.trim()).filter(Boolean);
    pieces.forEach((p, i) => { if (i > 0 && p.split(/\s+/).length < 3) out[out.length - 1] += ` ${p}`; else out.push(p); });
  }
  return out.filter(Boolean);
}
const codeWordsCache = new Map();
function codeWords(lesson) {
  if (!codeWordsCache.has(lesson.id)) {
    const src = [lesson.code?.source, lesson.task?.solution].filter(Boolean).join('\n');
    codeWordsCache.set(lesson.id, new Set((src.match(/[A-Za-z_][A-Za-z0-9_]*/g) || []).map(w => w.toLowerCase())));
  }
  return codeWordsCache.get(lesson.id);
}
const isTerm = (alt, words) => /[^\p{L}\p{M}\s]/u.test(alt) || words.has(alt.toLowerCase());
// Code words match whole words ("assert" is not "assertionerror").
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasTerm = (text, alt) => {
  const a = String(alt).toLowerCase();
  // "returns", "classes", "called" still name the idea.
  if (/^[a-z0-9_]+$/.test(a)) return new RegExp(`(^|[^a-z0-9_])${esc(a)}(?:s|es|ed|ing)?([^a-z0-9_]|$)`).test(text);
  return text.includes(a);
};
const has = (text, alt) => {
  const a = String(alt).toLowerCase();
  // Short plain words match whole words only ("for" is not "before").
  if (/^[a-z]{1,4}$/.test(a)) return new RegExp(`(^|[^a-z])${a}(?:s|es)?([^a-z]|$)`).test(text);
  return text.includes(a);
};

// QBX-046: each Check question and the spoken challenge has its own rubric
// (check.questions[i].rubric, check.challenge.rubric): the ideas THAT question
// asks about, as indexes into check.keywords or ideas of its own. The asked
// question is found by its text in any language; if the learner switched
// language in between, by the most shared words.
const qWordsOf = (s) => new Set(String(s || '').toLowerCase().split(/[^\p{L}\p{M}\p{N}=%/&|<>+-]+/u).filter(w => w.length > 1));
function askedItem(check, question) {
  const items = [...(check.questions || []), ...(check.challenge ? [check.challenge] : [])];
  const text = String(question || '').trim();
  if (!text) return null;
  const exact = items.find(q => ['en', 'te', 'hi'].some(k => String(q[k] || '').trim() === text));
  if (exact) return exact;
  const want = qWordsOf(text);
  let best = null, bestScore = 0;
  for (const q of items) {
    const have = qWordsOf([q.en, q.te, q.hi].join(' '));
    const score = [...want].filter(w => have.has(w)).length / Math.max(1, want.size);
    if (score > bestScore) { best = q; bestScore = score; }
  }
  return bestScore >= 0.5 ? best : null;
}
/** The keyword groups an answer to this question is graded on. */
export function rubricFor(lesson, question) {
  const all = lesson.check.keywords || [];
  const rubric = askedItem(lesson.check, question)?.rubric;
  if (!Array.isArray(rubric) || !rubric.length) return all;
  // A question's own ideas (extra: true) explain the lesson's terms; they are never "another idea's meaning".
  return rubric.map(r => (Number.isInteger(r) ? all[r] : Object.assign([...r], { extra: true }))).filter(g => Array.isArray(g) && g.length);
}

/** Meaning-based rule grading against the asked question's rubric. Same rules for every language. */
export function gradeAnswer(lesson, answer, question = '') {
  const text = String(answer || '').toLowerCase();
  const rubric = rubricFor(lesson, question);
  const outside = (lesson.check.keywords || []).filter(k => !rubric.includes(k));
  const groups = rubric.map(alts => {
    const words = codeWords(lesson);
    if (alts.extra) return { first: alts[0], extra: true, terms: [], meanings: [...alts] };
    return { first: alts[0], extra: false, terms: alts.filter(a => isTerm(a, words)), meanings: alts.filter(a => !isTerm(a, words)) };
  });
  const clauses = clausesOf(lesson, text);
  const misconceptions = [];
  // rules_v3 (round 2): a meaning that is denied ("// does not give the whole
  // number") is not an explanation, and one clause that only lists the
  // ideas' words ("the answer uses tuple change unpack") explains one idea at
  // most: each idea it explains needs two words of its own.
  // Every idea word of the lesson, in or out of this question's rubric, is not an "own word".
  const allAlts = [...groups.flatMap(g => [...g.terms, ...g.meanings]), ...(lesson.check.keywords || []).flat()].map(a => String(a).toLowerCase());
  const negated = (c, alt) => {
    const i = c.indexOf(String(alt).toLowerCase());
    if (i < 0) return false;
    const before = c.slice(Math.max(0, i - 40), i);
    return /(\bnot\b|n't\b|\bnever\b|\bno\b|కాదు|లేదు|కాని|नहीं|\bन\b)[^.]{0,30}$/u.test(before) || /^[^,.;]{0,25}(కాదు|లేదు|नहीं)/u.test(c.slice(i + String(alt).length));
  };
  const ownWords = (c) => c.split(/\s+/).map(w => w.replace(/[^\p{L}\p{M}\p{N}]/gu, '')).filter(w => (w.length > 1 || /\d/.test(w)) && !allAlts.some(a => a.length > 1 && (w === a || w.startsWith(a)))).length;
  const ideaWords = [...groups.flatMap(g => [...g.terms, ...g.meanings]), ...outside.flat()].map(a => String(a).toLowerCase()).filter(a => a.length > 1 || /\W/.test(a));
  const listed = (c) => {
    const toks = c.split(/\s+/).filter(Boolean);
    const at = toks.map((w, i) => (ideaWords.some(a => { const first = a.split(/\s+/)[0]; return w === first || w.replace(/[^\p{L}\p{M}\p{N}&|%=<>/*+-]/gu, '') === first || (first.length > 3 && w.startsWith(first)); }) ? i : -1)).filter(i => i >= 0);
    if (at.length < 2) return false;
    // A number or a bit of code of the learner's own ("start at 0", "a & b") is an explanation, not a list.
    if (toks.some((w, i) => !at.includes(i) && /[\d&|%=<>/*+()[\]-]/.test(w))) return false;
    return at.slice(1).every((p, k) => p - at[k] <= 1);
  };
  const credit = clauses.map(c => {
    const ideas = groups.map((g, gi) => ((g.meanings.length ? g.meanings.some(a => has(c, a) && !negated(c, a) && (!g.extra || NEG.test(a) || !subjectNegated(c, a))) : g.terms.some(a => hasTerm(c, a) && !negated(c, a))) ? gi : -1)).filter(i => i >= 0);
    // A clause that only lists the ideas' words ("the answer uses tuple change
    // unpack") explains one idea at most: in a list the ideas' words sit side by
    // side, in an explanation other words come between them ("a & b gives the
    // intersection").
    return ideas.length >= 2 && (ownWords(c) === 0 || listed(c)) ? ideas.slice(0, 1) : ideas;
  });
  const hit = groups.map((g, gi) => {
    if (!g.meanings.length) return credit.some(ideas => ideas.includes(gi));
    // A swapped meaning: this term with another idea's meaning while that idea's own term is absent ("% gives the whole part").
    const others = groups.filter((o, j) => j !== gi && !o.extra);
    let explained = false;
    clauses.forEach((c, ci) => {
      const term = g.terms.some(a => hasTerm(c, a));
      const meaning = g.meanings.some(a => has(c, a));
      if (term && !meaning && others.some(o => o.meanings.some(a => has(c, a)) && !o.terms.some(a => hasTerm(c, a)))) misconceptions.push({ idea: g.first, clause: c.slice(0, 80) });
      else if (credit[ci].includes(gi)) explained = true;
    });
    return explained;
  });
  for (const m of lesson.check.misconceptions || []) {
    try { if (new RegExp(m.pattern, 'iu').test(text)) misconceptions.push({ idea: m.idea || '', clause: '', note: m }); } catch { /* bad pattern in content */ }
  }
  const matched = hit.filter(Boolean).length;
  const words = text.split(/\s+/).filter(Boolean);
  // Own words: an answer made mostly of the question's words is not an explanation.
  const qWords = new Set(String(question || '').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w => w.length > 2));
  const content = words.map(w => w.replace(/[^\p{L}\p{M}\p{N}]/gu, '')).filter(w => w.length > 2);
  const copied = qWords.size > 0 && content.length > 0 && content.filter(w => qWords.has(w)).length / content.length > 0.8;
  const enoughWords = words.length >= 6;
  let score = groups.length ? Math.min(1, 0.25 + 0.75 * (matched / groups.length)) * (enoughWords ? 1 : 0.6) : 0;
  if (misconceptions.length) score = Math.min(score, 0.45);
  if (copied) score = Math.min(score, 0.3);
  const passed = matched >= Math.ceil(groups.length * 0.6) && enoughWords && !misconceptions.length && !copied;
  return {
    passed, score: Math.round(score * 100) / 100, grader: GRADER, copied, misconceptions,
    matched: groups.filter((g, i) => hit[i]).map(g => g.first), missing: groups.filter((g, i) => !hit[i]).map(g => g.first)
  };
}

function feedbackParts(g, code) {
  const base = FEEDBACK[code] || FEEDBACK.en;
  // Fault 6: no advice to take a spoken challenge while it is switched off.
  const f = spokenChallengeOn() ? base : { ...base, nextPass: base.nextPassPlain };
  if (g.grader === MARKER) {
    // Fault 1: credit only the learner's own words (verified quotes), never a word they did not write.
    const q = (x) => `“${x}”`;
    const short = g.blocked?.some(b => b === 'too_short' || b === 'dont_know');
    const keywords = g.blocked?.includes('keywords_only');
    const wrongQuotes = [...new Set((g.misconceptions || []).map(m => m.quote).filter(Boolean))];
    return {
      good: g.facts?.length ? f.good.replace('{list}', g.facts.map(x => q(x.quote)).join(', ')) : '',
      missing: g.copied ? f.copied : short ? f.short : keywords ? f.keywords : (g.passed ? '' : g.feedback || ''),
      wrong: wrongQuotes.length ? f.wrong.replace('{list}', wrongQuotes.map(q).join(', ')) : '',
      next: g.passed ? (g.feedback ? `${g.feedback} ${f.nextPass}` : f.nextPass) : f.next
    };
  }
  const wrongIdeas = [...new Set((g.misconceptions || []).map(m => (m.note ? (m.note[code] || m.note.en) : m.idea)).filter(Boolean))];
  return {
    good: g.matched.length ? f.good.replace('{list}', g.matched.join(', ')) : '',
    missing: g.copied ? f.copied : g.missing.length ? f.missing.replace('{list}', g.missing.join(', ')) : '',
    wrong: wrongIdeas.length ? f.wrong.replace('{list}', wrongIdeas.join(', ')) : '',
    next: g.passed ? f.nextPass : f.next
  };
}

/**
 * Mark an answer by meaning (core/courses/mark.js). Never passes when the AI
 * cannot mark it: the result is { unchecked: true } and nothing is recorded.
 */
async function markFor(lesson, which, question, answer, language) {
  const m = await markAnswer({ lessonId: lesson.id, which, question, answer, language });
  if (m.status !== 'marked') return { unchecked: true, reason: m.reason, grader: MARKER };
  return { ...m, copied: m.blocked.includes('copied'), matched: m.facts.map(x => x.fact) };
}
const forcedResult = (f) => ({ passed: f === 'pass', score: f === 'pass' ? 0.9 : 0.3, matched: [], missing: [], grader: 'forced_test' });
const uncheckedReply = (language) => {
  const { main } = languagePair(language);
  return { result: 'unchecked', passed: false, message: (FEEDBACK[main] || FEEDBACK.en).unchecked };
};

// Test learners may force a result with #pass / #fail, never on production (QBX-032).
async function forced(learnerId, answer) {
  if (!isTestLearner() || isProductionDeploy()) return null;
  const m = /^#(pass|fail)\b/i.exec(String(answer || '').trim());
  return m ? m[1].toLowerCase() : null;
}

/** A fresh check question: a different one from the learner's last attempt. */
export async function startCheck(learnerId, lessonId, language) {
  const lesson = lessonById(lessonId);
  if (!lesson?.check) throw err(404, 'No such lesson.');
  const tries = Number((await dal.one("SELECT COUNT(*) AS n FROM course_evidence WHERE learner_id = ? AND lesson_id = ? AND kind = 'check'", learnerId, lessonId)).n);
  const { main } = languagePair(language);
  const q = lesson.check.questions[tries % lesson.check.questions.length];
  const question = q[main] || q.en;
  const p = await setStep(learnerId, lessonId, 'check');
  await touch(learnerId, lesson, { check_question: question });
  return { question, attempt: tries + 1, early: !p.practice_passed };
}

function nextLessonAfter(lesson) {
  const course = courseById(lesson.course_id);
  const all = course.modules.flatMap(m => m.lessons);
  const i = all.findIndex(l => l.id === lesson.id);
  return all[i + 1] || null;
}

export async function answerCheck(learnerId, lessonId, { answer, provenance, language }) {
  const lesson = lessonById(lessonId);
  const cur = await dal.one('SELECT * FROM lesson_progress WHERE learner_id = ? AND lesson_id = ?', learnerId, lessonId);
  if (!lesson || !cur?.check_question) throw err(409, 'Start the check first.');
  const before = await lessonLabel(learnerId, lessonId);
  const assurance = provenance?.mode === 'voice' ? 'A1' : (Number(provenance?.pasted_chars) > 40 ? 'A0' : 'A1');
  if (assurance === 'A0') return { result: 'hold', message: 'Please answer in your own words: pasted text is not counted.' };
  const f = await forced(learnerId, answer);
  const g = f ? forcedResult(f) : await markFor(lesson, itemOf(lesson.check, cur.check_question), cur.check_question, answer, language);
  // Fail closed: an answer the marker could not mark is not passed, not recorded, and the question stays open.
  if (g.unchecked) return uncheckedReply(language);
  await record(learnerId, { lesson, kind: 'check', passed: g.passed, score: g.score, answer, detail: { grader: g.grader, verdict: g.verdict, matched: g.matched, missing: g.missing, misconceptions: (g.misconceptions || []).length, blocked: g.blocked || [], dropped: g.dropped || 0, copied: !!g.copied } });
  if (g.passed) await touch(learnerId, lesson, { status: 'done', step: 'result', check_question: null });
  else await touch(learnerId, lesson, { check_question: null });
  const after = await lessonLabel(learnerId, lessonId);
  const { main } = languagePair(language);
  const next = g.passed ? nextLessonAfter(lesson) : null;
  return {
    passed: g.passed, result_band: g.passed ? 'pass' : (g.verdict ? g.verdict === 'partial' : g.score >= 0.5) ? 'partial' : 'fail', forced: !!f,
    grader: g.grader,
    feedback_parts: f ? { good: '', missing: '', wrong: '', next: '' } : feedbackParts(g, main),
    label_change: { from: before.label, to: after.label, missing_for_confirmed: after.missing_for_confirmed },
    next_lesson: next ? { id: next.id, title: next.title[main] || next.title.en, module_n: next.module_n, n: next.n } : null,
    module_progress: (await courseProgress(learnerId, lesson.course_id)).modules[lesson.module_id]
  };
}

/** The spoken challenge: explain it aloud after a pass. Bound to the learner's own words (A2). */
export async function answerChallenge(learnerId, lessonId, { answer, mode, language }) {
  const lesson = lessonById(lessonId);
  if (!lesson) throw err(404, 'No such lesson.');
  if (!spokenChallengeOn()) throw err(409, 'Spoken challenges are not switched on yet.');
  const passedCheck = await dal.one("SELECT 1 FROM course_evidence WHERE learner_id = ? AND lesson_id = ? AND kind IN ('check', 'testout') AND passed = 1", learnerId, lessonId);
  if (!passedCheck) throw err(409, 'Pass the check first; the spoken challenge comes after it.');
  const f = await forced(learnerId, answer);
  const g = f ? forcedResult(f) : await markFor(lesson, { challenge: true }, lesson.check.challenge?.en || '', answer, language);
  if (g.unchecked) return uncheckedReply(language);
  await record(learnerId, { lesson, kind: 'challenge', passed: g.passed, score: g.score, assurance: mode === 'voice' || f ? 'A2' : 'A1', answer, detail: { grader: g.grader } });
  const { main } = languagePair(language);
  return { passed: g.passed, feedback_parts: feedbackParts(g, main), label: (await lessonLabel(learnerId, lessonId)).label };
}

/** "I already know this": both check questions, answered well, mark the lesson Known. */
export async function testOut(learnerId, lessonId, { answers = [], language }) {
  const lesson = lessonById(lessonId);
  if (!lesson) throw err(404, 'No such lesson.');
  const graded = await Promise.all(lesson.check.questions.map(async (q, i) => {
    const f = await forced(learnerId, answers[i]);
    return f ? forcedResult(f) : markFor(lesson, { q: i }, q.en, answers[i], language);
  }));
  if (graded.some(g => g.unchecked)) return uncheckedReply(language);
  const passed = graded.every(g => g.passed);
  const score = graded.reduce((a, g) => a + g.score, 0) / graded.length;
  await record(learnerId, { lesson, kind: 'testout', passed, score, answer: answers.join('\n'), detail: { grader: graded[0]?.grader } });
  if (passed) await touch(learnerId, lesson, { status: 'known', step: 'result' });
  else await touch(learnerId, lesson, {});
  const { main } = languagePair(language);
  return { passed, known: passed, feedback_parts: feedbackParts(graded.find(g => !g.passed) || graded[0], main), next_lesson: passed ? nextLessonAfter(lesson)?.id || null : lesson.id };
}

/** The questions for test-out, in the learner's language. */
export function testOutQuestions(lessonId, language) {
  const lesson = lessonById(lessonId);
  if (!lesson) throw err(404, 'No such lesson.');
  const { main } = languagePair(language);
  return lesson.check.questions.map(q => q[main] || q.en);
}

// ─── Module test and project ────────────────────────────────────────────────────
async function moduleResult(learnerId, mod, set) {
  const now = dal.nowIso();
  await dal.run('INSERT INTO module_results (learner_id, module_id, course_id, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (learner_id, module_id) DO NOTHING', learnerId, mod.id, mod.course_id, now);
  const cols = Object.keys(set);
  if (cols.length) await dal.run(`UPDATE module_results SET ${cols.map(c => `${c} = ?`).join(', ')}, updated_at = ? WHERE learner_id = ? AND module_id = ?`, ...cols.map(c => set[c]), now, learnerId, mod.id);
  const r = await dal.one('SELECT * FROM module_results WHERE learner_id = ? AND module_id = ?', learnerId, mod.id);
  let completedNow = false;
  if (r.test_passed && r.project_passed && !r.completed_at) {
    await dal.run('UPDATE module_results SET completed_at = ? WHERE learner_id = ? AND module_id = ?', nowIsoFor(), learnerId, mod.id);
    completedNow = true;
  }
  return { ...(await dal.one('SELECT * FROM module_results WHERE learner_id = ? AND module_id = ?', learnerId, mod.id)), completed_now: completedNow };
}

export function moduleTest(moduleId, language) {
  const mod = moduleById(moduleId);
  if (!mod?.test) throw err(404, 'No module test.');
  const { main } = languagePair(language);
  const t = (v) => (v && typeof v === 'object' ? v[main] || v.en : v);
  return { pass: mod.test.pass, questions: mod.test.questions.map((q, i) => ({ i, q: t(q.q), options: q.options.map(t) })) };
}

export async function answerModuleTest(learnerId, moduleId, { answers = [], language }) {
  const mod = moduleById(moduleId);
  if (!mod?.test) throw err(404, 'No module test.');
  const right = mod.test.questions.map((q, i) => Number(answers[i]) === q.answer);
  const score = right.filter(Boolean).length;
  const passed = score >= mod.test.pass;
  await record(learnerId, { module: mod, kind: 'module_test', passed, score: score / right.length });
  const r = await moduleResult(learnerId, mod, passed ? { test_passed: 1, test_score: score / right.length } : {});
  const { main } = languagePair(language);
  const t = (v) => (v && typeof v === 'object' ? v[main] || v.en : v);
  return { passed, score, of: right.length, needed: mod.test.pass, review: mod.test.questions.map((q, i) => ({ i, right: right[i], why: t(q.why) })), module: moduleState(r) };
}

export function moduleProject(moduleId, language) {
  const mod = moduleById(moduleId);
  if (!mod?.project) throw err(404, 'No module project.');
  const { main } = languagePair(language);
  const t = (v) => (v && typeof v === 'object' ? v[main] || v.en : v);
  const p = mod.project;
  const runtime = courseById(mod.course_id).language;
  const all = gradedTests(p, runtime);
  return { title: t(p.title), prompt: t(p.prompt), starter: p.starter || '', setup: p.setup || '', language: runtime,
    tests: all.filter(x => !x.hidden), hidden_tests: all.filter(x => x.hidden).length, hints: (p.hints || []).map(t) };
}

/** The project is graded on the server like practice (QBX-033). */
export async function submitProject(learnerId, moduleId, { code = '' }) {
  const mod = moduleById(moduleId);
  if (!mod?.project) throw err(404, 'No module project.');
  const language = courseById(mod.course_id).language;
  const tests = gradedTests(mod.project, language);
  const g = await gradeCode({ language, code, tests, setup: mod.project.setup || '' });
  const passed = g.graded && g.passed;
  if (g.graded) await record(learnerId, { module: mod, kind: 'project', passed, score: passed ? 1 : 0, level: 'L2', answer: code, detail: { runner: g.runner } });
  const r = await moduleResult(learnerId, mod, passed ? { project_passed: 1 } : {});
  return { graded: g.graded, passed, structure_ok: g.structure_ok ?? null, results: publicResults(g.results, tests), error: g.error, output: g.output, timedOut: !!g.timedOut, module: moduleState(r) };
}

const moduleState = (r) => ({ test_passed: !!r.test_passed, project_passed: !!r.project_passed, completed: !!r.completed_at, completed_now: !!r.completed_now });

/** Skill groups (modules) completed: these go on the Capability Passport. */
export async function completedModules(learnerId) {
  return (await dal.all('SELECT module_id, course_id, completed_at FROM module_results WHERE learner_id = ? AND completed_at IS NOT NULL ORDER BY completed_at', learnerId))
    .filter(r => moduleById(r.module_id));
}

/** Passport facts for completed modules: one skill per module, one node per lesson passed. */
export async function courseSkillFacts(learnerId) {
  const out = [];
  for (const r of await completedModules(learnerId)) {
    const mod = moduleById(r.module_id);
    const course = courseById(r.course_id);
    const nodes = [];
    for (const l of mod.lessons) {
      const f = await lessonFacts(learnerId, l.id);
      if (f) nodes.push(f);
    }
    if (nodes.length) out.push({ skillId: `course:${mod.id}`, name: `${course.title.en}: ${mod.title.en}`, course: course.id, nodes });
  }
  return out;
}

export const allCourses = () => catalog().courses.map(c => courseById(c.id));
