// QBX-009: course titles, descriptions and levels read in Telugu and Hindi
// (technical terms may stay English).
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { catalog, courseById } from '../../core/courses/catalog.js';

const FE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../frontend/src');
const i18n = (l) => JSON.parse(fs.readFileSync(path.join(FE, `i18n/${l}.json`), 'utf8'));

describe('QBX-009 — course descriptions', () => {
  it('every course title and summary is written in Telugu and Hindi script', () => {
    for (const c of catalog().courses) {
      const raw = courseById(c.id);
      expect(raw.title.te, c.id).toMatch(/[ఀ-౿]/);
      expect(raw.title.hi, c.id).toMatch(/[ऀ-ॿ]/);
      expect(raw.summary.te, c.id).toMatch(/[ఀ-౿]/);
      expect(raw.summary.hi, c.id).toMatch(/[ऀ-ॿ]/);
    }
  });
  it('the level is translated wherever it is shown', () => {
    const levels = new Set(catalog().courses.map(c => courseById(c.id).level.toLowerCase()));
    for (const l of levels) {
      expect(i18n('te')[`lj.courses.level.${l}`]).toMatch(/[ఀ-౿]/);
      expect(i18n('hi')[`lj.courses.level.${l}`]).toMatch(/[ऀ-ॿ]/);
    }
    for (const f of ['pages/learn/Courses.js', 'pages/learn/Course.js', 'pages/public/Topics.js']) {
      expect(fs.readFileSync(path.join(FE, f), 'utf8')).not.toMatch(/\{c\.level\}/);
    }
  });
});
