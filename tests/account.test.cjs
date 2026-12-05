// The optional account: PKCE sign-in URL, hosted-AI routing, the JobFiller AI provider and the first-sync merge.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

function memoryStore(initial = {}) {
  const data = { ...initial };
  return { data, local: {
    async get(keys) { const list = typeof keys === 'string' ? [keys] : keys; return Object.fromEntries(list.filter(k => k in data).map(k => [k, data[k]])); },
    async set(obj) { Object.assign(data, obj); },
    async remove(keys) { for (const k of [].concat(keys)) delete data[k]; },
  } };
}
globalThis.ApplyKitConfig = { supabaseUrl: 'https://ref.supabase.co', supabaseAnonKey: 'anon', siteUrl: 'https://jobfiller.app', };
require('../extension/plans.js');
const store = memoryStore();
globalThis.chrome = { storage: { local: store.local } };
const Account = require('../extension/account.js');
const Sync = require('../extension/sync.js');
const AI = require('../extension/ai-extract.js');

test('PKCE challenge is the base64url SHA-256 of the verifier', async () => {
  const { verifier, challenge } = await Account._.pkce();
  assert.match(verifier, /^[A-Za-z0-9_-]{43,128}$/);
  assert.equal(challenge, createHash('sha256').update(verifier).digest('base64url'));
});

test('authorize URL asks Supabase for Google with the extension redirect and S256', () => {
  const url = new URL(Account._.authorizeUrl('https://abc.chromiumapp.org/auth', 'xyz'));
  assert.equal(url.origin + url.pathname, 'https://ref.supabase.co/auth/v1/authorize');
  assert.equal(url.searchParams.get('provider'), 'google');
  assert.equal(url.searchParams.get('redirect_to'), 'https://abc.chromiumapp.org/auth');
  assert.equal(url.searchParams.get('code_challenge'), 'xyz');
  assert.equal(url.searchParams.get('code_challenge_method'), 's256');
});

test('hosted AI is used only when signed in and without an own key', async () => {
  delete store.data.authSession;
  assert.equal(await Account.hostedSettings({}), null, 'signed out');
  store.data.authSession = { access: 'tok', refresh: 'r', expires: Date.now() + 3600e3, user: { id: 'u1' } };
  assert.deepEqual((await Account.hostedSettings({})).keys, { applykit: 'tok' });
  assert.equal(await Account.hostedSettings({ provider: 'openai', keys: { openai: 'sk-1' } }), null, 'own key wins');
  assert.equal(await Account.hostedSettings({ hosted: false }), null, 'switched off');
  assert.equal(await Account.hostedSettings({ answerQuestions: false }), null, 'AI answers off');
  assert.ok(await Account.hostedSettings({ provider: 'openai', keys: { openai: '' } }), 'empty key does not count');
});

test('JobFiller AI provider posts the prompt to the server and maps the plan limit', async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return { ok: true, status: 200, json: async () => ({ content: '{"answers":[{"id":"q1","answer":"Yes"}]}', usage: { prompt_tokens: 900, completion_tokens: 20, prompt_tokens_details: { cached_tokens: 512 } } }) }; };
  const settings = { provider: 'applykit', keys: { applykit: 'tok' }, models: {} };
  const result = await AI.answer(settings, { profile: { firstName: 'Jordan' }, questions: [{ id: 'q1', question: 'Do you have a driver licence?', kind: 'choice', options: ['Yes', 'No'] }] });
  assert.deepEqual(result.answers, [{ id: 'q1', answer: 'Yes' }]);
  assert.equal(result.provider, 'applykit');
  assert.deepEqual(result.usage, { input: 900, output: 20, cached: 512, reasoning: 0 });
  assert.equal(calls[0].url, 'https://ref.supabase.co/functions/v1/ai');
  assert.equal(calls[0].init.headers.authorization, 'Bearer tok');
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.task, 'answers'); assert.equal(body.name, 'application_answers'); assert.ok(body.schema && body.system && body.user.includes('driver licence'));

  assert.equal(body.app, undefined, 'no application key unless the background gives one');
  await AI.answer({ ...settings, app: 'a'.repeat(32) }, { profile: {}, questions: [{ id: 'q1', question: 'Why us?', kind: 'essay' }] });
  assert.equal(JSON.parse(calls[1].init.body).app, 'a'.repeat(32), 'answers are counted under the application key');

  globalThis.fetch = async () => ({ ok: false, status: 402, json: async () => ({ error: 'plan' }) });
  await assert.rejects(AI.answer(settings, { profile: {}, questions: [{ id: 'q1', question: 'Why us?', kind: 'essay' }] }), /part of Pro and the Sprint Pass/);
  globalThis.fetch = async () => ({ ok: false, status: 402, json: async () => ({ error: 'limit' }) });
  await assert.rejects(AI.answer(settings, { profile: {}, questions: [{ id: 'q1', question: 'Why us?', kind: 'essay' }] }), /used the JobFiller AI applications on your plan.*Upgrade/);
});

test('first sync unites lists by id (this device wins) and keeps local settings', () => {
  const m = Sync._.firstMerge;
  assert.deepEqual(m('profiles', [{ id: 'a', v: 'local' }], [{ id: 'a', v: 'remote' }, { id: 'b' }]), [{ id: 'a', v: 'local' }, { id: 'b' }]);
  assert.deepEqual(m('profiles', [], [{ id: 'b' }]), [{ id: 'b' }]);
  assert.deepEqual(m('profiles', undefined, [{ id: 'b' }]), [{ id: 'b' }]);
  assert.deepEqual(m('applicationPreferences', { a: 1 }, { a: 2 }), { a: 1 });
  assert.deepEqual(m('applicationPreferences', {}, { a: 2 }), { a: 2 });
  assert.equal(m('selectedProfile', '', 'p2'), 'p2');
});

test('passwords, API keys and tokens are never synced', () => {
  for (const key of ['workdayAccount', 'aiSettings', 'aiLog', 'authSession', 'account', 'syncMeta']) assert.ok(!Sync.KEYS.includes(key), key);
});
