// Fault 4: private preview. A fresh browser (like a private window) must be asked for the access code on all three.
// The gate runs locally in front of each server (gate-server.mjs) with a TEST code.
import { start } from './rec.mjs';
const CODE = process.env.TEST_CODE || 'test-only-code-2026';
const r = await start('fault-04'); const { page } = r;
for (const [port, name] of [[5000, 'Qubirex app'], [5001, 'Qubirex website'], [5002, 'Inferexaa website']]) {
  const resp = await page.goto(`http://localhost:${port}/`); await r.label(`Fault 4 · ${name} in a fresh browser with no cookie → asks for the access code (HTTP ${resp.status()})`); await r.wait(2500);
  r.note(`${name}: status ${resp.status()} · robots header: ${resp.headers()['x-robots-tag']} · title: ${await page.title()}`);
}
await page.goto('http://localhost:5000/learn/dashboard'); await r.label('Fault 4 · App: a wrong code is refused'); 
await r.type('#code', 'wrong-code'); await page.click('button[type=submit]'); await r.wait(2500);
r.note(`wrong code → ${await page.locator('.err').innerText().catch(() => 'no message')}`);
await r.label('Fault 4 · App: the right code (a test value here) opens it, and the browser remembers it for 30 days');
await r.type('#code', CODE); await page.click('button[type=submit]'); await page.waitForLoadState('networkidle').catch(() => {}); await r.wait(3000);
r.note(`right code → ${page.url()} · cookie set: ${(await r.ctx.cookies()).some(c => c.name === 'qx_access' && c.httpOnly)}`);
const h = await page.goto('http://localhost:5000/api/health'); await r.label(`Fault 4 · Machine pages stay open (health check: HTTP ${h.status()}) so Passport checks keep working`); await r.wait(2500);
await r.done('fault-04.webm');
