// Fault 9: the website "Ask Professor Qubirex" shows only sample questions and a "Try the live demo" link; no free-text box.
import { start, SITE, APP } from './rec.mjs';
const r = await start('fault-09'); const { page, ctx } = r;
await ctx.route('https://mvp-v4.vercel.app/**', rt => rt.fulfill({ status: 302, headers: { location: APP + new URL(rt.request().url()).pathname } }));
for (const [path, lang] of [['/', 'English'], ['/te/', 'Telugu']]) {
  await r.go(SITE + path, `Fault 9 · Qubirex website (${lang}) · Ask Professor Qubirex`);
  const sec = page.locator('[data-prof]').first();
  await sec.scrollIntoViewIfNeeded(); await page.mouse.wheel(0, -60); await r.wait(1500);
  const inputs = await sec.locator('textarea, input[type=text], input:not([type])').count();
  const samples = sec.locator('button[data-doubt]');
  const n = await samples.count();
  r.note(`${lang}: free-text boxes in the section: ${inputs} · sample questions: ${n}`);
  await r.label(`Fault 9 · ${lang}: free-text boxes: ${inputs} · sample questions: ${n}`); await r.wait(2000);
  if (n) { await samples.nth(1).click(); await r.wait(3000); }
}
const demo = page.locator('[data-prof] a[data-try-demo]').first();
await demo.scrollIntoViewIfNeeded(); await r.label(`Fault 9 · "Try the live demo" links to ${await demo.getAttribute('href')} (opened here on the local app)`); await r.wait(1500);
await demo.click(); await page.waitForLoadState('networkidle').catch(() => {}); const pages = ctx.pages(); const last = pages[pages.length - 1]; await last.waitForLoadState('networkidle').catch(() => {}); await last.bringToFront(); await last.waitForTimeout(3000);
r.note(`demo link opened: ${last.url()}`);
await r.done('fault-09.webm');
