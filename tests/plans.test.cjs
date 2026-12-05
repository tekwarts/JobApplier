// Plans (extension/plans.js): what Free and Premium include, an old Sprint Pass, and builds without accounts.
const test = require('node:test');
const assert = require('node:assert/strict');
const Plans = require('../extension/plans.js');

test('free and premium get their own entitlements', () => {
  const free = Plans.entitlements({ plan: 'free' }, true);
  assert.equal(free.aiResponses, 50); assert.equal(free.profiles, 2); assert.equal(free.aiResume, true);
  const pro = Plans.entitlements({ plan: 'pro' }, true);
  assert.equal(pro.name, 'Premium'); assert.equal(pro.aiResponses, 2000); assert.equal(pro.profiles, Infinity); assert.equal(pro.price.month, '$5.99');
  assert.equal(Plans.entitlements(null, true).id, 'free', 'signed out is free');
});

test('an old sprint pass counts as premium until it ends', () => {
  assert.equal(Plans.planOf({ plan: 'pass', passEnds: new Date(Date.now() + 86400e3).toISOString() }), 'pro');
  assert.equal(Plans.planOf({ plan: 'pass', passEnds: new Date(Date.now() - 1000).toISOString() }), 'free');
  assert.equal(Plans.planOf({ plan: 'pass' }), 'free', 'no end date means no pass');
  assert.equal(Plans.planOf({ plan: 'mystery' }), 'free');
});

test('a build without accounts limits no profiles and has no hosted AI', () => {
  const local = Plans.entitlements(null, false);
  assert.equal(local.id, 'local'); assert.equal(local.profiles, Infinity); assert.equal(local.aiResume, false);
});

test('profiles: free stops adding at two, keeps what it has', () => {
  const free = Plans.entitlements({ plan: 'free' }, true);
  assert.equal(Plans.canAddProfile(free, 1), true);
  assert.equal(Plans.canAddProfile(free, 2), false);
  assert.equal(Plans.canAddProfile(Plans.entitlements({ plan: 'pro' }, true), 40), true);
});
