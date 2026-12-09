// core/runner/tests.js — the tests a task is graded with (no runtimes here, so
// the catalog can use it).
export const norm = (s) => String(s ?? '').replace(/\r/g, '').split('\n').map(l => l.trimEnd()).join('\n').trim();

/**
 * Java tests (QBX-024 / QBX-041):
 *   { call } / { run }      the hidden grader calls the learner's methods
 *   { stdin?, output }       the learner's program runs with that input
 *   { pattern } / { absent } style hints only: shown, never blocking
 * A task that names no call or input tests (a "print this" program such as
 * jv-m1-l1) is graded on its printed output; with output_check: 'lines' only
 * the number of lines counts (the learner prints their own name).
 */
export function javaTests(task) {
  const tests = [...(task.tests || [])];
  const graded = tests.some(t => t.call != null || t.run != null || t.output != null || t.lines != null);
  if (task.output != null && !graded) {
    tests.unshift(task.output_check === 'lines'
      ? { name: 'prints the right number of lines', stdin: task.stdin || '', lines: norm(task.output).split('\n').length }
      : { name: 'prints the right output', stdin: task.stdin || '', output: task.output });
  }
  return tests;
}
