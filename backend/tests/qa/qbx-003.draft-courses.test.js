// QBX-003: draft courses are "Coming soon" for learners (no lessons, cannot
// be opened, added or assigned). (The skill path itself is taught by the
// tutor for every skill, so it never shows a draft course.)
import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import { allCourses, addCourse } from '../../core/courses/learning.js';

let me;
const get = (p) => me.agent.get(`/api/learner${p}`);
const post = (p, b = {}) => me.agent.post(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);

beforeAll(async () => {
  await freshDb();
  const app = await makeApp();
  await seedTestData({ log: () => {} });
  me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
}, 60000);

describe('QBX-003 — drafts are Coming soon', () => {
  it('the catalog lists drafts as coming soon, with no lessons', async () => {
    const list = (await get('/courses')).body.courses;
    const drafts = list.filter(c => c.status === 'draft');
    expect(drafts.length).toBeGreaterThan(0);
    for (const c of drafts) expect(c).toMatchObject({ coming_soon: true, lessons: 0, modules: 0, next_lesson_id: null });
  });
  it('a draft cannot be opened or added', async () => {
    const r = await get('/courses/javascript');
    expect(r.status).toBe(404);
    expect(r.body.coming_soon).toBe(true);
    expect((await post('/courses/javascript/add')).status).toBe(409);
    const draft = allCourses().find(c => c.status === 'draft');
    await expect(addCourse('anyone', draft.id, 'college')).rejects.toThrow(/coming soon/);
  });
});
