// Fault 6: with spoken challenges off (the default), the Passed screen shows no Speak box and no "not switched on" text.
import { start, APP } from './rec.mjs';
const r = await start('fault-06'); const { page } = r;
await r.asLakshmi();
const feat = await page.evaluate(async () => (await fetch('/api/learner/features', { credentials: 'include' })).json().catch(() => null));
r.note(`real /api/learner/features: ${JSON.stringify(feat)}`);
// The local server has no AI key, so a correct answer cannot be marked here: a TEST stand-in "Passed" reply is used (labelled).
await page.route('**/check/answer', rt => rt.fulfill({ json: { passed: true, result_band: 'pass', grader: 'ai_rubric_v1',
  feedback_parts: { good: 'మీరు వివరించినవి: “range(1, 11) 1 నుండి 10 వరకు”.', missing: '', wrong: '', next: 'చాలా బాగుంది.' },
  label_change: { from: 'none', to: 'partial', missing_for_confirmed: ['more_demonstrations', 'time_span', 'challenge_bound', 'second_kind'] }, next_lesson: null, module_progress: { lessons_done: 1, lessons_total: 4 } } }));
await r.go(`${APP}/learn/lesson/py-m2-l2`, `Fault 6 · Spoken challenge switch is OFF (server says spoken_challenge: ${feat?.spoken_challenge})`);
for (const s of ['code', 'practise', 'check']) { const b = page.locator(`li[data-step="${s}"] button`); if (await b.count()) { await b.click(); await r.wait(600); } }
await r.click('[data-start-check]'); await page.waitForSelector('[data-check-question] textarea', { timeout: 15000 });
await r.type('[data-check-question] textarea', 'range(1, 11) 1 nunchi 10 varaku istundi, prati i ki 5 * i print chestam.', 25);
await r.label('Fault 6 · TEST: stand-in "Passed" reply (this local server has no AI key to mark the answer)');
await page.locator('[data-check-question] button.ln-btn-primary').first().click(); await r.wait(2500);
await page.mouse.wheel(0, 300); await r.wait(1500);
const text = await page.locator('main').innerText();
const speak = await page.locator('[data-challenge]').count();
const off = /not switched on|ఇంకా ఆన్ కాలేదు|अभी चालू नहीं/.test(text);
r.note(`Passed screen · Speak box shown: ${speak > 0} · "not switched on" text: ${off}`);
await r.label(`Fault 6 · Passed screen: Speak box shown: ${speak > 0 ? 'yes' : 'no'} · "not switched on" text: ${off ? 'yes' : 'no'}`); await r.wait(3000);
await r.done('fault-06.webm');
