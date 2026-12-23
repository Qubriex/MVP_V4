// api/routes/admin.js — Inferexaa admin portal (Qubirex platform)
import express from 'express';
import { legacyHandle as getDb } from '../../core/db/dal.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { getMasteryLog, nodeConfidence } from '../../core/masteryLog.js';
import { calibrationRegister } from '../../config/params.js';
import * as dal from '../../core/db/dal.js';
import { listSkills, addAlias, createSkill, getSkill, addPrereq } from '../../core/graph/ontology.js';
import { mapPathway } from '../../core/graph/coverage.js';
import { eachSeq, mapSeq, reduceSeq } from '../../core/util/seq.js';
import { testScope } from '../../core/testTenant.js';
import { catalog } from '../../core/courses/catalog.js';
import crypto from 'crypto';
import { deployEnv, databaseHost, databaseRole } from '../../core/deployEnv.js';
import { devLoginEnabled } from '../../core/devLogin.js';
import { checkIssuer, mustCheckIssuer } from '../../core/return/issuerCheck.js';
import { issuerHost, reissueWrongIssuer } from '../../core/return/credentialEngine.js';

const router = express.Router();

// The first admin account is created via `node scripts/seed-admin.js`
// (server shell access only) — never as an HTTP route. An HTTP bootstrap
// route, even one gated by comparing a request-body value to JWT_SECRET,
// means anyone who can guess or intercept that secret can mint themselves
// an admin account over the network.

router.use(authenticateToken);
router.use(requireRole('admin'));

// Test-tenant wall (core/testTenant.js): a real admin's numbers and lists
// leave the test tenant out; the test admin (and any developer session)
// sees only the test tenant and cannot change shared reference data.
router.use(async (req, res, next) => { req.side = await testScope(req); next(); });
// Never a demo session (there is no demo admin; this is a second lock).
router.use((req, res, next) => (req.session?.is_demo ? res.status(403).json({ error: 'Not available in the demo' }) : next()));
// Demo sandboxes (is_demo) are never part of either side: admins see them
// only as the counts in GET /admin/demo.
const INST_SIDE = 'IN (SELECT id FROM institutions WHERE COALESCE(is_test, 0) = ? AND sandbox_id IS NULL)';
const EL_SIDE = `IN (SELECT el.id FROM engagement_learners el JOIN engagements e ON e.id = el.engagement_id
  JOIN institutions i ON i.id = e.institution_id WHERE COALESCE(i.is_test, 0) = ? AND i.sandbox_id IS NULL)`;
const HELP_SIDE = `(CASE WHEN COALESCE((SELECT is_test FROM institutions WHERE id = h.institution_id), 0) = 1
  OR COALESCE((SELECT is_test FROM employers WHERE id = h.employer_id), 0) = 1
  OR (h.actor_type = 'admin' AND COALESCE((SELECT is_test FROM admin_users WHERE id = h.actor_id), 0) = 1) THEN 1 ELSE 0 END) = ?
  AND NOT EXISTS (SELECT 1 FROM institutions di WHERE di.id = h.institution_id AND di.sandbox_id IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM employers de WHERE de.id = h.employer_id AND de.sandbox_id IS NOT NULL)`;
const realAdminOnly = (req, res, next) => (req.side ? res.status(403).json({ error: 'Not available in a test or developer session: this changes data every college shares.' }) : next());

// ─── QBX-034: which environment and database is this? (admin only) ───────────
// Lets the founder check, without any secret, that the staging preview and
// production use different databases: the database host is shown only as a
// short hash. Never public; never a demo session (see the locks above).
router.get('/env-check', async (req, res) => {
  const url = dal.databaseUrl();
  const host = url ? databaseHost(url) : null;
  const hash = host ? crypto.createHash('sha256').update(host.replace('-pooler.', '.')).digest('hex').slice(0, 12) : 'local';
  const env = deployEnv();
  res.json({
    environment: env,
    database_role: await databaseRole().catch(() => null),
    database_host_hash: hash,
    test_accounts_can_sign_in: env !== 'production' || !!String(process.env.QBX_TEST_LOGIN_ALLOWLIST || '').trim(),
    test_tenant_seeded: Number((await dal.one("SELECT COUNT(*) AS n FROM institutions WHERE COALESCE(is_test, 0) = 1")).n) > 0,
    dev_login_enabled: devLoginEnabled(),
    demo_enabled: process.env.DEMO_ENABLED === 'true',
    ai: { adapter: process.env.AI_ADAPTER || (process.env.NODE_ENV === 'test' ? 'mock' : 'gemini'), daily_call_cap: Number(process.env.QBX_AI_DAILY_CALL_CAP) || null, monthly_call_cap: Number(process.env.QBX_AI_MONTHLY_CALL_CAP) || null },
    commit: (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) || null,
    // QBX-045: the Passport issuer and whether it resolves to Qubirex's keys.
    issuer: { ...(await checkIssuer(issuerHost(), { fresh: req.query.fresh === '1' })), source: process.env.QBX_ISSUER_HOST ? 'QBX_ISSUER_HOST' : process.env.QBX_PUBLIC_HOST_AUTO ? 'production domain (automatic: set QBX_ISSUER_HOST)' : process.env.PUBLIC_HOST ? 'PUBLIC_HOST' : 'default', issuing_blocked: mustCheckIssuer() && !(await checkIssuer(issuerHost())).ok },
    checked_at: new Date().toISOString()
  });
});

// QBX-045: Passports signed under a different issuer than the current one.
// GET lists them; POST { confirm: true } reissues each under the current issuer
// and revokes the old version.
router.get('/passports/issuer', async (req, res) => res.json(await reissueWrongIssuer({ dryRun: true })));
router.post('/passports/issuer/reissue', async (req, res) => {
  if (req.body?.confirm !== true) return res.status(400).json({ error: 'Send { "confirm": true } to reissue.' });
  res.json(await reissueWrongIssuer({ dryRun: false }));
});

// ─── QBX-028: faculty review progress ("Reviewed: x / 58") ─────────────────
// A lesson counts once a faculty member of a real college (not test, not a
// demo sandbox) has marked its Telugu version Reviewed. Read-only.
router.get('/content-review', async (req, res) => {
  const lessons = catalog().courses.filter(c => !c.draft).flatMap(c => (c.modules || []).flatMap(m => (m.lessons || []).map(l => l.id)));
  const rows = await dal.all(`SELECT cr.lesson_id, cr.language FROM content_reviews cr JOIN institutions i ON i.id = cr.institution_id
    WHERE cr.status = 'reviewed' AND COALESCE(i.is_test, 0) = 0 AND i.sandbox_id IS NULL`);
  const byLang = (lang) => new Set(rows.filter(r => r.language === lang).map(r => r.lesson_id));
  const te = byLang('telugu'); const en = byLang('english'); const hi = byLang('hindi');
  res.json({ total: lessons.length, reviewed_telugu: lessons.filter(id => te.has(id)).length, reviewed_english: lessons.filter(id => en.has(id)).length, reviewed_hindi: lessons.filter(id => hi.has(id)).length,
    pack: 'docs/qa/review-pack/README.md' });
});

// ─── Dashboard stats ──────────────────────────────────────────────────────────
router.get('/stats', async (req, res) => {
  const db = getDb();
  const s = req.side;
  const stats = {
    institutions: (await db.prepare('SELECT COUNT(*) as cnt FROM institutions WHERE COALESCE(is_test, 0) = ? AND sandbox_id IS NULL').get(s)).cnt,
    learners: (await db.prepare(`SELECT COUNT(*) as cnt FROM learners WHERE institution_id ${INST_SIDE}`).get(s)).cnt,
    engagements: (await db.prepare(`SELECT COUNT(*) as cnt FROM engagements WHERE institution_id ${INST_SIDE}`).get(s)).cnt,
    active_engagements: (await db.prepare(`SELECT COUNT(*) as cnt FROM engagements WHERE status = 'active' AND institution_id ${INST_SIDE}`).get(s)).cnt,
    mastery_logs_produced: (await db.prepare(`SELECT COUNT(*) as cnt FROM mastery_logs WHERE engagement_id IN (SELECT id FROM engagements WHERE institution_id ${INST_SIDE})`).get(s)).cnt,
    sessions_total: (await db.prepare(`SELECT COUNT(*) as cnt FROM learning_sessions WHERE engagement_learner_id ${EL_SIDE}`).get(s)).cnt,
    checks_passed: (await db.prepare(`SELECT COUNT(*) as cnt FROM mastery_checks WHERE passed = 1 AND engagement_learner_id ${EL_SIDE}`).get(s)).cnt,
    checks_failed: (await db.prepare(`SELECT COUNT(*) as cnt FROM mastery_checks WHERE passed = 0 AND engagement_learner_id ${EL_SIDE}`).get(s)).cnt,
    avg_mastery: (await db.prepare(`SELECT AVG(mastery_attainment) as avg FROM node_mastery WHERE mastery_attainment IS NOT NULL AND engagement_learner_id ${EL_SIDE}`).get(s)).avg,
    avg_loops: (await db.prepare(`SELECT AVG(loop_count) as avg FROM learning_sessions WHERE engagement_learner_id ${EL_SIDE}`).get(s)).avg
  };
  db.close();
  res.json(stats);
});

// ─── List all institutions ────────────────────────────────────────────────────
router.get('/institutions', async (req, res) => {
  const db = getDb();
  const rows = await db.prepare(`
    SELECT i.*, COUNT(DISTINCT e.id) as engagement_count, COUNT(DISTINCT l.id) as learner_count
    FROM institutions i
    LEFT JOIN engagements e ON e.institution_id = i.id
    LEFT JOIN learners l ON l.institution_id = i.id
    WHERE COALESCE(i.is_test, 0) = ? AND i.sandbox_id IS NULL
    GROUP BY i.id ORDER BY i.created_at DESC
  `).all(req.side);
  db.close();
  res.json(rows);
});

// ─── Get a Mastery Log ────────────────────────────────────────────────────────
router.get('/mastery-logs/:id', async (req, res) => {
  const ok = await dal.one(`SELECT 1 FROM mastery_logs WHERE id = ? AND engagement_id IN (SELECT id FROM engagements WHERE institution_id ${INST_SIDE})`, req.params.id, req.side);
  const log = ok ? await getMasteryLog(req.params.id) : null;
  if (!log) return res.status(404).json({ error: 'Not found' });
  res.json(log);
});

// ─── Instruction quality report ───────────────────────────────────────────────
// ─── Voice check ───────────────────────────────────────────────────────────────
// Every voice key × engine with Google's reason and what to do (slots by
// fingerprint only), the key pool's state, and a Play test per language that
// speaks one sentence through the real chain.
router.get('/voice-check', async (req, res) => {
  const { voiceStatus } = await import('../../core/ai/gateway.js');
  const { keyStatus } = await import('../../core/ai/keyPool.js');
  res.json({ voice: await voiceStatus({ fresh: req.query.fresh === '1' }), keys: keyStatus() });
});
const PLAY_TEST = { telugu: 'నమస్కారం! నేను ప్రొఫెసర్ క్యూబిరెక్స్. ఈ రోజు మనం కలిసి నేర్చుకుందాం.', hindi: 'नमस्ते! मैं प्रोफ़ेसर क्यूबिरेक्स हूँ। आज हम साथ में सीखेंगे।', english: 'Hello! I am Professor Qubirex. Let us learn together today.' };
router.post('/voice-check/play', async (req, res) => {
  const language = PLAY_TEST[req.body?.language] ? req.body.language : 'telugu';
  const { synthesize } = await import('../../core/ai/gateway.js');
  const started = Date.now();
  try {
    // Never from the cache: the chain is really tested each time.
    const out = await synthesize({ text: PLAY_TEST[language], language, fresh: true });
    res.json({ ok: true, language, engine: out.engine, slot: out.slot || null, cached: out.cached, ms: Date.now() - started, mime: out.mimeType, audio: out.audio.toString('base64') });
  } catch (err) {
    const cause = err.cause || err;
    res.json({ ok: false, language, ms: Date.now() - started, status: cause.status || null, reason: cause.reason || null });
  }
});

router.get('/quality-report', async (req, res) => {
  const db = getDb();
  const nodeStats = await mapSeq(await db.prepare(`
    SELECT nm.skill_node_id, sn.node_label, sc.cluster_label,
      COUNT(DISTINCT nm.engagement_learner_id) as learners_attempted,
      AVG(nm.mastery_attainment) as avg_mastery,
      AVG(nm.attempt_count) as avg_attempts,
      AVG(nm.time_to_mastery_minutes) as avg_time_minutes
    FROM node_mastery nm
    JOIN skill_nodes sn ON sn.id = nm.skill_node_id
    JOIN skill_clusters sc ON sc.id = sn.cluster_id
    WHERE nm.engagement_learner_id ${EL_SIDE}
    GROUP BY nm.skill_node_id, sn.node_label, sc.cluster_label
    ORDER BY avg_attempts DESC
  `).all(req.side), async row => {
    // Confidence is computed from the checks, never stored.
    const els = await db.prepare(`SELECT engagement_learner_id FROM node_mastery WHERE skill_node_id = ? AND engagement_learner_id ${EL_SIDE}`).all(row.skill_node_id, req.side);
    const avg = await reduceSeq(els, async (sum, r) => sum + await nodeConfidence(db, r.engagement_learner_id, row.skill_node_id), 0) / (els.length || 1);
    return { ...row, avg_confidence: avg };
  });

  const loopStats = await db.prepare(`
    SELECT current_approach, COUNT(*) as usage_count,
      AVG(loop_count) as avg_loops
    FROM learning_sessions WHERE engagement_learner_id ${EL_SIDE} GROUP BY current_approach
  `).all(req.side);

  // Speed and failures of every AI task and of her voice, last 7 days
  // (v4.3 speed targets: first audio within 2 s, a whole voice turn within 4 s).
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const speed = (await db.prepare(`
    SELECT task, COUNT(*) AS calls,
      ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY ms)) AS p50_ms,
      ROUND(percentile_cont(0.9) WITHIN GROUP (ORDER BY ms)) AS p90_ms,
      SUM(CASE WHEN status NOT IN ('ok', 'fallback') THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN status = 'truncated' THEN 1 ELSE 0 END) AS truncated,
      MAX(tokens_out) AS max_tokens_out
    FROM model_calls WHERE created_at >= ? GROUP BY task ORDER BY p50_ms DESC
  `).all(since)).map(r => ({ ...r, target_ms: { 'CLIENT.voice_first_audio': 2000, 'CLIENT.voice_turn': 4000 }[r.task] || null }));
  const voiceEngines = await db.prepare(`
    SELECT COALESCE(model_version, '—') AS engine, status, COUNT(*) AS calls, ROUND(AVG(ms)) AS avg_ms
    FROM model_calls WHERE task = 'TEACH.speak' AND created_at >= ? GROUP BY model_version, status ORDER BY calls DESC
  `).all(since);

  db.close();
  res.json({
    speed, voice_engines: voiceEngines,
    node_difficulty_ranking: nodeStats,
    approach_effectiveness: loopStats,
    calibration_register: calibrationRegister(),   // v4.3 Appendix A.1
    note: 'High avg_attempts on a node signals a potential explanation-architecture issue, not learner failure'
  });
});

// ─── Capability Graph: ontology and review queue (v4.3 §3) ──────────────────
router.get('/skills', async (req, res) => {
  res.json({ skills: await listSkills() });
});

router.get('/ontology-review', async (req, res) => {
  const status = ['pending', 'aliased', 'created', 'rejected'].includes(req.query.status) ? req.query.status : 'pending';
  let items = (await dal.all('SELECT * FROM ontology_review_queue WHERE status = ? ORDER BY occurrences DESC, created_at LIMIT 200', status))
    .map(r => ({ ...r, context: r.context_json ? JSON.parse(r.context_json) : null, context_json: undefined }));
  // A test or developer session sees only items raised by test pathways.
  if (req.side) {
    const testTargets = new Set((await dal.all(`SELECT id FROM capability_targets WHERE institution_id ${INST_SIDE}`, 1)).map(r => r.id));
    items = items.filter(i => testTargets.has(i.context?.capabilityTargetId));
  }
  const counts = Object.fromEntries((await dal.all('SELECT status, COUNT(*) n FROM ontology_review_queue GROUP BY status')).map(r => [r.status, r.n]));
  res.json({ items, counts });
});

// Resolve one queued text: make it an alias of an existing skill, create a
// new skill (optionally under a parent), or reject it. Approved text becomes
// a permanent part of the ontology, and unmapped pathway nodes are re-mapped.
router.post('/ontology-review/:id', realAdminOnly, async (req, res) => {
  const item = await dal.one('SELECT * FROM ontology_review_queue WHERE id = ?', req.params.id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  if (item.status !== 'pending') return res.status(409).json({ error: 'Already resolved' });
  const { action } = req.body;
  try {
    let skillId = null;
    await dal.tx(async () => {
      if (action === 'alias') {
        if (!await getSkill(req.body.skill_id)) throw Object.assign(new Error('Pick an existing skill'), { status: 400 });
        await addAlias(item.text, req.body.skill_id, 'review');
        skillId = req.body.skill_id;
      } else if (action === 'create') {
        skillId = await createSkill({ id: req.body.skill_id || undefined, name: String(req.body.name || item.text).trim(), domain: req.body.domain || 'general', parent: req.body.parent || null, hours: req.body.hours ? Number(req.body.hours) : null });
        if (item.text.trim().toLowerCase() !== String(req.body.name || item.text).trim().toLowerCase()) await addAlias(item.text, skillId, 'review');
        await eachSeq(req.body.prereqs || [], async p => await addPrereq(skillId, p));
      } else if (action !== 'reject') {
        throw Object.assign(new Error('action must be alias, create or reject'), { status: 400 });
      }
      await dal.run('UPDATE ontology_review_queue SET status = ?, resolved_skill_id = ?, resolved_by = ?, resolved_at = ? WHERE id = ?',
        action === 'alias' ? 'aliased' : action === 'create' ? 'created' : 'rejected', skillId, req.user.id, dal.nowIso(), item.id);
    });
    let remapped = 0;
    if (skillId) {
      await eachSeq(await dal.all('SELECT id FROM capability_targets'), async t => {
        const before = (await dal.one(`SELECT COUNT(*) n FROM skill_nodes sn JOIN skill_clusters sc ON sc.id = sn.cluster_id
          WHERE sc.capability_target_id = ? AND NOT EXISTS (SELECT 1 FROM node_skill_map m WHERE m.node_id = sn.id)`, t.id)).n;
        if (before) remapped += before - (await mapPathway(t.id)).unmapped.length;
      });
    }
    res.json({ ok: true, skill_id: skillId, remapped_nodes: remapped });
  } catch (err) {
    res.status(err.status || (err.code === 'cycle' ? 400 : 400)).json({ error: err.message });
  }
});

// ─── Employer KYB (v4.3 §14.1): manual approval after domain verification ─────
router.get('/employers', async (req, res) => {
  const status = ['pending', 'verified', 'rejected', 'suspended'].includes(req.query.status) ? req.query.status : null;
  const rows = await dal.all(`SELECT e.*, (SELECT COUNT(*) FROM employer_users u WHERE u.employer_id = e.id) AS users,
      (SELECT email FROM employer_users u WHERE u.employer_id = e.id AND u.role = 'owner' ORDER BY created_at LIMIT 1) AS owner_email
    FROM employers e WHERE COALESCE(e.is_test, 0) = ? AND e.sandbox_id IS NULL ${status ? 'AND e.kyb_status = ?' : ''} ORDER BY e.created_at DESC LIMIT 200`, req.side, ...(status ? [status] : []));
  const counts = Object.fromEntries((await dal.all('SELECT kyb_status, COUNT(*) n FROM employers WHERE COALESCE(is_test, 0) = ? AND sandbox_id IS NULL GROUP BY kyb_status', req.side)).map(r => [r.kyb_status, r.n]));
  res.json({ employers: rows, counts });
});

router.post('/employers/:id/kyb', async (req, res) => {
  const e = await dal.one('SELECT * FROM employers WHERE id = ? AND COALESCE(is_test, 0) = ? AND sandbox_id IS NULL', req.params.id, req.side);
  if (!e) return res.status(404).json({ error: 'Not found' });
  const decision = req.body.decision;
  const allowed = { pending: ['verified', 'rejected'], verified: ['suspended'], suspended: ['verified'], rejected: ['pending'] };
  if (!(allowed[e.kyb_status] || []).includes(decision)) return res.status(400).json({ error: `Cannot move from ${e.kyb_status} to ${decision}.` });
  if (decision === 'verified' && !e.domain_verified_at) return res.status(400).json({ error: 'The company domain email has not been verified yet.' });
  await dal.run('UPDATE employers SET kyb_status = ?, kyb_note = ?, kyb_decided_by = ?, kyb_decided_at = ?, updated_at = ? WHERE id = ?',
    decision, req.body.note ? String(req.body.note).slice(0, 500) : null, req.user.id, dal.nowIso(), dal.nowIso(), e.id);
  if (decision === 'suspended' || decision === 'rejected') {
    await dal.run(`UPDATE auth_sessions SET revoked_at = ? WHERE actor_type = 'employer' AND employer_id = ? AND revoked_at IS NULL`, dal.nowIso(), e.id);
  }
  res.json({ ok: true, kyb_status: decision });
});

// ─── Public demo: how many sandboxes and how much AI (real admins only) ──────
router.get('/demo', realAdminOnly, async (req, res) => {
  const now = dal.nowIso(); const day = now.slice(0, 10);
  const active = await dal.one('SELECT COUNT(*) AS n FROM demo_sandboxes WHERE deleted_at IS NULL AND expires_at > ?', now);
  const today = await dal.one('SELECT COUNT(*) AS n, COALESCE(SUM(ai_calls), 0) AS calls, COALESCE(SUM(voice_seconds), 0) AS voice FROM demo_sandboxes WHERE created_at >= ?', `${day}T00:00:00`);
  const usage = await dal.one('SELECT calls, voice_seconds FROM demo_ai_usage WHERE day = ?', day);
  const byPersona = await dal.all('SELECT persona, COUNT(*) AS n FROM demo_sandboxes WHERE created_at >= ? GROUP BY persona', `${day}T00:00:00`);
  res.json({ active: Number(active.n), started_today: Number(today.n), ai_calls_today: Number(usage?.calls || 0), voice_seconds_today: Number(usage?.voice_seconds || 0), by_persona: byPersona });
});

// ─── Messages from Talk to us / Help → Contact ────────────────────────────────
router.get('/help-requests', async (req, res) => {
  const status = ['open', 'answered', 'closed'].includes(req.query.status) ? req.query.status : 'open';
  const rows = await dal.all(`SELECT id, actor_type, type, message, reply_to, status, created_at FROM help_requests h
    WHERE status = ? AND ${HELP_SIDE} ORDER BY created_at DESC LIMIT 200`, status, req.side);
  const counts = Object.fromEntries((await dal.all(`SELECT status, COUNT(*) n FROM help_requests h WHERE ${HELP_SIDE} GROUP BY status`, req.side)).map(r => [r.status, Number(r.n)]));
  res.set('Cache-Control', 'no-store');
  res.json({ requests: rows, counts });
});

router.post('/help-requests/:id', async (req, res) => {
  const status = req.body?.status;
  if (!['open', 'answered', 'closed'].includes(status)) return res.status(400).json({ error: 'Status must be open, answered or closed.' });
  const r = await dal.one(`SELECT id FROM help_requests h WHERE id = ? AND ${HELP_SIDE}`, req.params.id, req.side);
  if (!r) return res.status(404).json({ error: 'Not found' });
  await dal.run('UPDATE help_requests SET status = ? WHERE id = ?', status, r.id);
  res.json({ ok: true, status });
});

export default router;