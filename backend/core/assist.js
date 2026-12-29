// core/assist.js — "Ask Qubirex", the command box on every side (v4.3 canvas,
// shared kit 1). A question in English, Telugu or Hindi is answered ONLY from
// the asker's own data:
//   learner     their progress, current skill, reviews due, readiness and gaps
//   staff       the cohorts in their scope: readiness bands, who is nearly
//               ready, what holds students back, who has gone quiet, reviews
//   employer    their company, roles and pipeline
// plus a plain-words glossary. Never session text, never other people's data.
// The model may only link to pages listed in the facts. Without a model the
// common questions are still answered from the same facts.
import * as dal from './db/dal.js';
import { generate, generateStream, aiNotConfigured, aiUnavailableMessage } from './ai/gateway.js';
import { logger } from './logger.js';
import { cohortReadiness, summarise, BAND_LABEL, BANDS } from './readiness/cohort.js';
import { liveStatus } from './institutionActivity.js';
import { mapSeq } from './util/seq.js';
import { journeyStage } from './journey/stage.js';
import { catalog } from './courses/catalog.js';
import { native, mixed, namesIn } from './language/style.js';

export const GLOSSARY = {
  A0: 'Authorship A0 — not checked yet.',
  A1: 'Authorship A1 — the learner did it on their own, in their own words.',
  A2: 'Authorship A2 — the learner explained the answer aloud and handled a follow-up question.',
  A3: 'Authorship A3 — done under supervision, watched live.',
  L1: 'Evidence L1 — checked against a rubric.',
  L2: 'Evidence L2 — the learner\'s code was run and worked.',
  L3: 'Evidence L3 — a faculty member reviewed it.',
  L4: 'Evidence L4 — confirmed outside Qubirex, for example by an employer.',
  readiness: `Readiness — how well verified skills match the best-fitting target role, out of 100. Ready from ${BANDS.ready}, Nearly ready from ${BANDS.nearly}, Building below that.`,
  fresh: 'Fresh — shown recently. Ageing — a short review is due soon. Needs refresh — not shown for a long time; re-check before relying on it.',
  bridge: 'Bridge programme — extra work for students who are nearly ready, followed by a re-test that shows whether it worked.',
  passport: 'Capability Passport — the learner\'s signed record of what they proved. Anyone can check it with the Evidence ID; the learner chooses who sees the details.'
};

const LANG = { en: 'English', te: 'Telugu', hi: 'Hindi', english: 'English', telugu: 'Telugu', hindi: 'Hindi',
  telugu_en: 'Telugu, keeping English technical words as they are (Telugu + English mix)', hindi_en: 'Hindi, keeping English technical words as they are (Hindi + English mix)' };
const CODE = { en: 'en', te: 'te', hi: 'hi', english: 'en', telugu: 'te', hindi: 'hi', telugu_en: 'te', hindi_en: 'hi' };

// A study question ("loop ante enti?", "what is a dictionary") answered from
// the lessons themselves: the best-matching lesson's one-liner and first
// explanation lines, in the chosen language, with a link to the lesson.
const STOP = new Set(['what', 'is', 'a', 'an', 'the', 'how', 'do', 'does', 'i', 'in', 'of', 'to', 'and', 'ante', 'enti', 'emiti', 'kya', 'hai', 'kaise', 'explain', 'me', 'please', 'use', 'python', 'java', 'mean', 'means', 'are', 'why', 'we']);
function lessonAnswer(q, code, chosen = '') {
  const words = String(q).toLowerCase().match(/[a-z][a-z+#]*/g) || [];
  const stem = (w) => w.replace(/(ies|y)$/, 'i').replace(/(es|s)$/, '');
  const stems = (text) => String(text).toLowerCase().match(/[a-z][a-z+#]*/g)?.map(stem) || [];
  const wanted = words.filter(w => w.length > 2 && !STOP.has(w)).map(stem);
  if (!wanted.length) return null;
  let best = null;
  for (const c of catalog().courses) {
    if (c.status !== 'complete') continue;
    for (const m of c.modules) {
      for (const l of m.lessons) {
        const title = stems(l.title.en);
        const body = stems(`${l.oneLine.en} ${(l.cheat?.en || []).join(' ')}`);
        const score = wanted.reduce((a, w) => a + (title.includes(w) ? 3 : 0) + (body.includes(w) ? 1 : 0), 0) + (/python/i.test(q) && c.id === 'python' ? 1 : 0) + (/java\b/i.test(q) && c.id === 'java' ? 1 : 0);
        if (score >= 3 && (!best || score > best.score)) best = { score, lesson: l, course: c };
      }
    }
  }
  if (!best) return null;
  const pick = (v) => (v && (v[code] || v.en)) || '';
  const l = best.lesson;
  const explain = pick(l.explain);
  let answer = [pick(l.oneLine), ...(Array.isArray(explain) ? explain.slice(0, 2) : [])].filter(Boolean).join(' ');
  // In the style of the chosen answer language: the spoken mix, or full Telugu / Hindi.
  if (code === 'te' || code === 'hi') answer = /_en$/.test(chosen) ? mixed(answer, code) : native(answer, code, namesIn(l.code?.source, l.task?.starter));
  return { answer, links: [{ label: `${best.course.title.en}: ${l.title.en}`, href: `/learn/lesson/${l.id}` }], source: 'lessons' };
}

async function learnerFacts(req) {
  const el = await dal.one(`SELECT el.id, el.current_node_id, el.overall_status, e.id AS engagement_id, e.title, e.capability_target_id, e.institution_id, sn.node_label AS current_node
    FROM engagement_learners el JOIN engagements e ON e.id = el.engagement_id LEFT JOIN skill_nodes sn ON sn.id = el.current_node_id WHERE el.id = ?`, req.user.el_id);
  if (!el) return { facts: {}, links: [] };
  const total = (await dal.one(`SELECT COUNT(*) AS n FROM skill_nodes sn JOIN skill_clusters sc ON sc.id = sn.cluster_id WHERE sc.capability_target_id = ?`, el.capability_target_id)).n;
  const mastered = (await dal.one('SELECT COUNT(*) AS n FROM node_mastery WHERE engagement_learner_id = ? AND advanced_at IS NOT NULL', el.id)).n;
  const due = (await dal.one('SELECT COUNT(*) AS n FROM node_retention WHERE el_id = ? AND due_at <= ?', el.id, dal.nowIso())).n;
  const weakest = await dal.one(`SELECT sn.node_label, SUM(ls.loop_count) AS loops FROM learning_sessions ls JOIN skill_nodes sn ON sn.id = ls.skill_node_id
    WHERE ls.engagement_learner_id = ? AND NOT EXISTS (SELECT 1 FROM node_mastery nm WHERE nm.engagement_learner_id = ls.engagement_learner_id AND nm.skill_node_id = ls.skill_node_id AND nm.advanced_at IS NOT NULL)
    GROUP BY sn.node_label ORDER BY loops DESC LIMIT 1`, el.id);
  const me = (await cohortReadiness({ id: el.engagement_id, capability_target_id: el.capability_target_id, institution_id: el.institution_id })).find(r => r.el_id === el.id);
  const j = await journeyStage(el.id);
  return {
    facts: {
      journey_stage: j ? `${j.stage} ${j.stage_name}` : null, next_step: j ? { what: j.next.key, link: j.next.href } : null,
      employer_requests_waiting: j?.facts.requested.length || 0, passport_issued: !!j?.facts.passport,
      programme: el.title, skills_mastered: `${mastered} of ${total}`, current_skill: el.overall_status === 'completed' ? 'programme complete' : el.current_node,
      reviews_due: Number(due), weakest_skill: weakest?.loops > 0 ? weakest.node_label : null,
      readiness: me ? { score: me.readiness, band: BAND_LABEL[me.band], best_role: me.role, skills_missing_for_role: me.below_requirements } : null
    },
    links: [
      { label: 'Continue learning', href: '/learn/session' }, { label: 'Skill path', href: '/learn/record' },
      { label: 'Reviews', href: '/learn/reviews' }, { label: 'My Passport', href: '/learn/passport' },
      { label: 'Jobs & applications', href: '/learn/jobs' }, { label: 'Job market', href: '/learn/market' }, { label: 'Settings', href: '/learn/settings' },
      { label: 'Readiness for a role', href: '/learn/readiness' }, { label: 'Attempt history', href: '/learn/history' }, { label: 'Assigned by your college', href: '/learn/assigned' },
      ...(j ? [{ label: 'Your next step', href: j.next.href }] : [])
    ]
  };
}

async function staffFacts(req) {
  const institutionId = req.session.institution_id || req.user.id;
  let cohorts = await dal.all(`SELECT e.id, e.title, e.capability_target_id, e.institution_id FROM engagements e WHERE e.institution_id = ? ORDER BY e.created_at DESC LIMIT 6`, institutionId);
  if (req.staff?.role === 'professor') {
    const mine = new Set((await dal.all('SELECT engagement_id FROM staff_cohorts WHERE staff_id = ?', req.staff.id)).map(r => r.engagement_id));
    cohorts = cohorts.filter(c => mine.has(c.id));
  }
  const facts = await mapSeq(cohorts, async (c) => {
    const rows = await cohortReadiness(c);
    const sum = summarise(rows);
    const live = await liveStatus(dal.legacyHandle(), c.id);
    const quiet = live.students.filter(s => s.light === 'red' && !/Stuck/.test(s.reason)).length;
    const hardest = await dal.one(`SELECT sn.node_label FROM learning_sessions ls JOIN engagement_learners el ON el.id = ls.engagement_learner_id
      JOIN skill_nodes sn ON sn.id = ls.skill_node_id WHERE el.engagement_id = ? GROUP BY sn.node_label ORDER BY AVG(ls.loop_count) DESC LIMIT 1`, c.id);
    return {
      cohort: c.title, students: sum.total,
      ready: sum.counts.ready, nearly_ready: sum.counts.nearly, building: sum.counts.building,
      nearly_ready_students: rows.filter(r => r.band === 'nearly').slice(0, 12).map(r => `${r.name} (${r.readiness}${r.below_requirements[0] ? `, needs ${r.below_requirements[0]}` : ''})`),
      skill_holding_most_back: sum.top_gap?.skill || hardest?.node_label || null,
      gone_quiet_3_days: quiet, learning_now: live.counts.green,
      link_to_cohort: `/institution/cohorts/${c.id}`
    };
  });
  const reviews = (await dal.one("SELECT COUNT(*) AS n FROM review_queue WHERE institution_id = ? AND status = 'open'", institutionId)).n;
  return {
    facts: { cohorts: facts, faculty_reviews_waiting: Number(reviews), your_role: req.staff?.role || 'admin' },
    links: [
      ...cohorts.map(c => ({ label: c.title, href: `/institution/cohorts/${c.id}` })),
      { label: 'Students & access', href: '/institution/students' }, { label: 'Faculty review', href: '/institution/review' },
      { label: 'Bridge programmes', href: '/institution/bridges' }, { label: 'Placements', href: '/institution/placements' }
    ]
  };
}

async function employerFacts(req) {
  const employerId = req.session.employer_id;
  const company = await dal.one('SELECT name, kyb_status, city FROM employers WHERE id = ?', employerId);
  const hasRoles = await dal.tableExists('employer_roles');
  const roles = hasRoles ? await dal.all("SELECT id, title FROM employer_roles WHERE employer_id = ? AND status != 'closed' ORDER BY created_at DESC LIMIT 6", employerId) : [];
  const waiting = hasRoles ? Number((await dal.one("SELECT COUNT(*) AS n FROM employer_pipeline WHERE employer_id = ? AND stage IN ('access_granted','applied')", employerId))?.n || 0) : 0;
  return {
    facts: { company: company?.name, verification: company?.kyb_status, open_roles: roles.map(r => r.title), waiting_for_your_decision: waiting },
    links: [{ label: 'Roles', href: '/employer/roles' }, { label: 'Colleges & insights', href: '/employer/colleges' }, { label: 'Pipeline', href: '/employer/pipeline' }, { label: 'Verify in bulk', href: '/employer/verify-bulk' }]
  };
}

export async function contextFor(req) {
  const t = req.session?.actor_type;
  if (t === 'learner') return learnerFacts(req);
  if (t === 'staff') return staffFacts(req);
  if (t === 'employer') return employerFacts(req);
  return { facts: {}, links: [] };
}

// Answers for the common questions straight from the facts (no model needed).
function quickAnswer(q, facts, links) {
  const s = q.toLowerCase();
  const term = Object.keys(GLOSSARY).find(k => new RegExp(`\\b${k.toLowerCase()}\\b`).test(s));
  if (term && /mean|what is|explain|అంటే|मतलब|क्या/.test(s)) return { answer: GLOSSARY[term], links: [] };
  if (facts.cohorts) {
    if (/nearly ready|ready/.test(s)) {
      const lines = facts.cohorts.map(c => `${c.cohort}: ${c.nearly_ready} nearly ready${c.nearly_ready_students.length ? ` — ${c.nearly_ready_students.slice(0, 5).join(', ')}` : ''}.`);
      return { answer: lines.join(' ') || 'No cohorts yet.', links: links.slice(0, 2) };
    }
    if (/hold|back|stuck|hardest/.test(s)) return { answer: facts.cohorts.map(c => `${c.cohort}: ${c.skill_holding_most_back || 'not enough data yet'}.`).join(' '), links: links.slice(0, 2) };
    if (/quiet|inactive/.test(s)) return { answer: facts.cohorts.map(c => `${c.cohort}: ${c.gone_quiet_3_days} have not been active for 3 days.`).join(' '), links: links.slice(0, 2) };
    if (/pin/.test(s)) return { answer: 'Open Students & access, select the student, then Reset PIN. You can print a one-time PIN slip or send a new invite link.', links: [{ label: 'Students & access', href: '/institution/students' }] };
    if (/bridge/.test(s)) return { answer: 'Open Bridge programmes, choose the cohort or students and the skills to strengthen, and set a date for the re-test. Qubirex shows afterwards whether it worked.', links: [{ label: 'Bridge programmes', href: '/institution/bridges' }] };
  }
  if (facts.skills_mastered) {
    const next = links.find(l => l.label === 'Your next step');
    if (/request|employer|asked|అభ్యర్థన|अनुरोध/.test(s)) return { answer: facts.employer_requests_waiting ? `${facts.employer_requests_waiting} employer request${facts.employer_requests_waiting === 1 ? ' is' : 's are'} waiting for your answer. You choose what to share.` : 'No employer requests are waiting.', links: [{ label: 'Jobs & applications', href: '/learn/jobs' }] };
    if (/passport|confirmed|label/.test(s)) return { answer: facts.passport_issued ? 'Your Capability Passport is issued. Open it to see each skill\'s label and what is missing for Confirmed.' : 'Your Passport is issued after your first skill group is done.', links: [{ label: 'My Passport', href: '/learn/passport' }] };
    if (/next|start|today|weak|ఏం చేయాలి|क्या करूँ/.test(s)) return { answer: `You have mastered ${facts.skills_mastered} skills. Next: ${facts.current_skill || 'your next skill'}.${facts.weakest_skill ? ` The skill to strengthen first is ${facts.weakest_skill}.` : ''}${facts.reviews_due ? ` ${facts.reviews_due} short reviews are due.` : ''}`, links: next ? [next, ...links.slice(0, 2)] : links.slice(0, 3) };
    if (/ready|job|role/.test(s) && facts.readiness) return { answer: `Your readiness is ${facts.readiness.score} (${facts.readiness.band}) for ${facts.readiness.best_role || 'your target roles'}.${facts.readiness.skills_missing_for_role?.length ? ` Still to prove: ${facts.readiness.skills_missing_for_role.join(', ')}.` : ''}`, links: [links[0], links[4]] };
  }
  return null;
}

// ─── Speed (Fault 5, Sasi's fix list) ───────────────────────────────────────
// A study question ("for i in range(1,5): print(i) lo 5 enduku print
// avvatledu?") does not need the learner's progress facts, which cost a
// dozen database queries (readiness for the whole cohort, the journey). Only
// questions about progress, the Passport, jobs, reviews or the app fetch them,
// and those facts are kept for a minute per person.
const PROGRESS = /\b(ready|readiness|passport|next|review|reviews|progress|job|jobs|placement|apply|applied|employer|certificate|score|rank|college|cohort|batch|nearly|quiet|role|roles|path|record|due|stage|requests?|interview|a[0-3]|l[1-4])\b|నేను|నా |నాకు|నన్ను|मैं|मेरा|मेरी|मेरे|मुझे/iu;
const STUDY = /[()=:[\]{}<>+*%#]|\b(range|loop|loops|for|while|print|if|elif|else|def|function|method|variable|list|tuple|dict|dictionary|set|class|object|error|exception|index|return|string|str|int|float|array|java|python|sql|code|program|syntax|output|input|why|enduku|endhuku|kyun|kyon|ela|kaise|ante|matlab)\b|రేంజ్|లూప్|ప్రింట్|పైథాన్|పెథాన్|జావా|కోడ్|ఎర్రర్|ఎందుకు|వేరియబుల్|ఫంక్షన్|लूप|प्रिंट|पायथन|जावा|कोड|एरर|क्यों|वेरिएबल|फ़ंक्शन/iu;
export const isStudyQuestion = (q, { learner = true, fromLessons = null } = {}) => learner && (!!fromLessons || STUDY.test(q)) && !PROGRESS.test(q);

const factsCache = new Map(); // `${actor}:${id}` → { at, value }
const FACTS_TTL_MS = 60000;
async function cachedContext(req) {
  const key = `${req.session?.actor_type}:${req.session?.actor_id || req.user?.id}:${req.session?.institution_id || ''}`;
  const hit = factsCache.get(key);
  if (hit && Date.now() - hit.at < FACTS_TTL_MS) return hit.value;
  const value = await contextFor(req);
  factsCache.set(key, { at: Date.now(), value });
  if (factsCache.size > 500) factsCache.delete(factsCache.keys().next().value);
  return value;
}
export const _resetFactsCache = () => factsCache.clear();
// The links a study answer may use, without the database.
const STUDY_LINKS = [{ label: 'Explore topics', href: '/learn/topics' }, { label: 'Skill path', href: '/learn/record' }];

// Fault 11 (Sasi's fix list): a question of one or two words ("ఎందుకు", "why")
// is unfinished, often a voice question cut short. It gets a friendly "please
// finish" in the student's language, not an AI call and not an error.
const FINISH = {
  en: 'Please finish your question. For example: "Why does range(1, 5) not print 5?"',
  te: 'దయచేసి మీ ప్రశ్నను పూర్తి చేయండి. ఉదాహరణకు: "range(1, 5) లో 5 ఎందుకు print అవ్వదు?"',
  hi: 'कृपया अपना सवाल पूरा कीजिए। उदाहरण के लिए: "range(1, 5) में 5 क्यों print नहीं होता?"'
};
export function unfinished(q) {
  const words = String(q || '').match(/[\p{L}\p{M}\p{N}_]+/gu) || [];
  if (words.length > 2) return false;
  // A glossary word on its own ("A3?", "passport") still has an answer.
  return !Object.keys(GLOSSARY).some(k => words.some(w => w.toLowerCase() === k.toLowerCase()));
}
const finishReply = (chosen) => ({ answer: FINISH[CODE[chosen] || 'en'] || FINISH.en, links: [], source: 'incomplete', language: chosen });

/** What the prompt needs: language, facts (only when the question needs them), lesson text, allowed links, timings. */
async function prepare(req, { question, lang }) {
  const t0 = Date.now();
  const q = String(question || '').trim().slice(0, 500);
  const learner = req.session?.actor_type === 'learner';
  const chosen = lang && LANG[lang] ? lang : (learner ? (req.user?.learning_language || req.user?.language || 'telugu') : 'en');
  const language = LANG[chosen] || 'English';
  const fromLessons = learner ? lessonAnswer(q, CODE[chosen] || 'en', chosen) : null;
  const study = isStudyQuestion(q, { learner, fromLessons });
  const { facts, links } = study ? { facts: {}, links: STUDY_LINKS } : await cachedContext(req);
  const allowed = new Map(links.map(l => [l.href, l]));
  if (fromLessons) allowed.set(fromLessons.links[0].href, fromLessons.links[0]);
  return { q, learner, chosen, language, fromLessons, study, facts, links, allowed, timing: { started: t0, ctx_ms: Date.now() - t0 } };
}

function systemPrompt({ language, fromLessons, links, facts }, format) {
  return `You are Ask Qubirex, the help box inside the Qubirex app. Answer in ${language}, in two to four short, plain sentences, whatever language or script the question is written in (it may be Telugu or Hindi typed in English letters). Keep code, skill names and English technical words (loop, function, JOIN) in English.
${fromLessons ? `If the question is about a study topic, explain it simply using this lesson text: ${fromLessons.answer} — and include the lesson link ${fromLessons.links[0].href}.\n` : ''}For questions about the learner's progress or the app, use ONLY the facts below and the glossary. If the facts do not answer the question, say so plainly and suggest where to look. Never invent names, numbers or people.
Plain words: no jargon. Groups smaller than 5 people: say "too few to show" instead of naming them, except a staff member's own students.
Links: you may include up to 2, chosen ONLY from this list (copy href exactly): ${JSON.stringify(links)}
${format === 'json'
    ? 'Respond ONLY with JSON: {"answer": "...", "links": [{"label": "...", "href": "..."}]}'
    : 'Write the answer as plain text (no JSON, no markdown headings). If you include links, put them on one last line exactly like: LINKS: /first/href /second/href'}

FACTS: ${JSON.stringify(facts)}
GLOSSARY: ${JSON.stringify(GLOSSARY)}`;
}

/** The same fallbacks for both ways of asking: lesson text, a quick fact answer, or the AI's own message. */
function fallback(p, err) {
  if (p.fromLessons) return { ...p.fromLessons, language: p.chosen };
  const quick = quickAnswer(p.q, p.facts, p.links);
  if (quick) return { ...quick, source: 'facts' };
  if (err?.code === 'demo_limit' || err?.cause?.code === 'demo_limit') return { answer: aiUnavailableMessage(err), links: [], source: 'facts' };
  if (aiNotConfigured(err)) return { answer: 'Ask Qubirex needs the AI model, which is not set up on this deployment yet. Try Help for common questions.', links: [], source: 'facts' };
  return null;
}

/** One log line per question: where the time went, never the question or the answer. */
// Why the AI failed, for the log: status and the start of the provider's message (never a key or the question).
export function causeOf(err) {
  let e = err;
  for (let i = 0; i < 4 && e?.cause; i += 1) e = e.cause;
  const status = e?.upstreamStatus || e?.status || err?.upstreamStatus || err?.status || null;
  const msg = String(e?.message || err?.message || '').replace(/^\[GoogleGenerativeAI Error\]:\s*Error fetching from \S+:\s*/, '').replace(/[?&]key=[^&\s]+/gi, '').replace(/AIza[0-9A-Za-z_-]{10,}/g, '[key]').replace(/AQ\.[0-9A-Za-z_-]{20,}/g, '[key]').slice(0, 300);
  return { status, detail: msg };
}

function logTiming(req, p, extra) {
  const total = Date.now() - p.timing.started;
  const line = { actor: req.session?.actor_type || 'public', study: p.study, lessons: !!p.fromLessons, ctx_ms: p.timing.ctx_ms, ...extra, total_ms: total, region: process.env.VERCEL_REGION || null };
  (req.log || logger).info('assist.timing', line);
  return total;
}

const chosenOf = (req, lang) => (lang && LANG[lang] ? lang : (req.session?.actor_type === 'learner' ? (req.user?.learning_language || req.user?.language || 'telugu') : 'en'));

export async function ask(req, { question, lang }) {
  if (unfinished(question)) return { ...finishReply(chosenOf(req, lang)), ms: 0 };
  const p = await prepare(req, { question, lang });
  const m0 = Date.now();
  try {
    const r = await generate({
      task: 'ASSIST.ask', thinking: false, maxTokens: 1500, temperature: 0.2, institutionId: req.session?.institution_id || null,
      schema: { required: ['answer'] }, system: systemPrompt(p, 'json'), input: p.q
    });
    const out = (r.json.links || []).filter(l => p.allowed.has(l?.href)).slice(0, 2).map(l => p.allowed.get(l.href));
    const ms = logTiming(req, p, { model_ms: Date.now() - m0, source: 'model', ok: true });
    return { answer: String(r.json.answer || '').trim(), links: out, source: 'model', language: p.chosen, ms };
  } catch (err) {
    const fb = fallback(p, err);
    const ms = logTiming(req, p, { model_ms: Date.now() - m0, source: fb?.source || 'error', ok: !!fb, error: err?.code || 'failed', ...causeOf(err) });
    if (fb) return { ...fb, ms };
    throw err;
  }
}

// "LINKS: /a /b" on the last line is links, not text: never shown while it streams.
// How long a streamed answer may take: the first words within 8 s, all of it within 20 s.
export const ASK_LIMITS = { firstTokenMs: 8000, totalMs: 20000 };
const LINKS_LINE = /\n?\s*LINKS:\s*([^\n]*)\s*$/i;
/**
 * Ask, streaming (Fault 5). send({ t: 'delta', text }) while the answer is
 * written, then send({ t: 'done', answer, links, source, ms, first_ms }).
 * If the AI fails before writing anything, the usual fallback answer is sent
 * as 'done'; if it fails part-way, an error is thrown and the route says so.
 */
export async function askStream(req, { question, lang }, send) {
  if (unfinished(question)) {
    const r = finishReply(chosenOf(req, lang));
    send({ t: 'delta', text: r.answer });
    return send({ t: 'done', ...r, ms: 0, first_ms: 0 });
  }
  const p = await prepare(req, { question, lang });
  const m0 = Date.now();
  let full = '';
  let shown = 0;
  const flush = (final) => {
    // Hold back a last line that is (or may become) the LINKS line.
    let visible = full;
    if (!final) {
      const nl = full.lastIndexOf('\n');
      const tail = full.slice(nl + 1).trimStart();
      if ('LINKS:'.startsWith(tail.slice(0, 6).toUpperCase()) || /^LINKS:/i.test(tail)) visible = full.slice(0, nl + 1);
    } else visible = full.replace(LINKS_LINE, '');
    if (visible.length > shown) { send({ t: 'delta', text: visible.slice(shown) }); shown = visible.length; }
  };
  try {
    const r = await generateStream({
      task: 'ASSIST.ask', thinking: false, maxTokens: 1200, temperature: 0.2, institutionId: req.session?.institution_id || null,
      system: systemPrompt(p, 'text'), input: p.q
    }, (d) => { full += d; flush(false); }, ASK_LIMITS);
    full = r.text || full;
    flush(true);
    const hrefs = (LINKS_LINE.exec(full)?.[1] || '').split(/\s+/).filter(Boolean);
    const links = hrefs.filter(h => p.allowed.has(h)).slice(0, 2).map(h => p.allowed.get(h));
    const answer = full.replace(LINKS_LINE, '').trim();
    const ms = logTiming(req, p, { first_ms: r.firstMs, model_ms: Date.now() - m0, source: 'model', ok: true, streamed: true });
    send({ t: 'done', answer, links, source: 'model', language: p.chosen, ms, first_ms: r.firstMs == null ? null : r.firstMs + p.timing.ctx_ms });
  } catch (err) {
    const fb = shown === 0 ? fallback(p, err) : null;
    const ms = logTiming(req, p, { model_ms: Date.now() - m0, source: fb?.source || 'error', ok: !!fb, streamed: true, shown, error: err?.code || err?.cause?.code || 'failed', ...causeOf(err) });
    if (fb) return send({ t: 'done', ...fb, ms, first_ms: ms });
    throw err;
  }
}
