const { test } = require('node:test');
const assert = require('node:assert/strict');
const A = require('../extension/adapters.js');
test('detects mainstream ATS hosts without accepting lookalike hosts', () => {
  for (const [host, expected] of Object.entries({ 'job-boards.greenhouse.io': 'Greenhouse', 'boards.greenhouse.io': 'Greenhouse', 'jobs.ashbyhq.com': 'Ashby', 'jobs.lever.co': 'Lever', 'acme.wd1.myworkdayjobs.com': 'Workday', 'apply.workable.com': 'Workable', 'jobs.smartrecruiters.com': 'SmartRecruiters', 'careers-acme.icims.com': 'iCIMS', 'acme.bamboohr.com': 'BambooHR', 'acme.recruitee.com': 'Recruitee', 'acme.teamtailor.com': 'Teamtailor', 'jobs.jobvite.com': 'Jobvite', 'acme.successfactors.com': 'SuccessFactors', 'acme.oraclecloud.com': 'Oracle Recruiting' })) assert.equal(A.detect(host), expected);
  assert.equal(A.detect('greenhouse.io.evil.com'), 'Standard form');
});
test('recognizes Ashby system fields, Workday automation names, and Lever URLs', () => {
  assert.equal(A.alias('_systemfield_name'), 'fullName'); assert.equal(A.alias('_systemfield_email'), 'email');
  assert.equal(A.alias('formField-firstName'), 'firstName'); assert.equal(A.alias('urls[LinkedIn]'), 'linkedin');
  assert.equal(A.alias('org'), 'currentCompany'); assert.equal(A.alias('unrecognized'), null);
});
test('matches country, region and degree options conservatively', () => {
  assert.equal(A.matches('United States of America', 'US', 'country'), true);
  assert.equal(A.matches('Ontario', 'ON', 'state'), true); assert.equal(A.matches('California', 'CA', 'state'), true);
  assert.equal(A.matches('CA', 'Canada', 'country'), true); assert.equal(A.matches('California', 'Canada', 'country'), false);
  assert.equal(A.matches("Bachelor's degree", 'BSc', 'degree'), true);
  assert.equal(A.matches('United Kingdom', 'United', 'country'), false);
  assert.equal(A.matches('Toronto, ON, Canada', 'Toronto', 'city', { country: 'Canada' }), true);
  assert.equal(A.matches('Toronto, Australia', 'Toronto', 'city', { country: 'Canada' }), false);
});
test('answers screening questions only from explicit saved answers, and excludes consent', () => {
  const profile = { customAnswers: [{ question: 'Do you need visa sponsorship?', answer: 'No' }, { question: 'I agree to the terms', answer: 'Yes' }] };
  assert.equal(A.explicitAnswer(profile, 'Do you need visa sponsorship? *'), 'No');
  assert.equal(A.explicitAnswer(profile, 'Are you authorized to work?'), null);
  assert.equal(A.explicitAnswer(profile, 'I agree to the terms'), null);
});
test('school pickers match "The University of …" and dash/comma campus names, never another campus', () => {
  assert.equal(A.matches('The University of Texas at Austin', 'University of Texas at Austin', 'school'), true);
  assert.equal(A.matches('University of Texas - Austin', 'University of Texas at Austin', 'school'), true);
  assert.equal(A.matches('The University of Texas at Dallas', 'University of Texas at Austin', 'school'), false);
});

test('degree levels match options worded "… or Equivalent" (eBay / Phenom)', () => {
  const A = require('../extension/adapters.js');
  assert.equal(A.matches('Bachelors Degree or Equivalent', 'Bachelor of Science', 'degree'), true);
  assert.equal(A.matches('Masters Degree or Equivalent', 'Master of Science', 'degree'), true);
  assert.equal(A.matches('Masters Degree or Equivalent', 'Bachelor of Science', 'degree'), false);
  assert.equal(A.matches('Doctorate or Equivalent', 'PhD', 'degree'), true);
});
test('a school listed per campus matches the campus where you studied, or the main campus', () => {
  const A = require('../extension/adapters.js'), profile = { education: [{ school: 'University of Washington', location: 'Seattle, WA' }] };
  assert.equal(A.matches('University of Washington - Seattle', 'University of Washington', 'answer', profile), true);
  assert.equal(A.matches('University of Washington - Bothell', 'University of Washington', 'answer', profile), false);
  assert.equal(A.matches('Washington University in Saint Louis', 'University of Washington', 'answer', profile), false);
  assert.equal(A.matches('Rutgers University (Main Campus)', 'Rutgers University', 'answer', {}), true);
});
test('a country answer matches the site\'s long or short country name (GitLab "United States of America")', () => {
  assert.equal(A.matches('United States of America', 'United States', 'answer'), true);
  assert.equal(A.matches('United States Minor Outlying Islands', 'United States', 'answer'), false);
  assert.equal(A.matches('Canada', 'United States', 'answer'), false);
});
test('"Country/Region" (HP Workday) is the country field, not the state', () => {
  const R = require('../extension/rules.js');
  assert.equal(R.classify('Country/Region', ''), 'country');
  assert.equal(R.classify('State/Region', ''), 'state');
});
