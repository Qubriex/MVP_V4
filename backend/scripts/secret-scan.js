#!/usr/bin/env node
// scripts/secret-scan.js — find credentials in the repository (QBX-035).
//   node backend/scripts/secret-scan.js            tracked files now
//   node backend/scripts/secret-scan.js --history  every commit (slow)
// Prints file, line and the kind of secret, never the value. Exit 1 if found.
// The local-only test password and PIN (scripts/testCredentials.js) are allowed:
// they are refused for every remote database.
import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RULES = [
  ['Postgres URL with password', /postgres(?:ql)?:\/\/[^\s:@/'"`]+:[^\s@'"`]{6,}@[^\s'"`]+/],
  ['Google API key', /AIza[0-9A-Za-z_-]{35}/],
  ['Anthropic / OpenAI key', /\b(?:sk-ant-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,})\b/],
  ['Private key', /-----BEGIN (?:RSA |EC |OPENSSH |)PRIVATE KEY-----/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ['Vercel / Neon token', /\b(?:vercel_[A-Za-z0-9]{24,}|npg_[A-Za-z0-9]{12,})\b/],
  ['Password literal', /(?:password|passwd|pwd)\s*[:=]\s*['"`](?!local-dev-only-pass-2026)[^'"`\s]{8,}['"`]/i],
  ['Password in docs', /Password\s*[`:]\s*`(?!local-dev-only-pass-2026)[^`\s]{8,}`/],
  ['Secret assignment', /\b(?:JWT_SECRET|SUBJECT_SECRET|DEV_LOGIN_SECRET|CRON_SECRET|GEMINI_API_KEY(?:_\d)?)\s*=\s*['"]?[A-Za-z0-9_\-+/=]{16,}/]
];
// Fixtures that are deliberately fake (tests assert the scanner and the app refuse them).
const SKIP = [/^backend\/scripts\/secret-scan\.js$/, /package-lock\.json$/, /\.(png|jpg|jpeg|gif|webp|mp4|mp3|wav|pdf|woff2?|ico|zip|data|wasm)$/i, /^frontend\/build\//, /node_modules\//];
const FAKE = /example|placeholder|xxxx|change|<[^>]+>|\$\{|process\.env|your[-_ ]|dummy|fake|test-secret|not-a-real/i;

// Test suites create their own accounts in a throwaway in-memory database:
// their password literals are fixtures, not credentials.
const FIXTURE = (file, kind) => kind === 'Password literal' && /(^|\/)tests?\//.test(file);

function scanText(file, text, hits, where = '') {
  text.split('\n').forEach((line, i) => {
    for (const [kind, re] of RULES) {
      if (FIXTURE(file, kind)) continue;
      const m = re.exec(line);
      if (m && !FAKE.test(m[0])) hits.push(`${where}${file}:${i + 1}  ${kind}`);
    }
  });
}

const hits = [];
if (process.argv.includes('--history')) {
  const log = execFileSync('git', ['log', '--all', '-p', '--no-color', '--unified=0', '--format=COMMIT %h'], { cwd: ROOT, maxBuffer: 1 << 30 }).toString();
  let commit = ''; let file = '';
  for (const line of log.split('\n')) {
    if (line.startsWith('COMMIT ')) { commit = line.slice(7); continue; }
    if (line.startsWith('+++ b/')) { file = line.slice(6); continue; }
    if (!line.startsWith('+') || line.startsWith('+++') || SKIP.some(r => r.test(file))) continue;
    for (const [kind, re] of RULES) { if (FIXTURE(file, kind)) continue; const m = re.exec(line); if (m && !FAKE.test(m[0])) hits.push(`commit ${commit}  ${file}  ${kind}`); }
  }
} else {
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT }).toString().split('\n').filter(f => f && !SKIP.some(r => r.test(f)));
  for (const f of files) {
    let text;
    try { text = execFileSync('git', ['show', `:${f}`], { cwd: ROOT, maxBuffer: 1 << 28 }).toString(); } catch { continue; }
    if (text.includes('\u0000')) continue;
    scanText(f, text, hits);
  }
}
const unique = [...new Set(hits)];
if (unique.length) { console.log(`${unique.length} possible secret(s):`); unique.forEach(h => console.log(`  ${h}`)); process.exitCode = 1; } else console.log('No secrets found.');
