// Fault 12: with the microphone blocked, the home page box, the Ask Qubirex panel and the voice lesson show the same message, in the student's language, with typing offered.
// TEST speech input that reports "permission blocked" (labelled).
import { start, APP } from './rec.mjs';
const BLOCKED = `class FakeRec { start() { setTimeout(() => { this.onerror && this.onerror({ error: 'not-allowed' }); this.onend && this.onend(); }, 300); } stop() {} abort() {} }
  window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec;`;
const r = await start('fault-12', { init: BLOCKED }); const { page } = r;
await r.asLakshmi();
for (const [lang, btn] of [['English', null], ['Telugu', 'తెలుగు']]) {
  await r.go(`${APP}/learn/dashboard`, `Fault 12 · ${lang} · TEST: the microphone permission is blocked`);
  if (btn) { await page.getByRole('button', { name: btn }).first().click(); await r.wait(1200); }
  await r.label(`Fault 12 · ${lang} · 1) Home page ask box → press the mic`); await page.locator('.sk-command .sk-mic').first().click(); await r.wait(2500);
  const a = (await page.locator('[data-mic-error="blocked"]').first().innerText().catch(() => '')).split('\n')[0];
  await page.locator('.sk-command input').first().fill('test'); await page.locator('.sk-command button[type=submit]').first().click(); await page.waitForSelector('#ask-q'); await r.wait();
  await r.label(`Fault 12 · ${lang} · 2) Ask Qubirex panel → press the mic`); await page.click('.sk-askbar .sk-mic'); await r.wait(2500);
  const b = (await page.locator('.sk-askbar ~ * [data-mic-error="blocked"], [data-mic-error="blocked"]').last().innerText().catch(() => '')).split('\n')[0];
  await r.go(`${APP}/learn/session`, `Fault 12 · ${lang} · 3) Voice lesson → press the mic`); await page.waitForSelector('.ln-mic', { timeout: 15000 }); await page.click('.ln-mic'); await r.wait(2500);
  const c = (await page.locator('[data-mic-error="blocked"]').first().innerText().catch(() => '')).split('\n')[0];
  r.note(`${lang}\n  home: ${a}\n  ask panel: ${b}\n  voice lesson: ${c}\n  same: ${a === b && b === c}`);
  await r.label(`Fault 12 · ${lang}: the same message in all three places: ${a && a === b && b === c ? 'yes' : 'NO'} · "Type instead" offered`); await r.wait(2000);
  const ti = page.locator('[data-mic-type-instead]').first(); if (await ti.count()) { await ti.click(); await r.wait(2500); }
}
await r.done('fault-12.webm');
