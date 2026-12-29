// Fault 3 (Sasi's fix list, 26 Dec 2026): links used a misspelt domain. The
// brand is Qubirex (q-u-b-i-r-e-x). The misspelling may appear only in links
// to the GitHub organisation, which really has that name until it is renamed.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SKIP = new Set(['node_modules', '.git', 'build', 'pglite', 'runtime']);
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (SKIP.has(e.name) ? [] : e.isDirectory() ? files(path.join(dir, e.name)) : /\.(js|mjs|json|md|html|txt|example)$/.test(e.name) || e.name.startsWith('.env') ? [path.join(dir, e.name)] : []));
const MISSPELT = new RegExp(['qub', 'riex'].join(''), 'i'); // split so this file does not match itself
const GITHUB_ORG = new RegExp(`github\\.com/${['Qub', 'riex'].join('')}/`, 'gi');

describe('Fault 3 — no misspelt domain', () => {
  it('appears nowhere in the app, its tests or its docs, except GitHub organisation links', () => {
    const hits = ['frontend/src', 'frontend/public', 'backend/core', 'backend/api', 'backend/scripts', 'backend/data', 'backend/tests', 'docs', 'api'].flatMap(d => (fs.existsSync(path.join(repo, d)) ? files(path.join(repo, d)) : []))
      .flatMap(f => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => (MISSPELT.test(l.replace(GITHUB_ORG, '')) ? `${path.relative(repo, f)}:${i + 1}` : null)).filter(Boolean));
    expect(hits).toEqual([]);
  });
});
