// src/utils/demoPassport.js — the sample Passport (QBX-DEMO-0000), never on the
// server. The Home page card and /verify both draw it from this one record,
// so every skill and label always matches (QBX-002).
export const DEMO_ID = 'QBX-DEMO-0000';
export const DEMO = {
  status: 'valid', sample: true, evidence_id: DEMO_ID, issuer: 'did:web:qubirex.in', version: 2, valid_until: '2028-03-14T00:00:00Z', label_function: 'qep:label_v2',
  target: { title: 'Python + SQL for Data Roles', version: 2, language: 'telugu', commissionedBy: 'Sample college' },
  skills_public: true,
  skills: [
    { skill_id: 'd1', name: 'SQL joins', nameKey: 'home.s1', label: 'Confirmed', evidence: 'L2', assurance: 'A3', freshness: 0.95, last_demonstrated: '2026-09-21', theta: 0.75 },
    { skill_id: 'd2', name: 'SQL aggregation', nameKey: 'home.s2', label: 'Confirmed', evidence: 'L2', assurance: 'A2', freshness: 0.9, last_demonstrated: '2026-09-24', theta: 0.75 },
    { skill_id: 'd3', name: 'Python functions', nameKey: 'home.s3', label: 'Partial', evidence: 'L2', assurance: 'A2', freshness: 0.55, last_demonstrated: '2026-06-26', theta: 0.7 }
  ]
};

