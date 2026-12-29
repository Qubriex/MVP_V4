// Fault 3: no misspelt domain; the Inferexaa "Visit the Qubirex site" button opens the working Qubirex site.
import { start, SITE } from './rec.mjs';
const INF = process.env.INF || 'http://localhost:4323';
const r = await start('fault-03'); const { page, ctx } = r;
// The sandbox cannot reach vercel.app: the real link target is served here from the local build of the same site.
await ctx.route('https://qubirex-website.vercel.app/**', async (route) => { const u = new URL(route.request().url()); const res = await fetch(SITE + u.pathname); route.fulfill({ status: res.status, headers: { 'content-type': res.headers.get('content-type') || 'text/html' }, body: Buffer.from(await res.arrayBuffer()) }); });
await r.go(`${INF}/`, 'Fault 3 · Inferexaa website (local build of this branch)');
const btn = page.locator('a:has-text("Visit the Qubirex site")').first();
await btn.scrollIntoViewIfNeeded(); await r.wait();
const href = await btn.getAttribute('href');
await btn.hover(); await r.label(`Fault 3 · "Visit the Qubirex site" links to ${href}`); await r.wait(2000);
r.note(`Inferexaa button href: ${href}`);
const all = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => /qubriex/i.test(h)));
r.note(`links on the Inferexaa page containing the misspelt domain: ${all.length}`);
await btn.click(); await page.waitForLoadState('networkidle').catch(() => {});
await r.label(`Fault 3 · Opened ${page.url()} (served from the local build: this sandbox cannot reach vercel.app)`); await r.wait(3000);
const html = await page.content();
r.note(`Qubirex site opened at ${page.url()} · misspelt domain in its HTML: ${(html.match(/qubriex/gi) || []).length}`);
await r.label(`Fault 3 · Misspelt domain found in this page's HTML: ${(html.match(/qubriex/gi) || []).length} · full repo search: proof/checks/grep.txt`); await r.wait(2500);
await r.done('fault-03.webm');
