// Local stand-in for Vercel Routing Middleware (Fault 4 recording only).
// Runs the SAME gate code the three projects deploy (lib/accessGate.js and
// packages/brand/server/accessGate.js) in front of the local servers:
//   :5000 → app (localhost:3000)   :5001 → Qubirex site (:4321)   :5002 → Inferexaa site (:4323)
// ACCESS_GATE_CODE here is a made-up TEST value, not the real code.
import http from 'http';
import { accessGate as appGate } from '../../../lib/accessGate.js';
import { accessGate as siteGate } from '../../../../inferexaa-official-website/packages/brand/server/accessGate.js';
const env = { ACCESS_GATE_CODE: process.env.TEST_CODE || 'test-only-code-2026' };
const targets = [
  [5000, 3000, (req) => appGate(req, env, { name: 'Qubirex', exempt: ['/.well-known/did.json', '/api/verify/status/', '/api/health', '/api/cron/'] })],
  [5001, 4321, (req) => siteGate(req, env, { name: 'Qubirex' })],
  [5002, 4323, (req) => siteGate(req, env, { name: 'Inferexaa' })]
];
for (const [port, up, gate] of targets) {
  http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const request = new Request(`http://localhost:${port}${req.url}`, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
    const out = await gate(request);
    if (out) { res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(Buffer.from(await out.arrayBuffer())); return; }
    const p = http.request({ host: 'localhost', port: up, path: req.url, method: req.method, headers: { ...req.headers, host: `localhost:${up}` } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    p.on('error', () => { res.writeHead(502); res.end(); }); if (body) p.write(body); p.end();
  }).listen(port);
}
console.log('gate test servers on 5000 5001 5002');
