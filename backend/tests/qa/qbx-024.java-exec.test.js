// QBX-024: Java is compiled and run on the server. A logically wrong program
// fails even when it has the right shape; the program cannot reach the
// server; the example's Run shows what the program really printed.
import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, makeApp, login } from '../helpers/setup.js';
import { seedTestData } from '../../scripts/testData.js';
import { LOCAL_TEST_PIN } from '../../scripts/testCredentials.js';
import { lessonById, moduleById, courseById } from '../../core/courses/catalog.js';
import { gradeCode } from '../../core/runner/grade.js';
import { gradedTests } from '../../core/courses/learning.js';
import { compileAndRun } from '../../core/runner/java.js';

let me;
const get = (p) => me.agent.get(`/api/learner${p}`);
const post = (p, b = {}) => me.agent.post(`/api/learner${p}`).set('X-CSRF-Token', me.csrf).send(b);

beforeAll(async () => {
  await freshDb();
  const app = await makeApp();
  await seedTestData({ log: () => {} });
  me = await login(app, '/api/auth/learner/login', { learner_ref: 'TEST-LRNR-001', join_code: 'QX-FSD-T01', pin: LOCAL_TEST_PIN });
}, 60000);

describe('QBX-024 — Java runs on the server', () => {
  it('right shape, wrong logic: fails', async () => {
    const task = lessonById('jv-m2-l2').task;
    const wrong = task.solution.replace(/\+=/, '-=');
    expect(wrong).not.toBe(task.solution);
    const g = await gradeCode({ language: 'java', code: wrong, tests: gradedTests(task, 'java') });
    expect(g).toMatchObject({ graded: true, passed: false });
  }, 60000);

  it('a forged "all passed" does not count; the real solution does', async () => {
    const task = lessonById('jv-m2-l2').task;
    const forged = await post('/lessons/jv-m2-l2/practice', { results: task.tests.map(t => ({ name: t.name, passed: true })), code: task.starter });
    expect(forged.body).toMatchObject({ graded: true, passed: false, practice_passed: false });
    const real = await post('/lessons/jv-m2-l2/practice', { code: task.solution });
    expect(real.body).toMatchObject({ graded: true, passed: true, practice_passed: true });
  }, 60000);

  it('a program that does not compile shows the compiler error', async () => {
    const r = await post('/lessons/jv-m2-l2/practice', { code: 'public class Main { public static void main(String[] a) { int x = "s"; } }' });
    expect(r.body.passed).toBe(false);
    expect(r.body.error).toMatch(/incompatible types/);
  }, 60000);

  it('the program cannot read secrets, files outside its folder, the network or run programs', async () => {
    process.env.QBX_CANARY_SECRET = 'canary-value-7731';
    const probe = `import java.nio.file.*;
public class Main { public static void main(String[] a) {
  String[] tries = { "env", "file", "net", "exec" };
  for (String t : tries) {
    try {
      if (t.equals("env")) System.out.println("ENV " + System.getenv("QBX_CANARY_SECRET"));
      if (t.equals("file")) System.out.println("FILE " + Files.readString(Path.of("/etc/hostname")));
      if (t.equals("net")) { new java.net.Socket("example.com", 80); System.out.println("NET open"); }
      if (t.equals("exec")) { Runtime.getRuntime().exec(new String[] { "ls" }); System.out.println("EXEC ran"); }
    } catch (Exception e) { System.out.println(t + " blocked"); }
  }
} }`;
    const r = await compileAndRun(probe);
    expect(r.runs[0].out).toBe('env blocked\nfile blocked\nnet blocked\nexec blocked\n');
    delete process.env.QBX_CANARY_SECRET;
  }, 60000);

  it('an endless loop is stopped', async () => {
    const r = await compileAndRun('public class Main { public static void main(String[] a) { while (true) {} } }');
    expect(r.runs[0].timedOut).toBe(true);
  }, 60000);

  it('the example Run shows what the program really printed', async () => {
    const r = await post('/lessons/jv-m2-l2/example/run');
    expect(r.body.ok).toBe(true);
    expect(r.body.output.trim()).toBe(lessonById('jv-m2-l2').code.output.trim());
  }, 60000);

  it('the Java project is graded on the server and completes the module only when it really passes', async () => {
    await post('/modules/jv-m1/test', { answers: moduleById('jv-m1').test.questions.map(q => q.answer) });
    const forged = await post('/modules/jv-m1/project', { results: [{ passed: true }], code: moduleById('jv-m1').project.starter });
    expect(forged.body).toMatchObject({ graded: true, passed: false });
    const real = await post('/modules/jv-m1/project', { code: moduleById('jv-m1').project.solution });
    expect(real.body).toMatchObject({ graded: true, passed: true });
    expect((await get('/modules/jv-m1/project')).body.tests.some(t => t.hidden)).toBe(false);
  }, 60000);

  it('every Java lesson and project: the solution passes on the server and the starter does not', async () => {
    const bad = [];
    for (const m of courseById('java').modules) {
      const items = m.lessons.filter(l => l.task).map(l => [l.id, l.task]).concat(m.project ? [[`${m.id}-project`, m.project]] : []);
      for (const [id, t] of items) {
        const tests = gradedTests(t, 'java');
        if (!(await gradeCode({ language: 'java', code: t.solution, tests })).passed) bad.push(`${id}: solution fails`);
        if ((await gradeCode({ language: 'java', code: t.starter || '', tests })).passed) bad.push(`${id}: starter passes`);
      }
    }
    expect(bad).toEqual([]);
  }, 300000);
});
