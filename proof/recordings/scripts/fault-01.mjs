// Fault 1: the lesson Check marks by meaning, not by keywords.
import { start, APP } from './rec.mjs';
const r = await start('fault-01'); const { page } = r;
await r.asLakshmi();
await r.go(`${APP}/learn/lesson/py-m2-l2`, 'Fault 1 · Lesson "For loops" (Python) · open the Check');
for (const s of ['code', 'practise', 'check']) { const b = page.locator(`li[data-step="${s}"] button`); if (await b.count()) { await b.click(); await r.wait(700); } }
await r.click('[data-start-check]');
await page.waitForSelector('[data-check-question] textarea', { timeout: 15000 });
const ask = async (answer, label) => {
  const q = (await page.locator('[data-check-question]').innerText()).split('\n').find(l => l.length > 30) || '';
  await r.label(label);
  r.note(`Question: ${q.trim()}`);
  await r.type('[data-check-question] textarea', answer, 25);
  const resp = page.waitForResponse(res => /check\/answer/.test(res.url()), { timeout: 30000 });
  await page.locator('[data-check-question] button.ln-btn-primary').first().click();
  const j = await (await resp).json().catch(() => ({}));
  await r.wait(3500);
  r.note(`Answer: ${answer}\n  → server: result=${j.result ?? j.result_band ?? (j.passed ? 'pass' : 'not_yet')} grader=${j.grader ?? '-'} message=${JSON.stringify(j.message || j.feedback_parts || '').slice(0, 300)}`);
  return { q, j };
};
// Wrong answer that uses the right words (keywords only, no explanation).
let q = (await page.locator('[data-check-question]').innerText());
const wrong = /range\(1, 11\)/.test(q)
  ? 'range(1, 11) gives only two numbers, 1 and 11.'
  : 'for loop list total zero each bill range';
const a = await ask(wrong, 'Fault 1 · Wrong answer that uses the right words → must be "Not yet"');
await page.mouse.wheel(0, 400); await r.wait(2500);
// Correct answer in mixed Telugu + English.
const tryAgain = page.locator('button:has-text("Try the check again")');
if (await tryAgain.count()) { await tryAgain.first().click(); await r.wait(); }
await page.waitForSelector('[data-check-question] textarea', { timeout: 15000 }).catch(() => {});
q = (await page.locator('[data-check-question]').innerText().catch(() => ''));
const right = /range\(1, 11\)/.test(q)
  ? 'range(1, 11) 1 నుండి 10 వరకు numbers ఇస్తుంది, 11 రాదు. for i in range(1, 11): print(5 * i) అని రాస్తే 5 ఎక్కం వస్తుంది.'
  : 'total = 0 తో start చేస్తాం, ఎందుకంటే ఇంకా ఏ bill కలపలేదు. for loop ప్రతి bill తీసుకుని total = total + bill చేస్తుంది, చివర్లో total రోజు మొత్తం.';
await ask(right, 'Fault 1 · Correct answer in Telugu + English (this local server has no AI key: it must keep the answer, not guess)');
await r.wait(3000);
await r.done('fault-01.webm');
