import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright');
const [OUT, TAG] = process.argv.slice(2);
const APP = process.env.APP || 'http://localhost:3000', SITE = process.env.SITE || 'http://localhost:4321';
const ONLY = process.env.ONLY; // 'website' re-shoots just the website pages
const probe = () => {
  const hex = (c) => { const srgb = String(c).startsWith('color(srgb'); const m = String(c).replace('color(srgb', '').match(/[\d.]+/g); if (!m) return null; let [r, g, b, a = 1] = m.map(Number); if (srgb) { r *= 255; g *= 255; b *= 255; } if (a < 0.05) return null; return '#' + [r, g, b].map(x => Math.round(x).toString(16).padStart(2, '0')).join('') + (a < 0.98 ? `/${Math.round(a * 100)}%` : ''); };
  const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0; };
  const first = (sel) => [...document.querySelectorAll(sel)].find(vis);
  const bgOf = (el) => { while (el) { const c = hex(getComputedStyle(el).backgroundColor); if (c) return c; el = el.parentElement; } return hex(getComputedStyle(document.documentElement).backgroundColor) || '#ffffff'; };
  const main = first('main') || first('.ln-main') || first('#root > div') || document.body;
  const side = first('aside, .ln-sidebar, nav.ln-side, .ln-portal-nav, .pt-side');
  const head = first('header');
  const h1 = first('h1'); const p = (main && [...main.querySelectorAll('p, li, span')].find(e => vis(e) && e.textContent.trim().length > 20 && !e.closest('button,a,header,aside,nav')));
  const btn = (sel) => { const b = first(sel); if (!b) return null; const s = getComputedStyle(b); return { bg: bgOf(b), fg: hex(s.color), border: hex(s.borderTopColor) }; };
  const primary = btn('.ln-btn-primary, .btn-primary, button.primary');
  const secondary = btn('.ln-btn-secondary, .btn-secondary, .ln-btn:not(.ln-btn-primary):not(.ln-btn-ghost):not(.ln-btn-danger)');
  const link = first('main a.ln-link, a.ln-link, main a:not(.ln-btn):not(.btn):not(.ln-card-link):not([class*="nav"])');
  const card = first('.ln-card, .card, .pb-card, article');
  const input = first('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, select');
  const tag = first('.ln-tag, .tag, .badge, .ln-badge, .pill, .kicker, .pb-kicker');
  const cs = (el, k) => (el ? hex(getComputedStyle(el)[k]) : null);
  // A border colour only counts when the border is drawn (width > 0).
  const bd = (el) => (el && parseFloat(getComputedStyle(el).borderTopWidth) > 0 ? hex(getComputedStyle(el).borderTopColor) : 'none');
  return {
    title: document.title.slice(0, 60),
    page_bg: bgOf(main), body_bg: hex(getComputedStyle(document.body).backgroundColor) || '#ffffff',
    header_bg: head ? bgOf(head) : null, side_bg: side ? bgOf(side) : null,
    h1: cs(h1, 'color'), text: cs(p, 'color'),
    primary, secondary,
    link: cs(link, 'color'),
    card_bg: card ? bgOf(card) : null, card_border: bd(card),
    input_bg: input ? bgOf(input) : null, input_border: bd(input),
    tag: tag ? { bg: bgOf(tag), fg: cs(tag, 'color') } : null
  };
};
const results = [];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const shoot = async (area, route) => {
  const slug = `${area}${route}`.replace(/[^a-z0-9]+/gi, '-').replace(/-+$/, '');
  await page.waitForTimeout(1300);
  const data = await page.evaluate(probe);
  // Scroll through once so scroll-in sections and lazy images are drawn, then back to the top.
  await page.evaluate(async () => { document.documentElement.style.scrollBehavior = 'auto'; for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } document.querySelectorAll('.reveal').forEach(e => e.classList.add('is-in')); scrollTo(0, 0); });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${slug}-1280.png`, fullPage: true });
  await page.setViewportSize({ width: 360, height: 760 }); await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${slug}-360.png`, fullPage: false });
  await page.setViewportSize({ width: 1280, height: 800 });
  results.push({ area, route, shot: `${slug}-1280.png`, ...data });
  console.log(area.padEnd(10), route);
};
const visit = async (area, base, route) => { try { await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 30000 }); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await shoot(area, route); } catch (e) { console.log('FAILED', area, route, e.message.slice(0, 80)); } };
const hrefLike = async (re) => page.evaluate((src) => { const r = new RegExp(src); const a = [...document.querySelectorAll('a[href]')].map(x => x.getAttribute('href')).find(h => r.test(h)); return a || null; }, re.source);

// 1. Qubirex website
for (const r of ['/', '/te/', '/hi/', '/privacy/', '/terms/', '/brand/', '/404.html']) await visit('website', SITE, r);
if (ONLY === 'website') { fs.writeFileSync(`${OUT}/../audit-${TAG}.json`, JSON.stringify(results, null, 1)); await b.close(); process.exit(0); }
// 2. App, public
for (const r of ['/', '/pricing', '/topics', '/topics/sample/py-m2-l2', '/learners', '/colleges', '/employers', '/developers', '/demo', '/signin', '/legal/privacy', '/legal/terms', '/verify', '/login', '/learner-login', '/employer/login', '/employer/register', '/admin/login', '/no-such-page']) await visit('public', APP, r);
// 3. Learner: Lakshmi (demo)
await page.goto(`${APP}/demo`); await page.locator('.dm-persona >> nth=0').click(); await page.locator('.dm-persona >> nth=0').locator('button').click(); await page.waitForURL(/learn/, { timeout: 30000 });
for (const r of ['/learn/dashboard', '/learn/welcome', '/learn/record', '/learn/courses', '/learn/courses/python', '/learn/lesson/py-m2-l2', '/learn/modules/py-m2/test', '/learn/modules/py-m2/project', '/learn/session', '/learn/session?mode=type', '/learn/reviews', '/learn/passport', '/learn/baseline', '/learn/history', '/learn/readiness', '/learn/assigned', '/learn/dayone', '/learn/jobs', '/learn/profile', '/learn/resume', '/learn/settings', '/learn/notifications']) await visit('learner', APP, r);
await page.goto(`${APP}/learn/record`); await page.waitForTimeout(1500); const skill = await hrefLike(/^\/learn\/skill\//); if (skill) await visit('learner', APP, skill);
await page.goto(`${APP}/learn/passport`); await page.waitForTimeout(1500);
const eid = await page.evaluate(() => (document.body.innerText.match(/QBX-[A-Z0-9-]{6,}/) || [])[0]); if (eid) await visit('public', APP, `/verify/${eid}`);
// 4. College: placement head, then professor
for (const persona of ['placement', 'professor']) {
  await page.selectOption('.dm-bar select', persona).catch(() => {}); await page.waitForURL(/institution/, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(1500);
  const routes = persona === 'placement'
    ? ['/institution/home', '/institution/team', '/institution/students', '/institution/students/add', '/institution/cohorts', '/institution/cohorts/new', '/institution/curriculum', '/institution/topics', '/institution/benchmark', '/institution/review', '/institution/bridges', '/institution/placements', '/institution/board-report', '/institution/profile']
    : ['/institution/home', '/institution/review', '/institution/cohorts'];
  for (const r of routes) await visit(persona, APP, r);
  if (persona === 'placement') { await page.goto(`${APP}/institution/cohorts`); await page.waitForTimeout(1500); const c = await hrefLike(/^\/institution\/cohorts\/[^/n][^/]*$/); if (c) { await visit(persona, APP, c); await visit(persona, APP, `${c}/live`); await visit(persona, APP, `${c}/report`); } }
}
// 5. Employer: recruiter
await page.selectOption('.dm-bar select', 'recruiter').catch(() => {}); await page.waitForURL(/employer/, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(1500);
for (const r of ['/employer/home', '/employer/roles', '/employer/pipeline', '/employer/colleges', '/employer/sponsor', '/employer/verify-bulk', '/employer/templates', '/employer/company', '/employer/team', '/employer/api-keys', '/employer/billing']) await visit('employer', APP, r);
await page.goto(`${APP}/employer/roles`); await page.waitForTimeout(1500); const role = await hrefLike(/^\/employer\/roles\/[^/]+$/); if (role) await visit('employer', APP, role);
await page.goto(`${APP}/employer/pipeline`); await page.waitForTimeout(1500); const cand = await hrefLike(/^\/employer\/candidates\//); if (cand) await visit('employer', APP, cand);
fs.writeFileSync(`${OUT}/../audit-${TAG}.json`, JSON.stringify(results, null, 1));
console.log('pages:', results.length);
await b.close();
