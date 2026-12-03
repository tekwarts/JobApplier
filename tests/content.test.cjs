const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { File } = require('node:buffer');
function fixture(withHistory = false) {
  class Input {
    constructor(label, type = 'text', value = '') { this.labels = [{ textContent: label }]; this.type = type; this.tagName = 'INPUT'; this.value = value; this.events = []; this.autocomplete = ''; this.accept = ''; this.files = []; }
    get value() { return this._value; } set value(value) { this._value = value; }
    get checked() { return this._checked || false; } set checked(value) { this._checked = value; }
    getAttribute() { return null; } closest() { return null; }
    getClientRects() { return this.hidden ? [] : [{}]; }
    dispatchEvent(e) { this.events.push(e.type); }
  }
  class Select extends Input {
    constructor(label, options) { super(label); this.tagName = 'SELECT'; this.options = options; this.value = options[0].value; }
    get selectedOptions() { return this.options.filter(o => o.value === this.value); }
  }
  const nodes = {
    first: new Input('First name'), last: new Input('Last name'), email: new Input('Email', 'email', 'existing@example.com'),
    phone: new Input('Phone', 'tel'), country: new Select('Country', [{ text: 'Select a country', value: '' }, { text: 'Canada', value: 'CA' }]),
    state: new Select('State', [{ text: 'Choose a province', value: '' }, { text: 'Ontario', value: 'ON' }]),
    reference: new Input('Reference email'), citizenship: new Input('Country of citizenship'), salary: new Input('Salary', 'number'),
    hidden: Object.assign(new Input('First name'), { hidden: true }), disabled: Object.assign(new Input('First name'), { disabled: true }),
    resume: new Input('Resume', 'file'), cover: new Input('Cover letter', 'file'), consent: new Input('I consent', 'checkbox'), password: new Input('Password', 'password')
  };
  nodes.resume.accept = '.pdf';
  if (withHistory) {
    const form = { tagName: 'FORM' };
    function group(title, values) {
      const inputs = Object.values(values);
      const parent = { tagName: 'FIELDSET', parentElement: form, querySelectorAll: () => inputs, querySelector: () => ({ textContent: title }), getAttribute: () => null };
      for (const node of inputs) node.parentElement = parent;
      Object.assign(nodes, values);
    }
    group('Work experience 1', { company1: new Input('Company'), title1: new Input('Job title'), start1: new Input('Start date', 'month'), end1: new Input('End date', 'month'), current1: new Input('I currently work here', 'checkbox'), workConsent: new Input('I agree to terms', 'checkbox') });
    group('Work experience 2', { company2: new Input('Company'), title2: new Input('Job title'), start2: new Input('Start date', 'month'), end2: new Input('End date', 'month') });
    group('Education', { school: new Input('School'), degree: new Input('Degree'), major: new Input('Field of study'), startYear: new Input('Start year', 'number'), startMonth: new Select('Start month', [{ text: 'Select', value: '' }, { text: 'September', value: '08' }]), endYear: new Input('Graduation year', 'number') });
  }
  let listener, installs = 0;
  class Transfer { constructor() { this.files = []; this.items = { add: file => this.files.push(file) }; } }
  const context = vm.createContext({
    chrome: { runtime: { id: 'test', onMessage: { addListener(fn) { listener = fn; installs++; }, removeListener() {} } } },
    document: { getElementById: () => null, querySelectorAll: selector => Object.values(nodes).filter(n => !selector.includes('type=') || n.type === 'file') },
    getComputedStyle: () => ({ visibility: 'visible' }), HTMLInputElement: Input, HTMLTextAreaElement: Input,
    Event, File, setTimeout, clearTimeout, DataTransfer: Transfer, Uint8Array, atob
  });
  for (const file of ['rules.js', 'history-rules.js', 'adapters.js', 'language-model.js', 'history-platforms.js', 'form-engine.js', 'content.js', 'content.js']) vm.runInContext(fs.readFileSync(`extension/${file}`, 'utf8'), context);
  const message = { type: 'applykit:fill', profile: { firstName: 'Avery', lastName: 'Chen', email: 'avery@example.com', phone: '+14165550100', country: 'Canada', state: 'Ontario' }, resume: { name: 'engineering.pdf', type: 'application/pdf', data: btoa('%PDF-1.4 test'), updatedAt: Date.now() } };
  const fill = (overrides = {}, sender = { id: 'test' }) => new Promise(resolve => { const pending = listener({ ...message, ...overrides }, sender, resolve); if (pending !== true) resolve(undefined); });
  return { nodes, fill, installs };
}
test('fills matched fields with native setters and events, selects by label, preserves values', async () => {
  const { nodes, fill, installs } = fixture(); const report = await fill();
  assert.equal(installs, 1, 'reinjection does not duplicate the listener');
  assert.equal(nodes.first.value, 'Avery'); assert.equal(nodes.last.value, 'Chen');
  assert.equal(nodes.email.value, 'existing@example.com'); assert.equal(report.preserved, 1);
  assert.equal(nodes.country.value, 'CA'); assert.equal(nodes.state.value, 'ON');
  assert.deepEqual(nodes.first.events, ['input', 'change']);
  for (const key of ['reference', 'citizenship', 'salary', 'hidden', 'disabled', 'consent', 'password']) { assert.equal(nodes[key].value, '', key); assert.equal(nodes[key].events.length, 0, key); }
});
test('attaches exact resume bytes without touching cover letters or replacing existing attachments', async () => {
  const { nodes, fill } = fixture(); const report = await fill();
  assert.equal(nodes.resume.files[0].name, 'engineering.pdf');
  assert.equal(await nodes.resume.files[0].text(), '%PDF-1.4 test');
  assert.equal(nodes.cover.files.length, 0); assert.equal(report.attached.length, 1);
  const existing = nodes.resume.files[0]; await fill(); assert.equal(nodes.resume.files[0], existing);
});
test('rejects unsupported resume formats and permits explicitly requested overwrite', async () => {
  const { nodes, fill } = fixture(); nodes.resume.accept = '.docx';
  let report = await fill(); assert.equal(nodes.resume.files.length, 0); assert.equal(report.uploadNotes.length, 1);
  await fill({ overwrite: true }); assert.equal(nodes.email.value, 'avery@example.com');
});
test('ignores untrusted messages', async () => {
  const { nodes, fill } = fixture(); assert.equal(await fill({}, { id: 'another-extension' }), undefined); assert.equal(nodes.first.value, '');
});

test('fills multiple work groups and education from the selected profile in order', async () => {
  const { nodes, fill } = fixture(true);
  const report = await fill({ resume: null, profile: { currentCompany: 'Wrong flat employer', jobTitle: 'Wrong flat title', workHistory: [
    { company: 'Northstar', title: 'Senior Engineer', startDate: '2023-01', current: true },
    { company: 'Maple', title: 'Engineer', startDate: '2020-06', endDate: '2022-12', current: false }
  ], education: [{ school: 'Example University', degree: 'BSc', fieldOfStudy: 'Computer Science', startDate: '2016-09', endDate: '2020' }] } });
  assert.equal(report.error, undefined);
  assert.equal(nodes.company1.value, 'Northstar'); assert.equal(nodes.title1.value, 'Senior Engineer'); assert.equal(nodes.start1.value, '2023-01'); assert.equal(nodes.current1.checked, true); assert.equal(nodes.end1.value, '');
  assert.equal(nodes.company2.value, 'Maple'); assert.equal(nodes.end2.value, '2022-12');
  assert.equal(nodes.school.value, 'Example University'); assert.equal(nodes.degree.value, 'BSc'); assert.equal(nodes.major.value, 'Computer Science');
  assert.equal(nodes.startYear.value, '2016'); assert.equal(nodes.startMonth.value, '08', 'uses visible month name, including zero-based values'); assert.equal(nodes.endYear.value, '2020');
  assert.equal(nodes.workConsent.checked, false);
});
test('does not fill past work history from a flat current-company field', async () => {
  const { nodes, fill } = fixture(true);
  await fill({ resume: null, profile: { currentCompany: 'Current company', jobTitle: 'Current title' } });
  assert.equal(nodes.company1.value, ''); assert.equal(nodes.title2.value, '');
});
// Ashby and most Lever forms have no history section (they read the resume); a note there is only noise.
test('pages without a work or education section do not report saved history as missing', async () => {
  const { fill } = fixture(); const result = await fill({ profile: { workHistory: [{ company: 'Acme' }], education: [{ school: 'Example' }] }, resume: null });
  assert.equal(result.historyNotes.length, 0);
});
