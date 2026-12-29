// Fault 2: no "[PRICE]" placeholder on the pricing page, in English, Telugu and Hindi.
import { start, APP } from './rec.mjs';
const r = await start('fault-02'); const { page } = r;
for (const [lang, btn] of [['English', 'EN'], ['Telugu', 'తెలుగు'], ['Hindi', 'हिंदी']]) {
  await r.go(`${APP}/pricing`, `Fault 2 · Pricing page · ${lang}`);
  if (btn !== 'EN') { await page.getByRole('button', { name: btn }).first().click(); await r.wait(1200); }
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 350); await r.wait(700); }
  const text = await page.locator('body').innerText();
  const hits = (text.match(/\[[A-Z][A-Z ]{2,}\]/g) || []);
  const talk = (text.match(/Talk to us for pricing|ధర కోసం|मूल्य के लिए|pricing/gi) || []).length;
  r.note(`${lang}: placeholders in square brackets on the page: ${hits.length} ${hits.join(' ')} · "talk to us for pricing" lines: ${talk}`);
  await r.label(`Fault 2 · ${lang}: square-bracket placeholders found on this page: ${hits.length}`);
  await r.wait(2000);
}
await r.done('fault-02.webm');
