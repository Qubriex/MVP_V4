// core/return/issuerCheck.js — QBX-045: the Passport issuer must be a domain
// Qubirex controls. Under did:web, a verifier reads the issuer's keys from
// https://<host>/.well-known/did.json, so an issuer host that we do not serve
// (a typo, an unregistered or expired domain) lets whoever holds that domain
// publish their own key and sign Passports that verify as ours.
//
// Before a real Passport is signed, this fetches the issuer's did.json from
// the public internet and requires that it names the same DID and lists our
// signing key. Production refuses to issue while the check fails; other
// deployments only report it (GET /api/admin/env-check).
import { didDocument } from './keyRegistry.js';
import { deployEnv } from '../deployEnv.js';

const OK_TTL = 10 * 60 * 1000;
const FAIL_TTL = 60 * 1000;
const cache = new Map(); // host → { at, result }
export const dropIssuerCheckCache = () => cache.clear();

const jwkKey = (k) => (k ? `${k.kty}|${k.crv || ''}|${k.x || ''}|${k.y || ''}|${k.n || ''}` : '');

/**
 * @param {string} host the issuer host (did:web:<host>)
 * @returns {Promise<{ ok: boolean, host: string, did: string, url: string, reason: string|null, checked_at: string }>}
 */
export async function checkIssuer(host, { fetchImpl = globalThis.fetch, fresh = false } = {}) {
  const hit = cache.get(host);
  if (!fresh && hit && Date.now() - hit.at < (hit.result.ok ? OK_TTL : FAIL_TTL)) return hit.result;
  const did = `did:web:${host}`;
  const url = `https://${host}/.well-known/did.json`;
  const done = (ok, reason) => { const result = { ok, host, did, url, reason, checked_at: new Date().toISOString() }; cache.set(host, { at: Date.now(), result }); return result; };
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host || '') || /^(localhost|127\.|10\.|192\.168\.)/.test(host)) return done(false, 'not a public domain');
  let theirs;
  try {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(5000), headers: { accept: 'application/did+json, application/json' } });
    if (!res.ok) return done(false, `${url} answered HTTP ${res.status}`);
    theirs = await res.json();
  } catch (e) {
    return done(false, `${url} could not be read (${e?.cause?.code || e?.name || 'network error'}): the domain may not be registered or not point to Qubirex`);
  }
  if (theirs?.id !== did) return done(false, `${url} names ${theirs?.id || 'no DID'}, not ${did}`);
  const ours = await didDocument(host);
  const theirKeys = new Set((theirs.verificationMethod || []).map(v => jwkKey(v.publicKeyJwk)));
  const missing = (ours.verificationMethod || []).filter(v => !theirKeys.has(jwkKey(v.publicKeyJwk)));
  if (missing.length) return done(false, `${url} does not list Qubirex's signing key (${missing.map(v => v.id.split('#')[1]).join(', ')})`);
  return done(true, null);
}

/** Production refuses to sign a real Passport under an issuer that does not resolve to our keys. */
export const mustCheckIssuer = () => deployEnv() === 'production' && process.env.QBX_ISSUER_CHECK !== 'off';
