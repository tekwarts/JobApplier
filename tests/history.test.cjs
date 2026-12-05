const { test } = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../extension/history-rules.js');
test('recognizes separate work and education groups and excludes unrelated sections', () => {
  assert.equal(rules.kind(['Company', 'Job title', 'Start date', 'End date']), 'work');
  assert.equal(rules.kind(['University', 'Degree', 'Start year', 'Graduation year']), 'education');
  assert.equal(rules.kind(['Company', 'Job title', 'Start date'], 'Reference'), null);
  assert.equal(rules.kind(['Company', 'Job title']), null);
  assert.equal(rules.kind(['School', 'Degree']), 'education');
  assert.equal(rules.kind(['First name', 'Email', 'School', 'Degree']), null);
});
test('maps history fields within the correct entry type', () => {
  for (const [label, expected] of Object.entries({ Employer: 'company', 'Job title': 'title', 'Start year': 'startDate:year', 'End month': 'endDate:month', 'I currently work here': 'current', Responsibilities: 'description' })) assert.equal(rules.classify(label, 'work'), expected);
  for (const [label, expected] of Object.entries({ University: 'school', 'Field of study': 'fieldOfStudy', Degree: 'degree', GPA: 'gpa', 'Graduation year': 'endDate:year', 'I currently study here': 'current' })) assert.equal(rules.classify(label, 'education'), expected);
  assert.equal(rules.classify('I agree to the terms', 'work'), null);
  assert.equal(rules.classify('Why did you leave this company?', 'work'), null);
});
test('formats date parts without inventing missing months or calendar days', () => {
  const entry = { startDate: '2020', endDate: '2023-09', current: false };
  assert.equal(rules.value(entry, 'startDate:year'), '2020'); assert.equal(rules.value(entry, 'startDate:month'), null);
  assert.equal(rules.value(entry, 'endDate:month'), '9');
  assert.equal(rules.value(entry, 'endDate', { type: 'month' }), '2023-09');
  assert.equal(rules.value(entry, 'startDate', { type: 'month' }), null);
  assert.equal(rules.value(entry, 'endDate', { placeholder: 'MM/YYYY' }), '09/2023');
  assert.equal(rules.value(entry, 'endDate', { type: 'date' }), null);
  assert.equal(rules.value({ ...entry, current: true }, 'endDate'), null);
});

test('visa screening text does not make an application a work-history group', () => {
  assert.equal(rules.kind(['Name', 'Current Company', 'Current Job Title', 'Will you require a visa to travel to the US?']), null);
  assert.equal(rules.kind(['First name', 'Email', 'Company', 'Job title', 'Start date']), null);
});

test('"Current or most recent employer" text box is the company, not the currently-work-here switch', () => {
  const H = require('../extension/history-rules.js');
  assert.equal(H.classify('Current or most recent employer', 'work', 'text'), 'company');
  assert.equal(H.classify('Current or most recent job title', 'work', 'text'), 'title');
  assert.equal(H.classify('I currently work here', 'work', ''), 'current');
  assert.equal(H.classify('Still working here?', 'work', ''), 'current');
});

test('non-tech job titles ("Operations Supervisor") are read as titles, so a second job keeps its employer', () => {
  const P = require('../extension/resume-parser.js');
  const text = 'Sam Rivera\nsam@example.com | +1 416-555-0187\nEXPERIENCE\nOperations Manager | Harbor Fresh Distribution | Toronto, ON | Mar 2021 - Present\n- Lead a 45-person team.\nOperations Supervisor | Maple Leaf Logistics | Mississauga, ON | Jun 2017 - Feb 2021\n- Supervised 20 associates.\nEDUCATION\nYork University | Toronto, ON | Sep 2013 - May 2017\nBachelor of Commerce, Supply Chain Management';
  const work = P.parse(text, 'r.pdf').profile.workHistory.map(w => [w.company, w.title]);
  assert.deepEqual(work, [['Harbor Fresh Distribution', 'Operations Manager'], ['Maple Leaf Logistics', 'Operations Supervisor']]);
});
test('dates in brackets leave no empty "()" behind', () => {
  const P = require('../extension/resume-parser.js');
  const p = P.parse('Sam Rivera\nsam@example.com\nEDUCATION\nYork University, Toronto (2013 - 2017)\nBachelor of Commerce', 'r.pdf').profile;
  assert.ok(!/\(\s*\)/.test(JSON.stringify(p.education)));
});
