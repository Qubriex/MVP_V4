// QBX-022: the Telugu landing page and Passport evidence labels use natural
// Telugu: "explained in words" (not "loudly"), "ran the code" for practical
// work, "companies" for employers (not "owners/landlords"), "know your goal".
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const te = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../frontend/src/i18n/te.json'), 'utf8'));

describe('QBX-022 — Telugu landing strings', () => {
  it('uses the reviewed wording', () => {
    expect(te['assure.A2']).toBe('మాటల్లో వివరించారు');
    expect(te['level.L2']).toBe('కోడ్ రన్ చేసి తనిఖీ చేశారు');
    expect(te['home.kicker']).toMatch(/కంపెనీల కోసం$/);
    expect(te['home.step1']).toBe('మీ లక్ష్యం తెలుసుకోండి');
  });
  it('"employers" is never translated as owners or landlords', () => {
    const owners = new Set(['emp.company.onlyOwnersCanChange', 'emp.team.owner', 'emp.team.ownersManageAccountRecruiters', 'emp.home.ownerAccountNeedsDo', 'adm.employers.domainOwner']);
    const bad = Object.entries(te).filter(([k, v]) => /యజమాన/.test(v) && !owners.has(k)).map(([k]) => k);
    expect(bad).toEqual([]);
  });
});
