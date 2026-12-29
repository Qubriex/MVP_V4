// Fault 8: the failed-test hint for range(1, days) points at how many times the loop runs, without giving the answer.
import { start, APP } from './rec.mjs';
const r = await start('fault-08', { height: 900 }); const { page } = r;
await r.asLakshmi();
await r.go(`${APP}/learn/lesson/py-m2-l2`, 'Fault 8 · Lesson "For loops" · Try it yourself');
for (const s of ['code', 'practise']) { const b = page.locator(`li[data-step="${s}"] button`); if (await b.count()) { await b.click(); await r.wait(700); } }
const run = async (code, label) => {
  await r.label(label);
  await page.locator('[data-editor]').fill(''); await page.locator('[data-editor]').pressSequentially(code, { delay: 18 }); await r.wait();
  await page.click('[data-run-tests]'); await page.waitForSelector('[data-practice-result]', { timeout: 90000 }); await r.wait(1500);
  await page.locator('[data-test-results]').scrollIntoViewIfNeeded().catch(() => {}); await r.wait(3500);
  const rows = await page.locator('[data-test-results] li').allInnerTexts().catch(() => []);
  r.note(`${label}\n${rows.map(x => '  - ' + x.replace(/\n/g, ' | ')).join('\n')}`);
};
await run('days = int(input())\ntotal = 0\nfor i in range(1, days):\ntotal = total + int(input())\nprint(total)'.replace('\ntotal = total', '\n    total = total'), 'Fault 8 · Sasi\'s code: the loop uses range(1, days) → the hint should be about how many times the loop runs');
await page.mouse.wheel(0, -600); await r.wait();
await run('days = int(input())\ntotal = 0\nfor i in range(days):\n    total = total + int(input())\nprint(total)', 'Fault 8 · Corrected code → the tests pass');
await r.done('fault-08.webm');
