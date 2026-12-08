// Labeled wordings shared with the backend's embedding eval (backend/eval/cases.json). The rules may leave a wording
// to the embeddings or the user (UNKNOWN or an essay intent), but must never call it a different closed question:
// that fills a confident wrong answer even when the JobFiller API is unreachable.
const test = require('node:test'), assert = require('node:assert/strict');
const Q = require('../extension/question-engine.js');
const cases = require('../backend/eval/cases.json');
const OPEN = new Set(['UNKNOWN', 'OPEN_ENDED', 'MOTIVATION', 'COMPANY_INTEREST']);

test('rules never mislabel a labeled wording', () => {
  const wrong = cases.map(([question, want]) => [question, want, Q.rulesIntent(question)])
    .filter(([, want, got]) => !OPEN.has(got) && got !== want);
  assert.deepEqual(wrong, []);
});

test('rules recognise most labeled wordings on their own', () => {
  const right = cases.filter(([question, want]) => want === null ? OPEN.has(Q.rulesIntent(question)) : Q.rulesIntent(question) === want).length;
  assert.ok(right / cases.length >= 0.7, `${right}/${cases.length}`);
});

test('an embeddings hint replaces the rules for that wording only', () => {
  const question = 'What brought you to our careers page?';
  assert.equal(Q.classify(question), 'UNKNOWN');
  Q.hint(question, 'APPLICATION_SOURCE');
  assert.equal(Q.classify(question), 'APPLICATION_SOURCE');
  assert.equal(Q.rulesIntent(question), 'UNKNOWN');
  Q.hint(question, null);
  assert.equal(Q.classify(question), 'UNKNOWN');
});

// background.js classifyQuestions with a stubbed chrome, fetch and clock.
function background(reply) {
  const fs = require('node:fs'), vm = require('node:vm');
  const store = {}, sent = [];
  const noop = new Proxy(function () {}, { get: (t, k) => k === 'then' ? undefined : noop, apply: () => noop });
  const chrome = new Proxy({}, { get: (t, k) => k === 'storage' ? { local: { get: async keys => Object.fromEntries([].concat(keys).map(k => [k, store[k]])), set: async v => Object.assign(store, v), setAccessLevel: async () => {} }, session: noop } : noop });
  const context = vm.createContext({ chrome, console, URL, AbortSignal, setTimeout, clearTimeout, indexedDB: noop,
    fetch: async (url, init) => { sent.push(JSON.parse(init.body).questions.map(q => q.question)); return { ok: true, json: async () => reply(JSON.parse(init.body).questions) }; } });
  context.importScripts = () => {};
  vm.runInContext(fs.readFileSync('extension/background.js', 'utf8'), context);
  context.ApplyKitConfig = { apiUrl: 'https://api.example', supabaseAnonKey: 'pub' };
  context.ApplyKitQuestions = Q;
  return { run: questions => vm.runInContext('classifyQuestions', context)(questions), store, sent };
}

test('classify results are cached, and dropped when the classifier version changes', async () => {
  let version = 'v1';
  const b = background(qs => ({ version, results: qs.map(q => ({ id: q.id, intent: /pay/.test(q.question) ? 'SALARY_EXPECTATION' : null })) }));
  const questions = [{ id: 'a', question: 'What pay are you after?', rules: 'UNKNOWN' }, { id: 'b', question: 'Tell us a story.', rules: 'UNKNOWN' }];
  assert.deepEqual((await b.run(questions)).results.map(r => r.intent), ['SALARY_EXPECTATION', null]);
  await b.run(questions);
  assert.equal(b.sent.length, 1);                       // both answers (including "no better intent") were cached
  version = 'v2';
  b.store.intentCache[Object.keys(b.store.intentCache)[0]][1] = 0;   // one entry expires
  await b.run(questions);
  assert.deepEqual(b.sent[1], ['What pay are you after?']);
  assert.equal(b.store.intentCacheVersion, 'v2');
  assert.equal(Object.keys(b.store.intentCache).length, 1);         // the old version's entries are gone
});

test('the API sets how long results are kept and how long to wait, from its next reply on', async () => {
  const b = background(qs => ({ version: 'v1', client: { ttlDays: 0, timeoutMs: 999999 }, results: qs.map(q => ({ id: q.id, intent: 'SALARY_EXPECTATION' })) }));
  const questions = [{ id: 'a', question: 'What pay are you after?', rules: 'UNKNOWN' }];
  await b.run(questions);
  assert.deepEqual(b.store.classifyClient, { ttlDays: 0, timeoutMs: 999999 });
  await b.run(questions);
  assert.equal(b.sent.length, 2, 'a lifetime of 0 days keeps nothing');
});
