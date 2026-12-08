// QBX-019: every API answer carries Server-Timing (server time apart from
// network time), and the warm-up keeps production awake in college hours.
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { freshDb, makeApp } from '../helpers/setup.js';

let app;
beforeAll(async () => { await freshDb(); app = await makeApp(); });

describe('QBX-019 — speed', () => {
  it('API answers say how long the server took', async () => {
    const r = await request(app).get('/api/health?deep=1');
    expect(r.headers['server-timing']).toMatch(/^app;dur=\d/);
  });
  it('a warm-up runs every 10 minutes in Indian college hours', () => {
    const wf = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.github/workflows/warm.yml'), 'utf8');
    expect(wf).toMatch(/cron: '\*\/10 3-12 \* \* 1-6'/);
    expect(wf).toMatch(/api\/health\?deep=1/);
  });
});
