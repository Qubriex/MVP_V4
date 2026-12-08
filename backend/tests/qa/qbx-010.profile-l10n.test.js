// QBX-010: the profile page has no English-only text in Telugu and Hindi, and
// the city is shown capitalised.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const FE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../frontend/src');
const src = fs.readFileSync(path.join(FE, 'components/learn/ProfileSections.js'), 'utf8');
const te = JSON.parse(fs.readFileSync(path.join(FE, 'i18n/te.json'), 'utf8'));

describe('QBX-010 — profile page', () => {
  it('no label, title, placeholder or empty text is hard-coded in English', () => {
    const literal = [...src.matchAll(/(addLabel=|title: |text: |label: |placeholder: )(['"])((?:(?!\2).)*)\2/g)]
      .map(m => m[3]).filter(v => /[A-Za-z]/.test(v) && !v.startsWith('http'));
    expect(literal).toEqual([]);
  });
  it('the empty-state texts are in Telugu', () => {
    for (const k of ['noEducation', 'addEducation', 'noExperience', 'noProjects', 'noCertifications']) expect(te[`learn.profileRecords.${k}`]).toMatch(/[ఀ-౿]/);
  });
  it('the city is capitalised on the profile', () => {
    expect(fs.readFileSync(path.join(FE, 'pages/learn/Profile.js'), 'utf8')).toMatch(/titleCase\(draft\.city\)/);
  });
});
