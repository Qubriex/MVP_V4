// proof/recordings/scripts/rec.mjs — shared helpers for the Phase 5 recordings.
// Records one unedited video per run (Playwright recordVideo, real Chromium).
// The label at the top is drawn into the page by this script while recording
// only; it is not part of the app. Sample student Lakshmi Prasanna, test data only.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright');
export const APP = process.env.APP || 'http://localhost:3000';
export const SITE = process.env.SITE || 'http://localhost:4321';
export const OUT = new URL('..', import.meta.url).pathname;
const STEP = Number(process.env.STEP_MS || 1000);

const LABEL_JS = `(() => {
  const draw = () => { const t = sessionStorage.getItem('__qxrec'); if (!t || !document.body) return;
    let el = document.getElementById('__qxrec'); if (!el) { el = document.createElement('div'); el.id = '__qxrec'; document.body.appendChild(el); }
    el.setAttribute('style', 'position:fixed;z-index:2147483647;top:8px;left:50%;transform:translateX(-50%);max-width:92vw;padding:6px 14px;border-radius:999px;background:#1F1E1D;color:#FAF9F5;font:600 14px/1.35 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25);pointer-events:none;text-align:center');
    el.textContent = t; };
  addEventListener('DOMContentLoaded', draw); setInterval(draw, 400);
})();`;

export async function start(name, { width = 1280, height = 800, init } = {}) {
  const dir = path.join(OUT, '.tmp-' + name); fs.rmSync(dir, { recursive: true, force: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width, height }, recordVideo: { dir, size: { width, height } } });
  await ctx.addInitScript(LABEL_JS);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const log = [];
  const r = {
    page, ctx, log,
    wait: (ms = STEP) => page.waitForTimeout(ms),
    async label(text) { await page.evaluate((t) => { sessionStorage.setItem('__qxrec', t); }, text).catch(() => {}); await page.waitForTimeout(600); },
    async go(url, text) { await page.goto(url); await page.waitForLoadState('networkidle').catch(() => {}); if (text) await r.label(text); await r.wait(); },
    async type(sel, text, delay = 45) { const l = page.locator(sel).first(); await l.click(); await l.fill(''); await l.pressSequentially(text, { delay }); await r.wait(); },
    async click(sel) { await page.locator(sel).first().click(); await r.wait(); },
    note(line) { log.push(line); console.log(line); },
    async asLakshmi() {
      await r.go(`${APP}/demo`, 'Sign in to the demo as the sample student Lakshmi Prasanna (test data)');
      await page.locator('.dm-persona >> nth=0').click(); await r.wait(500);
      await page.locator('.dm-persona >> nth=0').locator('button').click();
      await page.waitForURL(/learn/, { timeout: 30000 }); await page.waitForLoadState('networkidle').catch(() => {}); await r.wait();
    },
    async done(file) {
      await r.wait(2500);
      const v = page.video(); await ctx.close(); await browser.close();
      const src = await v.path(); const dest = path.join(OUT, file); fs.renameSync(src, dest); fs.rmSync(dir, { recursive: true, force: true });
      fs.writeFileSync(dest.replace(/\.webm$/, '.txt'), log.join('\n') + '\n');
      console.log('saved', dest);
    }
  };
  return r;
}
