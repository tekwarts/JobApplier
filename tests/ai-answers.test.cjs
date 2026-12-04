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

test('ChatGPT answers with the resume text and trimmed job: low effort, prose not duplicated, cache-friendly order', async () => {
  let sent;
  globalThis.fetch = async (url, init) => { sent = { url, body: JSON.parse(init.body) };
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '{"answers":[{"id":"a","answer":"I scaled Kafka pipelines at Acme."}]}' } }] }) }; };
  const profile = { firstName: 'Alex', summary: 'LONG SUMMARY PROSE', workHistory: [{ title: 'Engineer', company: 'Acme', startDate: '2020-01', current: true, description: '• BULLET PROSE' }] };
  const resumeText = 'Alex Doe\n\nPage 1 of 2\nEngineer, Acme   2020 – Present\n• Scaled Kafka pipelines to 2M events/s\nPage 2 of 2\n';
  const r = await AI.answer({ provider: 'openai', keys: { openai: 'sk' } }, { profile, resumeText, job: { jobTitle: 'Data Engineer', description: 'Build streaming systems.' },
    questions: [{ id: 'a', question: 'Why are you a fit?', kind: 'essay' }] });
  const { body } = sent, prompt = body.messages[1].content;
  assert.equal(body.model, 'chatgpt-6-luna'); assert.equal(body.reasoning_effort, 'low');
  assert.ok(/<resume>\nAlex Doe\nEngineer, Acme 2020 – Present\n• Scaled Kafka/.test(prompt), 'resume trimmed: whitespace and page markers gone');
  assert.ok(!/LONG SUMMARY PROSE|BULLET PROSE/.test(prompt) && /"company":"Acme"/.test(prompt), 'profile keeps facts, drops prose the resume repeats');
  assert.ok(prompt.indexOf('<profile>') < prompt.indexOf('<resume>') && prompt.indexOf('<resume>') < prompt.indexOf('<job>') && prompt.indexOf('<job>') < prompt.indexOf('<questions>'));
  assert.deepEqual(r.answers, [{ id: 'a', answer: 'I scaled Kafka pipelines at Acme.' }]);
});
test('without a resume the full profile is still sent', async () => {
  let prompt;
  globalThis.fetch = async (url, init) => { prompt = JSON.parse(init.body).messages[1].content; return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '{"answers":[]}' } }] }) }; };
  await AI.answer({ provider: 'openai', keys: { openai: 'sk' } }, { profile: { summary: 'LONG SUMMARY PROSE' }, questions: [{ id: 'a', question: 'q', kind: 'text' }] });
  assert.ok(/LONG SUMMARY PROSE/.test(prompt) && !/<resume>/.test(prompt));
});
test('job text for the AI drops legal boilerplate and repeats but keeps the pay range', () => {
  const { trimJobText } = require('../extension/page-context.js');
  const out = trimJobText('<h2>About the role</h2><p>Build streaming systems.</p><ul><li>5+ years of Python</li><li>5+ years of Python</li></ul>'
    + '<p>Acme is an equal opportunity employer and considers applicants without regard to race.</p><p>Pay transparency: the base salary range is $140,000 – $180,000.</p><p>Read our privacy policy.</p>');
  assert.ok(/Build streaming systems/.test(out) && /\$140,000/.test(out));
  assert.equal(out.match(/5\+ years of Python/g).length, 1);
  assert.ok(!/equal opportunity|privacy policy/i.test(out));
  assert.ok(trimJobText('x '.repeat(5000), 500).length <= 501);
});
test('an over-long posting keeps its requirements and pay over the company blurb and perks', () => {
  const { trimJobText } = require('../extension/page-context.js');
  const filler = n => Array.from({ length: n }, (_, i) => `We are a fast growing company with a great mission number ${i}.`).join('\n');
  const out = trimJobText(`Senior Engineer\nAbout us\n${filler(40)}\nBenefits\n${filler(20).replace(/company/g, 'perk')}\nRequirements\n• 5+ years of Python\n• Kafka in production\nCompensation\nBase salary $150,000 - $190,000`, 1200);
  assert.ok(/5\+ years of Python/.test(out) && /Kafka in production/.test(out) && /\$150,000/.test(out));
  assert.ok(out.length <= 1200 && out.indexOf('Requirements') < out.indexOf('Compensation'));
});
test('choice answers match long options when the model shortens or numbers them', async () => {
  const opts = ['I have built and operated systems serving millions of users or high-throughput workloads', 'I have worked on production systems with moderate scale and reliability needs', 'No'];
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ answers: [
    { id: 'a', answer: 'I have worked on production systems with moderate scale' }, { id: 'b', answer: '1' }, { id: 'c', answer: 'Maybe' }] }) } }] }) });
  const r = await AI.answer({ provider: 'openai', keys: { openai: 'sk' } }, { profile: {}, questions: ['a', 'b', 'c'].map(id => ({ id, question: 'q', kind: 'choice', options: opts })) });
  assert.deepEqual(r.answers, [{ id: 'a', answer: opts[1] }, { id: 'b', answer: opts[0] }]);
});
test('consent questions never reach the model, even when only their options say consent', async () => {
  let sent = null;
  globalThis.fetch = async (url, init) => { sent = JSON.parse(init.body); return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '{"answers":[]}' } }] }) }; };
  const r = await AI.answer({ provider: 'openai', keys: { openai: 'sk' } }, { profile: {}, questions: [
    { id: 'a', question: 'Interview Recording and AI Notetaker — Notice', kind: 'choice', options: ['I consent to the recording and AI transcription', 'I do not consent'] }] });
  assert.equal(sent, null, 'no request at all'); assert.deepEqual(r.answers, []);
});
