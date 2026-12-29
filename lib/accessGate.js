// lib/accessGate.js — a private-preview gate (Fault 4, Sasi's fix list, 26 Dec 2026).
//
// Until publication is approved, only people with the access code (Sasi and
// Ganesh) may open the app. Vercel's own options for this cost money on the
// current Hobby plan (Password Protection is a paid add-on; protecting the
// main .vercel.app address and adding a second member need Pro), so the gate
// is in our code, run by Vercel Routing Middleware (middleware.js), free.
//
//   ACCESS_GATE_CODE   set in Vercel by the founder (never in the repo): turns
//                      the gate ON. Unset = OFF (nothing changes). Use 16+
//                      random characters; changing it signs everyone out.
//
// Opening any page without the cookie shows a small "Private preview" form.
// The right code sets an HttpOnly cookie for 30 days (one per browser: phone
// and laptop each enter it once). The cookie holds an HMAC of the code, never
// the code. Pages the outside world must reach (the issuer's did.json, the
// Passport status lists, health, cron) are never gated.
// Uses only Web APIs (Request, Response, crypto.subtle), so it runs in
// Vercel middleware and in Node tests alike.

export const COOKIE = 'qx_access';
export const PATH = '/__access';
const MAX_AGE = 30 * 24 * 3600;
const enc = new TextEncoder();

const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
const same = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i += 1) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
/** The cookie value for this code: changes when the code changes. */
export const tokenFor = (code) => hmac(code, 'qx-access-v1');
const cookieOf = (request) => {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`).exec(request.headers.get('cookie') || '');
  return m ? m[1] : null;
};
// Only a path on this site: "/learn/x?y", never "//evil.example" or "https://…".
const safeNext = (v) => (typeof v === 'string' && /^\/(?![/\\])[^\s]*$/.test(v) && !v.startsWith(PATH) ? v.slice(0, 500) : '/');
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function page({ name, next, error }) {
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Private preview · ${esc(name)}</title>
<style>
:root{--bg:#faf9f5;--card:#fff;--line:#e5e2d9;--text:#1f1e1d;--muted:#5e5d59;--primary:#c4302a;--danger:#8a2c0d;--field:#8d897e}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Telugu","Noto Sans Devanagari",sans-serif;padding:16px}
main{width:100%;max-width:400px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:28px;box-shadow:0 8px 24px -12px rgba(31,30,29,.18)}
h1{font-size:22px;margin:0 0 6px}p{margin:0 0 6px;color:var(--muted);font-size:15px}
label{display:block;font-weight:600;margin:18px 0 6px}input{width:100%;font:inherit;padding:12px;border:1px solid var(--field);border-radius:10px;background:#fff;color:var(--text)}
input:focus{outline:3px solid rgba(196,48,42,.25);border-color:var(--primary)}
button{margin-top:14px;width:100%;font:inherit;font-weight:600;padding:12px;border:0;border-radius:10px;background:var(--primary);color:#fff;cursor:pointer}
.err{color:var(--danger);font-weight:600;margin-top:12px}
</style></head><body><main>
<h1>Private preview</h1>
<p>${esc(name)} is not public yet. Enter the access code to continue.</p>
<p lang="te">ఇది ఇంకా పబ్లిక్ కాదు. కొనసాగడానికి access code ఇవ్వండి.</p>
<p lang="hi">यह अभी सार्वजनिक नहीं है। आगे बढ़ने के लिए access code डालें।</p>
<form method="post" action="${PATH}"><input type="hidden" name="next" value="${esc(next)}">
<label for="code">Access code</label><input id="code" name="code" type="password" autocomplete="current-password" required autofocus>
${error ? '<p class="err" role="alert">That code is not right. Please try again.</p>' : ''}
<button type="submit">Open</button></form></main></body></html>`;
  return body;
}
const html = (body, status, extra = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', ...extra } });

/**
 * → a Response that stops the request (the form, a redirect, a 401), or
 *   undefined to let it through. `exempt`: path prefixes that are never gated.
 */
export async function accessGate(request, env = {}, { name = 'Qubirex', exempt = [] } = {}) {
  const code = String(env.ACCESS_GATE_CODE || '').trim();
  if (!code) return undefined; // gate off
  const url = new URL(request.url);
  if (exempt.some(p => url.pathname === p || (p.endsWith('/') && url.pathname.startsWith(p)))) return undefined;
  const want = await tokenFor(code);
  if (url.pathname === PATH && request.method === 'POST') {
    let form;
    try { form = await request.formData(); } catch { form = new FormData(); }
    const next = safeNext(String(form.get('next') || '/'));
    const given = String(form.get('code') || '').slice(0, 200).trim();
    if (given && same(await tokenFor(given), want)) {
      return new Response(null, { status: 303, headers: { location: next, 'cache-control': 'no-store', 'set-cookie': `${COOKIE}=${want}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax` } });
    }
    return html(page({ name, next, error: true }), 401);
  }
  if (same(cookieOf(request), want)) return url.pathname === PATH ? Response.redirect(new URL('/', url), 303) : undefined;
  // Not signed in: pages get the form (the address stays the same); anything else a plain 401.
  const wantsPage = request.method === 'GET' && (request.headers.get('accept') || '').includes('text/html');
  if (wantsPage || url.pathname === PATH) return html(page({ name, next: url.pathname === PATH ? '/' : safeNext(url.pathname + url.search) }), 401);
  return new Response(JSON.stringify({ error: 'This preview is private.' }), { status: 401, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
}
