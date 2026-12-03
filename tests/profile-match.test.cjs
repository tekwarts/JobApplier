const { test } = require('node:test'); const assert = require('node:assert/strict');
const M = require('../extension/profile-match.js');
const P = ['AI Fullstack Engineer-Eddie Li-Canada PR.pdf', 'Backend Engineer-Eddie Li-Canada PR.pdf', 'AI Engineer-Eddie Li-Canada PR', 'Fullstack Engineer-Eddie Li-Canada PR'].map((name, i) => ({ id: 'p' + i, name, jobTitle: 'Software Engineer' }));
const pick = t => M.best(P, t)?.profile.name.split('-')[0] || null;
test('best profile follows the job title', () => {
  assert.equal(pick('Senior Backend Engineer, Payments'), 'Backend Engineer');
  assert.equal(pick('LLM Engineer'), 'AI Engineer');
  assert.equal(pick('Machine Learning Engineer'), null);
  assert.equal(pick('Full-Stack Developer (React/Node)'), 'Fullstack Engineer');
  assert.equal(pick('AI Full Stack Engineer'), 'AI Fullstack Engineer');
  assert.equal(pick('Senior Software Engineer'), null);
  assert.equal(pick(''), null);
});
