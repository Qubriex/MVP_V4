// core/runner/pythonWorker.js — runs a learner's Python (Pyodide, WebAssembly)
// in a worker thread for server-side grading (QBX-033). The thread starts with
// an empty environment (no secrets), the JavaScript bridge modules are removed
// before any learner code runs, and the parent ends the thread on a time limit.
// Same test format as the browser runner (frontend/public/runners/python-worker.js).
import { parentPort } from 'worker_threads';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const INDEX = path.dirname(require.resolve('pyodide/package.json')) + path.sep;

const HARNESS = `
import sys, io
for _m in ("js", "pyodide_js", "pyodide.code", "pyodide.http", "pyodide.ffi", "pyodide.webloop"):
    sys.modules[_m] = None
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
    except BaseException as e:
        err = f"{type(e).__name__}: {e}"
    finally:
        sys.stdout = old
    return g, out.getvalue(), err
def _qbx_call(g, call):
    try:
        return repr(eval(call, g)), None
    except BaseException as e:
        return None, f"{type(e).__name__}: {e}"
`;

// NumPy and pandas are loaded only when the learner's code imports them: the
// same official Pyodide builds the browser runner uses, fetched once per thread.
const PKG_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.27.8/full/';
const PKGS = {
  numpy: ['numpy-2.0.2-cp312-cp312-pyodide_2024_0_wasm32.whl'],
  pandas: ['numpy-2.0.2-cp312-cp312-pyodide_2024_0_wasm32.whl', 'six-1.16.0-py2.py3-none-any.whl', 'python_dateutil-2.9.0.post0-py2.py3-none-any.whl', 'pytz-2024.1-py2.py3-none-any.whl', 'pandas-2.2.3-cp312-cp312-pyodide_2024_0_wasm32.whl']
};
const loaded = new Set();
async function loadImports(p, code) {
  const wanted = Object.keys(PKGS).filter(k => new RegExp(`^\\s*(import|from)\\s+${k}\\b`, 'm').test(code));
  const files = [...new Set(wanted.flatMap(k => PKGS[k]))].filter(f => !loaded.has(f));
  if (!files.length) return;
  await p.loadPackage(files.map(f => PKG_BASE + f), { messageCallback: () => {}, errorCallback: () => {} });
  files.forEach(f => loaded.add(f));
}

let py = null;
async function boot() {
  if (py) return py;
  const { loadPyodide } = await import('pyodide');
  py = await loadPyodide({ indexURL: INDEX, stdout: () => {}, stderr: () => {} });
  py.runPython(HARNESS);
  for (const m of ['js', 'pyodide_js']) { try { py.unregisterJsModule(m); } catch { /* not registered */ } }
  return py;
}

parentPort.on('message', async ({ id, code, tests = [], setup = '' }) => {
  try {
    const p = await boot();
    await loadImports(p, `${setup}\n${code}`);
    const run = p.globals.get('_qbx_run');
    const call = p.globals.get('_qbx_call');
    const src = setup ? `${setup}\n${code}` : code;
    const firstStdin = (tests.find(t => t.stdin != null) || {}).stdin || '';
    const first = run(src, firstStdin);
    const g = first.get(0); const output = String(first.get(1)); const error = first.get(2) ?? null;
    const results = [];
    for (const t of tests) {
      if (t.call != null) {
        const r = call(g, t.call);
        const got = r.get(0) ?? null; const err = r.get(1) ?? null;
        results.push({ name: t.name, hidden: !!t.hidden, passed: err == null && got === t.expected, got: err || got });
      } else if (t.output != null) {
        const r = run(src, t.stdin || '');
        const printed = String(r.get(1)).trim(); const err = r.get(2) ?? null;
        results.push({ name: t.name, hidden: !!t.hidden, passed: !err && printed === String(t.output).trim(), got: err || printed });
      } else {
        results.push({ name: t.name, hidden: !!t.hidden, passed: false, got: 'This test cannot run on the server.' });
      }
    }
    parentPort.postMessage({ id, ok: !error, output: output.slice(0, 20000), error, results });
  } catch (e) {
    parentPort.postMessage({ id, ok: false, output: '', error: String(e?.message || e).split('\n').slice(-3).join('\n'), results: [] });
  }
});
