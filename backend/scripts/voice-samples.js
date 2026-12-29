#!/usr/bin/env node
// scripts/voice-samples.js — Fault 13 (Sasi's fix list, 26 Dec 2026): the same five
// sentences from the For loops lesson (py-m2-l2, Telugu + English, with range,
// for loop and print), spoken by each voice, for a listening test with Telugu
// speakers from Telangana and Andhra Pradesh. Does NOT change the live voice.
//
//   node scripts/voice-samples.js                       # the current voice only (Gemini)
//   node scripts/voice-samples.js --providers=gemini,sarvam,elevenlabs --yes-paid
//   node scripts/voice-samples.js --dry-run             # what would run; no calls
//
// Sarvam and ElevenLabs are paid: they run only with --yes-paid (the founder's
// yes) AND their keys already in the environment (SARVAM_API_KEY;
// ELEVENLABS_API_KEY + ELEVENLABS_VOICE_ID). A provider without its keys is
// skipped and says which names are missing. Keys are never printed.
// Optional: SARVAM_TTS_MODEL, SARVAM_TTS_SPEAKER, ELEVENLABS_TTS_MODEL
// (core/voice/providers.js; the default model IDs are not confirmed).
//
// Output: proof/voice-samples/<provider>/s1..s5.(wav|mp3), and a blind set
// proof/voice-samples/blind/voice-A/s1… with the names in blind/KEY.json
// (give listeners only the blind folder). manifest.json has, per clip, the
// time to the first audio byte, the total time and the size.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { PROVIDERS } from '../core/voice/providers.js';
import { lessonById } from '../core/courses/catalog.js';
import { speakable } from '../core/voice/speechText.js';
import { pronounce } from '../core/voice/pronounce.js';
// Every voice gets the text exactly as the app sends it to the live voice.
const spoken = (text) => pronounce(speakable(text), 'te-IN');

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, '..', '..', 'proof', 'voice-samples');
const arg = (k) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const flag = (k) => process.argv.includes(`--${k}`);
const wanted = (arg('providers') || 'gemini').split(',').map(s => s.trim()).filter(Boolean);
const PAID = new Set(['sarvam', 'elevenlabs']);

/** The five lesson sentences, read from the lesson itself (Telugu). */
export function sentences() {
  const L = lessonById('py-m2-l2');
  const te = (v) => (v && typeof v === 'object' ? v.te : v);
  const list = [
    te(L.oneLine),                    // for loop, range
    te(L.explain)[3],                 // range(5) … range(1, 6)
    te(L.mistakes[0].fix),            // range stops before the end: range(1, 6)
    te(L.anotherExample)[0],          // print, with code read aloud
    te(L.task.prompt)                 // for loop … print
  ];
  if (list.some(s => !s) || !list.join(' ').match(/range/) || !list.join(' ').match(/print/) || !/for loop/i.test(list.join(' '))) throw new Error('The lesson text changed: update the five sentences.');
  return list;
}

async function elevenLabsModels() {
  try {
    const res = await fetch('https://api.elevenlabs.io/v1/models', { headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY } });
    if (!res.ok) return null;
    return (await res.json()).map(m => ({ id: m.model_id, telugu: (m.languages || []).some(l => /^te/i.test(l.language_id || '')) }));
  } catch { return null; }
}

async function main() {
  const lines = sentences();
  const plan = wanted.map(p => {
    if (!PROVIDERS[p]) return { p, skip: `unknown provider (known: ${Object.keys(PROVIDERS).join(', ')})` };
    const c = PROVIDERS[p].check();
    if (!c.ok) return { p, skip: `missing ${c.missing.join(', ')} in the environment` };
    if (PAID.has(p) && !flag('yes-paid')) return { p, skip: 'paid provider: add --yes-paid once the founder has said yes' };
    return { p };
  });
  console.log('Sentences (py-m2-l2, Telugu + English):');
  lines.forEach((s, i) => console.log(`  s${i + 1}. ${s}${spoken(s) !== s ? `\n      spoken as: ${spoken(s)}` : ''}`));
  console.log('\nProviders:');
  plan.forEach(x => console.log(`  ${x.p.padEnd(11)} ${x.skip ? `SKIPPED: ${x.skip}` : 'will run'}`));
  if (flag('dry-run')) { console.log('\n--dry-run: no calls made.'); return; }
  const run = plan.filter(x => !x.skip);
  if (!run.length) { console.log('\nNothing to run.'); process.exitCode = 1; return; }
  if (run.some(x => x.p === 'elevenlabs')) {
    const models = await elevenLabsModels();
    const want = process.env.ELEVENLABS_TTS_MODEL || 'eleven_v4';
    if (models) {
      const m = models.find(x => x.id === want);
      console.log(`\nElevenLabs model "${want}": ${m ? `available${m.telugu ? ', lists Telugu' : ', Telugu NOT listed'}` : `NOT in this account's list (${models.map(x => x.id).join(', ')})`}`);
    }
  }
  fs.mkdirSync(OUT, { recursive: true });
  const manifest = { lesson: 'py-m2-l2', made_at: new Date().toISOString(), sentences: lines, spoken: lines.map(spoken), clips: [] };
  for (const { p } of run) {
    const dir = path.join(OUT, p);
    fs.mkdirSync(dir, { recursive: true });
    for (const [i, text] of lines.entries()) {
      const t0 = Date.now();
      try {
        const out = await PROVIDERS[p].speak({ text: spoken(text), language: 'telugu' });
        const ms = Date.now() - t0;
        const file = `s${i + 1}.${out.mimeType === 'audio/mpeg' ? 'mp3' : 'wav'}`;
        fs.writeFileSync(path.join(dir, file), out.audio);
        manifest.clips.push({ provider: p, n: i + 1, file: `${p}/${file}`, model: out.modelVersion, ms, bytes: out.audio.length });
        console.log(`  ${p} s${i + 1}: ${ms} ms, ${Math.round(out.audio.length / 1024)} KB (${out.modelVersion})`);
      } catch (err) {
        manifest.clips.push({ provider: p, n: i + 1, error: String(err.message).slice(0, 200) });
        console.log(`  ${p} s${i + 1}: FAILED ${String(err.message).slice(0, 160)}`);
      }
    }
  }
  // Blind set: voices renamed A, B, C… in a random order; the key is kept apart.
  const done = [...new Set(manifest.clips.filter(c => c.file).map(c => c.provider))];
  const order = done.map(p => ({ p, r: crypto.randomInt(1e9) })).sort((a, b) => a.r - b.r).map(x => x.p);
  const blind = path.join(OUT, 'blind');
  fs.rmSync(blind, { recursive: true, force: true });
  const key = {};
  order.forEach((p, i) => {
    const label = `voice-${String.fromCharCode(65 + i)}`;
    key[label] = p;
    fs.mkdirSync(path.join(blind, label), { recursive: true });
    for (const c of manifest.clips.filter(x => x.provider === p && x.file)) fs.copyFileSync(path.join(OUT, c.file), path.join(blind, label, path.basename(c.file)));
  });
  fs.writeFileSync(path.join(blind, 'KEY.json'), `${JSON.stringify(key, null, 2)}\n`);
  fs.writeFileSync(path.join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`\nWrote ${manifest.clips.filter(c => c.file).length} clips to ${path.relative(process.cwd(), OUT)} (blind set: blind/, key: blind/KEY.json).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e.message); process.exit(1); });
