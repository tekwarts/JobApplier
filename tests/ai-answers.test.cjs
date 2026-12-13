const { test } = require('node:test');
const assert = require('node:assert/strict');
const AI = require('../extension/ai-extract.js');

test('ChatGPT answers from the profile: demographics and saved answers never sent, bad choices dropped', async () => {
  let sent;
  globalThis.fetch = async (url, init) => { sent = { url, headers: init.headers, body: JSON.parse(init.body) };
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ answers: [
      { id: 'a', answer: '6' }, { id: 'b', answer: 'yes' }, { id: 'c', answer: 'Maybe' }, { id: 'd', answer: '' }, { id: 'zz', answer: 'x' }] }) } }] }) }; };
  const profile = { id: 'p1', firstName: 'Alex', demographics: { GENDER: 'Man' }, technicalSkills: ['Kafka'], applicationPreferences: { answers: [{ question: 'Notice period?', answer: 'Two weeks' }] } };
  const r = await AI.answer({ provider: 'openai', keys: { openai: 'sk-test' } }, { profile, job: { jobTitle: 'Engineer', company: 'Acme' }, questions: [
    { id: 'a', question: 'Years of experience?', kind: 'text' }, { id: 'b', question: 'Kafka?', kind: 'choice', options: ['Yes', 'No'] },
    { id: 'c', question: 'Relocate?', kind: 'choice', options: ['Yes', 'No'] }, { id: 'd', question: 'Pet name?', kind: 'text' }] });
  assert.equal(sent.url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(sent.headers.authorization, 'Bearer sk-test');
  assert.equal(sent.body.model, 'gpt-6-luna');
  const prompt = sent.body.messages[1].content;
  assert.ok(!/demographics|Man\b/.test(prompt) && !/Two weeks/.test(prompt) && /Skills: Kafka/.test(prompt), 'only experience, education and skills go');
  assert.deepEqual(r.answers, [{ id: 'a', answer: '6' }, { id: 'b', answer: 'Yes' }]);
  assert.equal(r.provider, 'openai');
});

const profileReply = JSON.stringify({ firstName: 'Jordan', lastName: 'Rivers', workHistory: [], education: [], projects: [], technicalSkills: [], certifications: [], spokenLanguages: [] });
test('CV text goes to gpt-6-luna with low reasoning effort and a strict JSON Schema', async () => {
  const sent = [];
  globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: profileReply } }] }) }; };
  const r = await AI.extract({ provider: 'openai', keys: { openai: 'sk-test' } }, 'Jordan Rivers\nSoftware Engineer');
  assert.equal(r.model, 'gpt-6-luna'); assert.equal(r.profile.firstName, 'Jordan');
  const body = sent[0].body;
  assert.equal(sent[0].url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(body.model, 'gpt-6-luna'); assert.equal(body.reasoning_effort, 'low');
  assert.equal(body.response_format.type, 'json_schema'); assert.equal(body.response_format.json_schema.strict, true);
  assert.ok(body.response_format.json_schema.schema.properties.workHistory);
  assert.ok(/Jordan Rivers/.test(body.messages[1].content) && !('temperature' in body));
});
test('always gpt-6-luna, whatever model was saved; always low reasoning effort; both carry a prompt-cache key', async () => {
  const sent = [];
  globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body)); return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: sent.length === 1 ? profileReply : '{"answers":[]}' } }] }) }; };
  await AI.extract({ provider: 'openai', keys: { openai: 'sk' }, models: { openai: 'gpt-4.1-mini' } }, 'x');
  await AI.answer({ provider: 'openai', keys: { openai: 'sk' }, models: { openai: 'some-new-model' } }, { profile: {}, questions: [{ id: 'a', question: 'q', kind: 'text' }] });
  assert.deepEqual(sent.map(b => [b.model, b.reasoning_effort, b.prompt_cache_key]), [['gpt-6-luna', 'low', 'jobfiller-resume_profile'], ['gpt-6-luna', 'low', 'jobfiller-application_answers']]);
});
test('only ChatGPT remains: an old saved provider or the wrong old model name never reaches a request', async () => {
  assert.deepEqual(Object.keys(AI.PROVIDERS).sort(), ['applykit', 'openai']);
  await assert.rejects(() => AI.extract({ provider: 'nvidia', keys: { nvidia: 'nv' } }, 'cv text'), /Sign in to JobFiller/);
  let body; globalThis.fetch = async (url, init) => { body = JSON.parse(init.body); return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '{"answers":[]}' } }] }) }; };
  await AI.answer({ provider: 'openai', keys: { openai: 'sk' }, models: { openai: 'chatgpt-6-luna' } }, { profile: {}, questions: [{ id: 'a', question: 'q', kind: 'text' }] });
  assert.equal(body.model, 'gpt-6-luna');
});

test('only the profile’s experience is sent, compactly: roles with their bullets, education, skills; no contact details or résumé', async () => {
  let sent;
  globalThis.fetch = async (url, init) => { sent = { body: JSON.parse(init.body) };
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '{"answers":[{"id":"a","answer":"I scaled Kafka pipelines at Acme."}]}' } }] }) }; };
  const profile = { firstName: 'Alex', email: 'alex@example.com', phone: '416-555-0101', linkedin: 'https://linkedin.com/in/alex', summary: 'LONG SUMMARY PROSE', jobTitle: 'Data Engineer',
    workHistory: [{ title: 'Engineer', company: 'Acme', startDate: '2020-01', current: true, employmentType: 'Contract', description: '• Scaled Kafka pipelines to 2M events/s\n• Cut costs 30%\n• Three\n• Four\n• FIFTH BULLET' }],
    education: [{ school: 'Waterloo', degree: 'BMath', fieldOfStudy: 'CS', startDate: '2014', endDate: '2018', gpa: '3.9' }], technicalSkills: ['Kafka', 'Python'] };
  const r = await AI.answer({ provider: 'openai', keys: { openai: 'sk' } }, { profile, resumeText: 'RESUME TEXT SHOULD NOT BE SENT', job: { jobTitle: 'Data Engineer', company: 'Beta', description: 'Build   streaming systems.' },
    questions: [{ id: 'a', question: 'Why are you a fit?', kind: 'essay' }] });
  const { body } = sent, prompt = body.messages[1].content;
  assert.equal(body.model, 'gpt-6-luna'); assert.equal(body.reasoning_effort, 'low');
  assert.match(prompt, /^Candidate:\nHeadline: Data Engineer\nExperience:\n- Engineer, Acme \(2020-01–now\): Scaled Kafka pipelines to 2M events\/s; Cut costs 30%; Three; Four\nEducation:\n- BMath, CS, Waterloo \(2014–2018\)\nSkills: Kafka, Python\nJob: Data Engineer at Beta\nBuild streaming systems\.\nQuestions/);
  assert.doesNotMatch(prompt, /alex@example|416-555|linkedin|LONG SUMMARY|FIFTH BULLET|RESUME TEXT|Contract|3\.9/);
  assert.ok(body.messages[0].content.length < 1100, 'short instructions');
  assert.deepEqual(r.answers, [{ id: 'a', answer: 'I scaled Kafka pipelines at Acme.' }]);
});
test('a profile with no experience bullets gets a short résumé excerpt instead', async () => {
  let prompt;
  globalThis.fetch = async (url, init) => { prompt = JSON.parse(init.body).messages[1].content; return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '{"answers":[]}' } }] }) }; };
  await AI.answer({ provider: 'openai', keys: { openai: 'sk' } }, { profile: { workHistory: [{ title: 'Engineer', company: 'Acme' }] }, resumeText: 'Alex Doe\n\nPage 1 of 2\n• Scaled Kafka\n' + 'x'.repeat(5000), questions: [{ id: 'a', question: 'q', kind: 'text' }] });
  assert.match(prompt, /Resume:\nAlex Doe\n• Scaled Kafka/);
  assert.ok(prompt.length < 3600, 'the excerpt is capped');
});
test('essays are cut after their fifth sentence', async () => {
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ answers: [{ id: 'e', answer: 'One. Two! Three? Four. Five. Six. Seven.' }] }) } }] }) });
  const r = await AI.answer({ provider: 'openai', keys: { openai: 'sk' } }, { profile: {}, questions: [{ id: 'e', question: 'Tell us', kind: 'essay' }] });
  assert.equal(r.answers[0].answer, 'One. Two! Three? Four. Five.');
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
test('a question the user asked AI to write (from the dock) is marked draft, so the model answers it instead of leaving it empty', async () => {
  let sent = null;
  globalThis.fetch = async (url, init) => { sent = JSON.parse(init.body); return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ answers: [{ id: 'draft', answer: 'I built an MCP server for our docs search.' }] }) } }] }) }; };
  const r = await AI.answer({ provider: 'openai', keys: { openai: 'sk' } }, { profile: {}, questions: [
    { id: 'draft', question: 'Describe an MCP server you built.', kind: 'essay', draft: true }, { id: 'auto', question: 'Why us?', kind: 'essay' }] });
  const prompt = sent.messages.at(-1).content, system = sent.messages[0].content;
  // The model sees short ids (q1 = "draft", q2 = "auto"); answers come back under the page ids.
  assert.match(prompt, /"id":"q1"[^}]*"draft":true/);
  assert.doesNotMatch(prompt, /"id":"q2"[^}]*"draft"/);
  assert.match(system, /draft:true: always answer/);
  assert.deepEqual(r.answers, [{ id: 'draft', answer: 'I built an MCP server for our docs search.' }]);
});
test('mangled page ids never lose an answer: the model sees q1, q2… and answers map back to the page keys', async () => {
  let sent = null;
  globalThis.fetch = async (url, init) => { sent = JSON.parse(init.body); return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ answers: [{ id: 'q1', answer: 'Distributed Systems' }] }) } }] }) }; };
  const key = '456c58c1-a14f_2029ebf2:Front End';
  const r = await AI.answer({ provider: 'openai', keys: { openai: 'sk' } }, { profile: {}, questions: [{ id: key, question: 'Which domain?', kind: 'choice', options: ['Front End', 'Distributed Systems'] }] });
  assert.ok(!sent.messages.at(-1).content.includes(key));
  assert.deepEqual(r.answers, [{ id: key, answer: 'Distributed Systems' }]);
});
