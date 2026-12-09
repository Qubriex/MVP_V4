// QBX-037 (round 2): "విలువలుపై" in jv-m1-l3. A Telugu plural takes its
// oblique form before a case ending (విలువలపై, మార్కులలో, విలువలకు). Scans
// every Telugu string in both courses, as written and as full Telugu.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { native } from '../../core/language/style.js';

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/courses');
const BAD = /([ఀ-౿]+లు)(పై|లో|ని|ను|కి|కు|తో)(?![ఀ-౿])/;

function teStrings() {
  const out = [];
  const take = (o, where) => {
    if (Array.isArray(o)) o.forEach(x => take(x, where));
    else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'te') collect(v, where); else take(v, where); }
  };
  const collect = (v, where) => { if (typeof v === 'string') out.push([where, v]); else if (v && typeof v === 'object') Object.values(v).forEach(x => collect(x, where)); };
  for (const lang of ['python', 'java']) {
    for (const f of fs.readdirSync(path.join(DATA, lang)).filter(x => x.endsWith('.json'))) {
      const d = JSON.parse(fs.readFileSync(path.join(DATA, lang, f), 'utf8'));
      (d.lessons || []).forEach(l => take(l, l.id));
      if (d.project) take(d.project, `${d.id}-project`);
    }
  }
  return out;
}

describe('QBX-037 Telugu plural endings', () => {
  it('values పై becomes విలువలపై in full Telugu', () => {
    expect(native('Operators values పై పని చేస్తాయి', 'te')).toContain('విలువలపై');
    expect(native('Operators values పై పని చేస్తాయి', 'te')).not.toContain('విలువలుపై');
    expect(native('marks లో', 'te')).toContain('మార్కులలో');
  });
  it('no lesson string, as written or as full Telugu, has a plural before a case ending', () => {
    const bad = teStrings().flatMap(([w, s]) => [s, native(s, 'te')].filter(x => BAD.test(x)).map(x => `${w}: ${x.match(BAD)[0]}`));
    expect(bad).toEqual([]);
  });
});
