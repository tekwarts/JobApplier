// Plans (extension/plans.js): what each plan includes, the Sprint Pass running out, builds without accounts, and the
// application key hosted AI is counted under.
const test = require('node:test');
const assert = require('node:assert/strict');
const Plans = require('../extension/plans.js');

test('free, pro and a running sprint pass get their own entitlements', () => {
  const free = Plans.entitlements({ plan: 'free' }, true);
  assert.equal(free.aiApps, 15); assert.equal(free.profiles, 3); assert.equal(free.aiResume, false); assert.equal(free.everyStep, false);
  const pro = Plans.entitlements({ plan: 'pro' }, true);
  assert.equal(pro.aiApps, 150); assert.equal(pro.profiles, Infinity); assert.equal(pro.aiResume, true); assert.equal(pro.everyStep, true);
  const pass = Plans.entitlements({ plan: 'pass', passEnds: new Date(Date.now() + 86400e3).toISOString() }, true);
  assert.equal(pass.id, 'pass'); assert.equal(pass.aiApps, 200); assert.equal(pass.everyStep, true);
  assert.equal(Plans.entitlements(null, true).id, 'free', 'signed out is free');
});

test('a sprint pass past its end date is free again', () => {
  assert.equal(Plans.planOf({ plan: 'pass', passEnds: new Date(Date.now() - 1000).toISOString() }), 'free');
  assert.equal(Plans.planOf({ plan: 'pass' }), 'free', 'no end date means no pass');
  assert.equal(Plans.planOf({ plan: 'mystery' }), 'free');
});

test('a build without accounts limits nothing', () => {
  const local = Plans.entitlements(null, false);
  assert.equal(local.id, 'local'); assert.equal(local.profiles, Infinity); assert.equal(local.everyStep, true); assert.equal(local.aiResume, true);
});

test('profiles: free stops adding at three, keeps what it has', () => {
  const free = Plans.entitlements({ plan: 'free' }, true);
  assert.equal(Plans.canAddProfile(free, 2), true);
  assert.equal(Plans.canAddProfile(free, 3), false);
  assert.equal(Plans.canAddProfile(Plans.entitlements({ plan: 'pro' }, true), 40), true);
});

test('one application keeps one key across its steps; the address is never sent', async () => {
  const a = await Plans.appKey('https://northwind.wd3.myworkdayjobs.com/en-US/careers/job/Toronto/Ops_R-1/apply/applyManually?step=1');
  const b = await Plans.appKey('https://northwind.wd3.myworkdayjobs.com/en-US/careers/job/Toronto/Ops_R-1/apply/autofillWithResume#x');
  const other = await Plans.appKey('https://northwind.wd3.myworkdayjobs.com/en-US/careers/job/Toronto/Lead_R-2/apply/applyManually');
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.equal(a, b, 'every step of the same Workday application counts once');
  assert.notEqual(a, other);
  assert.ok(!a.includes('northwind'));
  assert.equal(await Plans.appKey('not a url'), '');
});
