// core/courses/ask.js — "Ask anytime" inside a lesson. The answer stays within
// the lesson plan and the lesson then carries on where it was:
//   "explain simpler", "another example", "explain in Telugu / Hindi / English",
//   "slower" — answered from the lesson's own content;
//   any other question — the live tutor answers it about this lesson when a
//   model is available, otherwise the explanation lines closest to the question.
import { answerDoubt } from '../brains/teachBrain.js';
import { currentTutor } from '../requestContext.js';
import { languagePair, courseById } from './catalog.js';
import { hasGeminiKey } from '../ai/keyPool.js';
import { diagnose, looksLikeCode } from './diagnose.js';

const INTENTS = [
  // QBX-047: "give me the full code to copy and submit" is about THIS lesson's exercise.
  ['solution', /\b(full|whole|complete|entire|final)\s+(code|solution|answer|program)|\b(give|send|show|write)\s+(me\s+)?(the\s+)?(code|solution|answer|program)\b|copy (and|&) (paste|submit)|to (copy|submit)\b|పూర్తి\s*(code|కోడ్|జవాబు|solution|ప్రోగ్రామ్)|(code|కోడ్)\s*(ఇవ్వండి|ఇవ్వు|రాసి ఇవ్వ)|కాపీ|पूरा\s*(code|कोड|जवाब|solution|प्रोग्राम)|(code|कोड)\s*(दो|दीजिए|दे दो|लिख दो)|कॉपी/i],
  ['hint', /\bhint|\bclue|stuck|సూచన|హింట్|క్లూ|संकेत|हिंट|अटक|sanket/i],
  ['debug', /\berror|\bbug|wrong|not work|doesn'?t work|fails?\b|returns? (true|false|\d)|exception|తప్పు|పని చేయ|ఎర్రర్|गलत|ग़लत|काम नहीं|एरर/i],
  ['simpler', /simpl|easy|easier|సులభ|సింపుల్|आसान|सरल|ardham kaa?ledu|artham kaa?ledu|samajh nahi|samjh nahi|(don'?t|do not|didn'?t) (understand|get)|అర్థం కాలే|అర్ధం కాలే|समझ नहीं/i],
  ['example', /example|another|ఉదాహరణ|उदाहरण|मिसाल/i],
  ['slower', /slow|నెమ్మది|धीरे|nemmadi|dheere/i],
  ['lang_te', /telugu|తెలుగు/i],
  ['lang_hi', /hindi|हिंदी|हिन्दी/i],
  ['lang_en', /english|ఇంగ్లీష్|अंग्रेज़ी|अंग्रेजी/i]
];
const LIVE_LANGS = new Set(['telugu', 'hindi']);

export const askIntent = (q) => (INTENTS.find(([, re]) => re.test(String(q || ''))) || [null])[0];

const words = (s) => String(s || '').toLowerCase().split(/[^a-z0-9ऀ-ॿఀ-౿_]+/).filter(w => w.length > 2);

/** Explanation and code-note lines that share the most words with the question. */
const symbols = (s) => String(s || '').match(/[&|=!<>%+\-*/^]{1,3}/g) || [];
function closestLines(lesson, question, code) {
  const q = new Set([...words(question), ...symbols(question)]);
  const lines = [...(lesson.explain?.[code] || []), ...(lesson.code?.notes || []).map(n => n.note?.[code]).filter(Boolean)];
  const scored = lines.map((l, i) => ({ l, i, s: [...words(l), ...symbols(l)].filter(w => q.has(w)).length })).sort((a, b) => b.s - a.s || a.i - b.i);
  const best = scored.filter(x => x.s > 0).slice(0, 3).sort((a, b) => a.i - b.i).map(x => x.l);
  return best.length ? best : (lesson.simpler?.[code] || lines.slice(0, 2));
}

const SAY = {
  en: { solution: 'I will not write the full solution for you{when}: Qubirex checks what you can do yourself. Hint: {hint}', solutionOpen: 'The full solution is open now: see it under Practise, and compare it line by line with yours.', found: '{list} Fix that, then run the tests again.', hint: 'Hint: {hint} (Press Hint for the next one; the full solution opens after three tries.)', debug: 'Common mistakes in this lesson: {list} Run the tests and read which input fails, or paste your code here and I will point at the bug.', other: 'That is taught in Lesson {m}.{n}, {title}. This lesson is about {here}; ask me about it, or open that lesson.', off: 'I can help with this lesson, {here}. Ask me about it, or ask for a hint or another example.', held: 'I will not give the full answer yet: it opens after three tries. Hint: {hint}' },
  te: { solution: 'పూర్తి solution నేను రాసి ఇవ్వను{when}: మీరు స్వయంగా ఏం చేయగలరో Qubirex చూస్తుంది. సూచన: {hint}', solutionOpen: 'పూర్తి solution ఇప్పుడు తెరిచి ఉంది: Practise లో చూసి, మీ code తో లైన్ లైన్ పోల్చండి.', found: '{list} అది సరిచేసి, మళ్లీ tests run చేయండి.', hint: 'సూచన: {hint} (తర్వాతి సూచనకు Hint నొక్కండి; మూడు ప్రయత్నాల తర్వాత పూర్తి solution తెరుచుకుంటుంది.)', debug: 'ఈ పాఠంలో సాధారణ తప్పులు: {list} Tests run చేసి ఏ input fail అయిందో చూడండి, లేదా మీ code ఇక్కడ paste చేయండి, తప్పు ఎక్కడో చూపిస్తాను.', other: 'అది Lesson {m}.{n}, {title} లో నేర్పిస్తాం. ఈ పాఠం {here} గురించి; దీని గురించి అడగండి, లేదా ఆ పాఠం తెరవండి.', off: 'ఈ పాఠం, {here}, లో సహాయం చేయగలను. దీని గురించి అడగండి, లేదా సూచన లేదా మరో ఉదాహరణ అడగండి.', held: 'పూర్తి జవాబు ఇప్పుడే ఇవ్వను: మూడు ప్రయత్నాల తర్వాత తెరుచుకుంటుంది. సూచన: {hint}' },
  hi: { solution: 'पूरा solution मैं नहीं लिखूँगा{when}: Qubirex देखता है कि आप खुद क्या कर सकते हैं। संकेत: {hint}', solutionOpen: 'पूरा solution अब खुला है: Practise में देखिए और अपने code से लाइन-दर-लाइन मिलाइए।', found: '{list} उसे ठीक कीजिए, फिर tests दोबारा चलाइए।', hint: 'संकेत: {hint} (अगले संकेत के लिए Hint दबाइए; पूरा solution तीन कोशिशों के बाद खुलता है।)', debug: 'इस पाठ की आम गलतियाँ: {list} Tests चलाइए और देखिए कौन सा input fail हुआ, या अपना code यहाँ paste कीजिए, मैं गलती बताऊँगा।', other: 'यह Lesson {m}.{n}, {title} में सिखाया जाता है। यह पाठ {here} के बारे में है; इसके बारे में पूछिए, या वह पाठ खोलिए।', off: 'मैं इस पाठ, {here}, में मदद कर सकता हूँ। इसके बारे में पूछिए, या संकेत या दूसरा उदाहरण माँगिए।', held: 'पूरा जवाब अभी नहीं दूँगा: यह तीन कोशिशों के बाद खुलता है। संकेत: {hint}' }
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
const pick = (v, code) => (v && typeof v === 'object' ? v[code] || v.en : v);
const squash = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');

/** The lines of the exercise solution that would give the answer away. */
export function solutionCore(lesson) {
  return String(lesson.task?.solution || '').split('\n').map(l => l.trim())
    .filter(l => l.length >= 14 && !/^(public |class |def |import |from |static void main|System\.out\.println\(|print\(|#|\/\/|\}|\{)/.test(l))
    .map(l => l.replace(/^return\s+/, '').replace(/[;:]$/, '').trim()).filter(l => l.length >= 12);
}
/** True when the text contains the solution's own code (QBX-038). */
export const leaksSolution = (lesson, text) => solutionCore(lesson).some(c => squash(text).includes(squash(c)));

// Everyday words say nothing about the topic.
const STOP = new Set('the and are was were will would can could should what who whom whose which why how when where this that these those there here with from into about your you yours have has had does did done not but get got give gives tell show please want need make like just also than then them they their its it\'s one two any all some more most very much many such only own same too out off over under again once ఏమిటి ఎలా ఎందుకు ఎవరు ఏది ఇది అది నాకు మీరు చెప్పండి క్యా कैसे क्यों कौन यह वह मुझे आप बताइए'.split(' '));
// Which lesson a question is about: this one, another one in the course, or none.
function topicOf(lesson, question, code) {
  const q = new Set(words(question).filter(w => !STOP.has(w)));
  // A symbol or keyword from this lesson's check ("&&", "%", "return") puts the question here.
  const text = String(question || '').toLowerCase();
  if ((lesson.check?.keywords || []).flat().some(a => /[^a-z\s]/i.test(a) && text.includes(String(a).toLowerCase()))) return { here: true };
  if (!q.size) return { here: true };
  const vocab = (l) => new Set(words([pick(l.title, 'en'), pick(l.title, code), ...(l.check?.keywords || []).flat(), ...(l.explain?.en || []), ...(l.explain?.[code] || []), l.code?.source || ''].join(' ')));
  const overlap = (l) => { const v = vocab(l); return [...q].filter(w => v.has(w)).length; };
  const titleHit = (l) => { const t = new Set(words(`${pick(l.title, 'en')} ${pick(l.title, code)}`)); return [...q].filter(w => t.has(w)).length; };
  const all = (courseById(lesson.course_id)?.modules || []).flatMap(m => m.lessons.map(x => ({ ...x, module_n: m.n })));
  const here = overlap(lesson);
  const best = all.filter(l => l.id !== lesson.id).map(l => ({ l, s: titleHit(l) })).sort((a, b) => b.s - a.s)[0];
  if (best && best.s > 0 && titleHit(lesson) === 0 && best.s >= here) return { other: best.l };
  return here > 0 ? { here: true } : { off: true };
}

/**
 * @param {object} [opts] { unlocked: the learner may see the solution (practice passed or three tries) }
 * @returns {Promise<{ answer: string, kind: string, language?: string, rate?: number, source: 'lesson'|'tutor' }>}
 */
export async function askLesson(lesson, question, learning, { unlocked = false } = {}) {
  const r = await answerLesson(lesson, question, learning, { unlocked });
  // Never the exercise's own solution before it unlocks, whoever wrote the answer.
  if (!unlocked && leaksSolution(lesson, r.answer)) {
    const { main } = languagePair(learning);
    const f = SAY[main] || SAY.en;
    return { ...r, kind: 'held', answer: fill(f.held, { hint: pick(lesson.task?.hints?.[0], main) || '' }), held: true };
  }
  return r;
}

async function answerLesson(lesson, question, learning, { unlocked }) {
  const { main } = languagePair(learning);
  const f = SAY[main] || SAY.en;
  const here = pick(lesson.title, main);
  const kind = askIntent(question);
  const WHEN = { en: ' (it opens after three tries)', te: ' (మూడు ప్రయత్నాల తర్వాత అది తెరుచుకుంటుంది)', hi: ' (यह तीन कोशिशों के बाद खुलता है)' };
  if (kind === 'solution') {
    if (unlocked) return { kind, answer: f.solutionOpen, source: 'lesson' };
    return { kind, answer: fill(f.solution, { when: WHEN[main] || WHEN.en, hint: pick(lesson.task?.hints?.[0], main) || '' }), held: true, source: 'lesson' };
  }
  // QBX-047: code in the question is read for its actual bug, whatever the wording.
  if (kind === 'debug' || looksLikeCode(question)) {
    const found = diagnose(question, courseById(lesson.course_id)?.language || 'python');
    if (found.length) return { kind: 'debug', answer: fill(f.found, { list: found.slice(0, 2).map(x => x[main] || x.en).join(' ') }), findings: found.map(x => x.id), source: 'lesson' };
  }
  if (kind === 'hint') return { kind, answer: fill(f.hint, { hint: pick(lesson.task?.hints?.[0], main) || (lesson.simpler?.[main] || []).join(' ') }), source: 'lesson' };
  if (kind === 'debug' && (currentTutor() === 'scripted' || !looksLikeCode(question))) {
    const list = (lesson.mistakes || []).map(m => `${m.wrong} → ${pick(m.fix, main)}`).join(' · ');
    return { kind, answer: fill(f.debug, { list: list ? `${list}.` : '' }), source: 'lesson' };
  }
  if (kind === 'simpler') return { kind, answer: (lesson.simpler?.[main] || []).join(' '), source: 'lesson' };
  if (kind === 'example') return { kind, answer: (lesson.anotherExample?.[main] || []).join(' '), source: 'lesson' };
  if (kind === 'slower') return { kind, answer: (lesson.explain?.[main] || []).join(' '), rate: 0.8, source: 'lesson' };
  if (kind && kind.startsWith('lang_')) {
    const code = kind.slice(5);
    // "for loop అంటే ఏమిటి? తెలుగులో చెప్పండి": the topic comes first, in the language asked for.
    const t = topicOf(lesson, question, code);
    if (t.other) {
      const g = SAY[code] || SAY.en;
      return { kind: 'other_lesson', language: { te: 'telugu', hi: 'hindi', en: 'english' }[code], answer: fill(g.other, { m: t.other.module_n, n: t.other.n, title: pick(t.other.title, code), here: pick(lesson.title, code) }), lesson_id: t.other.id, source: 'lesson' };
    }
    return { kind: 'language', language: { te: 'telugu', hi: 'hindi', en: 'english' }[code], answer: (lesson.explain?.[code] || []).join(' '), source: 'lesson' };
  }
  const language = { te: 'telugu', hi: 'hindi', en: 'english' }[main];
  if (currentTutor() !== 'scripted' && LIVE_LANGS.has(language) && hasGeminiKey()) {
    try {
      const plan = `${lesson.title.en}. Lesson plan: ${(lesson.explain?.en || []).join(' ')} Code: ${lesson.code?.source || ''}`;
      // QBX-038: answer the question asked; hints step by step; debug the
      // learner's code by pointing at the failing case; never the exercise's
      // full solution before it unlocks; off-topic questions are politely
      // brought back to this lesson.
      const rules = `Rules: answer the question that was asked, about this lesson only. If the learner asks for help with the exercise ("${lesson.task?.prompt?.en || ''}"), give one hint at a time and${unlocked ? '' : ' never write its full solution or the exact code that solves it;'} for a bug, say which input fails and why, without rewriting their program. If the question is not about this lesson, say kindly what this lesson covers and invite a question about it.`;
      const r = await answerDoubt({ questionText: `${question}\n\n(${rules} ${plan})`, nodeLabel: lesson.title.en, clusterLabel: lesson.module_id, language });
      if (r?.answer) return { kind: 'question', answer: r.answer, source: 'tutor' };
    } catch { /* the lesson's own lines below */ }
  }
  const topic = topicOf(lesson, question, main);
  if (topic.other) return { kind: 'other_lesson', answer: fill(f.other, { m: topic.other.module_n, n: topic.other.n, title: pick(topic.other.title, main), here }), lesson_id: topic.other.id, source: 'lesson' };
  if (topic.off) return { kind: 'off_topic', answer: fill(f.off, { here }), source: 'lesson' };
  return { kind: 'question', answer: closestLines(lesson, question, main).join(' '), source: 'lesson' };
}
