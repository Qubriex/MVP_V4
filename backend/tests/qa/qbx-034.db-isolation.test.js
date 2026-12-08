// QBX-034: a preview or development deployment never runs against the
// production database; scripts refuse a database marked "production".
import { describe, it, expect, beforeAll } from 'vitest';
import * as dal from '../../core/db/dal.js';
import { freshDb } from '../helpers/setup.js';
import { deployEnv, isolationProblemFromEnv, guardDatabase, databaseRole, assertScriptMayWrite, DatabaseIsolationError } from '../../core/deployEnv.js';

const PROD_URL = 'postgresql://app@ep-prod-123-pooler.ap-south-1.aws.neon.tech/neondb';
const STAGING_URL = 'postgresql://app@ep-staging-456.ap-south-1.aws.neon.tech/neondb';

beforeAll(async () => { await freshDb(); });

describe('QBX-034 — environment checks (before touching any database)', () => {
  it('local runs are never checked', () => {
    expect(deployEnv({})).toBe('local');
    expect(isolationProblemFromEnv({}, PROD_URL)).toBeNull();
  });
  it('a preview on a listed production host refuses, pooled or direct', () => {
    const env = { VERCEL_ENV: 'preview', QBX_DATABASE_ROLE: 'staging', QBX_PRODUCTION_DB_HOSTS: 'ep-prod-123.ap-south-1.aws.neon.tech' };
    expect(isolationProblemFromEnv(env, PROD_URL)).toMatch(/production database/);
    expect(isolationProblemFromEnv(env, STAGING_URL)).toBeNull();
  });
  it('a preview with a database must declare it staging', () => {
    expect(isolationProblemFromEnv({ VERCEL_ENV: 'preview' }, STAGING_URL)).toMatch(/QBX_DATABASE_ROLE/);
    expect(isolationProblemFromEnv({ VERCEL_ENV: 'development' }, STAGING_URL)).toMatch(/QBX_DATABASE_ROLE/);
    expect(isolationProblemFromEnv({ VERCEL_ENV: 'preview', QBX_DATABASE_ROLE: 'staging' }, STAGING_URL)).toBeNull();
  });
  it('production is never refused by the environment checks', () => {
    expect(isolationProblemFromEnv({ VERCEL_ENV: 'production', QBX_PRODUCTION_DB_HOSTS: 'ep-prod-123.ap-south-1.aws.neon.tech' }, PROD_URL)).toBeNull();
  });
});

describe('QBX-034 — the database carries its role', () => {
  it('production marks its database; a preview then refuses it', async () => {
    expect(await databaseRole()).toBeNull();
    await guardDatabase({ VERCEL_ENV: 'production' }, PROD_URL);
    expect(await databaseRole()).toBe('production');
    await expect(guardDatabase({ VERCEL_ENV: 'preview', QBX_DATABASE_ROLE: 'staging' }, STAGING_URL)).rejects.toBeInstanceOf(DatabaseIsolationError);
  });
  it('migrate and seed scripts refuse the production database without the explicit flag', async () => {
    await expect(assertScriptMayWrite({ purpose: 'migrations' })).rejects.toThrow(/production database/);
    await expect(assertScriptMayWrite({ allowProduction: true })).resolves.toBe('production');
  });
  it('production refuses a database marked staging', async () => {
    await dal.run("UPDATE qbx_database_role SET role = 'staging' WHERE id = 1");
    await expect(guardDatabase({ VERCEL_ENV: 'production' }, PROD_URL)).rejects.toThrow(/staging database/);
    await expect(guardDatabase({ VERCEL_ENV: 'preview', QBX_DATABASE_ROLE: 'staging' }, STAGING_URL)).resolves.toEqual({ role: 'staging', checked: true });
  });
});
