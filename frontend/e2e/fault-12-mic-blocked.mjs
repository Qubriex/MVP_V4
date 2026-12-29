// e2e/fault-12-mic-blocked.mjs — Fault 12 (Sasi's fix list, 26 Dec 2026): with the
// microphone blocked, the home page ask box, the Ask Qubirex panel and the voice
// lesson show the same message, in the screen language, and offer typing.
// Uses a TEST speech input that reports "permission blocked" (not a real mic),
// and the demo (sample student Lakshmi Prasanna); no sign-in.
//   BASE=http://localhost:3000 [SHOTS=dir] node e2e/fault-12-mic-blocked.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = process.env.BASE || 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
const BLOCKED = `class FakeRec { start() { setTimeout(() => { this.onerror && this.onerror({ error: 'not-allowed' }); this.onend && this.onend(); }, 200); } stop() {} abort() {} }
  window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec;`;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.addInitScript(BLOCKED);
const page = await ctx.newPage();
const fails = [];
const seen = {};
await page.goto(`${BASE}/demo`);
await page.locator('.dm-persona >> nth=0').click(); await page.locator('.dm-persona >> nth=0').locator('button').click();
await page.waitForURL(/learn/, { timeout: 30000 });
const check = async (where, lang) => {
  const el = page.locator('[data-mic-error="blocked"]').first();
  await el.waitFor({ timeout: 5000 }).catch(() => {});
  const text = (await el.count()) ? (await el.innerText()).trim() : '';
  const type = await page.locator('[data-mic-error="blocked"] [data-mic-type-instead]').count();
  if (!text) fails.push(`${where} (${lang}): no message`);
  if (!type && where !== 'voice lesson (typing)') fails.push(`${where} (${lang}): no "Type instead"`);
  seen[`${lang}:${where}`] = text.split('\n')[0];
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${lang}-${where.replace(/\W+/g, '-')}.png` });
  console.log(`${lang}  ${where.padEnd(18)} ${text ? 'message: ' + text.split('\n')[0].slice(0, 70) + '…' : 'NO MESSAGE'}  type-instead: ${type > 0}`);
};
for (const lang of ['en', 'te']) {
  await page.goto(`${BASE}/learn/dashboard`); await page.waitForTimeout(1500);
  if (lang === 'te') { await page.getByRole('button', { name: 'తెలుగు' }).first().click().catch(() => {}); await page.waitForTimeout(800); }
  await page.locator('.sk-command .sk-mic').first().click();
  await check('home page box', lang);
  await page.locator('.sk-command input').first().fill('test'); await page.locator('.sk-command button[type=submit]').first().click();
  await page.waitForSelector('#ask-q'); await page.click('.sk-askbar .sk-mic');
  await check('Ask Qubirex panel', lang);
  await page.goto(`${BASE}/learn/session`); await page.waitForSelector('.ln-mic', { timeout: 15000 }); await page.waitForTimeout(800);
  await page.click('.ln-mic');
  await check('voice lesson', lang);
  if (await page.locator('[data-mic-type-instead]').count()) { await page.click('[data-mic-type-instead]'); await page.waitForTimeout(500); if (!(await page.locator('#typed').count())) fails.push(`voice lesson (${lang}): "Type instead" did not open typing`); }
}
// The same words in every place, per language.
for (const lang of ['en', 'te']) { const v = new Set(Object.entries(seen).filter(([k]) => k.startsWith(lang)).map(([, x]) => x)); if (v.size !== 1) fails.push(`${lang}: the message differs between places`); }
if (seen['en:home page box'] === seen['te:home page box']) fails.push('the Telugu screen shows the English message');
await b.close();
if (fails.length) { console.error(`\nFAIL\n- ${fails.join('\n- ')}`); process.exit(1); }
console.log('\nPASS: fault 12 — same mic-blocked message in all three places, in English and Telugu, with typing offered');
