// src/utils/askStream.js — Ask Qubirex, answered as it is written (Fault 5, Sasi's fix list).
// POST /api/assist/ask/stream sends one JSON object per line:
//   {"t":"delta","text"} … then {"t":"done","answer","links","ms"} or {"t":"error","error","error_id"}.
// Errors are thrown shaped like axios errors ({ response: { status, data } }) so
// errMsg() shows them, with the error ID, the same way as everywhere else.
// Browsers without streaming fetch use the one-piece endpoint instead.
import api, { csrfToken } from './api';

const BASE = process.env.REACT_APP_API_BASE_URL || '/api';
const fail = (status, data) => Object.assign(new Error(data?.error || 'failed'), { response: { status, data } });

export async function streamAsk({ question, lang, signal, onDelta }) {
  const canStream = typeof fetch === 'function' && typeof ReadableStream !== 'undefined' && typeof TextDecoder !== 'undefined';
  if (!canStream) {
    const r = await api.post('/assist/ask', { question, lang }, { signal });
    onDelta?.(r.data.answer || '');
    return r.data;
  }
  const csrf = csrfToken();
  const res = await fetch(`${BASE}/assist/ask/stream`, {
    method: 'POST', credentials: 'include', signal,
    headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': decodeURIComponent(csrf) } : {}) },
    body: JSON.stringify({ question, lang })
  });
  if (!res.ok || !res.body) {
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    throw fail(res.status, data || { error: null });
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let done = null;
  for (;;) {
    const { value, done: end } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { continue; }
      if (msg.t === 'delta') onDelta?.(msg.text || '');
      else if (msg.t === 'done') done = msg;
      else if (msg.t === 'error') throw fail(502, { error: msg.error, error_id: msg.error_id });
    }
    if (end) break;
  }
  if (!done) throw fail(502, { error: null });
  return done;
}
