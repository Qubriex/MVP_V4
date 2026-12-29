// Fault 13 (Sasi's fix list, 26 Dec 2026): the Telugu voice behind one
// interface, with Sarvam and ElevenLabs ready for a listening test. The live
// voice does not change. Network calls here are fakes; the keys are test values.
import { describe, it, expect, afterEach } from 'vitest';
import { PROVIDERS, liveProvider } from '../../core/voice/providers.js';
import { sentences } from '../../scripts/voice-samples.js';

const fakeFetch = (reply) => {
  const calls = [];
  const fn = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return reply; };
  fn.calls = calls;
  return fn;
};
const ok = (json, bytes) => ({ ok: true, status: 200, json: async () => json, arrayBuffer: async () => bytes, text: async () => '' });

describe('Fault 13 — voice providers', () => {
  afterEach(() => { delete process.env.QBX_VOICE_PROVIDER; });

  it('the live voice stays the current one unless QBX_VOICE_PROVIDER names another', () => {
    expect(liveProvider({})).toBe('gemini');
    expect(liveProvider({ QBX_VOICE_PROVIDER: 'nonsense' })).toBe('gemini');
    expect(liveProvider({ QBX_VOICE_PROVIDER: 'Sarvam' })).toBe('sarvam');
  });

  it('every provider has the same interface and names missing settings without values', () => {
    for (const p of Object.values(PROVIDERS)) { expect(typeof p.speak).toBe('function'); expect(typeof p.check).toBe('function'); }
    expect(PROVIDERS.sarvam.check({})).toEqual({ ok: false, missing: ['SARVAM_API_KEY'] });
    expect(PROVIDERS.elevenlabs.check({ ELEVENLABS_API_KEY: 'x' })).toEqual({ ok: false, missing: ['ELEVENLABS_VOICE_ID'] });
  });

  it('Sarvam: Telugu request with the key in its header, WAV back', async () => {
    const f = fakeFetch(ok({ audios: [Buffer.from('RIFFxxxxWAVE').toString('base64')] }));
    const env = { SARVAM_API_KEY: 'test-key-sarvam-123456', SARVAM_TTS_MODEL: 'bulbul:test', SARVAM_TTS_SPEAKER: 'test-speaker' };
    const out = await PROVIDERS.sarvam.speak({ text: 'range అంటే 1 నుంచి 5', language: 'telugu' }, { env, fetchImpl: f });
    expect(f.calls[0].url).toBe('https://api.sarvam.ai/text-to-speech');
    expect(f.calls[0].init.headers['api-subscription-key']).toBe(env.SARVAM_API_KEY);
    expect(f.calls[0].body).toEqual({ text: 'range అంటే 1 నుంచి 5', target_language_code: 'te-IN', model: 'bulbul:test', speaker: 'test-speaker' });
    expect(out).toMatchObject({ mimeType: 'audio/wav', engine: 'sarvam', modelVersion: 'sarvam:bulbul:test:test-speaker' });
  });

  it('ElevenLabs: voice in the path, key in its header, MP3 back', async () => {
    const f = fakeFetch(ok(null, new Uint8Array([73, 68, 51]).buffer));
    const env = { ELEVENLABS_API_KEY: 'test-key-eleven-123456', ELEVENLABS_VOICE_ID: 'voice123', ELEVENLABS_TTS_MODEL: 'eleven_test' };
    const out = await PROVIDERS.elevenlabs.speak({ text: 'for loop', language: 'telugu' }, { env, fetchImpl: f });
    expect(f.calls[0].url).toBe('https://api.elevenlabs.io/v1/text-to-speech/voice123?output_format=mp3_44100_128');
    expect(f.calls[0].init.headers['xi-api-key']).toBe(env.ELEVENLABS_API_KEY);
    expect(f.calls[0].body).toEqual({ text: 'for loop', model_id: 'eleven_test', language_code: 'te' });
    expect(out).toMatchObject({ mimeType: 'audio/mpeg', engine: 'elevenlabs' });
  });

  it('an error from a provider never carries a key', async () => {
    const f = fakeFetch({ ok: false, status: 401, text: async () => 'subscription test-key-sarvam-123456 rejected' });
    await expect(PROVIDERS.sarvam.speak({ text: 'x' }, { env: { SARVAM_API_KEY: 'test-key-sarvam-123456' }, fetchImpl: f })).rejects.toThrow(/401/);
    try { await PROVIDERS.sarvam.speak({ text: 'x' }, { env: { SARVAM_API_KEY: 'test-key-sarvam-123456' }, fetchImpl: f }); } catch (e) { expect(e.message).not.toContain('test-key-sarvam-123456'); }
  });

  it('the samples are five real For loops sentences with range, for loop and print', () => {
    const s = sentences();
    expect(s).toHaveLength(5);
    const all = s.join(' ');
    for (const w of ['range', 'print', 'for loop', 'For loop']) expect(all.includes(w) || all.toLowerCase().includes(w.toLowerCase())).toBe(true);
  });
});

// Found while preparing the voice test: code lost its meaning when spoken.
import { speakable } from '../../core/voice/speechText.js';
describe('Code read aloud keeps its meaning', () => {
  it('brackets attached to a name are read, a "*" between values is "times"', () => {
    expect(speakable('range(5) అంటే 0, 1, 2, 3, 4; range(1, 6) అంటే 1 నుంచి 5.')).toBe('range 5 అంటే 0, 1, 2, 3, 4; range 1, 6 అంటే 1 నుంచి 5.');
    expect(speakable('for i in range(1, 11): print(5 * i)')).toBe('for i in range 1, 11 : print 5 times i');
    expect(speakable('n*i gives the table')).toBe('n times i gives the table');
  });
  it('an English gloss in brackets inside Telugu or Hindi is still left out, and markdown is not read', () => {
    expect(speakable('total సున్నా (zero) నుంచి మొదలవుతుంది.')).toBe('total సున్నా నుంచి మొదలవుతుంది.');
    expect(speakable('This is **bold** and *italic* text.')).toBe('This is bold and italic text.');
  });
});
