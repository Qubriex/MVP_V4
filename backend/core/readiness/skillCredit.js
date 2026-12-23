// core/readiness/skillCredit.js — QBX-042 (round 3): ONE meaning of a skill's
// standing for a job, on every page (learner Readiness and Jobs, the college's
// cohort views, the recruiter's candidates, pipeline and candidate page).
//
// A job skill (a market skill key) is mapped to pathway nodes by the Capability
// Graph. For a learner:
//   verified   the nodes whose Passport label is Confirmed cover >= 60% of it
//              (graph/coverage.js isVerifiedCoverage) — "Verified" anywhere
//              means this, so it is never shown for a skill the Passport calls
//              Partial;
//   partly     mastered nodes cover >= 60% of it but not with Confirmed labels
//              (the Passport shows Partial);
//   not_yet    otherwise.
// Credit (the spec's readiness.labelValue): Verified 1; Partly shown
// labelValue.Partial (0.8) x the share of the skill mastered; Not yet 0.
// Readiness for a job = the weighted share of its skills' credit (required 1,
// good to have 0.5), 0–100, capped at readiness.caps.mustHaveUnmet (59) while
// a required skill is Not yet; bands as readiness/cohort.js.
import * as dal from '../db/dal.js';
import params from '../../config/params.js';
import { labelV1 } from '../qep/labelFn.js';
import { resolveTheta } from '../graph/theta.js';
import { pathwayMap, coverageOf, isVerifiedCoverage } from '../graph/coverage.js';
import { nowIsoFor } from '../requestContext.js';
import { mapSeq } from '../util/seq.js';

export const STATUS_LABEL = { verified: 'Verified', partly: 'Partly shown', not_yet: 'Not yet' };
const CODE_EVIDENCE = new Set(['sql_exec', 'python_exec']);
const iso = (v) => {
  if (!v) return null;
  const s = String(v);
  return s.includes('T') ? new Date(s).toISOString() : new Date(`${s.replace(' ', 'T')}Z`).toISOString();
};

/** The enrolment's mastered nodes whose Passport label is Confirmed right now (the same labelV1 the Passport uses). */
export async function confirmedNodes(elId, asOf = nowIsoFor()) {
  if (!elId) return new Set();
  const nodes = await dal.all(`
    SELECT nm.skill_node_id AS node_id, nm.advanced_at, nm.theta, nm.evidence_level, nm.persistence,
           sn.mastery_threshold AS node_theta, sc.mastery_threshold AS cluster_theta, sc.evidence_type
    FROM node_mastery nm JOIN skill_nodes sn ON sn.id = nm.skill_node_id JOIN skill_clusters sc ON sc.id = sn.cluster_id
    WHERE nm.engagement_learner_id = ? AND nm.advanced_at IS NOT NULL`, elId);
  if (!nodes.length) return new Set();
  const p = { confirmed: params.get('label.confirmed'), foundational: params.get('label.foundational'), retention: params.get('retention') };
  const demos = await dal.all('SELECT node_id, date, kind, passed, score, level, assurance FROM demonstrations WHERE el_id = ? ORDER BY date', elId);
  const byNode = new Map();
  demos.forEach(d => { if (!byNode.has(d.node_id)) byNode.set(d.node_id, []); byNode.get(d.node_id).push({ ...d, passed: !!d.passed }); });
  const out = new Set();
  for (const n of nodes) {
    const nd = byNode.get(n.node_id) || [];
    const mastery = nd.find(d => d.kind === 'mastery');
    const f = {
      nodeId: n.node_id, theta: n.theta ?? resolveTheta(n.node_theta, n.cluster_theta), A_at_mastery: mastery ? mastery.assurance : null,
      E: n.evidence_level || 'L1', persistence: !!n.persistence, masteredAt: iso(n.advanced_at), codeNode: CODE_EVIDENCE.has(n.evidence_type)
    };
    if (labelV1(f, nd, asOf, p).label === 'Confirmed') out.add(n.node_id);
  }
  return out;
}

/** One skill's standing: { status, credit, you (0–100, mastered coverage), confirmed (0–100) }. */
export async function skillStanding(key, map, mastered, confirmed, memo = {}) {
  const mine = mastered?.size ? Math.min(1, await coverageOf(key, map, { onlyNodes: mastered, memo: (memo.m ||= new Map()) })) : 0;
  const sure = confirmed?.size ? Math.min(1, await coverageOf(key, map, { onlyNodes: confirmed, memo: (memo.c ||= new Map()) })) : 0;
  const status = isVerifiedCoverage(sure) ? 'verified' : isVerifiedCoverage(mine) ? 'partly' : 'not_yet';
  const value = params.get('readiness.labelValue');
  const credit = status === 'verified' ? value.Confirmed : status === 'partly' ? value.Partial * mine : 0;
  return { status, credit: Math.round(credit * 1000) / 1000, you: Math.round(mine * 100), confirmed: Math.round(sure * 100) };
}

/**
 * Standing of each of `keys` for one enrolment.
 * @returns {Promise<Map<string, {status, credit, you, confirmed}>>}
 */
export async function skillStandings({ capabilityTargetId, map = null, elId, mastered, confirmed = null, keys }) {
  const m = map || await pathwayMap(capabilityTargetId);
  const conf = confirmed || (mastered?.size ? await confirmedNodes(elId) : new Set());
  const memo = {};
  const rows = await mapSeq([...new Set(keys)], async k => [k, await skillStanding(k, m, mastered, conf, memo)]);
  return new Map(rows);
}

/** Share 0–1 of a job's weighted skill credit, capped while a required skill has none. credit(key) is 0–1 (true = 1). */
export function matchShare(skills, creditOf) {
  let earned = 0; let possible = 0; let unmet = false;
  (skills || []).forEach(sk => {
    const w = sk.required === false ? 0.5 : 1;
    possible += w;
    const c = creditOf(sk.key);
    const v = c === true ? 1 : Number(c) || 0;
    earned += w * v;
    if (sk.required !== false && v === 0) unmet = true;
  });
  const share = possible ? earned / possible : 0;
  return unmet ? Math.min(share, params.get('readiness.caps.mustHaveUnmet') / 100) : share;
}

/** Readiness 0–100 for a job's skills, from each skill's credit. */
export const readinessOf = (skills, creditOf) => Math.round(matchShare(skills, creditOf) * 100);
