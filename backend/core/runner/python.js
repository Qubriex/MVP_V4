// core/runner/python.js — server-side Python grading (QBX-033). One warm
// worker thread runs one job at a time; a job that runs past the limit ends
// the thread (the next job starts a fresh one).
import { Worker } from 'worker_threads';

const WORKER_URL = new URL('./pythonWorker.js', import.meta.url);
const LIMIT_MS = Number(process.env.QBX_RUN_LIMIT_MS) || 15000;
const BOOT_MS = 20000;
// Code that imports numpy or pandas gets extra time the first time (the download).
const PACKAGE_MS = 20000;

let worker = null;
let booted = false;
let seq = 0;
let chain = Promise.resolve();

// The thread gets no secrets: only the proxy settings a test machine may need
// to fetch numpy/pandas (none are set on Vercel).
const PASS_ENV = ['HTTPS_PROXY', 'https_proxy', 'NO_PROXY', 'no_proxy', 'NODE_USE_ENV_PROXY', 'NODE_EXTRA_CA_CERTS'];
function spawn() {
  const env = Object.fromEntries(PASS_ENV.filter(k => process.env[k]).map(k => [k, process.env[k]]));
  worker = new Worker(WORKER_URL, { env, resourceLimits: { maxOldGenerationSizeMb: 256 } });
  worker.unref();
  booted = false;
  return worker;
}

function runOne(job) {
  const w = worker || spawn();
  const id = ++seq;
  const pkgs = /^\s*(import|from)\s+(numpy|pandas)\b/m.test(`${job.setup || ''}\n${job.code || ''}`);
  const limit = LIMIT_MS + (booted ? 0 : BOOT_MS) + (pkgs ? PACKAGE_MS : 0);
  return new Promise((resolve) => {
    const done = (out) => { clearTimeout(timer); w.off('message', onMsg); w.off('error', onErr); w.off('exit', onExit); resolve(out); };
    const onMsg = (m) => { if (m.id === id) { booted = true; done(m); } };
    const onErr = (e) => { worker = null; done({ ok: false, output: '', error: `The runner stopped: ${e.message}`, results: [] }); };
    const onExit = () => { worker = null; done({ ok: false, output: '', error: 'The runner stopped.', results: [] }); };
    const timer = setTimeout(() => {
      worker = null; w.terminate();
      done({ ok: false, output: '', error: 'timeout', timedOut: true, results: (job.tests || []).map(t => ({ name: t.name, hidden: !!t.hidden, passed: false, got: 'Took too long (an endless loop?)' })) });
    }, limit);
    w.on('message', onMsg); w.once('error', onErr); w.once('exit', onExit);
    w.postMessage({ id, code: String(job.code || ''), tests: job.tests || [], setup: job.setup || '' });
  });
}

/** Run Python code against tests on the server. Jobs queue one after another. */
export function runPython(job) {
  const p = chain.then(() => runOne(job));
  chain = p.catch(() => {});
  return p;
}
