// core/runner/grade.js — the server grades practice and projects (QBX-033).
// The browser may run the visible tests for quick feedback, but only these
// results count. Hidden tests never leave the server: a learner sees only
// whether each one passed.
//   python → Pyodide in a locked worker thread (core/runner/python.js)
//   java   → compiled and run in a locked-down JVM (core/runner/java.js,
//            QBX-024): the program must compile, print the right output for
//            each input, and have the parts the task asks for.
import { runPython } from './python.js';
import { compileAndRun, javaAvailable } from './java.js';
import { javaTests, norm } from './tests.js';

export { javaTests };

function javaStructure(code, tests) {
  const src = String(code || '');
  return tests.map(t => {
    let passed = false;
    try { const re = new RegExp(t.pattern || t.absent, t.flags || 'm'); passed = t.absent ? !re.test(src) : re.test(src); } catch { passed = false; }
    return { name: t.name, hidden: !!t.hidden, passed, got: passed ? 'ok' : 'missing' };
  });
}

async function gradeJava(code, tests) {
  if (!(await javaAvailable())) {
    return { graded: false, passed: false, structure_ok: false, results: tests.map(t => ({ name: t.name, hidden: !!t.hidden, passed: false, got: 'Java is not available on this server.' })), error: 'Java is not available on this server.', output: '', runner: 'none' };
  }
  const runTests = tests.filter(t => t.output != null || t.lines != null);
  const inputs = [...new Set(runTests.map(t => t.stdin || ''))];
  const r = await compileAndRun(code, inputs.length ? inputs : ['']);
  const byInput = new Map((r.runs || []).map(x => [x.stdin, x]));
  const structure = javaStructure(code, tests);
  const results = tests.map((t, i) => {
    if (t.output == null && t.lines == null) return structure[i];
    if (!r.compiled) return { name: t.name, hidden: !!t.hidden, passed: false, got: 'did not compile' };
    const run = byInput.get(t.stdin || '');
    if (run.err) return { name: t.name, hidden: !!t.hidden, passed: false, got: run.err.split('\n')[0] };
    const got = norm(run.out);
    const passed = t.lines != null ? got.split('\n').filter(Boolean).length === t.lines : got === norm(t.output);
    return { name: t.name, hidden: !!t.hidden, passed, got: got.slice(0, 500) };
  });
  const first = r.runs?.[0];
  return {
    graded: true, passed: results.length > 0 && results.every(x => x.passed), results,
    error: r.compiled ? (first?.err || null) : r.error, output: first?.out?.slice(0, 5000) || '', timedOut: !!first?.timedOut, runner: 'java-server'
  };
}

/** @returns {Promise<{ graded: boolean, passed: boolean, results: object[], error: string|null, output: string, timedOut?: boolean, runner: string }>} */
export async function gradeCode({ language, code, tests = [], setup = '' }) {
  if (language === 'python') {
    const r = await runPython({ code, tests, setup });
    const results = r.results || [];
    return { graded: true, passed: results.length === tests.length && tests.length > 0 && results.every(x => x.passed), results, error: r.error || null, output: r.output || '', timedOut: !!r.timedOut, runner: 'python-server' };
  }
  if (language === 'java') return gradeJava(code, tests);
  return { graded: false, passed: false, results: [], error: 'This language is not graded yet.', output: '', runner: 'none' };
}

/** What the page may show: visible tests in full, hidden ones as pass/fail only. */
export function publicResults(results, tests) {
  return results.map((r, i) => {
    const t = tests[i] || {};
    if (t.hidden) return { hidden: true, passed: !!r.passed };
    return { name: t.name, passed: !!r.passed, got: r.got ?? null, expected: t.expected ?? t.output ?? (t.lines != null ? `${t.lines} lines` : null), call: t.call || null, stdin: t.stdin ?? null };
  });
}

/** Tests the browser may run itself: the visible ones. */
export const visibleTests = (tests = []) => tests.filter(t => !t.hidden);
