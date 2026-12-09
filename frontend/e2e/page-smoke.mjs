// e2e/page-smoke.mjs — round-2 rule: no deployment if any page breaks.
// For every demo persona (Lakshmi, Arjun, placement head, professor,
// recruiter, verifier) and every interface language (English, Telugu, Hindi),
// open every page in that persona's menu and check:
//   - no API call answers 5xx;
//   - no "Something went wrong" (or its Telugu / Hindi form);
//   - no raw {placeholder} text;
//   - in Telugu or Hindi, no English sentence (programming terms, names and
//     course content in English are fine; a line with three or more common
//     English words and no Telugu/Devanagari letter is not).
// A screenshot of every page goes to docs/qa/smoke/<date>/ (SHOTS_DIR to
// change, SHOTS=0 to skip); REPORT.md there lists every page.
//   BASE=http://localhost:3000 node e2e/page-smoke.mjs [--quick]
// --quick: English and Telugu only.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '/opt/node22/lib/node_modules', 'playwright'))); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE || 'http://localhost:3000';
const BYPASS = process.env.VERCEL_BYPASS ? { extraHTTPHeaders: { 'x-vercel-protection-bypass': process.env.VERCEL_BYPASS, 'x-vercel-set-bypass-cookie': 'true' } } : {};
const QUICK = process.argv.includes('--quick');
const LANGS = QUICK ? ['english', 'telugu'] : ['english', 'telugu', 'hindi'];
const DATE = new Date().toISOString().slice(0, 10);
const SHOTS = process.env.SHOTS === '0' ? null : (process.env.SHOTS_DIR || path.resolve(HERE, '../../docs/qa/smoke', DATE));
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const PERSONAS = [['lakshmi', 'Lakshmi Prasanna'], ['arjun', 'Arjun Verma'], ['placement', 'Sunita Reddy'], ['professor', 'Ravi Kumar'], ['recruiter', 'Meera Iyer'], ['verifier', 'Verifier']];
// Extra pages that are not in a menu but are part of the demo story.
const EXTRA = { lakshmi: ['/learn/readiness', '/learn/passport', '/learn/courses/java', '/learn/lesson/jv-m1-l3'], arjun: ['/learn/readiness'], verifier: [] };

const BROKEN = [/Something went wrong/i, /ఏదో తప్పు జరిగింది/, /कुछ गड़बड़ हो गई/, /కొంత సమస్య వచ్చింది/];
const PLACEHOLDER = /\{[a-z_][a-z0-9_]*\}/i;
const STOP = /\b(the|and|your|you|is|are|this|that|with|for|to|of|in|on|not|has|have|will|can|was|were|from|at|by|be|it|or|all|no)\b/gi;
const SCRIPT = { telugu: /[ఀ-౿]/, hindi: /[ऀ-ॿ]/ };
// Text that is English by design: code, the code editor, sample data, names,
// and course or market content marked data-content (lesson text in the
// learning language, students' answers, course and topic descriptions).
const SKIP_SELECTOR = 'pre, code, textarea, .cm-editor, [data-code], [translate="no"], .lj-tests, .ln-table td, .dm-persona, [data-sample], [data-content], .ln-bubble, .ln-caption-te, [lang="en"]';

const results = [];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });

async function startPersona(ctx, name) {
  const page = await ctx.newPage();
  await page.goto(`${BASE}/demo`);
  const card = page.locator('.dm-persona', { hasText: name }).first();
  await card.locator('button:not([disabled])').waitFor({ timeout: 15000 });
  await card.locator('button').click();
  await page.waitForURL(u => !u.pathname.startsWith('/demo'), { timeout: 20000 });
  await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
  return page;
}

async function sweep(key, name, lang) {
  const ctx = await browser.newContext({ ...BYPASS, viewport: { width: 1280, height: 900 } });
  let page;
  try {
    // Persona cards are found by their English names; then the language is switched.
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('qbx_smoke')) localStorage.setItem('qubirex_ui_lang', 'english'); } catch { /* blocked */ } });
    page = await startPersona(ctx, name);
    await page.evaluate((l) => { sessionStorage.setItem('qbx_smoke', '1'); localStorage.setItem('qubirex_ui_lang', l); }, lang);
    await page.reload(); await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
  } catch (err) { results.push({ key, lang, route: '(start)', found: [`could not start: ${String(err.message).slice(0, 100)}`] }); await ctx.close(); return; }
  const fails = [];
  page.on('response', (r) => { if (r.status() >= 500 && r.url().includes('/api/')) fails.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  const home = new URL(page.url()).pathname;
  const menu = await page.evaluate(() => [...new Set([...document.querySelectorAll('nav a[href^="/"], aside a[href^="/"], header a[href^="/"]')]
    .map(a => a.getAttribute('href')).filter(h => h && !/^\/(demo|login|signin|legal|$)/.test(h) && !h.includes('#')))]);
  const routes = [...new Set([home, ...menu, ...(EXTRA[key] || [])])].slice(0, 40);
  for (const route of routes) {
    fails.length = 0;
    await page.goto(`${BASE}${route}`);
    await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(500);
    const seen = await page.evaluate((skip) => {
      const hidden = new Set([...document.querySelectorAll(skip)]);
      const lines = [];
      const walk = (el) => {
        if (hidden.has(el)) return;
        const st = getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden') return;
        for (const n of el.childNodes) {
          if (n.nodeType === 3) { const s = n.textContent.replace(/\s+/g, ' ').trim(); if (s) lines.push(s); } else if (n.nodeType === 1) walk(n);
        }
      };
      walk(document.body);
      return { text: document.body.innerText || '', lines };
    }, SKIP_SELECTOR);
    const found = [];
    if (fails.length) found.push(`5xx: ${[...new Set(fails)].join(', ')}`);
    const broke = BROKEN.find(re => re.test(seen.text));
    if (broke) found.push('"Something went wrong"');
    const ph = PLACEHOLDER.exec(seen.text);
    if (ph) found.push(`raw placeholder ${ph[0]}`);
    if (lang !== 'english') {
      const eng = seen.lines.filter(l => !SCRIPT[lang].test(l) && (l.match(STOP) || []).length >= 3 && l.split(/\s+/).length >= 5);
      if (eng.length) found.push(`English in ${lang}: "${eng[0].slice(0, 70)}"${eng.length > 1 ? ` (+${eng.length - 1})` : ''}`);
    }
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${key}-${lang}-${route.replace(/[^\w]+/g, '_').replace(/^_|_$/g, '') || 'home'}.jpg`), type: 'jpeg', quality: 40 }).catch(() => {});
    results.push({ key, lang, route, found });
  }
  await ctx.close();
}

const started = Date.now();
const jobs = [];
for (const [key, name] of PERSONAS) for (const lang of LANGS) jobs.push([key, name, lang]);
await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) await sweep(...jobs.shift()); }));
await browser.close();

const bad = results.filter(r => r.found.length);
for (const b of bad) console.log(`✗ ${b.key} · ${b.lang} · ${b.route}: ${b.found.join('; ')}`);
const summary = `${results.length - bad.length}/${results.length} pages clean (${PERSONAS.length} personas × ${LANGS.length} languages) in ${Math.round((Date.now() - started) / 1000)} s`;
console.log(summary);
if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'REPORT.md'), `# Page smoke test ${DATE}\n\nBase: ${BASE}\n\n${summary}\n\n${bad.length ? bad.map(b => `- ✗ ${b.key} · ${b.lang} · \`${b.route}\`: ${b.found.join('; ')}`).join('\n') : 'No problems.'}\n\n## Pages\n\n${results.map(r => `- ${r.found.length ? '✗' : '✓'} ${r.key} · ${r.lang} · \`${r.route}\``).join('\n')}\n`);
process.exit(bad.length ? 1 : 0);
