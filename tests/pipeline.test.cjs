const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../extension/pipeline.js');

const NOW = new Date('2026-12-03T10:00:00');
const day = n => P.dayKey(new Date(NOW.getTime() - n * 864e5));
const app = (id, status, extra = {}) => ({ id, company: 'Co ' + id, jobTitle: 'Engineer', status, appliedAt: status === 'In progress' ? '' : day(1), startedAt: day(1) + 'T09:00:00', ...extra });

test('labels use the 3.0 vocabulary and keep stored status values', () => {
  assert.deepEqual(P.STAGES.map(s => s.label), ['Started', 'Applied', 'Interviewing', 'Offer']);
  assert.equal(P.label('Submitted'), 'Applied');
  assert.equal(P.label('Rejected'), 'Closed');
  assert.equal(P.label('nonsense'), 'Started');
});

test('follow-up is due after 7 days, restarts when followed up, and hides while snoozed', () => {
  assert.equal(P.followUpDue(app('a', 'Submitted', { appliedAt: day(6) }), NOW), false);
  assert.equal(P.followUpDue(app('a', 'Submitted', { appliedAt: day(7) }), NOW), true);
  assert.equal(P.followUpDue(app('a', 'Interview', { appliedAt: day(30) }), NOW), false);
  let apps = [app('a', 'Submitted', { appliedAt: day(9) })];
  apps = P.markFollowedUp(apps, 'a', NOW);
  assert.equal(apps[0].followedUpAt, P.dayKey(NOW));
  assert.equal(P.followUpDue(apps[0], NOW), false);
  assert.equal(P.followUpDue(apps[0], new Date(NOW.getTime() + 7 * 864e5)), true);
  const snoozed = P.snooze([app('b', 'Submitted', { appliedAt: day(9) })], 'b', NOW);
  assert.equal(P.followUpDue(snoozed[0], NOW), false);
  assert.equal(P.followUpDue(snoozed[0], new Date(NOW.getTime() + 3 * 864e5)), true);
});

test('updates are pure, and moving to Applied stamps the applied date only when missing', () => {
  const before = [app('a', 'In progress')];
  const after = P.move(before, 'a', 'Submitted', NOW);
  assert.equal(before[0].status, 'In progress');
  assert.equal(after[0].status, 'Submitted');
  assert.equal(after[0].appliedAt, P.dayKey(NOW));
  const kept = P.move([app('b', 'Submitted', { appliedAt: '2026-11-01' })], 'b', 'Interview', NOW);
  assert.equal(kept[0].appliedAt, '2026-11-01');
});

test('step walks the four forward stages and re-enters ended applications at Applied', () => {
  assert.equal(P.step('In progress', 1), 'Submitted');
  assert.equal(P.step('Offer', 1), null);
  assert.equal(P.step('In progress', -1), null);
  assert.equal(P.step('Rejected', 1), 'Submitted');
});

test('stale starts appear after 2 days unless their tab is open', () => {
  const stale = app('s', 'In progress', { startedAt: day(3) + 'T09:00:00', url: 'https://jobs.lever.co/acme/123' });
  assert.equal(P.staleStart(stale, NOW), true);
  assert.equal(P.staleStart(app('t', 'In progress', { startedAt: day(1) + 'T09:00:00' }), NOW), false);
  const open = P.upNext({ apps: [stale], tabs: [{ tabId: 9, url: 'https://jobs.lever.co/acme/123/apply', status: { kind: 'review', items: [{ id: 'x' }], company: 'Acme' } }] }, NOW);
  assert.deepEqual(open.map(i => i.kind), ['tab-needs']);
});

test('Up next ranks blockers, then time-sensitive items, then housekeeping; oldest first', () => {
  const items = P.upNext({
    tabs: [{ tabId: 1, url: 'https://a.example/apply', status: { kind: 'ready', primary: { final: true }, company: 'Ready Co' } }, { tabId: 2, url: 'https://b.example/apply', status: { kind: 'review', company: 'Needs Co', items: [{}, {}] } }],
    apps: [app('f1', 'Submitted', { appliedAt: day(8) }), app('f2', 'Submitted', { appliedAt: day(12) }), app('s1', 'In progress', { startedAt: day(4) + 'T09:00:00' }), app('ok', 'Submitted', { appliedAt: day(2) })],
    pending: [{ question: 'How did you hear about us?' }]
  }, NOW);
  assert.deepEqual(items.map(i => i.kind), ['tab-needs', 'tab-ready', 'follow-up', 'follow-up', 'stale', 'answers']);
  assert.equal(items[0].subtitle, '2 need you');
  assert.deepEqual(items.filter(i => i.kind === 'follow-up').map(i => i.appId), ['f2', 'f1']);
  assert.equal(items.at(-1).title, '1 answer to keep');
});

test('counts ignore non-job pages and count this week from Monday', () => {
  const c = P.counts([app('a', 'Submitted', { appliedAt: P.dayKey(NOW) }), app('b', 'Interview'), app('c', 'Rejected'), app('x', 'Submitted', { jobTitle: 'Sign in' })], NOW);
  assert.equal(c.total, 3);
  assert.equal(c.applied, 1);
  assert.equal(c.interviewing, 1);
  assert.equal(c.closed, 1);
  assert.equal(c.week >= 1, true);
});

test('Find matches every word, ranks labels first and groups by kind', () => {
  const entries = P.index({ profile: { firstName: 'Alex', lastName: 'Morgan', email: 'alex@example.com', linkedin: 'https://linkedin.com/in/alex', workHistory: [{ title: 'Data Engineer', company: 'Northwind', technologies: ['Kafka'] }] },
    answers: [{ question: 'How did you hear about us?', answer: 'LinkedIn' }], apps: [app('a', 'Submitted', { company: 'Northwind Labs' })] });
  assert.deepEqual(P.search(entries, 'linkedin').map(e => e.group), ['Details', 'Answers']);
  assert.equal(P.search(entries, 'kafka')[0].label, 'Data Engineer · Northwind');
  assert.deepEqual(P.search(entries, 'northwind').map(e => e.group), ['Résumé', 'Applications']);
  assert.deepEqual(P.search(entries, 'nothing here'), []);
  assert.equal(P.search(entries, 'résumé').length, 0);
});
