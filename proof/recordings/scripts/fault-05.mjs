// Fault 5: Ask Qubirex speed. Shows the streaming answer UI, "Still working…" at 5 s and "Try again" at 25 s.
// This local server has no AI key, so part 2 uses a TEST stand-in server reply (labelled on screen).
import { start, APP } from './rec.mjs';
const r = await start('fault-05'); const { page } = r;
await r.asLakshmi();
await r.go(`${APP}/learn/dashboard`, 'Fault 5 · Ask Qubirex from the home page');
const open = async (q) => { await r.type('.sk-command input', q); await page.locator('.sk-command button[type=submit]').first().click(); await page.waitForSelector('#ask-q'); await r.wait(); };
await open('Why does range(1, 5) not print 5?');
await page.waitForSelector('[data-ask-secs], [data-ask-retry], [data-ask-error]', { timeout: 30000 }).catch(() => {});
await r.wait(2500);
const real = await page.locator('.sk-panel, [role=dialog]').first().innerText().catch(() => '');
r.note(`1) real local server (no AI key): ${real.replace(/\s+/g, ' ').slice(0, 300)}`);
await r.label('Fault 5 · Part 1: real local server (no AI key here) → answers from saved notes or says to try again, never hangs');
await r.wait(3000);
// Part 2: stand-in replies
let mode = 'slow';
await page.route('**/api/assist/ask/stream', async (route) => {
  if (mode === 'slow') { await new Promise(res => setTimeout(res, 27000)); return route.abort().catch(() => {}); }
  const body = ['{"t":"delta","text":"range(1, 5) stops before 5, "}', '{"t":"delta","text":"so the loop prints 1, 2, 3 and 4."}', '{"t":"done","answer":"range(1, 5) stops before 5, so the loop prints 1, 2, 3 and 4.","links":[],"ms":1800}'].join('\n') + '\n';
  await new Promise(res => setTimeout(res, 1100)); return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body });
});
await r.label('Fault 5 · Part 2 (TEST: stand-in server that never answers) → "Still working…" at 5 s, then "Try again" at 25 s');
await r.type('#ask-q', 'What does range(1, 5) give?'); await page.locator('.sk-askbar button[type=submit]').click();
await page.waitForSelector('[data-ask-slow]', { timeout: 9000 }); r.note(`at ~5 s: ${await page.textContent('[data-ask-slow]')}`); await r.wait(2000);
await page.waitForSelector('[data-ask-retry]', { timeout: 32000 }); r.note(`at ~25 s: ${(await page.textContent('[data-ask-error]')).trim()}`); await r.wait(2500);
mode = 'ok';
await r.label('Fault 5 · Part 3 (TEST: stand-in server with a normal reply) → the answer streams in and shows how long it took');
const before = await page.locator('[data-ask-secs]').count();
await page.click('[data-ask-retry]'); await page.waitForFunction((n) => document.querySelectorAll('[data-ask-secs]').length > n, before, { timeout: 15000 });
r.note(`answer shown with time: ${await page.locator('[data-ask-secs]').last().textContent()}`); await r.wait(3000);
await r.done('fault-05.webm');
