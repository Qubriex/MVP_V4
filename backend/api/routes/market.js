// api/routes/market.js — Learner Career pages (job market, JD gap, topics)
// All routes require a learner token. Market figures come from
// core/market/sampleMarket.js and every response carries `sample: true`
// until a real job feed replaces it. Gap scoring is live: it reads the
// learner's own skill nodes, mastery and self-declared skills.
import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { legacyHandle as getDb } from '../../core/db/dal.js';
import { aiRateLimitPosts } from '../middleware/rateLimit.js';
import { authenticateToken, requireRole, requireActiveLearner } from '../middleware/auth.js';
import * as market from '../../core/market/sampleMarket.js';
import { getLearnerSkillState, classifySkill, scoreJob } from '../../core/market/skillGap.js';
import { readinessScorer } from '../../core/journey/readiness.js';
import { explainJobAloud, explainTopicAloud, interviewTurn } from '../../core/portfolio.js';
import { aiNotConfigured, aiUnavailableMessage } from '../../core/ai/gateway.js';
import { mapSeq } from '../../core/util/seq.js';
import { matchesJob, relatedRoles, topicsFor, outboundLinks } from '../../core/market/search.js';
import { catalog } from '../../core/courses/catalog.js';

const router = express.Router();
router.use(authenticateToken);
router.use(requireRole('learner'));
router.use(requireActiveLearner);
// AI-calling routes are POSTs; limited per learner and per institution (v4.3 §22).
router.use(aiRateLimitPosts);

const META = { sample: true, source: market.SOURCE_LABEL, updated_at: market.UPDATED_AT };
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

async function withState(req, fn) {
  const db = getDb();
  try {
    const state = await getLearnerSkillState(db, req.user);
    const saved = await db.prepare('SELECT job_id, status FROM learner_jobs WHERE learner_id = ?').all(req.user.id);
    // QBX-004: one readiness function for every page (core/journey/readiness.js).
    const score = req.user?.el_id ? await readinessScorer(req.user).catch(() => null) : null;
    return await fn({ db, state, saved: new Map(saved.map(r => [r.job_id, r.status])), score });
  } finally {
    db.close();
  }
}

async function jobCard(job, state, saved, readiness = null) {
  const score = await scoreJob(job, state);
  if (readiness) {
    const r = await readiness(job.skills);
    score.match = r.readiness;
    score.gap_hours = Math.round(r.hours_to_close);
  }
  return {
    id: job.id, title: job.title, company: job.company, company_type: job.company_type,
    city: job.city, mode: job.mode, salary_min: job.salary_min, salary_max: job.salary_max,
    experience: job.experience, posted_days_ago: job.posted_days_ago,
    match: score.match, covered: score.covered, total: score.total, gap_hours: score.gap_hours,
    skills: score.skills.map(x => ({ name: x.name, status: x.status, required: x.required })),
    saved_status: saved.get(job.id) || null,
    // The topics this role needs, from our catalog ("Add to my topics").
    topics: topicsFor(`${job.title} ${job.skills.map(x => x.name).join(' ')}`, catalog().courses.map(c => c.id))
      .map(id => ({ id, title: catalog().byId.get(id).title.en, status: catalog().byId.get(id).status }))
  };
}

// ─── GET /market/jobs — filtered, scored job list ──────────────────────────────
// Query: q, city, mode, min_salary (LPA), min_match (0–100), tab (all|saved|applied), sort (match|recent|salary)
router.get('/jobs', async (req, res) => {
  const { q = '', city = '', mode = '', tab = 'all', sort = 'match' } = req.query;
  const minSalary = parseFloat(req.query.min_salary) || 0;
  const minMatch = parseInt(req.query.min_match, 10) || 0;

  await withState(req, async ({ state, saved, score }) => {
    const needle = q.trim().toLowerCase();
    let cards = await mapSeq(market.JOBS
      .filter(j => !city || j.city === city)
      .filter(j => !mode || j.mode === mode)
      .filter(j => j.salary_max >= minSalary)
      .filter(j => !needle || matchesJob(j, needle)), async j => await jobCard(j, state, saved, score));

    const counts = {
      all: cards.filter(c => c.match >= minMatch).length,
      saved: cards.filter(c => c.saved_status).length,
      applied: cards.filter(c => c.saved_status === 'applied').length
    };

    if (tab === 'saved') cards = cards.filter(c => c.saved_status);
    else if (tab === 'applied') cards = cards.filter(c => c.saved_status === 'applied');
    else cards = cards.filter(c => c.match >= minMatch);

    const sorters = {
      match: (a, b) => b.match - a.match,
      recent: (a, b) => a.posted_days_ago - b.posted_days_ago,
      salary: (a, b) => b.salary_max - a.salary_max
    };
    cards.sort(sorters[sort] || sorters.match);

    res.json({
      ...META,
      filters: {
        cities: Object.keys(market.MONTHLY_DEMAND).filter(c => c !== 'all'),
        modes: ['On-site', 'Hybrid', 'Remote']
      },
      counts,
      jobs: cards,
      // With a search: roles that share skills (when few matched), topics to
      // add, and plain search links on job sites (role and city only).
      related_roles: needle && cards.length < 3 ? relatedRoles(market.JOBS, needle, new Set(cards.map(c => c.id))) : [],
      topics: needle ? topicsFor(needle, catalog().courses.map(c => c.id)).map(id => { const c = catalog().byId.get(id); return { id, title: c.title.en, status: c.status }; }) : [],
      outbound: needle ? outboundLinks(q.trim(), city) : []
    });
  });
});

// ─── GET /market/trends — headline numbers, monthly demand, top skills ─────────
router.get('/trends', async (req, res) => {
  const city = req.query.city && market.MONTHLY_DEMAND[req.query.city] ? req.query.city : 'all';
  await withState(req, async ({ state, saved, score }) => {
    const series = market.MONTHLY_DEMAND[city];
    const months = Object.keys(series).sort().slice(-6).map(key => ({
      month: key, label: MONTH_NAMES[parseInt(key.slice(5), 10) - 1], count: series[key]
    }));
    const last = months[months.length - 1];
    const prev = months[months.length - 2];

    const skills = await mapSeq(market.SKILL_SHARE, async ([key, pct]) => {
      const skill = { key, ...market.SKILLS[key] };
      const c = await classifySkill(skill, state);
      return { key, name: skill.name, pct, status: c.status };
    });

    const best = (await mapSeq(market.JOBS
      .filter(j => city === 'all' || j.city === city), async j => await jobCard(j, state, saved, score)))
      .sort((a, b) => b.match - a.match)[0];

    res.json({
      ...META,
      city,
      months,
      skills,
      kpis: {
        open_roles: last.count,
        open_roles_change: prev ? last.count - prev.count : 0,
        median_salary_lpa: market.MEDIAN_SALARY_LPA,
        fastest_growing_role: market.FASTEST_GROWING_ROLE,
        best_match: best ? { id: best.id, title: best.title, match: best.match } : null
      }
    });
  });
});

// ─── GET /market/jobs/:id — full JD + skill gap ────────────────────────────────
function findJob(req, res) {
  const job = market.JOBS.find(j => j.id === req.params.id);
  if (!job) res.status(404).json({ error: 'Job not found' });
  return job;
}

router.get('/jobs/:id', async (req, res) => {
  const job = findJob(req, res);
  if (!job) return;
  await withState(req, async ({ state, saved, score }) => {
    const gap = await scoreJob(job, state);
    if (score) { const r = await score(job.skills); gap.match = r.readiness; gap.gap_hours = Math.round(r.hours_to_close); }
    res.json({
      ...META,
      job: {
        id: job.id, title: job.title, company: job.company, company_type: job.company_type,
        city: job.city, mode: job.mode, salary_min: job.salary_min, salary_max: job.salary_max,
        experience: job.experience, posted_days_ago: job.posted_days_ago,
        about: job.about, responsibilities: job.responsibilities,
        requirements: job.skills.map(s => (s.required ? s.name : `Nice to have: ${s.name}`)),
        saved_status: saved.get(job.id) || null
      },
      gap
    });
  });
});

router.get('/jobs/:id/gap', async (req, res) => {
  const job = findJob(req, res);
  if (!job) return;
  await withState(req, async ({ state, score }) => {
    const gap = await scoreJob(job, state);
    if (score) { const r = await score(job.skills); gap.match = r.readiness; gap.gap_hours = Math.round(r.hours_to_close); }
    res.json({ ...META, job_id: job.id, gap });
  });
});

// ─── Read the JD aloud in the learner's language ─────────────────────────────
// Cached per job + language: the JD does not change and this is read often.
// Only complete readings are kept; a failure is never cached, so the next
// tap asks again.
const readAloudCache = new Map();
const aiFailure = (res, err, what) => {
  if (aiNotConfigured(err)) return res.status(503).json({ error: aiUnavailableMessage(err) });
  return res.status(502).json({ error: `${what} Please try again.` });
};
router.post('/jobs/:id/read-aloud', async (req, res) => {
  const job = findJob(req, res);
  if (!job) return;
  const key = `${job.id}:${req.user.language}`;
  try {
    if (!readAloudCache.has(key)) {
      const out = await explainJobAloud({ job, language: req.user.language });
      if (out.text) readAloudCache.set(key, out);
      return res.json({ job_id: job.id, language: req.user.language, ...out });
    }
    res.json({ job_id: job.id, language: req.user.language, ...readAloudCache.get(key) });
  } catch (err) {
    aiFailure(res, err, 'Could not prepare the reading.');
  }
});

// ─── Practise an interview by voice ────────────────────────────────────────────
// Body: { turns: [{ role: 'interviewer' | 'candidate', text }] }. Stateless and
// not stored — practice answers are not evidence of mastery.
router.post('/jobs/:id/interview', async (req, res) => {
  const job = findJob(req, res);
  if (!job) return;
  const turns = Array.isArray(req.body.turns)
    ? req.body.turns.slice(-20).map(x => ({ role: x.role === 'interviewer' ? 'interviewer' : 'candidate', text: String(x.text || '').slice(0, 2000) }))
    : [];
  const db = getDb();
  const verified = (await db.prepare(`
    SELECT sn.node_label FROM node_mastery nm JOIN skill_nodes sn ON sn.id = nm.skill_node_id
    WHERE nm.engagement_learner_id = ? AND nm.advanced_at IS NOT NULL
  `).all(req.user.el_id)).map(r => r.node_label);
  db.close();
  try {
    res.json(await interviewTurn({ job, language: req.user.language, turns, verifiedSkills: verified }));
  } catch (err) {
    aiFailure(res, err, 'The interviewer is unavailable right now.');
  }
});

// ─── Save / applied ────────────────────────────────────────────────────────────
async function setJobStatus(req, res, status) {
  const job = findJob(req, res);
  if (!job) return;
  const db = getDb();
  await db.prepare(`
    INSERT INTO learner_jobs (id, learner_id, job_id, status) VALUES (?, ?, ?, ?)
    ON CONFLICT(learner_id, job_id) DO UPDATE SET status = excluded.status
  `).run(uuidv4(), req.user.id, job.id, status);
  db.close();
  res.json({ job_id: job.id, saved_status: status });
}

router.post('/jobs/:id/save', async (req, res) => await setJobStatus(req, res, 'saved'));
router.post('/jobs/:id/applied', async (req, res) => await setJobStatus(req, res, 'applied'));
router.delete('/jobs/:id/save', async (req, res) => {
  const db = getDb();
  await db.prepare('DELETE FROM learner_jobs WHERE learner_id = ? AND job_id = ?').run(req.user.id, req.params.id);
  db.close();
  res.json({ job_id: req.params.id, saved_status: null });
});

// ─── GET /market/topics — emerging topics, filtered by sector ─────────────────
async function topicView(topic, state) {
  const steps = await mapSeq(topic.steps, async (skill, i) => {
    const c = await classifySkill(skill, state);
    return { n: i + 1, key: skill.key, name: skill.name, hours: skill.hours, status: c.status };
  });
  const have = steps.filter(s => s.status === 'mastered' || s.status === 'declared').length;
  return {
    id: topic.id, sector: topic.sector, name: topic.name, growth: topic.growth, desc: topic.desc,
    roles: topic.roles, steps, have_pct: Math.round((have / steps.length) * 100)
  };
}

router.get('/topics', async (req, res) => {
  const sector = req.query.sector || '';
  await withState(req, async ({ state }) => {
    const all = await mapSeq(market.TOPICS, async t => ({ ...await topicView(t, state), featured: !!t.featured }));
    const inSector = all.filter(t => !sector || t.sector === sector);
    const featured = inSector.find(t => t.featured) || inSector[0] || null;
    res.json({
      ...META,
      sectors: market.SECTORS,
      featured,
      topics: inSector.filter(t => !featured || t.id !== featured.id)
    });
  });
});

// ─── POST /market/topics/:id/intro — spoken intro in the learner's language ──
router.post('/topics/:id/intro', async (req, res) => {
  const topic = market.TOPICS.find(t => t.id === req.params.id);
  if (!topic) return res.status(404).json({ error: 'Topic not found' });
  const key = `topic:${topic.id}:${req.user.language}`;
  try {
    if (!readAloudCache.has(key)) {
      const out = await explainTopicAloud({ topic, language: req.user.language });
      if (out.text) readAloudCache.set(key, out);
      return res.json({ topic_id: topic.id, language: req.user.language, ...out });
    }
    res.json({ topic_id: topic.id, language: req.user.language, ...readAloudCache.get(key) });
  } catch (err) {
    aiFailure(res, err, 'Could not prepare the intro.');
  }
});

// ─── GET /market/snapshot — the three career cards on the home dashboard ──────
router.get('/snapshot', async (req, res) => {
  await withState(req, async ({ state, saved, score }) => {
    const jobs = (await mapSeq(market.JOBS, async j => await jobCard(j, state, saved, score))).sort((a, b) => b.match - a.match).slice(0, 3)
      .map(j => ({ ...j, missing: j.skills.filter(s => s.required && (s.status === 'not_in_path' || s.status === 'requested')).map(s => s.name),
        // Every skill not yet mastered, required first: a card under 100% always names what is left.
        to_learn: j.skills.filter(s => s.status !== 'mastered').sort((a, b) => b.required - a.required).slice(0, 3).map(s => s.name) }));
    const skills = (await mapSeq(market.SKILL_SHARE, async ([key, pct]) => ({ key, name: market.SKILLS[key].name, pct, status: (await classifySkill({ key, ...market.SKILLS[key] }, state)).status })))
      .sort((a, b) => (a.status === 'mastered') - (b.status === 'mastered') || b.pct - a.pct)
      .slice(0, 5);
    const topics = market.TOPICS.slice(0, 3).map(t => ({ id: t.id, name: t.name, growth: t.growth, roles: t.roles }));
    res.json({ ...META, jobs, skills, topics });
  });
});

export default router;