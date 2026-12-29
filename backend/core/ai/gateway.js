// core/ai/gateway.js
// Every model call goes through generate() (spec §8.11). Callers name a task;
// the routing table picks adapter and model. Model SDKs are imported only by
// core/ai/adapters/*.
//
//   generate({ task, system, input, schema?, audio?, temperature?, maxTokens?,
//              thinking?, promptId?, promptVersion?, institutionId? })
//     → { text, json?, modelId, modelVersion, adapter, truncated }
//   thinking: false → no hidden reasoning before the answer (faster; the whole
//   token budget goes to the reply). A reply cut off at maxTokens is logged as
//   'truncated' and, with a schema, counts as a schema failure.
//
// - timeout (ai.timeoutMs, 20 s) or a 5xx → one retry, then the route's fallback
// - schema ({ required: [...] }) → parse + check, one repair retry, then a
//   typed GatewayError('schema_failed')
// - every call is logged to model_calls {task, model, prompt, tokens, ms, institution}
//
// Phase 0 (foundation) scope: routing, fallback, schema repair and logging.
// The prompt registry, cost meter, lesson cache and canary arrive with the
// Quality step. Eval routes will pin exact model versions there.
import crypto from 'crypto';
import * as dal from '../db/dal.js';
import { ulid } from '../db/ulid.js';
import params from '../../config/params.js';
import { logger } from '../logger.js';
import * as gemini from './adapters/gemini.js';
import * as mock from './adapters/mock.js';
import * as scripted from './adapters/scripted.js';
import { currentSandbox, currentTutor, currentLearningMode } from '../requestContext.js';
import { styleLine } from '../language/style.js';
import { chargeDemoAi, DEMO_LIMIT_MESSAGE } from '../demo/budget.js';
import { hasGeminiKey } from './keyPool.js';
import { PROVIDERS, liveProvider } from '../voice/providers.js';

const ADAPTERS = { gemini, mock, scripted };
const DEFAULT_MODEL = { gemini: process.env.GEMINI_MODEL || 'gemini-3.6-flash', mock: 'mock', scripted: 'scripted' };

export class GatewayError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'GatewayError';
    this.code = code; // timeout | upstream | schema_failed | unknown_task
    this.cause = cause;
  }
}

// Tests always use the deterministic mock. Elsewhere the default is gemini:
// without a key its calls fail (503) and the frontend shows sample content.
// AI_ADAPTER=scripted runs the scripted tutor (core/ai/adapters/scripted.js).
// The mock's placeholder text must never reach a learner, so outside tests
// AI_ADAPTER=mock runs the scripted tutor instead.
function defaultAdapter() {
  const a = process.env.AI_ADAPTER || (process.env.NODE_ENV === 'test' ? 'mock' : 'gemini');
  return a === 'mock' && process.env.NODE_ENV !== 'test' ? 'scripted' : a;
}

// The lesson and check tasks the scripted tutor covers. A request whose
// context says tutor 'scripted' (a test learner, the demo) runs these on it
// whatever the deployment's adapter.
const TUTOR_TASKS = new Set(['TEACH.diagnosis', 'TEACH.instruction', 'TEACH.doubt', 'EVIDENCE.conceptItem', 'EVAL.mastery']);
export const isTutorTask = (task) => TUTOR_TASKS.has(task);

/** Task → { adapter, model, fallback? }. One adapter for every task until routes are split by cost (§8.11). */
export function route(task) {
  let adapter = defaultAdapter();
  if (currentTutor() === 'scripted' && TUTOR_TASKS.has(task) && adapter !== 'mock') adapter = 'scripted';
  if (!ADAPTERS[adapter]) throw new GatewayError('unknown_task', `Unknown AI adapter "${adapter}"`);
  return { adapter, model: DEFAULT_MODEL[adapter], fallback: null, task };
}

/** The tutor this deployment runs by default: 'scripted' or 'live'. */
export const deploymentTutor = () => (defaultAdapter() === 'scripted' ? 'scripted' : 'live');

const withTimeout = (p, ms) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new GatewayError('timeout', `Model call timed out after ${ms} ms`)), ms);
  p.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
});

const retryable = (err) => err instanceof GatewayError ? err.code === 'timeout' : !err.status || err.status >= 500;

export function parseJson(text) {
  if (!text) return undefined;
  const stripped = String(text).trim().replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/```\s*$/, '');
  try { return JSON.parse(stripped); } catch { return undefined; }
}

const satisfies = (obj, schema) => obj && typeof obj === 'object' && (schema.required || []).every(k => k in obj);

async function logCall(entry) {
  try {
    await dal.run(`INSERT INTO model_calls (id, task, adapter, model_id, model_version, prompt_id, prompt_version, tokens_in, tokens_out, ms, cost, institution_id, status, error, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ulid(), entry.task, entry.adapter, entry.model, entry.modelVersion ?? null, entry.promptId ?? null, entry.promptVersion ?? null,
    entry.tokensIn ?? null, entry.tokensOut ?? null, entry.ms, null, entry.institutionId ?? null, entry.status, entry.error ?? null, dal.nowIso());
  } catch (err) {
    logger.warn('ai.log_failed', { error: err.message });
  }
}

async function callOnce(r, req) {
  const adapter = ADAPTERS[r.adapter];
  // A caller that must answer quickly (the Check marker) can ask for a shorter limit.
  return withTimeout(adapter.generate({ ...req, model: r.model, json: !!req.schema }), Math.min(req.timeoutMs || Infinity, params.get('ai.timeoutMs')));
}

async function callWithRetry(r, req) {
  const retries = params.get('ai.retries');
  let lastErr;
  for (let i = 0; i <= retries; i += 1) {
    try { return { result: await callOnce(r, req), route: r }; } catch (err) {
      lastErr = err;
      if (!retryable(err)) break;
    }
  }
  if (r.fallback) {
    try { return { result: await callOnce(r.fallback, req), route: r.fallback, fellBack: true }; } catch (err) { lastErr = err; }
  }
  throw lastErr instanceof GatewayError ? lastErr : new GatewayError('upstream', 'The model call failed', lastErr);
}

/** True when a model call failed only because no model key is configured. */
// A demo sandbox past its AI budget (core/demo/budget.js) is answered the same
// way, so every page falls back to its sample content.
const isDemoLimit = (err) => err?.code === 'demo_limit' || err?.cause?.code === 'demo_limit';
export const aiNotConfigured = (err) => isDemoLimit(err) || /GEMINI_API_KEY is not set/.test(err?.cause?.message || err?.message || '');
export const AI_NOT_CONFIGURED = 'The AI tutor is not set up on this deployment yet (GEMINI_API_KEY). Everything else works.';
/** The visitor-facing reason an AI feature is unavailable. */
export const aiUnavailableMessage = (err) => (isDemoLimit(err) ? DEMO_LIMIT_MESSAGE : AI_NOT_CONFIGURED);

// ─── Spend cap ───────────────────────────────────────────────────────────────
// Paid model calls (anything but the scripted tutor and the test mock) stop
// for the rest of the day / month once QBX_AI_DAILY_CALL_CAP or
// QBX_AI_MONTHLY_CALL_CAP is reached; features then show their normal
// "not available" message. Counts come from model_calls, refreshed each minute.
const FREE_ADAPTERS = new Set(['scripted', 'mock']);
let spendCache = { at: 0, day: 0, month: 0 };
export async function spendCapReached(env = process.env) {
  const dayCap = Number(env.QBX_AI_DAILY_CALL_CAP) || 0;
  const monthCap = Number(env.QBX_AI_MONTHLY_CALL_CAP) || 0;
  if (!dayCap && !monthCap) return false;
  if (Date.now() - spendCache.at > 60000) {
    const now = new Date();
    const day = `${now.toISOString().slice(0, 10)}T00:00:00.000Z`;
    const month = `${now.toISOString().slice(0, 7)}-01T00:00:00.000Z`;
    const n = await dal.one(`SELECT COUNT(*) FILTER (WHERE created_at >= ?) AS day, COUNT(*) AS month FROM model_calls
      WHERE created_at >= ? AND adapter NOT IN ('scripted', 'mock') AND task NOT LIKE 'CLIENT.%'`, day, month);
    spendCache = { at: Date.now(), day: Number(n?.day) || 0, month: Number(n?.month) || 0 };
  }
  return Boolean((dayCap && spendCache.day >= dayCap) || (monthCap && spendCache.month >= monthCap));
}
export const resetSpendCache = () => { spendCache = { at: 0, day: 0, month: 0 }; };

export async function generate(req) {
  if (!req?.task) throw new GatewayError('unknown_task', 'generate() needs a task');
  req = withStyle(req);
  const r = route(req.task);
  if (!FREE_ADAPTERS.has(r.adapter) && await spendCapReached()) {
    logger.warn('ai.spend_cap_reached', { task: req.task, alert: true });
    throw new GatewayError('spend_cap', 'The AI budget for this period is used up.');
  }
  const sandbox = currentSandbox();
  // The scripted tutor costs nothing, so it never counts against the demo budget.
  if (sandbox && r.adapter !== 'scripted') await chargeDemoAi(sandbox, { calls: 1 }); // throws code 'demo_limit' past the demo budget
  const started = Date.now();
  const base = { task: req.task, adapter: r.adapter, model: r.model, promptId: req.promptId, promptVersion: req.promptVersion, institutionId: req.institutionId };
  try {
    let { result, route: used, fellBack } = await callWithRetry(r, req);
    let json;
    if (req.schema) {
      json = parseJson(result.text);
      for (let repair = 0; !satisfies(json, req.schema) && repair < params.get('ai.schemaRepairs'); repair += 1) {
        ({ result, route: used } = await callWithRetry(r, {
          ...req,
          input: `${req.input}\n\nYour previous answer was not valid JSON with the keys ${JSON.stringify(req.schema.required || [])}. Answer again with only that JSON.`
        }));
        json = parseJson(result.text);
      }
      if (!satisfies(json, req.schema) || result.truncated) {
        await logCall({ ...base, ms: Date.now() - started, status: 'schema_failed', modelVersion: result.modelVersion, tokensIn: result.tokensIn, tokensOut: result.tokensOut });
        throw new GatewayError('schema_failed', `Model output for ${req.task} did not match its schema`);
      }
    }
    await logCall({ ...base, adapter: used.adapter, model: used.model, ms: Date.now() - started, status: result.truncated ? 'truncated' : fellBack ? 'fallback' : 'ok', modelVersion: result.modelVersion, tokensIn: result.tokensIn, tokensOut: result.tokensOut });
    return { text: result.text, json, modelId: used.model, modelVersion: result.modelVersion, adapter: used.adapter, truncated: !!result.truncated };
  } catch (err) {
    if (!(err instanceof GatewayError && err.code === 'schema_failed')) {
      await logCall({ ...base, ms: Date.now() - started, status: 'error', error: String(err.message).slice(0, 300) });
    }
    throw err;
  }
}

// A learner's prompt that writes Telugu or Hindi gets one line saying which
// of the two styles they chose (full language, or the spoken English mix).
export function withStyle(req, mode = currentLearningMode()) {
  const main = String(mode || '').replace(/_en$/, '');
  const line = styleLine(mode);
  const name = main === 'telugu' ? /Telugu/ : main === 'hindi' ? /Hindi/ : null;
  if (!line || !name || !name.test(`${req.system || ''} ${req.input || ''}`)) return req;
  return { ...req, system: `${req.system || ''}\n${line}`.trim() };
}

// ─── Speech ───────────────────────────────────────────────────────────────────
// Professor Qubirex's voice (docs/AI-VOICE-SPEC.md): one female prebuilt
// voice, Kore, for every learner, page and reply. GEMINI_TTS_MODEL and
// GEMINI_TTS_VOICE override the defaults.
export const TTS_VOICE = 'Kore';
// The speech model is chosen per key from the models it offers (adapters/gemini.js);
// GEMINI_TTS_MODEL is only an override.
const TTS_MODEL = () => process.env.GEMINI_TTS_MODEL || 'auto';
const ttsCache = new Map(); // per instance; replays and repeated lines cost nothing
export const _clearSpeechMemory = () => ttsCache.clear(); // tests: read from the database
const TTS_CACHE_MAX = 64;
// Lines up to this length (greetings, lesson explanations, scripted tutor
// lines) are also kept in the database, so every instance starts them at once.
// Pre-recorded lesson audio (npm run voice:prerender) is kept whatever its
// length and is never evicted (hits start at PINNED).
const STORED_SPEECH_MAX_CHARS = 600;
const STORED_SPEECH_MAX_ROWS = 5000;
export const PINNED = 1000000;
// Cloud Text-to-Speech takes at most 5,000 bytes per request; Telugu and
// Hindi use about 3 bytes a character. Longer text is spoken in parts.
export const SPEECH_PART_BYTES = 4500;
const speechKey = (key) => crypto.createHash('sha256').update(key).digest('hex');

async function storedSpeech(key) {
  try {
    const row = await dal.one('SELECT mime, audio_b64, engine FROM tts_cache WHERE key = ?', speechKey(key));
    if (!row) return null;
    dal.run('UPDATE tts_cache SET hits = hits + 1 WHERE key = ?', speechKey(key)).catch(() => {});
    let audio = Buffer.from(row.audio_b64, 'base64');
    // Clips stored before 2 Nov could hold a WAV inside a WAV (a click at the start).
    if (row.mime === 'audio/wav' && audio.indexOf('RIFF', 4) === 44) audio = audio.subarray(44);
    return { audio, mimeType: row.mime, engine: row.engine };
  } catch { return null; }
}

async function storeSpeech(key, entry, text, { pinned = false } = {}) {
  if ((!pinned && String(text).length > STORED_SPEECH_MAX_CHARS) || entry.engine === 'mock') return;
  try {
    await dal.run('INSERT INTO tts_cache (key, mime, audio_b64, engine, bytes, created_at, hits) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (key) DO NOTHING',
      speechKey(key), entry.mimeType, entry.audio.toString('base64'), entry.engine, entry.audio.length, dal.nowIso(), pinned ? PINNED : 0);
    const n = await dal.one('SELECT COUNT(*) AS n FROM tts_cache WHERE hits < ?', PINNED);
    if (Number(n.n) > STORED_SPEECH_MAX_ROWS) {
      await dal.run('DELETE FROM tts_cache WHERE key IN (SELECT key FROM tts_cache WHERE hits < ? ORDER BY hits, created_at LIMIT ?)', PINNED, Number(n.n) - STORED_SPEECH_MAX_ROWS);
    }
  } catch (err) { logger.warn('tts.cache_store_failed', { error: err.message }); }
}

// Speech always uses the real voice when a key is set, even for learners on
// the scripted tutor: the tutor's words are fixed, her voice is not.
function speechRoute() {
  const r = route('TEACH.speak');
  if (r.adapter === 'scripted' && hasGeminiKey()) return { ...r, adapter: 'gemini', model: DEFAULT_MODEL.gemini };
  return r;
}

/**
 * Which voice learners hear, for /api/health: 'server' (her natural voice
 * works), 'browser-fallback' (the server voice fails; learners who chose
 * their phone's voice hear it, the others read text) or 'off' (no voice set
 * up). Engine detail and what is missing, by name only. Cached ten minutes.
 */
let voiceStatusCache = { at: 0, value: null };
export async function voiceStatus({ fresh = false } = {}) {
  if (!fresh && voiceStatusCache.value && Date.now() - voiceStatusCache.at < 600000) return voiceStatusCache.value;
  const r = speechRoute();
  let value;
  if (r.adapter === 'mock') value = { voice: 'off', reason: 'test adapter', missing: [] };
  else if (!hasGeminiKey()) value = { voice: 'off', missing: ['GEMINI_API_KEY'], engines: [] };
  else {
    // Every voice key × engine (slots by fingerprint, never keys), with
    // Google's reason and what to do. The first working engine, in the order
    // speech uses them, is the voice learners hear.
    const d = await gemini.voiceDiagnosis({ voice: process.env.GEMINI_TTS_VOICE || TTS_VOICE, fresh });
    const first = d.slots.flatMap(s => s.engines.filter(e => e.ok).map(e => ({ ...e, slot: s.slot })))[0] || null;
    const todo = [...new Set(d.slots.flatMap(s => s.engines.filter(e => !e.ok && e.todo && e.reason !== 'NOT_FOUND').map(e => e.todo)))];
    value = { voice: first ? 'server' : 'browser-fallback', engine: first?.voice || null, slot: first?.slot || null, slots: d.slots, missing: first ? [] : todo, todo };
  }
  voiceStatusCache = { at: Date.now(), value };
  return value;
}

/**
 * @param {{ text: string, language?: string, institutionId?: string|null }} req
 * @returns {Promise<{ audio: Buffer, mimeType: string, engine: string, cached: boolean }>}
 */
export async function synthesize({ text, language = 'telugu', institutionId = null, fresh = false }) {
  const parts = splitSpeechBytes(String(text), SPEECH_PART_BYTES);
  if (parts.length <= 1) return synthesizeOne({ text, language, institutionId, fresh });
  // Every part on the engine the first part used, then one clip.
  const outs = [];
  for (const part of parts) outs.push(await synthesizeOne({ text: part, language, institutionId, fresh, prefer: outs[0]?.engineName }));
  return { ...joinAudio(outs), engine: outs[0].engine, cached: outs.every(o => o.cached) };
}

/** Sentence-boundary parts of at most maxBytes (UTF-8); a sentence that is too long is cut at a space. */
export function splitSpeechBytes(text, maxBytes = SPEECH_PART_BYTES) {
  const bytes = (x) => Buffer.byteLength(x, 'utf8');
  if (bytes(text) <= maxBytes) return [text];
  const sentences = text.match(/[^.!?।\n]+[.!?।]*\s*/g) || [text];
  const out = [];
  let cur = '';
  const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
  for (const s of sentences) {
    if (bytes(s) > maxBytes) {
      push();
      let piece = '';
      for (const w of s.split(/(\s+)/)) {
        if (bytes(piece + w) > maxBytes) { out.push(piece.trim()); piece = ''; }
        piece += w;
      }
      cur = piece;
      continue;
    }
    if (bytes(cur + s) > maxBytes) push();
    cur += s;
  }
  push();
  return out;
}

/** Parts of one text joined into one clip (MP3s end to end; WAVs as one PCM stream). */
export function joinAudio(outs) {
  const mime = outs[0].mimeType;
  if (outs.some(o => o.mimeType !== mime)) throw new GatewayError('upstream', 'Speech parts came back in different formats');
  if (mime !== 'audio/wav') return { audio: Buffer.concat(outs.map(o => o.audio)), mimeType: mime };
  const parts = outs.map(o => gemini.pcmOf(o.audio));
  return { audio: gemini.wavFromPcm(Buffer.concat(parts.map(p => p.pcm)), parts[0].rate), mimeType: mime };
}

async function synthesizeOne({ text, language = 'telugu', institutionId = null, prefer = null, pinned = false, fresh = false }) {
  const r = speechRoute();
  const voice = process.env.GEMINI_TTS_VOICE || TTS_VOICE;
  // Fault 13: another voice provider only if QBX_VOICE_PROVIDER names one (default: the current Gemini voice, unchanged).
  const provider = r.adapter === 'mock' ? 'gemini' : liveProvider();
  const key = provider === 'gemini' ? `${r.adapter}|${voice}|${language}|${text}` : `${provider}|${language}|${text}`;
  const hit = fresh ? null : (ttsCache.get(key) || await storedSpeech(key));
  if (hit) { ttsCache.set(key, hit); return { ...hit, cached: true, engineName: hit.engineName || engineNameOf(hit.engine) }; }
  // Cached audio above is free; a new clip counts against the spend cap.
  if (!FREE_ADAPTERS.has(r.adapter) && await spendCapReached()) throw new GatewayError('spend_cap', 'The AI budget for this period is used up.');
  // About 14 spoken characters a second, for the demo's voice budget.
  const sandbox = currentSandbox();
  if (sandbox) await chargeDemoAi(sandbox, { voiceSeconds: Math.max(1, Math.ceil(String(text).length / 14)) });
  const started = Date.now();
  const model = r.adapter === 'mock' ? 'mock' : TTS_MODEL();
  try {
    const speaker = provider === 'gemini' ? ADAPTERS[r.adapter].speak({ model, text, voice, language, prefer }) : PROVIDERS[provider].speak({ text, language });
    const out = await withTimeout(speaker, Math.max(params.get('ai.timeoutMs'), 50000));
    await logCall({ task: 'TEACH.speak', adapter: r.adapter, model, modelVersion: out.modelVersion, ms: Date.now() - started, status: 'ok', institutionId, tokensIn: text.length });
    const entry = { audio: out.audio, mimeType: out.mimeType, engine: out.modelVersion, slot: out.slot || null };
    if (!fresh) {
      ttsCache.set(key, entry);
      if (ttsCache.size > TTS_CACHE_MAX) ttsCache.delete(ttsCache.keys().next().value);
      await storeSpeech(key, entry, text, { pinned });
    }
    return { ...entry, cached: false, engineName: out.engine || engineNameOf(out.modelVersion) };
  } catch (err) {
    await logCall({ task: 'TEACH.speak', adapter: r.adapter, model, ms: Date.now() - started, status: 'error', institutionId, error: String(err.message).slice(0, 300) });
    throw err instanceof GatewayError ? err : new GatewayError('upstream', 'Speech synthesis failed', err);
  }
}

// cloud-tts:te-IN-Chirp3-HD-Kore → cloud-tts; a Gemini model name stays itself.
const engineNameOf = (modelVersion) => (String(modelVersion || '').startsWith('cloud-tts') ? 'cloud-tts' : modelVersion || null);

/**
 * Pre-record one fixed line (npm run voice:prerender, /dev → Record lesson
 * audio): stored for good under the same key a learner's request uses, so the
 * learner's page plays it without a live call. Already recorded → skipped.
 * @returns {Promise<{ recorded: boolean, chars: number, bytes: number, mimeType?: string }>}
 */
export async function prerecord({ text, language }) {
  const r = speechRoute();
  const voice = process.env.GEMINI_TTS_VOICE || TTS_VOICE;
  const key = `${r.adapter}|${voice}|${language}|${text}`;
  if (await storedSpeech(key)) return { recorded: false, chars: 0, bytes: 0 };
  const out = await synthesizeOne({ text, language, pinned: true });
  return { recorded: true, chars: String(text).length, bytes: out.audio.length, mimeType: out.mimeType };
}

// ─── Voice speed telemetry ─────────────────────────────────────────────────────
// Reported by the learner's page: how long until her voice started, and the
// whole turn (learner finished → voice started). Kept in model_calls so the
// admin Quality page reads speed next to the AI calls.
export async function recordVoiceMetric({ firstMs, turnMs = null, chars = null, institutionId = null }) {
  await logCall({ task: 'CLIENT.voice_first_audio', adapter: 'client', model: 'browser', ms: firstMs, status: 'ok', institutionId, tokensIn: chars });
  if (turnMs != null) await logCall({ task: 'CLIENT.voice_turn', adapter: 'client', model: 'browser', ms: turnMs, status: 'ok', institutionId });
}

/**
 * Streaming text (Fault 5): like generate() — same routing, spend cap, demo
 * budget and model_calls log — but onDelta(text) gets the answer as it is
 * written. Adapters without streaming (mock, scripted) answer in one piece.
 * → { text, modelId, adapter, firstMs, ms }
 */
export async function generateStream(req, onDelta, { firstTokenMs = 8000, totalMs = 20000 } = {}) {
  if (!req?.task) throw new GatewayError('unknown_task', 'generateStream() needs a task');
  req = withStyle(req);
  const r = route(req.task);
  if (!FREE_ADAPTERS.has(r.adapter) && await spendCapReached()) {
    logger.warn('ai.spend_cap_reached', { task: req.task, alert: true });
    throw new GatewayError('spend_cap', 'The AI budget for this period is used up.');
  }
  const sandbox = currentSandbox();
  if (sandbox && r.adapter !== 'scripted') await chargeDemoAi(sandbox, { calls: 1 });
  const adapter = ADAPTERS[r.adapter];
  const started = Date.now();
  let firstMs = null;
  const delta = (d) => { if (firstMs === null) firstMs = Date.now() - started; onDelta(d); };
  const base = { task: req.task, adapter: r.adapter, model: r.model, promptId: req.promptId, promptVersion: req.promptVersion, institutionId: req.institutionId };
  try {
    const out = adapter.stream
      ? await adapter.stream({ ...req, model: r.model }, delta, { firstTokenMs, totalMs })
      : await withTimeout(adapter.generate({ ...req, model: r.model }), totalMs).then((o) => { if (o.text) delta(o.text); return o; });
    const ms = Date.now() - started;
    await logCall({ ...base, ms, status: out.truncated ? 'truncated' : 'ok', modelVersion: out.modelVersion, tokensIn: out.tokensIn, tokensOut: out.tokensOut });
    return { text: out.text, modelId: r.model, adapter: r.adapter, firstMs, ms };
  } catch (err) {
    await logCall({ ...base, ms: Date.now() - started, status: 'error', error: String(err.message).slice(0, 300) });
    throw err instanceof GatewayError ? err : Object.assign(new GatewayError(err?.code === 'timeout' ? 'timeout' : 'upstream', 'The model call failed', err), { status: err?.status });
  }
}
