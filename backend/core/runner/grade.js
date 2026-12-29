// core/runner/grade.js — the server grades practice and projects (QBX-033).
// The browser may run the visible tests for quick feedback, but only these
// results count. Hidden tests never leave the server: a learner sees only
// whether each one passed.
//   python → Pyodide in a locked worker thread (core/runner/python.js)
//   java   → compiled and run in a locked-down JVM (core/runner/java.js,
//            QBX-024): the program must compile, print the right output for
//            each input, and have the parts the task asks for.
import { runPython } from './python.js';
import { compileAndRun, compileAndCall, javaAvailable } from './java.js';
import { isCallTest, isRunTest, isHintTest, sameValue } from './javaHarness.js';
import { javaTests, norm } from './tests.js';

export { javaTests };

// QBX-024 / QBX-041: source-text checks ("uses % 100") are hints only. They
// are shown, but they never fail a submission: equivalent correct code
// (!(year % 100 == 0)) must pass.
function javaHints(code, tests) {
  const src = String(code || '');
  return tests.map(t => {
    let ok = false;
    try { const re = new RegExp(t.pattern || t.absent, t.flags || 'm'); ok = t.absent ? !re.test(src) : re.test(src); } catch { ok = true; }
    return { name: t.name, hidden: !!t.hidden, hint: true, passed: ok, got: ok ? 'ok' : 'hint' };
  });
}

const javaGone = (tests) => ({ graded: false, passed: false, structure_ok: false, results: tests.map(t => ({ name: t.name, hidden: !!t.hidden, passed: false, got: 'Java is not available on this server.' })), error: 'Java is not available on this server.', output: '', runner: 'none' });

async function gradeJava(code, tests) {
  if (!(await javaAvailable())) return javaGone(tests);
  const results = new Array(tests.length);
  let error = null; let output = ''; let timedOut = false; let graderError = null;

  // 1. Method tests: the hidden grader calls the learner's methods.
  const callIdx = tests.map((t, i) => (isCallTest(t) ? i : -1)).filter(i => i >= 0);
  if (callIdx.length) {
    const r = await compileAndCall(code, callIdx.map(i => tests[i]));
    if (!r.compiled) { error = r.error; graderError = r.graderError || null; }
    callIdx.forEach((ti, k) => {
      const t = tests[ti]; const base = { name: t.name || t.call || 'test', hidden: !!t.hidden };
      if (!r.compiled) { results[ti] = { ...base, passed: false, got: r.graderError ? 'method not found' : 'did not compile' }; return; }
      const x = r.results[k];
      if (!x) { results[ti] = { ...base, passed: false, got: r.timedOut ? 'took too long' : (r.crashed || 'the program stopped (System.exit?)') }; return; }
      if (x.status === 'TIMEOUT') { timedOut = true; results[ti] = { ...base, passed: false, got: 'took too long (an endless loop?)' }; return; }
      if (x.status === 'EXC') { results[ti] = { ...base, passed: false, got: x.value.split('\n')[0].slice(0, 300) }; return; }
      const got = t.prints ? norm(x.value) : (x.kind === 'S' ? x.value : x.value);
      const passed = t.prints ? norm(got) === norm(t.expected) : sameValue(got, t.expected);
      results[ti] = { ...base, passed, got: String(got).slice(0, 500) };
    });
  }

  // 2. Program tests: the learner's main runs with each input.
  const runIdx = tests.map((t, i) => (isRunTest(t) ? i : -1)).filter(i => i >= 0);
  if (runIdx.length && !error && !graderError) {
    const inputs = [...new Set(runIdx.map(i => tests[i].stdin || ''))];
    const r = await compileAndRun(code, inputs);
    const byInput = new Map((r.runs || []).map(x => [x.stdin, x]));
    if (!r.compiled) error = r.error;
    output = r.runs?.[0]?.out?.slice(0, 5000) || '';
    timedOut = timedOut || !!r.runs?.some(x => x.timedOut);
    for (const ti of runIdx) {
      const t = tests[ti]; const base = { name: t.name, hidden: !!t.hidden };
      if (!r.compiled) { results[ti] = { ...base, passed: false, got: 'did not compile' }; continue; }
      const run = byInput.get(t.stdin || '');
      if (run.err) { results[ti] = { ...base, passed: false, got: run.err.split('\n')[0] }; continue; }
      const got = norm(run.out);
      const passed = t.lines != null ? got.split('\n').filter(Boolean).length === t.lines : got === norm(t.output);
      results[ti] = { ...base, passed, got: got.slice(0, 500) };
    }
  } else if (runIdx.length) {
    for (const ti of runIdx) results[ti] = { name: tests[ti].name, hidden: !!tests[ti].hidden, passed: false, got: graderError ? 'method not found' : 'did not compile' };
  }

  // 3. Hints: shown, never blocking.
  const hintIdx = tests.map((t, i) => (isHintTest(t) && !isCallTest(t) && !isRunTest(t) ? i : -1)).filter(i => i >= 0);
  const hints = javaHints(code, hintIdx.map(i => tests[i]));
  hintIdx.forEach((ti, k) => { results[ti] = hints[k]; });

  // A learner's own main still shows its output when nothing else ran it.
  if (!output && !error && !graderError && !runIdx.length) {
    const r = await compileAndRun(code, ['']);
    output = r.runs?.[0]?.out?.slice(0, 5000) || '';
  }
  const graded = results.filter(x => !x.hint);
  return {
    graded: true, passed: graded.length > 0 && graded.every(x => x.passed), results,
    error: error || (graderError ? `grader:${graderError}` : null), grader_error: graderError, output, timedOut, runner: 'java-server'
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

/**
 * Why a test failed, in a way that helps without giving the answer or the
 * hidden test's values (Fault 8, Sasi's fix list: the hint said "try zero or a
 * negative number" when the loop ran one time too few).
 *   reads_fewer  the program read fewer input lines than the test gave
 *   reads_more   it asked for more input than the test gave
 *   lines        it printed a different number of lines than expected
 *   error        it stopped with an error (the type only)
 *   output       anything else: the printed result is different
 */
export function whyFailed(r, t) {
  if (!r || r.passed || r.hint || t?.output == null) return null;
  const got = String(r.got ?? '');
  const err = /^([A-Z]\w*(Error|Exception)|KeyboardInterrupt|SystemExit)\b/.exec(got);
  if (err) return { key: 'error', type: err[1] };
  if (Number.isFinite(r.given) && r.given > 1) {
    if (r.past_end > 0) return { key: 'reads_more' };
    if (r.reads < r.given) return { key: 'reads_fewer', reads: r.reads, given: r.given };
  }
  const n = (x) => String(x).trim().split('\n').filter(Boolean).length;
  if (n(got) !== n(t.output)) return { key: 'lines', got: n(got), want: n(t.output) };
  return { key: 'output' };
}

/** What the page may show: visible tests in full, hidden ones as pass/fail only (plus why, without values). */
export function publicResults(results, tests) {
  return results.map((r, i) => {
    const t = tests[i] || {};
    const why = whyFailed(r, t);
    if (t.hidden) return { hidden: true, passed: !!r.passed, ...(r.hint ? { hint: true } : {}), ...(why ? { why } : {}) };
    return { name: t.name || t.call, passed: !!r.passed, got: r.got ?? null, expected: t.expected ?? t.output ?? (t.lines != null ? `${t.lines} lines` : null), call: t.call || null, stdin: t.stdin ?? null, ...(r.hint ? { hint: true } : {}), ...(t.prints ? { prints: true } : {}), ...(why ? { why } : {}) };
  });
}

/** Tests the browser may run itself: the visible ones. */
export const visibleTests = (tests = []) => tests.filter(t => !t.hidden);
