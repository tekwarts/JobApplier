// Hands-free settings (extension/application-policy.js): continuing pages and submitting after the review are on by
// default, can each be turned off, and the old "final submission is manual" flag is gone.
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../extension/application-policy.js');

test('continue and submit-after-review are on by default', () => {
  const a = P.effective(undefined, {}).automatic;
  assert.equal(a.continueSteps, true); assert.equal(a.submitForMe, true);
  assert.equal('finalSubmission' in P.effective(undefined, {}), false);
});

test('each can be turned off and stays off', () => {
  const a = P.effective({ automatic: { submitForMe: false } }, {}).automatic;
  assert.equal(a.submitForMe, false); assert.equal(a.continueSteps, true);
  assert.equal(P.effective({ automatic: { continueSteps: false } }, {}).automatic.continueSteps, false);
});

test('saved preferences from before keep working', () => {
  const old = P.effective({ finalSubmission: 'manual', automatic: { enabled: true } }, {});
  assert.equal(old.automatic.submitForMe, true); assert.equal('finalSubmission' in old, false);
});
