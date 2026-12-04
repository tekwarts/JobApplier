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
