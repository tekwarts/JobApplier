const { test } = require('node:test');
const assert = require('node:assert/strict');
const AI = require('../extension/ai-extract.js');

test('NVIDIA answers questions from the profile: OpenAI format, thinking off, demographics never sent, bad choices dropped', async () => {
  let sent;
  globalThis.fetch = async (url, init) => { sent = { url, headers: init.headers, body: JSON.parse(init.body) };
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ answers: [
      { id: 'a', answer: '6' }, { id: 'b', answer: 'yes' }, { id: 'c', answer: 'Maybe' }, { id: 'd', answer: '' }, { id: 'zz', answer: 'x' }] }) } }] }) }; };
  const profile = { id: 'p1', firstName: 'Alex', demographics: { GENDER: 'Man' }, technicalSkills: ['Kafka'], applicationPreferences: { answers: [{ question: 'Notice period?', answer: 'Two weeks' }] } };
  const r = await AI.answer({ provider: 'nvidia', keys: { nvidia: 'nvapi-test' } }, { profile, job: { jobTitle: 'Engineer', company: 'Acme' }, questions: [
    { id: 'a', question: 'Years of experience?', kind: 'text' }, { id: 'b', question: 'Kafka?', kind: 'choice', options: ['Yes', 'No'] },
    { id: 'c', question: 'Relocate?', kind: 'choice', options: ['Yes', 'No'] }, { id: 'd', question: 'Pet name?', kind: 'text' }] });
  assert.equal(sent.url, 'https://integrate.api.nvidia.com/v1/chat/completions');
  assert.equal(sent.headers.authorization, 'Bearer nvapi-test');
  assert.equal(sent.body.model, 'nvidia/nemotron-3.5-super-vl-120b-a12b');
  assert.deepEqual(sent.body.chat_template_kwargs, { enable_thinking: false });
  const prompt = sent.body.messages[1].content;
  assert.ok(!/demographics|"Man"/.test(prompt) && /Two weeks/.test(prompt) && /Kafka/.test(prompt));
  assert.deepEqual(r.answers, [{ id: 'a', answer: '6' }, { id: 'b', answer: 'Yes' }]);
  assert.equal(r.provider, 'nvidia');
});

const profileReply = JSON.stringify({ firstName: 'Jordan', lastName: 'Rivers', workHistory: [], education: [], projects: [], technicalSkills: [], certifications: [], spokenLanguages: [] });
test('CV text goes to chatgpt-6-luna with low reasoning effort and a strict JSON Schema', async () => {
  const sent = [];
  globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: profileReply } }] }) }; };
  const r = await AI.extract({ provider: 'openai', keys: { openai: 'sk-test' } }, 'Jordan Rivers\nSoftware Engineer');
  assert.equal(r.model, 'chatgpt-6-luna'); assert.equal(r.profile.firstName, 'Jordan');
  const body = sent[0].body;
  assert.equal(sent[0].url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(body.model, 'chatgpt-6-luna'); assert.equal(body.reasoning_effort, 'low');
  assert.equal(body.response_format.type, 'json_schema'); assert.equal(body.response_format.json_schema.strict, true);
  assert.ok(body.response_format.json_schema.schema.properties.workHistory);
  assert.ok(/Jordan Rivers/.test(body.messages[1].content) && !('temperature' in body));
});
test('a model that rejects reasoning_effort is retried without it; gpt-4.x never gets it', async () => {
  const sent = [];
  globalThis.fetch = async (url, init) => { const body = JSON.parse(init.body); sent.push(body);
    if (body.reasoning_effort) return { ok: false, status: 400, statusText: 'Bad Request', json: async () => ({ error: { message: "Unsupported parameter: 'reasoning_effort' is not supported with this model." } }) };
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: profileReply } }] }) }; };
  await AI.extract({ provider: 'openai', keys: { openai: 'sk' }, models: { openai: 'some-new-model' } }, 'x');
  assert.equal(sent.length, 2); assert.equal(sent[1].reasoning_effort, undefined);
  sent.length = 0; await AI.extract({ provider: 'openai', keys: { openai: 'sk' }, models: { openai: 'gpt-4.1-mini' } }, 'x');
  assert.equal(sent.length, 1); assert.equal(sent[0].reasoning_effort, undefined);
});
test('CVs and questions can use different providers', async () => {
  const urls = [];
  globalThis.fetch = async url => { urls.push(url); return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: url.includes('openai') ? profileReply : '{"answers":[]}' } }] }) }; };
  const settings = { provider: 'nvidia', cvProvider: 'openai', keys: { nvidia: 'nv', openai: 'sk' } };
  await AI.extract(settings, 'cv text'); await AI.answer(settings, { profile: {}, questions: [{ id: 'a', question: 'q', kind: 'text' }] });
  assert.ok(urls[0].includes('api.openai.com') && urls[1].includes('integrate.api.nvidia.com'));
  urls.length = 0; await AI.extract({ ...settings, keys: { nvidia: 'nv' } }, 'cv text');
  assert.ok(urls[0].includes('nvidia'), 'no ChatGPT key: CVs fall back to the answering provider');
});
