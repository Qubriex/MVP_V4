// Fault 2 (Sasi's fix list, 26 Dec 2026): the pricing page showed the word
// PRICE in square brackets. No placeholder like that (or TBD, NAME in square
// brackets) may reach a page, in the app's
// code or in the English, Telugu and Hindi text.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'frontend', 'src');
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.(js|json)$/.test(e.name) ? [path.join(dir, e.name)] : []));
// Capitals in square brackets inside a quoted string (shown text), e.g. PRICE, TBD, COMPANY NAME.
// Code like [TEMPLATE] (an array of a constant) or a[0] is not matched.
const PLACEHOLDER = /['"`][^'"`\n]*\[[A-Z]{3,}(?: [A-Z]{2,})*\][^'"`\n]*['"`]/;

describe('Fault 2 — no placeholder text', () => {
  it('no square-bracket placeholder (PRICE, TBD, NAME) anywhere in the app or its translations', () => {
    const hits = files(root).flatMap(f => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => (PLACEHOLDER.test(l) ? `${path.relative(root, f)}:${i + 1}: ${l.trim().slice(0, 100)}` : null)).filter(Boolean));
    expect(hits).toEqual([]);
  });
  it('the college and employer plans say "Talk to us for pricing" in English, Telugu and Hindi', () => {
    for (const lang of ['en', 'te', 'hi']) {
      const t = JSON.parse(fs.readFileSync(path.join(root, 'i18n', `${lang}.json`), 'utf8'));
      expect(t['price.talkToUs'], lang).toBeTruthy();
      expect(t['price.talkToUs']).toBe(t['emp.tools.talkPricing']);
    }
    const page = fs.readFileSync(path.join(root, 'pages', 'public', 'Pricing.js'), 'utf8');
    expect(page.match(/'price\.talkToUs'/g)).toHaveLength(3);
  });
});
