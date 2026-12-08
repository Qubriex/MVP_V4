// QBX-011: one Telugu term per concept (the Check is చెక్, a learner's review
// is పునశ్చరణ, a faculty review is సమీక్ష; Hindi staff reviews are समीक्षा).
// QBX-012: no English sentence inside Telugu text on the History page and
// the topic pages. QBX-023: Topics is అంశాలు / विषय, the Check step is
// translated, and a lesson's own name stays in its page title.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const FE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../frontend/src');
const dict = (l) => JSON.parse(fs.readFileSync(path.join(FE, `i18n/${l}.json`), 'utf8'));
const te = dict('te'); const hi = dict('hi');
const learnerKeys = (d) => Object.entries(d).filter(([k]) => !/^(inst|adm|emp|devx)\./.test(k));

describe('Telugu and Hindi terms', () => {
  it('QBX-011: learner text never says "check" or "review" in English, or రివ్యూ', () => {
    const bad = learnerKeys(te).filter(([k, v]) => /(?<![A-Za-z{])([Cc]heck|[Rr]eviews?)(?![A-Za-z}])|రివ్యూ/.test(v) && k !== 'learn.resume.resumePreview').map(([k]) => k);
    expect(bad).toEqual([]);
  });
  it('QBX-011: staff text uses సమీక్ష / समीक्षा for a review', () => {
    expect(Object.entries(te).filter(([k, v]) => /^(inst|adm|emp)\./.test(k) && /(?<![A-Za-z{])[Rr]eview(?![A-Za-z}])/.test(v))).toEqual([]);
    expect(Object.entries(hi).filter(([k, v]) => /^(inst|adm|emp)\./.test(k) && /रिव्यू/.test(v))).toEqual([]);
  });
  it('QBX-012 / QBX-023: the reported labels are translated', () => {
    expect(te['nav.courses']).not.toMatch(/Topics/);
    expect(hi['nav.courses']).not.toMatch(/Topics/);
    expect(te['lj.lesson.step.check']).toMatch(/[ఀ-౿]/);
    expect(hi['lj.lesson.step.check']).toMatch(/[ऀ-ॿ]/);
    expect(te['lj.history.sub']).not.toMatch(/evidence|authorship/);
    expect(te['pub.topics.howChecked']).not.toMatch(/^Checks:/);
  });
  it('QBX-023: a page\'s own title (a lesson name) is not replaced by the generic one', () => {
    expect(fs.readFileSync(path.join(FE, 'hooks/usePageTitle.js'), 'utf8')).toMatch(/pageTitle\.path === pathname/);
  });
});
