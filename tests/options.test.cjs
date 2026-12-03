const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { File } = require('node:buffer');
const { randomUUID } = require('node:crypto');
const fixtures = require('./resume-fixtures.cjs');
class Element {
  constructor(tag = 'div') { this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.value = ''; this.checked = false; this.disabled = false; this.hidden = false; this.isConnected = true; }
  append(...children) { for (const child of children) { this.children.push(child); child.parentElement = this; } }
  replaceChildren(...children) { for (const child of this.children) child.disconnect(); this.children = []; this.append(...children); }
  disconnect() { this.isConnected = false; for (const child of this.children) child.disconnect(); }
  setAttribute(key, value) { this[key] = value; }
  addEventListener() {}
  focus() {} scrollIntoView() {}
  get lastElementChild() { return this.children.at(-1); }
  querySelectorAll(selector) {
    const found = [], key = /data-key[=]"?([^"\]]+)/.exec(selector)?.[1];
    function walk(node) { for (const child of node.children) { if (key ? child.dataset.key === key : child.tagName === selector.toUpperCase()) found.push(child); walk(child); } }
    walk(this); return found;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}
async function setup(initial = {}) {
  let state = structuredClone(initial), confirm = true; const resumes = new Map();
  const elements = new Map();
  for (const match of fs.readFileSync('extension/options.html', 'utf8').matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"[^>]*>/g)) elements.set(match[2], new Element(match[1]));
  class Reader { readAsDataURL(file) { file.arrayBuffer().then(buffer => { this.result = 'data:' + file.type + ';base64,' + Buffer.from(buffer).toString('base64'); this.onload(); }); } }
  const document = {
    getElementById: id => elements.get(id), createElement: tag => new Element(tag), createTextNode: text => Object.assign(new Element('text'), { textContent: text }),
    querySelectorAll: () => { const all = []; const walk = node => { all.push(node); node.children.forEach(walk); }; for (const el of elements.values()) walk(el); return all.filter(el => ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(el.tagName)); }
  };
  const chrome = { storage: { local: { async get() { return structuredClone(state); }, async set(update) { state = { ...state, ...structuredClone(update) }; } } }, runtime: { async sendMessage(message) {
    if (message.type === 'resume:list') return { ok: true, result: [...resumes.values()].map(({ data, ...meta }) => meta) };
    if (message.type === 'resume:save') { resumes.set(message.resume.id, message.resume); return { ok: true }; }
    if (message.type === 'resume:download') return { ok: true, result: resumes.get(message.id) };
    if (message.type === 'resume:delete') { resumes.delete(message.id); return { ok: true }; }
  } } };
  const ApplyKitResumeStore = { async list() { return [...resumes.values()].map(({ data, ...meta }) => meta); }, async save(resume) { resumes.set(resume.id, resume); }, async get(id) { return resumes.get(id); }, async remove(id) { resumes.delete(id); } };
  const context = vm.createContext({ document, chrome, ApplyKitResumeStore, window: { addEventListener() {} }, confirm: () => confirm, crypto: { randomUUID }, File, FileReader: Reader, Blob, Response, DecompressionStream, TextDecoder, Uint8Array, DataView, URL, atob, setTimeout, clearTimeout, console });
  for (const file of ['client.js', 'profile-model.js', 'history-editor.js', 'answers-editor.js', 'language-model.js', 'languages-editor.js', 'resume-text.js', 'pdf-layout.js', 'resume-parser.js', 'metadata-editor.js', 'options.js']) vm.runInContext(fs.readFileSync('extension/' + file, 'utf8'), context);
  await new Promise(resolve => setImmediate(resolve));
  return { context, elements, resumes, state: () => state, setConfirm: answer => { confirm = answer; }, save: () => elements.get('profile-form').onsubmit({ preventDefault() {} }) };
}
test('existing profiles remain editable and save work/education arrays without a migration', async () => {
  const app = await setup({ profiles: [{ id: 'old', name: 'Original', firstName: 'Avery', lastName: 'Chen', email: 'a@example.com' }] });
  assert.equal(app.elements.get('name').value, 'Original');
  await app.save(); assert.equal(app.state().profiles.length, 1); assert.equal(app.state().profiles[0].id, 'old');
  assert.deepEqual(app.state().profiles[0].workHistory, []); assert.deepEqual(app.state().profiles[0].education, []);
});
test('upload -> extraction -> editable unsaved draft -> persisted profile/resume pairing', async () => {
  const app = await setup();
  const file = new File([fixtures.docx()], 'Engineering.docx'); app.elements.get('import-upload').files = [file];
  await app.elements.get('import-upload').onchange();
  assert.equal(app.elements.get('firstName').value, 'Avery'); assert.equal(app.elements.get('import-review').hidden, false);
  assert.equal(app.resumes.size, 1); assert.equal(app.state().profiles, undefined, 'import alone never saves a profile');
  assert.equal(app.elements.get('work-history').children.length, 2); assert.equal(app.elements.get('education-history').children.length, 1);
  const employer = app.elements.get('work-history').children[0].querySelector('[data-key="company"]'); employer.value = 'Corrected Company';
  await app.save();
  const profile = app.state().profiles[0];
  assert.equal(profile.workHistory[0].company, 'Corrected Company'); assert.equal(profile.workHistory[0].startDate, '2023-01'); assert.equal(profile.workHistory[0].current, true);
  assert.equal(profile.education[0].school, 'University of Toronto'); assert.equal(profile.education[0].endDate, '2020-05');
  assert.equal(profile.resumeId, [...app.resumes.keys()][0]);
  assert.equal(app.elements.get('import-upload').disabled, false, 'import controls are restored');
  const reopened = await setup(app.state()); assert.equal(reopened.elements.get('work-history').children[0].querySelector('[data-key="company"]').value, 'Corrected Company');
});
test('history add, reorder, remove and current-study controls persist their meaning', async () => {
  const app = await setup({ profiles: [{ id: 'p', name: 'Profile', firstName: 'Avery', lastName: 'Chen', email: 'a@example.com' }] });
  app.elements.get('add-work').onclick();
  let list = app.elements.get('work-history'); list.children[0].querySelector('[data-key="company"]').value = 'First';
  app.elements.get('add-work').onclick(); list.children[1].querySelector('[data-key="company"]').value = 'Second';
  const control = (card, label) => card.querySelectorAll('button').find(button => button.title === label);
  control(list.children[1], 'Move up').onclick(); // Move second entry up.
  assert.equal(list.children[0].querySelector('[data-key="company"]').value, 'Second');
  control(list.children[1], 'Remove').onclick(); // Remove old first entry.
  app.elements.get('add-education').onclick(); const school = app.elements.get('education-history').children[0];
  school.querySelector('[data-key="school"]').value = 'Example University';
  const end = school.querySelector('[data-key="endDate"]'); end.value = '2028';
  const current = school.querySelector('[data-key="current"]'); current.checked = true; current.onchange();
  assert.equal(end.disabled, true); assert.equal(end.value, ''); await app.save();
  assert.equal(app.state().profiles[0].workHistory.length, 1); assert.equal(app.state().profiles[0].workHistory[0].company, 'Second');
  assert.equal(app.state().profiles[0].education[0].current, true);
});
test('failed extraction keeps the original profile and stored resume intact', async () => {
  const app = await setup({ profiles: [{ id: 'p', name: 'Existing', firstName: 'Avery', lastName: 'Chen', email: 'a@example.com' }] });
  app.elements.get('import-upload').files = [new File(['not PDF'], 'broken.pdf')]; await app.elements.get('import-upload').onchange();
  assert.equal(app.resumes.size, 1); assert.equal(app.elements.get('name').value, 'Existing'); assert.equal(app.state().profiles[0].name, 'Existing');
  assert.match(app.elements.get('status').textContent, /Resume saved.*not a valid PDF/);
});
test('canceling an import preserves unsaved edits and stores no file', async () => {
  const app = await setup(); app.elements.get('profile-form').oninput(); app.elements.get('firstName').value = 'Unsaved'; app.setConfirm(false);
  app.elements.get('import-upload').files = [new File([fixtures.docx()], 'resume.docx')]; await app.elements.get('import-upload').onchange();
  assert.equal(app.elements.get('firstName').value, 'Unsaved'); assert.equal(app.resumes.size, 0);
});

test('resume import works when worker messaging returns no response', async () => {
  const app = await setup();
  vm.runInContext('chrome.runtime.sendMessage = async () => undefined', app.context);
  app.elements.get('import-upload').files = [new File([fixtures.docx()], 'Offline.docx')];
  await app.elements.get('import-upload').onchange();
  assert.equal(app.elements.get('firstName').value, 'Avery'); assert.equal(app.resumes.size, 1);
  await app.save(); assert.equal(app.state().profiles[0].workHistory.length, 2);
});
test('saving a profile keeps the saved answers and Yes/No facts that Answers now edits', async () => {
  const stored = { id: 'p', name: 'Profile', firstName: 'Avery', lastName: 'Chen', email: 'a@example.com', customAnswers: [{ question: 'Do you need sponsorship?', answer: 'No' }], previouslyEmployed: 'Yes', workAuthorized: 'Yes' };
  const app = await setup({ profiles: [stored] });
  // A stale value in the old hidden control must not overwrite what Answers stored.
  app.elements.get('previouslyEmployed').value = 'No';
  app.elements.get('firstName').value = 'Ava'; await app.save();
  const saved = app.state().profiles[0];
  assert.equal(saved.firstName, 'Ava');
  assert.deepEqual(saved.customAnswers, [{ question: 'Do you need sponsorship?', answer: 'No' }]);
  assert.equal(saved.previouslyEmployed, 'Yes'); assert.equal(saved.workAuthorized, 'Yes');
});
test('experience is saved newest first', async () => {
  const app = await setup({ profiles: [{ id: 'p', name: 'Profile', firstName: 'Avery', lastName: 'Chen', email: 'a@example.com',
    workHistory: [{ company: 'Old Co', title: 'Dev', startDate: '2015-01', endDate: '2018-02' }, { company: 'Now Co', title: 'Lead', startDate: '2021-03', current: true }, { company: 'Mid Co', title: 'Eng', startDate: '2018-03', endDate: '2021-02' }] }] });
  await app.save();
  assert.deepEqual(app.state().profiles[0].workHistory.map(e => e.company), ['Now Co', 'Mid Co', 'Old Co']);
});

