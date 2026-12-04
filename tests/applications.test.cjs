const { test } = require('node:test');
const assert = require('node:assert/strict');
const tracker = require('../extension/application-tracker.js');
test('application steps of one job share a key and link', () => {
  const posting = tracker.normalize('https://citi.wd5.myworkdayjobs.com/en-US/2/job/Warsaw--Poland/Principal-Software-Engineer_261001439');
  const step = tracker.normalize('https://citi.wd5.myworkdayjobs.com/en-US/2/job/Warsaw--Poland/Principal-Software-Engineer_261001439/apply/applyManually?source=x');
  assert.equal(step.key, posting.key); assert.equal(step.url, posting.url);
  const gh = tracker.normalize('https://boards.greenhouse.io/acme/jobs/123/confirmation?gh_jid=123&utm_source=li');
  assert.equal(gh.url, 'https://boards.greenhouse.io/acme/jobs/123?gh_jid=123');
});
test('company names come from careers-site titles, not ATS names', () => {
  assert.equal(tracker.companyFromTitle('Principal Software Engineer - Citi Careers Logo'), 'Citi');
  assert.equal(tracker.companyFromTitle('Create Account - NVIDIA Careers'), 'NVIDIA');
  assert.equal(tracker.companyFromTitle('Software Engineer'), '');
});
test('confirmation wording is recognized without matching ordinary form text', () => {
  for (const text of ['Application Submitted', 'Thank you for applying!', "We've received your application", 'Your application has been submitted'])
    assert.ok(tracker.confirmation.test(text), text);
  for (const text of ['Submit application', 'Review your application', 'Application questions'])
    assert.ok(!tracker.confirmation.test(text), text);
});
// Minimal document: each node lists the selectors it matches.
function fakeDoc(nodes, { formFields = false } = {}) {
  const node = ({ matches, text, hidden = false }) => ({ matches, textContent: text, getClientRects: () => hidden ? [] : [{}], closest: () => null });
  const all = nodes.map(node);
  return { querySelectorAll: selector => all.filter(n => selector.split(',').some(part => n.matches.includes(part.trim()))), querySelector: selector => /form input/.test(selector) && formFields ? {} : null };
}
const at = path => ({ pathname: path });
test('Ashby success container counts as submitted even with an employer-customised message', () => {
  const doc = fakeDoc([{ matches: ['.ashby-application-form-success-container'], text: 'Success Thanks! The team will review your profile shortly.' }]);
  assert.equal(tracker.submitted(doc, at('/acme/123/application')), true);
});
test('default confirmation wording, including "was successfully submitted", is recognised in headings and status regions', () => {
  assert.equal(tracker.submitted(fakeDoc([{ matches: ['[role="status"]'], text: "SuccessYour application was successfully submitted. We'll contact you if there are next steps." }]), at('/x/application')), true);
  assert.equal(tracker.submitted(fakeDoc([{ matches: ['h1'], text: 'Application submitted' }]), at('/x')), true);
});
test('confirmation URLs count only once the form is gone', () => {
  assert.equal(tracker.submitted(fakeDoc([]), at('/acme/123/thanks')), true);
  assert.equal(tracker.submitted(fakeDoc([]), at('/acme/jobs/1/confirmation')), true);
  assert.equal(tracker.submitted(fakeDoc([], { formFields: true }), at('/acme/123/thanks')), false);
});
test('the application form itself is not mistaken for a confirmation', () => {
  const form = fakeDoc([{ matches: ['h1'], text: 'Software Engineer, Backend' }, { matches: ['.ashby-application-form-success-container'], text: 'Success', hidden: true }]);
  assert.equal(tracker.submitted(form, at('/acme/123/application')), false);
});
test('company from page title skips page-type words like "Application"', () => {
  const T = require('../extension/application-tracker.js');
  assert.equal(T.companyFromTitle('Software Engineer (4-month contract) - Fable - Application'), 'Fable');
  assert.equal(T.companyFromTitle('Senior Engineer - Acme Careers'), 'Acme');
});
test('non-job pages are not tracked as applications', () => {
  const T = require('../extension/application-tracker.js');
  for (const t of ['reCAPTCHA', 'Warmup Page', 'Are You Still With Us?', 'Career Opportunities: Create an Account', 'Enter Your Information', 'Sign In']) assert.equal(T.isJobTitle(t), false, t);
  for (const t of ['Full Stack Software Engineer', 'Senior Lead, ServiceNow ITOM', 'LLM Engineer']) assert.equal(T.isJobTitle(t), true, t);
});
test('Workable: a "Thank you!" heading over "submitted successfully" counts; lenient mode catches a bare line', () => {
  const block = { textContent: 'Thank you! Your application has been submitted successfully.', parentElement: null };
  const h = { matches: ['h1'], textContent: 'Thank you!', parentElement: block, children: [], getClientRects: () => [{}], closest: () => null };
  const p = { matches: ['p'], textContent: 'Your application has been submitted successfully.', parentElement: block, children: [], getClientRects: () => [{}], closest: () => null };
  const doc = nodes => ({ querySelectorAll: sel => nodes.filter(n => sel.split(',').some(s => n.matches.includes(s.trim()))), querySelector: () => null });
  assert.equal(tracker.submitted(doc([h, p]), at('/view/abc/remote-simulation-engineer')), true);
  assert.equal(tracker.submitted(doc([p]), at('/view/abc')), false);
  assert.equal(tracker.submitted(doc([p]), at('/view/abc'), { lenient: true }), true);
  const desc = { ...p, textContent: 'Once your application has been submitted, our team will review it carefully and get back to you within two weeks about next steps in the hiring process for this role.' };
  assert.equal(tracker.submitted(doc([desc]), at('/view/abc'), { lenient: true }), false);
});
