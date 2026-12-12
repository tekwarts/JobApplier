const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function fixture(config = {}) {
  const listeners = []; const calls = [], records = new Map(), sessions = {}, events = {};
  const profile = { id: 'engineer', firstName: 'Avery', resumeId: 'resume1' };
  const chrome = {
    runtime: { id: 'extension', getURL: path => `chrome-extension://extension/${path}`, onMessage: { addListener(fn) { listeners.push(fn); } } },
    storage: { session: { async get(key) { return { [key]: sessions[key] }; }, async set(update) { Object.assign(sessions, update); }, async remove(key) { delete sessions[key]; } }, local: { setAccessLevel: async config => calls.push(['access', config]), get: async () => ({ profiles: [profile] }) } },
    permissions: { contains: async () => config.allowFrames === true },
    tabs: { onUpdated: { addListener(fn) { events.updated = fn; } }, onRemoved: { addListener(fn) { events.removed = fn; } }, get: async id => ({ id, url: 'https://example.com/apply' }), sendMessage: async (...args) => { calls.push(['message', ...args]); return { filled: ['First name'] }; } },
    scripting: { executeScript: async (...args) => { calls.push(['inject', ...args]); return []; } },
    commands: { onCommand: { addListener(fn) { events.command = fn; } } }
  };
  if (config.frames) chrome.webNavigation = { getAllFrames: async () => config.frames, onCommitted: { addListener(fn) { events.committed = fn; } } };
  const db = { close() {}, transaction() {
    const tx = { objectStore() { return Object.fromEntries(['put', 'get', 'getAll', 'delete'].map(method => [method, value => {
      const request = {};
      queueMicrotask(() => {
        if (method === 'put') { records.set(value.id, value); request.result = value.id; }
        if (method === 'get') request.result = records.get(value);
        if (method === 'getAll') request.result = [...records.values()];
        if (method === 'delete') records.delete(value);
        tx.oncomplete();
      }); return request;
    }])); } }; return tx;
  } };
  const indexedDB = { open() { const request = { result: db }; queueMicrotask(() => request.onsuccess()); return request; } };
  const context = vm.createContext({ chrome, indexedDB, console, URL });
  context.importScripts = (...files) => files.forEach(file => vm.runInContext(fs.readFileSync('extension/' + file, 'utf8'), context));
  vm.runInContext(fs.readFileSync('extension/background.js', 'utf8'), context);
  // These tests run as a signed-in user; the sign-in gate itself is tested in automatic-background.test.cjs.
  if (!config.signedOut) context.signedIn = async () => true;
  const trusted = { id: 'extension', url: 'chrome-extension://extension/options.html' };
  const request = (message, sender = trusted) => new Promise(resolve => { let pending = false; for (const listener of listeners) if (listener(message, sender, resolve) === true) pending = true; if (!pending) resolve(undefined); });
  return { request, calls, chrome, sessions, events };
}
test('persists resumes, lists metadata without file bytes, downloads and removes', async () => {
  const { request } = fixture(); const resume = { id: 'resume1', name: 'engineering.pdf', size: 10, data: btoa('test bytes'), type: 'application/pdf' };
  assert.equal((await request({ type: 'resume:save', resume })).ok, true);
  const listed = await request({ type: 'resume:list' }); assert.equal(listed.result[0].name, resume.name); assert.equal(listed.result[0].data, undefined);
  assert.equal((await request({ type: 'resume:download', id: resume.id })).result.data, resume.data);
  await request({ type: 'resume:delete', id: resume.id }); assert.equal((await request({ type: 'resume:list' })).result.length, 0);
});
test('passes the explicitly chosen profile and resume to main frame only', async () => {
  const { request, calls } = fixture();
  await request({ type: 'resume:save', resume: { id: 'alternate', name: 'alternate.pdf', data: 'YWJj', size: 3 } });
  const result = await request({ type: 'application:fill', profileId: 'engineer', resumeId: 'alternate', tabId: 42 });
  assert.equal(result.ok, true);
  const message = calls.find(c => c[0] === 'message');
  assert.equal(message[1], 42); assert.equal(message[2].profile.id, 'engineer'); assert.equal(message[2].resume.id, 'alternate'); assert.equal(message[3].frameId, 0);
  assert.equal(message[2].overwrite, false);
});
test('rejects missing profiles, deleted resumes, unsupported pages and invalid files', async () => {
  const { request, chrome } = fixture();
  assert.equal((await request({ type: 'application:fill', profileId: 'missing' })).ok, false);
  assert.equal((await request({ type: 'application:fill', profileId: 'engineer', resumeId: 'deleted' })).ok, false);
  chrome.tabs.get = async () => ({ url: 'chrome://settings' });
  assert.equal((await request({ type: 'application:fill', profileId: 'engineer' })).ok, false);
  assert.equal((await request({ type: 'resume:save', resume: { name: 'script.exe', data: 'abc' } })).ok, false);
});
test('does not disclose files to content scripts or outside senders', async () => {
  const { request, calls } = fixture();
  assert.equal(await request({ type: 'resume:list' }, { id: 'extension', tab: { id: 1 }, url: 'https://example.com' }), undefined);
  assert.equal(await request({ type: 'resume:list' }, { id: 'other', url: 'chrome-extension://extension/options.html' }), undefined);
  assert.equal(calls[0][1].accessLevel, 'TRUSTED_CONTEXTS');
});

test('accepts trusted management pages with sender.tab (the request-failed regression)', async () => {
  const { request } = fixture();
  const response = await request({ type: 'resume:list' }, { id: 'extension', url: 'chrome-extension://extension/options.html', tab: { id: 99 } });
  assert.equal(response.ok, true); assert.equal(response.result.length, 0);
});
test('rejects extension-looking URLs outside the UI allowlist', async () => {
  const { request } = fixture();
  assert.equal(await request({ type: 'resume:list' }, { id: 'extension', url: 'chrome-extension://extension/options.html.evil', tab: { id: 99 } }), undefined);
});

test('fills same-origin frames and authorized ATS frames without sending data to advertising frames', async () => {
  const frames = [{ frameId: 0, parentFrameId: -1, url: 'https://example.com/apply' }, { frameId: 1, parentFrameId: 0, url: 'https://example.com/form' }, { frameId: 2, parentFrameId: 0, url: 'https://job-boards.greenhouse.io/embed/job_app' }, { frameId: 3, parentFrameId: 0, url: 'https://ads.example.net/tracker' }];
  const app=fixture({frames,allowFrames:true});const response=await app.request({type:'application:fill',profileId:'engineer',tabId:42});
  assert.equal(response.ok,true);assert.equal(response.result.frames,3);
  assert.deepEqual(app.calls.filter(c=>c[0]==='message').map(c=>c[3].frameId),[0,1,2]);
});
test('reports missing iframe permission instead of silently ignoring Greenhouse', async()=>{
  const app=fixture({frames:[{frameId:0,url:'https://example.com/apply'}, {frameId:2,parentFrameId:0,url:'https://boards.greenhouse.io/embed/job_app'}]});
  const result=await app.request({type:'application:fill',profileId:'engineer',tabId:42});
  assert.equal(result.result.frames,1);assert.match(result.result.uploadNotes.join(' '),/Enable embedded ATS forms/);
});
test('auto-fill sessions hold only selected IDs, resume same-origin navigation, and stop on origin changes', async()=>{
  const app=fixture();await app.request({type:'application:fill',profileId:'engineer',tabId:42,auto:true});
  assert.equal(app.sessions['applykit:42'].profileId,'engineer');assert.equal(app.sessions['applykit:42'].resume,undefined);
  const before=app.calls.filter(c=>c[0]==='message').length;
  app.events.updated(42,{status:'complete'},{url:'https://example.com/apply/step2'});
  await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));
  assert.equal(app.calls.filter(c=>c[0]==='message').length,before+1);
  app.events.updated(42,{status:'complete'},{url:'https://other.example.org/apply'});
  await new Promise(resolve=>setImmediate(resolve)); assert.equal(app.sessions['applykit:42'],undefined);
});
test('Stop removes the session and sends stop messages to content scripts',async()=>{
  const app=fixture();await app.request({type:'application:fill',profileId:'engineer',tabId:42,auto:true});
  const response=await app.request({type:'application:stop',tabId:42});assert.equal(response.ok,true);assert.equal(app.sessions['applykit:42'],undefined);
  assert.equal(app.calls.filter(c=>c[0]==='message').at(-1)[2].type,'applykit:stop');
});

// ── Principal test pass (2026-12-02) ──
test('the side panel is a trusted extension page (Fill this page fallback, Enable on this site)', async () => {
  const { request } = fixture();
  const panel = { id: 'extension', url: 'chrome-extension://extension/sidepanel.html' };
  const fill = await request({ type: 'application:fill', profileId: 'engineer', tabId: 42 }, panel);
  assert.equal(fill?.ok, true, 'side panel fill request must be answered');
  const listed = await request({ type: 'resume:list' }, panel);
  assert.equal(listed?.ok, true);
});
test('the saved job-site password only reaches Workday and SuccessFactors pages', async () => {
  const { request, chrome } = fixture();
  chrome.permissions.contains = async () => true;
  chrome.storage.local.get = async keys => {
    const all = { profiles: [{ id: 'engineer', firstName: 'Avery', email: 'a@example.com' }], selectedProfile: 'engineer', applicationPreferences: { automatic: { enabled: true, disabledSites: [] } }, workdayAccount: { email: 'a@example.com', password: 'Secret#1', enabled: true } };
    return Object.fromEntries([keys].flat().filter(k => k in all).map(k => [k, all[k]]));
  };
  const from = url => ({ id: 'extension', url, tab: { id: 7, url } });
  const ask = async url => (await request({ type: 'application:site-credentials' }, from(url)));
  for (const url of ['https://citi.wd5.myworkdayjobs.com/en-US/2/job/x/apply', 'https://career55.sapsf.eu/career?company=x', 'https://acme.successfactors.com/career'])
    assert.equal((await ask(url))?.result?.password, 'Secret#1', url);
  for (const url of ['https://evil.example.com/apply', 'https://myworkdayjobs.com.evil.example/apply', 'https://evil.example/?next=citi.wd5.myworkdayjobs.com', 'https://sapsf.eu.attacker.io/career', 'http://jobs.lever.co/acme/apply'])
    assert.notEqual((await ask(url))?.result?.password, 'Secret#1', url);
  // Another extension never receives it.
  assert.notEqual((await request({ type: 'application:site-credentials' }, { id: 'other', url: 'https://citi.wd5.myworkdayjobs.com/x', tab: { id: 8 } }))?.result?.password, 'Secret#1');
});

test('the submission moment counts this week (Monday start) against the weekly goal', async () => {
  const { request, chrome } = fixture();
  chrome.permissions.contains = async () => true;
  const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const monday = (() => { const d = new Date(); return (d.getDay() + 6) % 7; })();
  const applications = [{ appliedAt: day(0), status: 'Submitted' }, { appliedAt: day(monday), status: 'Interview' }, { appliedAt: day(monday + 1), status: 'Submitted' }, { appliedAt: day(0), status: 'In progress' }];
  chrome.storage.local.get = async keys => { const all = { profiles: [{ id: 'engineer', firstName: 'Avery' }], selectedProfile: 'engineer', applications, weeklyGoal: 12 }; return Object.fromEntries([keys].flat().filter(k => k in all).map(k => [k, all[k]])); };
  const url = 'https://jobs.example.com/apply';
  const week = await request({ type: 'application:week' }, { id: 'extension', url, tab: { id: 3, url } });
  assert.deepEqual({ ...week.result }, { count: 2, goal: 12 });
});
test('⌥⇧F asks the active application tab to fill', async () => {
  const { calls, chrome, events } = fixture();
  chrome.tabs.query = async () => [{ id: 9, url: 'https://boards.greenhouse.io/x/jobs/1' }];
  await events.command('fill-page');
  assert.ok(calls.some(c => c[0] === 'message' && c[1] === 9 && c[2].type === 'applykit:auto-fill'));
  calls.length = 0; chrome.tabs.query = async () => [{ id: 10, url: 'chrome://settings' }];
  await events.command('fill-page');
  assert.equal(calls.filter(c => c[0] === 'message').length, 0);
});

test('Workday: after Create Account sends the candidate to Sign In, JobFiller signs in once more', async () => {
  const store = new Map();
  globalThis.sessionStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  globalThis.location = { hostname: 'td.wd3.myworkdayjobs.com' };
  // A sign-in form whose submit always succeeds (the form then disappears).
  let present = true;
  const input = id => ({ id, value: '', disabled: false, getClientRects: () => [1], closest: () => null, focus() {}, blur() {}, dispatchEvent() {} });
  const email = input('email'), password = input('password');
  const button = { disabled: false, getClientRects: () => [1], closest: () => null, parentElement: { querySelectorAll: () => [] }, dispatchEvent() {}, click() { present = false; }, textContent: 'Sign In' };
  const scope = { querySelectorAll: sel => !present ? [] : /verifyPassword|createAccountCheckbox/.test(sel) ? [] : /email|username/.test(sel) ? [email] : /signInSubmitButton/.test(sel) ? [button] : [] };
  password.closest = sel => /role="dialog"/.test(sel) ? scope : null;
  globalThis.document = { querySelectorAll: sel => !present ? [] : /password/.test(sel) ? [password] : [], body: { innerText: '' } };
  globalThis.HTMLInputElement = class {}; globalThis.Event = class { constructor(t) { this.type = t; } }; globalThis.FocusEvent = globalThis.Event; globalThis.MouseEvent = globalThis.Event;
  delete require.cache[require.resolve('../extension/workday-auth.js')];
  const auth = require('../extension/workday-auth.js');
  store.set('applykit:workday-auth', JSON.stringify({ signin: true, create: true }));
  const message = await auth.run(async () => ({ email: 'a@example.com', password: 'pw', autoCreate: true }));
  assert.equal(message, ''); assert.equal(email.value, 'a@example.com'); assert.equal(present, false);
});

test('Workday: after a sign-in that worked (Workday moved on), a later sign-in page in the same tab signs in again', async () => {
  const store = new Map();
  globalThis.sessionStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  globalThis.location = { hostname: 'citi.wd5.myworkdayjobs.com' };
  let present = false, presses = 0;
  const input = id => ({ id, value: '', disabled: false, getClientRects: () => [1], closest: () => null, focus() {}, blur() {}, dispatchEvent() {} });
  const email = input('email'), password = input('password');
  const button = { disabled: false, getClientRects: () => [1], closest: () => null, parentElement: { querySelectorAll: () => [] }, dispatchEvent() {}, click() { presses++; present = false; }, textContent: 'Sign In' };
  const scope = { querySelectorAll: sel => !present ? [] : /verifyPassword|createAccountCheckbox/.test(sel) ? [] : /email|username/.test(sel) ? [email] : /signInSubmitButton/.test(sel) ? [button] : [] };
  password.closest = sel => /role="dialog"/.test(sel) ? scope : null;
  globalThis.document = { querySelectorAll: sel => !present ? [] : /password/.test(sel) ? [password] : [], body: { innerText: '' } };
  globalThis.HTMLInputElement = class {}; globalThis.Event = class { constructor(t) { this.type = t; } }; globalThis.FocusEvent = globalThis.Event; globalThis.MouseEvent = globalThis.Event;
  delete require.cache[require.resolve('../extension/workday-auth.js')];
  const auth = require('../extension/workday-auth.js');
  // The page that signed in was replaced by Workday's next page before the attempt could be confirmed.
  store.set('applykit:workday-auth', JSON.stringify({ signin: true }));
  auth.settle(); // on the signed-in page (no sign-in form)
  assert.equal(store.get('applykit:workday-auth'), '{}', 'the attempt that worked is forgotten');
  present = true; email.value = '';
  const message = await auth.run(async () => ({ email: 'a@example.com', password: 'pw', autoCreate: true }));
  assert.equal(message, ''); assert.equal(presses, 1); assert.equal(email.value, 'a@example.com');
  // A failed attempt is not forgotten.
  store.set('applykit:workday-auth', JSON.stringify({ signin: true, stopped: 'Workday sign-in failed' })); present = false;
  auth.settle(); assert.match(store.get('applykit:workday-auth'), /stopped/);
});

test('Workday: a site that hides existing accounts and wants verification never loops sign in → create', async () => {
  const session = new Map(), local = new Map();
  globalThis.sessionStorage = { getItem: k => session.get(k) ?? null, setItem: (k, v) => session.set(k, String(v)), removeItem: k => session.delete(k) };
  globalThis.localStorage = { getItem: k => local.get(k) ?? null, setItem: (k, v) => local.set(k, String(v)), removeItem: k => local.delete(k) };
  globalThis.location = { hostname: 'td.wd3.myworkdayjobs.com' };
  // TD's behaviour: sign-in always says "wrong email or password"; Create Account always "succeeds" and shows Sign In.
  let mode = 'signin', error = false, creates = 0, signins = 0;
  const el = (extra = {}) => ({ value: '', checked: false, disabled: false, textContent: '', getClientRects: () => [1], closest: () => null, focus() {}, blur() {}, dispatchEvent() {}, getAttribute: () => null, parentElement: { querySelectorAll: () => [] }, ...extra });
  const email = el(), password = el(), verify = el(), terms = el({ click() { terms.checked = true; } }), errEl = el({ textContent: 'You may have entered the wrong email address or password or your account might be locked.' });
  const submit = el({ click() { if (mode === 'signin') { signins++; error = true; } else { creates++; mode = 'none'; setTimeout(() => { mode = 'signin'; }, 300); } } });
  const createLink = el({ click() { mode = 'create'; error = false; } }), signInLink = el({ click() { mode = 'signin'; error = false; } });
  const scope = { querySelectorAll: sel => mode === 'none' ? [] : /verifyPassword/.test(sel) ? (mode === 'create' ? [verify] : []) : /createAccountCheckbox/.test(sel) ? (mode === 'create' ? [terms] : []) : /"email"/.test(sel) ? [email] : /SubmitButton/.test(sel) ? [submit] : [] };
  password.closest = sel => /role="dialog"/.test(sel) ? scope : null;
  globalThis.document = { body: { innerText: '' }, querySelectorAll: sel => {
    if (mode === 'none') return [];
    if (/errorMessage/.test(sel)) return error ? [errEl] : [];
    if (/password/.test(sel) && !/verify/.test(sel.split(':not')[0])) return [password];
    if (/createAccountLink/.test(sel)) return mode === 'signin' ? [createLink] : [];
    if (/signInLink/.test(sel)) return mode === 'create' ? [signInLink] : [];
    return []; } };
  globalThis.HTMLInputElement = class {}; globalThis.Event = class { constructor(t) { this.type = t; } }; globalThis.FocusEvent = globalThis.Event; globalThis.MouseEvent = globalThis.Event;
  delete require.cache[require.resolve('../extension/workday-auth.js')];
  const auth = require('../extension/workday-auth.js');
  const login = async () => ({ email: 'a@example.com', password: 'pw', autoCreate: true });
  let message = '';
  for (let i = 0; i < 14; i++) { message = await auth.run(login); await new Promise(r => setTimeout(r, 350)); }
  assert.equal(creates, 1, 'one account creation');
  assert.ok(signins <= 4, `sign-in submissions are capped (${signins})`);
  assert.match(message, /verif/i);
  // A new tab on the same site: no second account creation.
  // A new tab opening on Create Account (Apply Manually): it goes to Sign In and tries once, never creates again.
  session.clear(); mode = 'create'; error = false; const before = signins;
  for (let i = 0; i < 4; i++) { message = await auth.run(login); await new Promise(r => setTimeout(r, 350)); }
  assert.equal(creates, 1); assert.equal(signins, before + 1, 'the new tab signs in once'); assert.match(message, /verif/i);
});
