const { test } = require('node:test');
const assert = require('node:assert/strict');
const H = require('../extension/history-rules.js');
globalThis.ApplyKitQuestions = require('../extension/question-engine.js');
require('../extension/page-context.js');

test('Oracle work entry: split Month/Year dates, Current Job and Employer Country/City are recognized', () => {
  const labels = ['Employer Name', 'Job Title', 'Start Date Month', 'Start Date Year', 'End Date Month', 'End Date Year', 'Current Job', 'Employer Country', 'Employer City', 'Responsibilities'];
  assert.equal(H.kind(labels, ''), 'work');
  assert.deepEqual(labels.map(l => H.classify(l, 'work')), ['company', 'title', 'startDate:month', 'startDate:year', 'endDate:month', 'endDate:year', 'current', 'country', 'city', 'description']);
  const job = { company: 'Northwind', location: 'Toronto, Ontario, Canada', startDate: '2022-03', current: true };
  assert.equal(H.value(job, 'country'), 'Canada'); assert.equal(H.value(job, 'city'), 'Toronto'); assert.equal(H.value(job, 'state'), 'Ontario');
  assert.equal(H.value(job, 'startDate:month'), '3'); assert.equal(H.value(job, 'endDate:year'), null); assert.equal(H.value(job, 'current'), true);
  assert.equal(H.value({ location: 'Toronto' }, 'country'), null, 'a city alone says nothing about the country');
});
test('Oracle Candidate Experience: the tab title names the job and the company, not the section heading', () => {
  const doc = { title: 'Senior Software Engineer, AI & Robotics - Linamar Career Site - New Careers', referrer: '', querySelectorAll: () => [], querySelector: () => null };
  const loc = { hostname: 'fa-epmd-saasfaprod1.fa.ocs.oraclecloud.com', pathname: '/hcmUI/CandidateExperience/en/sites/CX_3001/job/14937/apply/section/1', href: 'https://x/' };
  const r = ApplyKitPageContext.fromDocument(doc, loc, '');
  assert.equal(r.jobTitle, 'Senior Software Engineer, AI & Robotics'); assert.equal(r.company, 'Linamar');
});
