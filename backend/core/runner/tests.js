// core/runner/tests.js — the tests a task is graded with (no runtimes here, so
// the catalog can use it).
export const norm = (s) => String(s ?? '').replace(/\r/g, '').split('\n').map(l => l.trimEnd()).join('\n').trim();

/**
 * Java tests: { pattern } / { absent } check the source; { stdin?, output }
 * runs the program. A task's own output (+ stdin) is the first run test;
 * with output_check: 'lines' only the number of lines is compared (for
 * programs that print the learner's own name).
 */
export function javaTests(task) {
  const tests = [...(task.tests || [])];
  if (task.output != null && !tests.some(t => t.output != null)) {
    tests.unshift(task.output_check === 'lines'
      ? { name: 'compiles, runs and prints the right number of lines', stdin: task.stdin || '', lines: norm(task.output).split('\n').length }
      : { name: 'compiles, runs and prints the right output', stdin: task.stdin || '', output: task.output });
  }
  return tests;
}

