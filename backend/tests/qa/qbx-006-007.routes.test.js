// QBX-006: unknown addresses get HTTP 404 and a page with a link home; every
// real section of the app is still served. QBX-007: every route has its own
// page title.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const app = read('frontend/src/App.js');
const vercel = JSON.parse(read('vercel.json'));

describe('QBX-006 — page not found', () => {
  const sections = [...new Set([...app.matchAll(/path="\/([a-z-]+)/g)].map(m => m[1]))];
  const served = (p) => vercel.rewrites.some(r => r.destination === '/index.html' && new RegExp(`^${r.source.replace(/\(\.\*\)/g, '.*')}$`).test(p));
  it('every section of the app is served by the app', () => {
    for (const s of sections) expect(served(`/${s}`), s).toBe(true);
    expect(served('/')).toBe(true);
  });
  it('an unknown address is not sent to the app (Vercel answers 404 with 404.html)', () => {
    expect(served('/no-such-page')).toBe(false);
    expect(read('frontend/public/404.html')).toMatch(/href="\/"/);
  });
  it('inside the app an unknown address shows the not-found page, not home', () => {
    expect(app).toMatch(/<Route path="\*" element={<NotFound \/>} \/>/);
  });
});

describe('QBX-007 — page titles', () => {
  it('every route has a title', () => {
    const titles = read('frontend/src/hooks/usePageTitle.js');
    const have = new Set([...titles.matchAll(/\['(\/[^']*)', 'title\./g)].map(m => m[1]));
    const missing = [];
    for (const prefix of ['/employer', '/admin', '/institution', '/learn']) {
      const start = app.indexOf(`path="${prefix}/*"`);
      const end = app.indexOf('</Routes>', start);
      for (const [, p] of app.slice(start, end).matchAll(/path="([^"]+)"/g)) {
        if (p === `${prefix}/*` || p === '*') continue;
        const full = p.startsWith('/') ? p : `${prefix}/${p}`;
        if (!have.has(full)) missing.push(full);
      }
    }
    expect(missing).toEqual([]);
  });
});
