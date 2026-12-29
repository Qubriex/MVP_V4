// Colour journey: Qubirex website → live demo → student home → lesson → Check result, in the cream theme.
import { start, SITE, APP } from './rec.mjs';
const r = await start('colour-journey'); const { page, ctx } = r;
await ctx.route('https://mvp-v4.vercel.app/**', rt => rt.fulfill({ status: 302, headers: { location: APP + new URL(rt.request().url()).pathname } }));
await r.go(SITE + '/', 'Colour journey · 1 · Qubirex website');
for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 500); await r.wait(900); }
await page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })); await r.wait(1500);
await r.label('Colour journey · 2 · "Live demo" from the website'); 
const live = page.locator('a:has-text("Live demo")').first(); await live.hover(); await r.wait();
await page.goto(APP + '/demo'); await page.waitForLoadState('networkidle').catch(() => {}); await r.label('Colour journey · 2 · Demo: choose the sample student'); await r.wait(1500);
await page.locator('.dm-persona >> nth=0').click(); await r.wait(); await page.locator('.dm-persona >> nth=0').locator('button').click();
await page.waitForURL(/learn/, { timeout: 30000 }); await page.waitForLoadState('networkidle').catch(() => {});
await r.label('Colour journey · 3 · Student home (Lakshmi Prasanna, sample data)'); await r.wait(2000);
for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 450); await r.wait(900); }
await r.go(`${APP}/learn/lesson/py-m2-l2`, 'Colour journey · 4 · Lesson: For loops');
for (const s of ['code', 'practise']) { const b = page.locator(`li[data-step="${s}"] button`); if (await b.count()) { await b.click(); await r.wait(1500); } }
await r.label('Colour journey · 5 · Lesson: For loops · Check');
await page.locator('li[data-step="check"] button').click(); await r.wait();
await r.click('[data-start-check]'); await page.waitForSelector('[data-check-question] textarea', { timeout: 15000 });
await r.type('[data-check-question] textarea', 'for loop list total zero each bill range', 40);
await page.locator('[data-check-question] button.ln-btn-primary').first().click(); await r.wait(2000);
await r.label('Colour journey · 6 · Check result ("Not yet": keywords alone are not an explanation)'); await r.wait(3500);
await r.done('colour-journey.webm');
