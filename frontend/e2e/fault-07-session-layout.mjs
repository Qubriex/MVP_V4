// e2e/fault-07-session-layout.mjs — Fault 7 (Sasi's fix list, 26 Dec 2026): the
// voice page. At 360, 768, 790 and 1280 px:
//   - "Tap to start" stays inside its box (voice mode)
//   - typing mode (?mode=type) shows the text box in view without scrolling,
//     and no microphone buttons (only "Speak instead")
// Uses the demo (sample student Lakshmi Prasanna); no sign-in.
//   BASE=http://localhost:3000 node e2e/fault-07-session-layout.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = process.env.BASE || 'http://localhost:3000';
const fails = [];
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(`${BASE}/demo`);
await page.locator('.dm-persona >> nth=0').click();
await page.locator('.dm-persona >> nth=0').locator('button').click();
await page.waitForURL(/learn/, { timeout: 30000 });
for (const w of [360, 768, 790, 1280]) {
  const h = w < 500 ? 740 : 900;
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`${BASE}/learn/session`); await page.waitForSelector('[data-tap-start]', { timeout: 15000 });
  const tap = await page.evaluate(() => {
    const box = document.querySelector('[data-tap-start]').getBoundingClientRect();
    return [...document.querySelectorAll('[data-tap-start] *')].every(e => { const r = e.getBoundingClientRect(); return r.top >= box.top - 1 && r.bottom <= box.bottom + 1; });
  });
  if (!tap) fails.push(`${w}px voice: "Tap to start" spills out of its box`);
  await page.goto(`${BASE}/learn/session?mode=type`); await page.waitForSelector('#typed', { timeout: 15000 }); await page.waitForTimeout(800);
  const t = await page.evaluate(() => {
    const ta = document.querySelector('#typed').getBoundingClientRect();
    const sheet = document.querySelector('.ln-sidepanel')?.getBoundingClientRect();
    const limit = Math.min(innerHeight, sheet && sheet.top > 0 && sheet.width < innerWidth + 1 && sheet.top > innerHeight / 3 ? sheet.top : innerHeight);
    const mic = [...document.querySelectorAll('.ln-mic, [data-tap-start]')].filter(e => e.getBoundingClientRect().width > 0).length;
    return { visible: ta.top >= 0 && ta.bottom <= limit + 1, mic };
  });
  if (!t.visible) fails.push(`${w}px typing: the text box is not in view without scrolling`);
  if (t.mic) fails.push(`${w}px typing: microphone buttons are still shown`);
  console.log(`${w}px  tap-to-start inside its box: ${tap}  ·  typing box in view: ${t.visible}  ·  mic buttons in typing mode: ${t.mic}`);
}
await b.close();
if (fails.length) { console.error(`\nFAIL\n- ${fails.join('\n- ')}`); process.exit(1); }
console.log('\nPASS: fault 7 layout at 360, 768, 790 and 1280 px');
