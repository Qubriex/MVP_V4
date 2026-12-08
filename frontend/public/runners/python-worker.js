/* runners/python-worker.js — runs a learner's Python in Pyodide (WebAssembly),
   inside a Web Worker: no page access, no network calls from the code, and the
   page ends the worker if it runs too long. Message in: { code, tests, stdin }.
   Tests: { name, call, expected } compares repr(eval(call)) with expected
   (_qbx_out(fn, *args) gives what fn printed);
   { name, stdin, output } runs the whole program and compares what it printed. */
// QBX-030: numbers that are equal pass however they are written (30 and 30.0).
const numEq = (a, b) => {
  const x = Number(a); const y = Number(b);
  return a != null && b != null && String(a).trim() !== '' && String(b).trim() !== '' && Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(y));
};
const sameText = (got, want) => {
  const g = String(got).trim().split('\n'); const w = String(want).trim().split('\n');
  return g.length === w.length && g.every((line, i) => {
    if (line.trimEnd() === w[i].trimEnd()) return true;
    const a = line.trim().split(/\s+/); const b = w[i].trim().split(/\s+/);
    return a.length === b.length && a.every((t, k) => t === b[k] || numEq(t, b[k]));
  });
};

let ready = null;
function boot() {
  if (!ready) {
    importScripts('/vendor/pyodide/pyodide.js');
    ready = loadPyodide({ indexURL: '/vendor/pyodide/' });
  }
  return ready;
}

const HARNESS = `
import sys, io, json, builtins
def _qbx_run(src, stdin_text):
    out = io.StringIO()
    feed = iter(stdin_text.split("\\n")) if stdin_text else iter([])
    def _input(prompt=""):
        out.write(str(prompt))
        try:
            return next(feed)
        except StopIteration:
            return ""
    def _qbx_out(fn, *args, **kwargs):
        buf = io.StringIO()
        prev = sys.stdout
        sys.stdout = buf
        try:
            fn(*args, **kwargs)
        finally:
            sys.stdout = prev
        return buf.getvalue()
    g = {"__name__": "__main__", "input": _input, "_qbx_out": _qbx_out}
    old = sys.stdout
    sys.stdout = out
    err = None
    try:
        exec(src, g)
    except Exception as e:
        err = f"{type(e).__name__}: {e}"
    finally:
        sys.stdout = old
    return g, out.getvalue(), err
`;

// NumPy and pandas are not in our own copy of Pyodide; when a learner's code
// imports them, the runner (not the learner's code) loads the official
// Pyodide builds of those packages, once per worker.
const PKG_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.27.8/full/';
const PKGS = {
  numpy: ['numpy-2.0.2-cp312-cp312-pyodide_2024_0_wasm32.whl'],
  pandas: ['numpy-2.0.2-cp312-cp312-pyodide_2024_0_wasm32.whl', 'six-1.16.0-py2.py3-none-any.whl', 'python_dateutil-2.9.0.post0-py2.py3-none-any.whl', 'pytz-2024.1-py2.py3-none-any.whl', 'pandas-2.2.3-cp312-cp312-pyodide_2024_0_wasm32.whl']
};
const loaded = new Set();
async function loadImports(py, code) {
  const wanted = Object.keys(PKGS).filter(p => new RegExp(`^\\s*(import|from)\\s+${p}\\b`, 'm').test(code));
  const files = [...new Set(wanted.flatMap(p => PKGS[p]))].filter(f => !loaded.has(f));
  if (!files.length) return;
  await py.loadPackage(files.map(f => PKG_BASE + f));
  files.forEach(f => loaded.add(f));
}

self.onmessage = async (e) => {
  const { code, tests = [], stdin = '' } = e.data;
  try {
    const py = await boot();
    await loadImports(py, code);
    py.runPython(HARNESS);
    const run = py.globals.get('_qbx_run');
    // A program that reads input runs first with the first test's input.
    const firstStdin = stdin || (tests.find(t => t.stdin != null) || {}).stdin || '';
    const first = run(code, firstStdin);
    const globals = first.get(0); const output = first.get(1); const error = first.get(2) ?? null;
    const results = [];
    for (const t of tests) {
      if (t.call) {
        let got = null; let err = null;
        try {
          py.globals.set('_qbx_g', globals);
          got = py.runPython(`repr(eval(${JSON.stringify(t.call)}, _qbx_g))`);
        } catch (ex) { err = String(ex.message || ex).split('\n').filter(Boolean).pop(); }
        results.push({ name: t.name, hidden: !!t.hidden, passed: err == null && (got === t.expected || numEq(got, t.expected)), got: err || got, expected: t.expected, call: t.hidden ? null : t.call });
      } else if (t.output != null) {
        const r = run(code, t.stdin || '');
        const printed = String(r.get(1)).trim(); const err = r.get(2) ?? null;
        results.push({ name: t.name, hidden: !!t.hidden, passed: !err && sameText(printed, t.output), got: err || printed, expected: t.output, stdin: t.hidden ? null : t.stdin });
      }
    }
    self.postMessage({ ok: !error, output, error, results });
  } catch (ex) {
    self.postMessage({ ok: false, output: '', error: String(ex.message || ex), results: [] });
  }
};
