// P3 interface items: QBX-005 (the sample credential is marked as a sample),
// QBX-008 (no raw "{placeholder}" and no "0 of 0" before data loads),
// QBX-013 (controls at least 24 px tall).
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const FE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../frontend/src');
const read = (p) => fs.readFileSync(path.join(FE, p), 'utf8');

describe('P3 interface', () => {
  it('QBX-005: QBX-DEMO-0000 is shown as a sample credential, not as authentic', () => {
    const v = read('pages/Verify.js');
    expect(v).toMatch(/data-sample-credential/);
    expect(v).toMatch(/result\.sample\s*\n?\s*\? <strong/);
    for (const l of ['en', 'te', 'hi']) expect(JSON.parse(read(`i18n/${l}.json`))['verify.sampleBanner']).toBeTruthy();
  });
  it('QBX-008: a missing value never prints as {name}; the dashboard waits for its data', async () => {
    expect(read('context/UiLangContext.js')).toMatch(/vars\[k\] != null \? String\(vars\[k\]\) : ''/);
    expect(read('pages/learn/Dashboard.js')).toMatch(/if \(!data\) return <LoadingRows/);
  });
  it('QBX-013: buttons, links styled as buttons and breadcrumbs are at least 24 px tall', () => {
    expect(read('styles/ui.css')).toMatch(/button, \[role="button"\], a\.ln-btn, \.ln-link, summary, select, \.in-crumbs a, \.in-crumbs button \{ min-height: 24px; \}/);
  });
});
