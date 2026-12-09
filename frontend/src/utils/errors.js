// src/utils/errors.js — one way to read API errors. Legacy routes answer
// {error: "text"}; v4.3.1 routes answer {error: {code, message}}.
export function errMsg(e, fallback = 'Something went wrong. Please try again.') {
  const err = e?.response?.data?.error;
  if (!err) return e?.response ? fallback : 'Could not reach the server. Check your connection.';
  let text = typeof err === 'string' ? err : err.message || fallback;
  // QBX-043: a server error names its short error ID (matches the server log).
  const id = e.response.data.error_id;
  if (typeof id === 'string' && /^[\w-]{1,16}$/.test(id)) text = `${text} (Error ID: ${id})`;
  // A deployment that is missing configuration names what to set.
  const missing = e.response.data.missing_env;
  return Array.isArray(missing) && missing.length ? `${text} Missing: ${missing.join(', ')}.` : text;
}
