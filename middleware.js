// middleware.js — Vercel Routing Middleware for the app (Fault 4, Sasi's fix list).
// Runs before every request. The private-preview gate is OFF until the founder
// sets ACCESS_GATE_CODE in the Vercel project (see lib/accessGate.js and
// docs/qa/FAULT4_PRIVATE_ACCESS.md).
import { accessGate } from './lib/accessGate.js';

// Reached by machines, never by a visitor's browser: stay open.
const EXEMPT = ['/.well-known/did.json', '/api/verify/status/', '/api/health', '/api/cron/'];

export default function middleware(request) {
  return accessGate(request, process.env, { name: 'Qubirex', exempt: EXEMPT });
}
