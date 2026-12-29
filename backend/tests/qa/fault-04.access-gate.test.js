// Fault 4 (Sasi's fix list, 26 Dec 2026): the app was open to everyone. The
// private-preview gate (lib/accessGate.js, run by middleware.js) lets in only
// people with the access code, and is off until ACCESS_GATE_CODE is set.
// The code used here is a test value, not a real one.
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { accessGate, tokenFor, COOKIE, PATH } from '../../../lib/accessGate.js';
import middleware from '../../../middleware.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const CODE = 'test-only-code-7f3a9c2e';
const env = { ACCESS_GATE_CODE: CODE };
const page = (p, headers = {}) => new Request(`https://mvp-v4.vercel.app${p}`, { headers: { accept: 'text/html', ...headers } });
const post = (fields, headers = {}) => new Request(`https://mvp-v4.vercel.app${PATH}`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(fields).toString() });

describe('Fault 4 — the private-preview gate', () => {
  afterEach(() => { delete process.env.ACCESS_GATE_CODE; });

  it('is off until the founder sets ACCESS_GATE_CODE: nothing changes', async () => {
    expect(await accessGate(page('/demo'), {})).toBeUndefined();
    expect(await middleware(page('/demo'))).toBeUndefined();
  });

  it('a page without the cookie shows the private form (no content), marked noindex', async () => {
    const r = await accessGate(page('/demo?x=1'), env);
    expect(r.status).toBe(401);
    expect(r.headers.get('x-robots-tag')).toMatch(/noindex/);
    const body = await r.text();
    expect(body).toContain('Private preview');
    expect(body).toContain('value="/demo?x=1"');
    expect(body).not.toContain(CODE);
  });

  it('the API without the cookie is a plain 401', async () => {
    const r = await accessGate(new Request('https://mvp-v4.vercel.app/api/learner/me', { headers: { accept: 'application/json' } }), env);
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ error: 'This preview is private.' });
  });

  it('a wrong code is refused; the right code sets a 30-day HttpOnly cookie and goes back to the page', async () => {
    const bad = await accessGate(post({ code: 'nope', next: '/demo' }), env);
    expect(bad.status).toBe(401);
    expect(await bad.text()).toContain('That code is not right');
    const ok = await accessGate(post({ code: ` ${CODE} `, next: '/learn/dashboard' }), env);
    expect(ok.status).toBe(303);
    expect(ok.headers.get('location')).toBe('/learn/dashboard');
    const cookie = ok.headers.get('set-cookie');
    expect(cookie).toMatch(new RegExp(`^${COOKIE}=[a-f0-9]{64}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax$`));
    expect(cookie).not.toContain(CODE); // the cookie holds an HMAC, never the code
  });

  it('never redirects off the site after signing in', async () => {
    for (const next of ['//evil.example/x', 'https://evil.example', '/\\evil.example', 'javascript:alert(1)']) {
      const r = await accessGate(post({ code: CODE, next }), env);
      expect(r.headers.get('location')).toBe('/');
    }
  });

  it('with the cookie, pages and the API go through; changing the code signs everyone out', async () => {
    const cookie = `${COOKIE}=${await tokenFor(CODE)}`;
    expect(await accessGate(page('/learn/dashboard', { cookie }), env)).toBeUndefined();
    expect(await accessGate(new Request('https://mvp-v4.vercel.app/api/learner/me', { headers: { cookie } }), env)).toBeUndefined();
    expect((await accessGate(page('/learn/dashboard', { cookie }), { ACCESS_GATE_CODE: 'a-new-code-after-rotation' })).status).toBe(401);
  });

  it('machine-only addresses stay open: the issuer, Passport status lists, health and cron', async () => {
    process.env.ACCESS_GATE_CODE = CODE;
    for (const p of ['/.well-known/did.json', '/api/verify/status/abc', '/api/health', '/api/cron/outbox']) expect(await middleware(page(p)), p).toBeUndefined();
    for (const p of ['/', '/demo', '/api/verify/QBX-ABC', '/api/demo/start', '/pricing']) expect((await middleware(page(p))).status, p).toBe(401);
  });

  it('the app is marked noindex while private: header, robots.txt and page meta', () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
    const all = vercel.headers.find(h => h.source === '/(.*)').headers;
    expect(all).toContainEqual({ key: 'X-Robots-Tag', value: 'noindex, nofollow' });
    expect(fs.readFileSync(path.join(root, 'frontend', 'public', 'robots.txt'), 'utf8')).toMatch(/Disallow: \/\s*$/);
    expect(fs.readFileSync(path.join(root, 'frontend', 'public', 'index.html'), 'utf8')).toContain('<meta name="robots" content="noindex, nofollow" />');
  });
});
