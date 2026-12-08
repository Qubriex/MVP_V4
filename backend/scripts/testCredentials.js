// scripts/testCredentials.js — the one place the test accounts' password and
// learner PIN come from (QBX-035).
//
//   • Local database (PGlite, no DATABASE_URL): fixed local-only values, so the
//     test suite and local e2e scripts work with no setup. They never reach a
//     deployed database: seeding a remote database refuses them.
//   • Remote database (DATABASE_URL, POSTGRES_URL or a *_DATABASE_URL from a
//     Vercel storage integration): QBX_TEST_PASSWORD and QBX_TEST_PIN must be
//     set from the secret store. Nothing is printed or logged.
//
// The values used on staging live in the secret store; ask the tech lead.

/** Local-only values (PGlite / CI). Refused for any remote database. */
export const LOCAL_TEST_PASSWORD = 'local-dev-only-pass-2026';
export const LOCAL_TEST_PIN = '730514';

const DB_KEY = /(^|_)(DATABASE_URL|POSTGRES_URL)$/;

/** True when the environment points at a remote PostgreSQL database. */
export function usesRemoteDatabase(env = process.env) {
  return Object.keys(env).some((k) => DB_KEY.test(k) && /^postgres(ql)?:\/\//.test(String(env[k] || '')));
}

/**
 * The password and PIN to seed the test accounts with.
 * @returns {{ password: string, pin: string, local: boolean }}
 */
export function testCredentials(env = process.env) {
  const remote = usesRemoteDatabase(env);
  const password = env.QBX_TEST_PASSWORD || (remote ? null : LOCAL_TEST_PASSWORD);
  const pin = env.QBX_TEST_PIN || (remote ? null : LOCAL_TEST_PIN);
  if (!password || !pin) {
    throw new Error('Test accounts on a remote database need QBX_TEST_PASSWORD and QBX_TEST_PIN from the secret store (ask the tech lead). The local defaults are refused for remote databases.');
  }
  if (remote) {
    if (password === LOCAL_TEST_PASSWORD || pin === LOCAL_TEST_PIN) throw new Error('The local-only test password and PIN cannot be used on a remote database.');
    if (password.length < 16) throw new Error('QBX_TEST_PASSWORD must be at least 16 characters.');
    if (!/^\d{6}$/.test(pin) || /^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) throw new Error('QBX_TEST_PIN must be 6 digits and not a run or a repeat.');
  }
  return { password, pin, local: !remote };
}
