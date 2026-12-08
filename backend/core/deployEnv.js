// core/deployEnv.js — which deployment this is, and the guard that keeps
// non-production deployments off the production database (QBX-034).
//
// Three checks, before any migration or seed:
//   1. The database carries its role in qbx_database_role. A production
//      deployment marks its database 'production' and refuses one marked
//      'staging'. Any other deployment refuses a database marked 'production'.
//   2. QBX_PRODUCTION_DB_HOSTS (comma-separated host names, not secrets): a
//      non-production deployment refuses a database on one of these hosts.
//   3. A Vercel preview/development deployment must say its database is
//      staging (QBX_DATABASE_ROLE=staging); otherwise it refuses to start.
// Local runs (no VERCEL_ENV, PGlite or a local Postgres) are not checked.
import * as dal from './db/dal.js';

/** 'production' | 'preview' | 'development' | 'local' */
export function deployEnv(env = process.env) {
  if (env.VERCEL_ENV) return env.VERCEL_ENV;
  if (env.QBX_DEPLOY_ENV) return env.QBX_DEPLOY_ENV;
  return 'local';
}
export const isProductionDeploy = (env = process.env) => deployEnv(env) === 'production';

export function databaseHost(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return null; }
}
// Neon gives one database a pooled and a direct host ("-pooler"): the same database.
const sameHost = (a, b) => a.replace('-pooler.', '.') === b.replace('-pooler.', '.');

export class DatabaseIsolationError extends Error {
  constructor(message) { super(message); this.name = 'DatabaseIsolationError'; this.missing = ['a staging database (docs/qa/PHASE0_TECH_LEAD_STEPS.md)']; }
}

/** Checks 2 and 3: from the environment alone. Returns an error message or null. */
export function isolationProblemFromEnv(env = process.env, url = null) {
  const where = deployEnv(env);
  if (where === 'production' || where === 'local') return null;
  const host = url ? databaseHost(url) : null;
  const prodHosts = String(env.QBX_PRODUCTION_DB_HOSTS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (host && prodHosts.some(h => sameHost(host, h))) return `This ${where} deployment is connected to the production database. Connect the staging database (docs/qa/PHASE0_TECH_LEAD_STEPS.md).`;
  if (url && env.QBX_DATABASE_ROLE !== 'staging') return `This ${where} deployment has a database but QBX_DATABASE_ROLE is not "staging". Previews must use the staging database (docs/qa/PHASE0_TECH_LEAD_STEPS.md).`;
  return null;
}

const ROLE_TABLE = 'CREATE TABLE IF NOT EXISTS qbx_database_role (id INTEGER PRIMARY KEY, role TEXT NOT NULL, marked_at TEXT NOT NULL)';

/** The role recorded in this database: 'production', 'staging' or null. */
export async function databaseRole() {
  await dal.run(ROLE_TABLE);
  return (await dal.one('SELECT role FROM qbx_database_role WHERE id = 1'))?.role || null;
}

/**
 * All three checks; marks the database on the first production or staging start.
 * Throws DatabaseIsolationError instead of touching the wrong database.
 */
export async function guardDatabase(env = process.env, url = null) {
  const where = deployEnv(env);
  if (where === 'local') return { role: null, checked: false };
  const fromEnv = isolationProblemFromEnv(env, url);
  if (fromEnv) throw new DatabaseIsolationError(fromEnv);
  const role = await databaseRole();
  if (where === 'production') {
    if (role === 'staging') throw new DatabaseIsolationError('The production deployment is connected to the staging database.');
    if (!role) await dal.run("INSERT INTO qbx_database_role (id, role, marked_at) VALUES (1, 'production', ?) ON CONFLICT (id) DO NOTHING", dal.nowIso());
    return { role: 'production', checked: true };
  }
  if (role === 'production') throw new DatabaseIsolationError(`This ${where} deployment is connected to the production database (it is marked "production"). Connect the staging database (docs/qa/PHASE0_TECH_LEAD_STEPS.md).`);
  if (!role) await dal.run("INSERT INTO qbx_database_role (id, role, marked_at) VALUES (1, 'staging', ?) ON CONFLICT (id) DO NOTHING", dal.nowIso());
  return { role: 'staging', checked: true };
}

/**
 * For scripts run from a computer (migrate, seed): refuse a database marked
 * 'production' unless the caller passes the explicit production flag.
 */
export async function assertScriptMayWrite({ allowProduction = false, purpose = 'this script' } = {}) {
  const role = await databaseRole();
  if (role === 'production' && !allowProduction) {
    throw new DatabaseIsolationError(`Refusing to run ${purpose} against the production database. Run it on staging first; for production, pass --production (tech lead only).`);
  }
  return role;
}
