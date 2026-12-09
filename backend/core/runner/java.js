// core/runner/java.js — server-side Java grading (QBX-024). The learner's
// program is compiled and run in its own short-lived JVM with:
//   - an empty environment (no secrets reach it),
//   - the Java security manager and a policy granting nothing but its own
//     scratch folder (the file-handling lessons write files there): no other
//     files, no network, environment variables or other programs,
//   - a 64 MB heap and a time limit, after which the process is killed.
// The runtime: QBX_JAVA_HOME, else the one made at build time
// (backend/runtime/jre, scripts/build-java-runtime.js), else JAVA_HOME, else
// `java` on the server's PATH. It must be Java 21 (17 to 23): Java 24 removed
// the security manager, and the grader refuses to run without it.
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { harnessSource, parseHarness, HARNESS_CLASS } from './javaHarness.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLED = path.resolve(HERE, '../../runtime/jre');
const COMPILE_MS = 20000;
const RUN_MS = Number(process.env.QBX_JAVA_RUN_MS) || 6000;

let home = null;
function javaHome() {
  if (home !== null) return home;
  const candidates = [process.env.QBX_JAVA_HOME, BUNDLED, process.env.JAVA_HOME].filter(Boolean);
  for (const c of candidates) {
    const bin = path.join(c, 'bin/java');
    if (!fs.existsSync(bin)) continue;
    try { fs.accessSync(bin, fs.constants.X_OK); home = c; return home; } catch {
      // A deploy can drop the executable bit: copy once to /tmp and restore it.
      const copy = path.join(os.tmpdir(), 'qbx-jre');
      if (!fs.existsSync(path.join(copy, 'bin/java'))) fs.cpSync(c, copy, { recursive: true });
      for (const f of fs.readdirSync(path.join(copy, 'bin'))) fs.chmodSync(path.join(copy, 'bin', f), 0o755);
      for (const f of ['lib/jspawnhelper', 'lib/jexec']) if (fs.existsSync(path.join(copy, f))) fs.chmodSync(path.join(copy, f), 0o755);
      home = copy; return home;
    }
  }
  // `java` on the server's PATH, found now: the child itself runs with no PATH.
  for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
    const bin = path.join(dir, 'java');
    if (dir && fs.existsSync(bin)) { home = path.dirname(path.dirname(fs.realpathSync(bin))); return home; }
  }
  home = '';
  return home;
}
const javaBin = () => (javaHome() ? path.join(javaHome(), 'bin/java') : 'java');

let available = null;
/** True when a Java runtime that still has the security manager (17 to 23) is there. */
export function javaAvailable() {
  if (available) return available;
  available = new Promise((resolve) => {
    const p = spawn(javaBin(), ['-version'], { env: {} });
    let out = '';
    p.stderr.on('data', d => { out += d; });
    p.stdout.on('data', d => { out += d; });
    p.on('error', () => resolve(false));
    p.on('close', (c) => {
      const major = Number((/version "(\d+)/.exec(out) || [])[1]);
      resolve(c === 0 && major >= 17 && major < 24);
    });
  });
  return available;
}

function exec(args, { stdin = '', timeoutMs, cwd }) {
  return new Promise((resolve) => {
    const p = spawn(javaBin(), args, { cwd, env: {}, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = ''; let err = ''; let killed = false;
    const cap = (s, d) => (s.length > 20000 ? s : s + d);
    p.stdout.on('data', d => { out = cap(out, d.toString()); });
    p.stderr.on('data', d => { err = cap(err, d.toString()); });
    const timer = setTimeout(() => { killed = true; p.kill('SIGKILL'); }, timeoutMs);
    p.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, out, err: e.message, timedOut: false }); });
    p.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err, timedOut: killed }); });
    p.stdin.on('error', () => {});
    p.stdin.end(stdin);
  });
}

const cleanErr = (s, dir) => String(s || '').split('\n')
  .filter(l => !/^WARNING:|^Picked up|^Note:/.test(l)).join('\n').split(dir + path.sep).join('').trim().slice(0, 1500);

/**
 * Compile and run once per input. @returns {Promise<{ compiled: boolean, error: string|null, runs: { stdin, out, err, timedOut }[] }>}
 */
export async function compileAndRun(code, inputs = ['']) {
  const src = String(code || '');
  const name = (/public\s+(?:final\s+)?class\s+(\w+)/.exec(src) || [])[1] || 'Main';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qbx-java-'));
  const policy = `${dir}.policy`;
  try {
    fs.writeFileSync(policy, `grant {\n  permission java.io.FilePermission ${JSON.stringify(`${dir}${path.sep}-`)}, "read,write,delete";\n};\n`);
    fs.writeFileSync(path.join(dir, `${name}.java`), src);
    const c = await exec(['-Xmx256m', '-Xshare:auto', '-m', 'jdk.compiler/com.sun.tools.javac.Main', '-nowarn', '-encoding', 'UTF-8', '-d', dir, path.join(dir, `${name}.java`)], { cwd: dir, timeoutMs: COMPILE_MS });
    if (c.code !== 0) return { compiled: false, error: c.timedOut ? 'Compiling took too long.' : cleanErr(c.err || c.out, dir) || 'It did not compile.', runs: [] };
    const runs = [];
    for (const stdin of inputs) {
      const r = await exec(['-Xmx64m', '-Xss1m', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1', '-Xshare:auto', '-Djava.security.manager', `-Djava.security.policy==${policy}`, '-Dfile.encoding=UTF-8', '-cp', dir, name], { stdin, cwd: dir, timeoutMs: RUN_MS });
      runs.push({ stdin, out: r.out, err: r.timedOut ? 'Took too long (an endless loop?)' : (r.code !== 0 ? cleanErr(r.err, dir) || `Exited with code ${r.code}` : null), timedOut: r.timedOut });
    }
    return { compiled: true, error: null, runs };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(policy, { force: true });
  }
}

const CALL_MS = Number(process.env.QBX_JAVA_CALL_MS) || 2500;

/**
 * QBX-024 / QBX-041: compile the learner's code with the hidden grader class
 * and call their methods directly (core/runner/javaHarness.js). The learner's
 * main is never run. Class files live in folders the learner's code cannot
 * write; the learner's code may only touch its own work folder.
 * @returns {Promise<{ compiled: boolean, error: string|null, graderError?: string, results: ({status, kind, value}|null)[], timedOut: boolean }>}
 */
export async function compileAndCall(code, tests) {
  const src = String(code || '');
  const name = (/public\s+(?:final\s+)?class\s+(\w+)/.exec(src) || [])[1] || 'Main';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qbx-javac-'));
  const srcDir = path.join(dir, 'src'); const learner = path.join(dir, 'learner'); const grader = path.join(dir, 'grader'); const work = path.join(dir, 'work');
  for (const d of [srcDir, learner, grader, work]) fs.mkdirSync(d);
  const policy = `${dir}.policy`;
  try {
    fs.writeFileSync(path.join(srcDir, `${name}.java`), src);
    fs.writeFileSync(path.join(srcDir, `${HARNESS_CLASS}.java`), harnessSource(tests, name));
    const c = await exec(['-Xmx256m', '-Xshare:auto', '-m', 'jdk.compiler/com.sun.tools.javac.Main', '-nowarn', '-encoding', 'UTF-8', '-d', learner,
      path.join(srcDir, `${name}.java`), path.join(srcDir, `${HARNESS_CLASS}.java`)], { cwd: dir, timeoutMs: COMPILE_MS });
    if (c.code !== 0) {
      const msg = cleanErr(c.err || c.out, srcDir);
      // Errors only in the grader's file: the learner's code compiles, but a
      // method or class the task names is missing or has other parameters.
      const learnerErrors = msg.split('\n').some(l => l.startsWith(`${name}.java`) || (!l.startsWith(`${HARNESS_CLASS}.java`) && /error:/.test(l) && !l.includes(HARNESS_CLASS)));
      if (!c.timedOut && !learnerErrors && msg.includes(`${HARNESS_CLASS}.java`)) {
        const what = (/error: (cannot find symbol|.*cannot be applied.*|incompatible types.*|.*is not abstract.*|.*has private access.*)/.exec(msg) || [])[1] || '';
        const sym = (/symbol:\s+(?:method|class|variable)\s+(.+)/.exec(msg) || [])[1] || '';
        return { compiled: false, error: null, graderError: `${what}${sym ? `: ${sym.trim()}` : ''}`.trim() || 'mismatch', results: [], timedOut: false };
      }
      return { compiled: false, error: c.timedOut ? 'Compiling took too long.' : msg || 'It did not compile.', results: [], timedOut: false };
    }
    // Only the grader's own class file goes to the grader's code base.
    fs.renameSync(path.join(learner, `${HARNESS_CLASS}.class`), path.join(grader, `${HARNESS_CLASS}.class`));
    const url = (d) => `file:${d}${path.sep}`;
    fs.writeFileSync(policy, `grant codeBase ${JSON.stringify(url(grader))} {\n  permission java.lang.RuntimePermission "setIO";\n};\n`
      + `grant {\n  permission java.io.FilePermission ${JSON.stringify(`${work}${path.sep}-`)}, "read,write,delete";\n  permission java.io.FilePermission ${JSON.stringify(work)}, "read";\n};\n`);
    const nonce = crypto.randomBytes(12).toString('hex');
    const totalMs = Math.max(RUN_MS, tests.length * CALL_MS + 3000);
    const r = await exec(['-Xmx64m', '-Xss1m', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1', '-Xshare:auto', '-Djava.security.manager', `-Djava.security.policy==${policy}`,
      '-Dfile.encoding=UTF-8', `-Duser.dir=${work}`, '-cp', `${grader}${path.delimiter}${learner}`, HARNESS_CLASS], { stdin: `${nonce}\n${CALL_MS}\n`, cwd: work, timeoutMs: totalMs });
    return { compiled: true, error: null, results: parseHarness(r.out, nonce, tests.length), timedOut: r.timedOut, crashed: r.code !== 0 && !r.timedOut ? cleanErr(r.err, dir).split('\n')[0] : null };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(policy, { force: true });
  }
}
