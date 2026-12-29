// core/voice/providers.js — Professor Qubirex's voice behind one interface
// (Fault 13, Sasi's fix list, 26 Dec 2026: "the Telugu voice does not sound native").
//
// Every provider has the same shape:
//   speak({ text, language }) → { audio: Buffer, mimeType, modelVersion, engine }
//   check(env)                → { ok, missing: [env names] }   (names only, never values)
//
//   gemini      the current voice (Gemini speech / Cloud TTS, adapters/gemini.js). DEFAULT.
//   sarvam      Sarvam AI "Bulbul" (Indian languages)
//   elevenlabs  ElevenLabs
//
// QBX_VOICE_PROVIDER picks the provider for the live app. It stays "gemini"
// until the founder chooses, after a listening test with Telugu speakers;
// nothing here switches the live voice. scripts/voice-samples.js makes the
// comparison clips.
//
// Not confirmed against the providers' docs (docs.sarvam.ai and elevenlabs.io
// were not reachable from the build machine): the default model IDs below.
// Set SARVAM_TTS_MODEL / ELEVENLABS_TTS_MODEL to the exact IDs from each
// provider's dashboard; the sample script lists ElevenLabs' models to check.
// Keys are read from the environment only and are never logged.
import * as gemini from '../ai/adapters/gemini.js';

const LOCALE = { telugu: 'te-IN', hindi: 'hi-IN', english: 'en-IN', telugu_en: 'te-IN', hindi_en: 'hi-IN' };
const ISO = { telugu: 'te', hindi: 'hi', english: 'en', telugu_en: 'te', hindi_en: 'hi' };
const TIMEOUT_MS = 30000;

const fail = (provider, status, body) => Object.assign(new Error(`${provider} speech failed (${status}): ${String(body || '').replace(/(key|token)["':= ]+[\w-]{8,}/gi, '$1 [hidden]').slice(0, 200)}`), { status, provider });
async function post(url, { headers, body, secret }, provider, fetchImpl = fetch) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ac.signal });
    if (!res.ok) {
      let text = await res.text().catch(() => '');
      if (secret) text = text.split(secret).join('[hidden]'); // the exact key, wherever the provider echoes it
      throw fail(provider, res.status, text);
    }
    return res;
  } finally { clearTimeout(t); }
}

export const PROVIDERS = {
  gemini: {
    name: 'gemini',
    check: (env = process.env) => ({ ok: !!(env.GEMINI_API_KEY || env.GEMINI_API_KEY_2 || env.GEMINI_API_KEY_3), missing: env.GEMINI_API_KEY ? [] : ['GEMINI_API_KEY'] }),
    speak: ({ text, language, voice, model, prefer }) => gemini.speak({ text, language, voice: voice || process.env.GEMINI_TTS_VOICE || 'Kore', model: model || process.env.GEMINI_TTS_MODEL || 'auto', prefer })
  },

  // Sarvam AI text to speech: POST https://api.sarvam.ai/text-to-speech,
  // header api-subscription-key; the reply carries base64 WAV in "audios".
  sarvam: {
    name: 'sarvam',
    check: (env = process.env) => ({ ok: !!env.SARVAM_API_KEY, missing: env.SARVAM_API_KEY ? [] : ['SARVAM_API_KEY'] }),
    async speak({ text, language = 'telugu' }, { env = process.env, fetchImpl } = {}) {
      const model = env.SARVAM_TTS_MODEL || 'bulbul:v4-flash'; // not confirmed: set the exact ID
      const body = { text, target_language_code: LOCALE[language] || 'te-IN', model };
      if (env.SARVAM_TTS_SPEAKER) body.speaker = env.SARVAM_TTS_SPEAKER;
      const res = await post('https://api.sarvam.ai/text-to-speech', { headers: { 'api-subscription-key': env.SARVAM_API_KEY }, body, secret: env.SARVAM_API_KEY }, 'sarvam', fetchImpl);
      const json = await res.json();
      const b64 = Array.isArray(json.audios) ? json.audios[0] : json.audio;
      if (!b64) throw fail('sarvam', 502, 'no audio in the reply');
      return { audio: Buffer.from(b64, 'base64'), mimeType: 'audio/wav', modelVersion: `sarvam:${model}${body.speaker ? `:${body.speaker}` : ''}`, engine: 'sarvam' };
    }
  },

  // ElevenLabs text to speech: POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id},
  // header xi-api-key; the reply is the MP3 itself.
  elevenlabs: {
    name: 'elevenlabs',
    check: (env = process.env) => {
      const missing = ['ELEVENLABS_API_KEY', 'ELEVENLABS_VOICE_ID'].filter(k => !env[k]);
      return { ok: !missing.length, missing };
    },
    async speak({ text, language = 'telugu' }, { env = process.env, fetchImpl } = {}) {
      const model = env.ELEVENLABS_TTS_MODEL || 'eleven_v4'; // not confirmed: set the exact ID
      const voice = env.ELEVENLABS_VOICE_ID;
      const res = await post(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
        { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, Accept: 'audio/mpeg' }, body: { text, model_id: model, language_code: ISO[language] || 'te' }, secret: env.ELEVENLABS_API_KEY }, 'elevenlabs', fetchImpl);
      return { audio: Buffer.from(await res.arrayBuffer()), mimeType: 'audio/mpeg', modelVersion: `elevenlabs:${model}`, engine: 'elevenlabs' };
    }
  }
};

/** The provider the live app uses: QBX_VOICE_PROVIDER, "gemini" unless set to another known provider. */
export function liveProvider(env = process.env) {
  const p = String(env.QBX_VOICE_PROVIDER || 'gemini').toLowerCase();
  return PROVIDERS[p] ? p : 'gemini';
}
