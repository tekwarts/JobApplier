const { test } = require('node:test');
const assert = require('node:assert/strict');
const { classify, fileKind, normalize } = require('../extension/rules.js');
test('recognizes common ATS labels, camelCase names, and autocomplete tokens', () => {
  for (const [label, expected] of Object.entries({ 'First name *': 'firstName', givenName: 'firstName', 'Family Name': 'lastName', 'E-mail address': 'email', 'Mobile phone': 'phone', 'LinkedIn profile': 'linkedin', 'ZIP code': 'postalCode', 'Address line 2': 'address2', 'Street address': 'address', 'Current company': 'currentCompany', 'Current job title': 'jobTitle', 'Full name': 'fullName', 'First and last name': 'fullName', 'Address': 'address' })) assert.equal(classify(label), expected, label);
  assert.equal(classify('Contact', 'section-applicant shipping given-name'), 'firstName');
  assert.equal(normalize('Québec'), 'quebec');
});
test('does not infer screening, historical, third-party, or sensitive answers', () => {
  for (const label of ['Emergency contact first name', 'Reference email', 'Previous employer name', 'Country of citizenship', 'Sponsorship country', 'Password', 'Gender', 'Veteran status', 'Salary', 'University name', 'Search', 'Social security number', 'Why are you leaving your current company?', 'Phone extension', 'How many years of experience in your job title?' ]) assert.equal(classify(label), null, label);
  assert.equal(classify('Reference email', 'email'), null);
});
test('does not put resumes in cover letters or unrelated uploads', () => {
  assert.equal(fileKind('Upload resume', 3), 'resume');
  assert.equal(fileKind('CV', 2), 'resume');
  assert.equal(fileKind('Cover letter or resume', 1), null);
  assert.equal(fileKind('Transcript', 1), null);
  assert.equal(fileKind('', 2), null);
  assert.equal(fileKind('', 1), 'resume');
});
test('manifest supports every application website by default, with no static content scripts', () => {
  const manifest = require('../extension/manifest.json');
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions.sort(), ['activeTab', 'identity', 'scripting', 'sidePanel', 'storage', 'webNavigation']);
  assert.deepEqual(manifest.host_permissions, ['https://*/*', 'http://*/*']);
  assert.equal(manifest.optional_host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
});
test('Workday phone device type is not the phone number',()=>{
  const R=require('../extension/rules.js');
  assert.equal(R.classify('Phone Device Type*'),'phoneType');assert.equal(R.classify('Type of phone'),'phoneType');assert.equal(R.classify('Phone Number*'),'phone');
});
test('phone numbers split into a dialing country and a national number',()=>{
  const vm=require('node:vm'),fs=require('node:fs');const ctx=vm.createContext({});
  for(const n of ['rules','history-rules','adapters','form-engine'])vm.runInContext(fs.readFileSync('extension/'+n+'.js','utf8'),ctx);
  const split=(p,c)=>JSON.parse(JSON.stringify(ctx.ApplyKitFormEngine.splitPhone(p,c)));
  assert.deepEqual(split('+1 437-889-9598','Canada'),{code:'1',national:'437-889-9598',country:'Canada'});
  assert.deepEqual(split('+14378899598','United States'),{code:'1',national:'4378899598',country:'United States'});
  assert.deepEqual(split('+44 20 7946 0958','United Kingdom'),{code:'44',national:'20 7946 0958',country:'United Kingdom'});
  // Without "+code" the profile country supplies it, so a separate dialing-code picker can still be set.
  assert.deepEqual(split('437-889-9598','Canada'),{code:'1',national:'437-889-9598',country:'Canada'});
});
test('preferred first name is a name field; other "preferred" questions stay sensitive', () => {
  const R = require('../extension/rules.js');
  for (const label of ['Preferred First Name', 'Preferred First Name*', 'Preferred name']) assert.equal(R.classify(label), 'preferredName', label);
  for (const label of ['Preferred location', 'Preferred salary', 'Preferred work arrangement']) assert.equal(R.classify(label), null, label);
});
