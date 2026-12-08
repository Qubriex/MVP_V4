// QBX-015: a deployment's links and issuer name its own address; Passports
// from preview or development deployments are marked TEST.
import { describe, it, expect, afterEach } from 'vitest';
import { autoConfigure } from '../../vercel/autoConfig.js';
import { isTestDeployment, TEST_CREDENTIAL_NOTE } from '../../core/return/credentialEngine.js';

const base = { VERCEL: '1', VERCEL_URL: 'mvp-v4-git-abc-team.vercel.app', VERCEL_BRANCH_URL: 'mvp-v4-git-branch-team.vercel.app', VERCEL_PROJECT_PRODUCTION_URL: 'mvp-v4.vercel.app' };
afterEach(() => { delete process.env.VERCEL_ENV; });

describe('QBX-015 — one address per deployment', () => {
  it('a preview uses its own address, never production', async () => {
    const env = { ...base, VERCEL_ENV: 'preview' };
    await autoConfigure(env); // no database: stops after the address
    expect(env.PUBLIC_HOST).toBe('mvp-v4-git-branch-team.vercel.app');
    expect(env.PUBLIC_URL).toBe('https://mvp-v4-git-branch-team.vercel.app');
  });
  it('production uses the production address', async () => {
    const env = { ...base, VERCEL_ENV: 'production' };
    await autoConfigure(env);
    expect(env.PUBLIC_HOST).toBe('mvp-v4.vercel.app');
  });
  it('an address set in the environment wins (staging)', async () => {
    const env = { ...base, VERCEL_ENV: 'preview', PUBLIC_HOST: 'qubirex-staging.vercel.app', PUBLIC_URL: 'https://qubirex-staging.vercel.app' };
    await autoConfigure(env);
    expect(env.PUBLIC_HOST).toBe('qubirex-staging.vercel.app');
  });
});

describe('QBX-015 — Passports from test deployments are marked TEST', () => {
  it('preview and development are test deployments; production and local are not', () => {
    process.env.VERCEL_ENV = 'preview'; expect(isTestDeployment()).toBe(true);
    process.env.VERCEL_ENV = 'development'; expect(isTestDeployment()).toBe(true);
    process.env.VERCEL_ENV = 'production'; expect(isTestDeployment()).toBe(false);
    delete process.env.VERCEL_ENV; expect(isTestDeployment()).toBe(false);
    expect(TEST_CREDENTIAL_NOTE).toMatch(/^TEST/);
  });
});
