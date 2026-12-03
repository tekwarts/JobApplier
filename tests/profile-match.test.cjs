const { test } = require('node:test'); const assert = require('node:assert/strict');
const M = require('../extension/profile-match.js');
const P = ['AI Fullstack Engineer-Alex Doe-Canada PR.pdf', 'Backend Engineer-Alex Doe-Canada PR.pdf', 'AI Engineer-Alex Doe-Canada PR', 'Fullstack Engineer-Alex Doe-Canada PR'].map((name, i) => ({ id: 'p' + i, name, jobTitle: 'Software Engineer' }));
const short = p => p?.name.split('-')[0] || null;
const pick = t => short(M.best(P, t)?.profile);
const decide = (title, extra = {}) => M.decide({ profiles: P, defaultId: 'p2', title, ...extra });

test('best profile follows the job title through role families', () => {
  assert.equal(pick('Senior Backend Engineer, Payments'), 'Backend Engineer');
  assert.equal(pick('LLM Engineer'), 'AI Engineer');
  assert.equal(pick('Machine Learning Engineer'), 'AI Engineer');
  assert.equal(pick('AI/Machine Learning Engineer'), 'AI Engineer');
  assert.equal(pick('Senior Software Engineer II, BrazeAI Operator'), 'AI Engineer');
  assert.equal(pick('Full-Stack Developer (React/Node)'), 'Fullstack Engineer');
  assert.equal(pick('Senior Software Engineer, Multistack'), 'Fullstack Engineer');
  assert.equal(pick('AI Full Stack Engineer'), 'AI Fullstack Engineer');
  assert.equal(pick('Software Engineer, Design Systems & AI Tooling'), 'AI Fullstack Engineer');
  assert.equal(pick('Senior Software Engineer'), null);
  assert.equal(pick(''), null);
});

test('families ignore seniority and filler, and fullstack absorbs backend/frontend words', () => {
  assert.deepEqual([...M.families('Senior Staff Software Engineer II')], []);
  assert.deepEqual([...M.families('Full Stack Engineer (React, Node APIs)')], ['fullstack']);
  assert.deepEqual([...M.families('Data / ML Engineer')].sort(), ['ai', 'data']);
});

test('decide: an explicit pick wins, then the same job, then a match, then the default', () => {
  const apps = [{ key: 'jobs.example/acme/1', profileId: 'p1', status: 'In progress', jobTitle: 'LLM Engineer' }];
  assert.equal(decide('LLM Engineer', { pick: 'p3', jobKey: 'jobs.example/acme/1', applications: apps }).reason, 'picked');
  const same = decide('LLM Engineer', { jobKey: 'jobs.example/acme/1', applications: apps });
  assert.equal(same.reason, 'same-job'); assert.equal(same.profile.id, 'p1');
  const match = decide('LLM Engineer');
  assert.equal(match.reason, 'match'); assert.equal(short(match.profile), 'AI Engineer');
  assert.match(match.detail, /AI role/);
  const dflt = decide('Software Developer');
  assert.equal(dflt.reason, 'default'); assert.equal(dflt.profile.id, 'p2');
  assert.equal(decide('LLM Engineer', { automatic: false }).reason, 'default');
  assert.equal(decide('LLM Engineer', { pick: 'deleted-profile' }).reason, 'match');
});

test('decide learns from what you sent and picked for similar titles', () => {
  const sent = ['Software Developer', 'Software Engineer III', 'Software Developer - Remote'].map(jobTitle => ({ jobTitle, profileId: 'p3', status: 'Submitted', appliedAt: '2026-12-01' }));
  const d = decide('Software Developer II', { applications: sent, now: Date.parse('2026-12-03') });
  assert.equal(short(d.profile), 'Fullstack Engineer'); assert.equal(d.reason, 'learned');
  // A specialty in the title still beats habit.
  assert.equal(short(decide('Senior Backend Engineer', { applications: sent }).profile), 'Backend Engineer');
  // Explicit picks count double.
  const picks = [{ title: 'Software Engineer', profileId: 'p1', at: '2026-12-02' }, { title: 'Software Engineer', profileId: 'p1', at: '2026-12-02' }];
  assert.equal(short(decide('Software Engineer II', { applications: sent.slice(0, 1), picks, now: Date.parse('2026-12-03') }).profile), 'Backend Engineer');
  // Applications that were never sent, or withdrawn, teach nothing.
  const unsent = sent.map(a => ({ ...a, status: 'In progress' }));
  assert.equal(decide('Software Developer II', { applications: unsent }).reason, 'default');
});

test('a single profile is always chosen; no profiles gives null', () => {
  assert.equal(M.decide({ profiles: [P[0]], title: 'Backend Engineer' }).profile.id, 'p0');
  assert.equal(M.decide({ profiles: [], title: 'x' }).profile, null);
});
