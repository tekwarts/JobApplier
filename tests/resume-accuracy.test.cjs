const { File } = require('node:buffer');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const parser = require('../extension/resume-parser.js');

test('splits a contact header without mistaking the city for the candidate name', () => {
  const { profile } = parser.parse('Name: Li Xiong | li@example.com | +1 (416) 555-0100\nToronto, ON, Canada\nPROFESSIONAL EXPERIENCE\nDeveloper | Acme Inc. | Remote\nJanuary 2023 - Present\n• Built APIs.');
  assert.equal(profile.firstName, 'Li'); assert.equal(profile.lastName, 'Xiong');
  assert.equal(profile.city, 'Toronto'); assert.equal(profile.state, 'Ontario'); assert.equal(profile.country, 'Canada');
  assert.equal(profile.workHistory[0].company, 'Acme Inc.'); assert.equal(profile.workHistory[0].title, 'Developer');
  assert.equal(profile.workHistory[0].location, 'Remote');
});
test('does not pick a project website or reference email as personal contact information', () => {
  const { profile } = parser.parse('Avery Chen\nEXPERIENCE\nEngineer | Acme\n2022 - Present\n• Scaled to 12345678901 requests.\nPROJECTS\nhttps://customer.example.com\nREFERENCES\nManager manager@example.com');
  assert.equal(profile.email, ''); assert.equal(profile.phone, ''); assert.equal(profile.portfolio, '');
});
test('does not duplicate the job title into location when the title follows the employer', () => {
  const { profile } = parser.parse('Avery Chen\nEXPERIENCE\nAcme Inc. | Toronto, ON\nSenior Software Engineer | Jan 2023 - Present\n• Delivered software.');
  assert.equal(profile.workHistory[0].company, 'Acme Inc.');
  assert.equal(profile.workHistory[0].title, 'Senior Software Engineer');
  assert.equal(profile.workHistory[0].location, 'Toronto, ON');
});
for (const qualification of ['Bachelor of Science, Computer Science', 'B.Sc. in Computer Science', 'BSc Computer Science']) {
  test(`separates field of study from qualification: ${qualification}`, () => {
    const { profile } = parser.parse(`Avery Chen\nEDUCATION\nExample University\n${qualification}\n2016 - 2020`);
    assert.equal(profile.education[0].school, 'Example University');
    assert.equal(profile.education[0].fieldOfStudy, 'Computer Science');
    assert.doesNotMatch(profile.education[0].degree, /Computer Science/);
  });
}
test('stops employment descriptions at technical skills and selected projects headings', () => {
  const { profile } = parser.parse('Avery Chen\nWORK EXPERIENCE\nEngineer | Acme\n2020 - Present\n• Built software.\nTECHNICAL SKILLS AND TOOLS\nJava, Python\nSELECTED PROJECTS\nProject Alpha');
  assert.equal(profile.workHistory[0].description, '• Built software.');
});
test('rejects invalid month values instead of emitting malformed editable dates', () => {
  assert.equal(parser.parseDate('2024-13'), ''); assert.equal(parser.parseDate('00/2024'), '');
  assert.equal(parser.parseDate('13/2024'), ''); assert.equal(parser.parseDate('9/2024'), '2024-09');
});
test('full Canadian province names and dates split across lines are retained',()=>{
 const parser=require('../extension/resume-parser.js');
 const p=parser.parse('Avery Chen\navery@example.test\nToronto, Ontario, Canada\nEXPERIENCE\nSoftware Engineer - Northstar Labs\nJan 2020\n-\nDec 2022\n• Built an API.\nEDUCATION\nUniversity of Toronto\nBSc in Computer Science\nSep 2015 - May 2019').profile;
 assert.equal(p.city,'Toronto');assert.equal(p.state,'Ontario');assert.equal(p.country,'Canada');assert.equal(p.workHistory[0].startDate,'2020-01');assert.equal(p.workHistory[0].endDate,'2022-12');assert.equal(p.workHistory[0].company,'Northstar Labs');
});
test('one employer with several nested roles gives each role the employer and location', () => {
  const { profile } = parser.parse('Avery Chen\nEXPERIENCE\nNorthwind Labs | Jul 2021 – Aug 2026\nProperty rental platform | Shanghai, China\nSenior Software Engineer | Jul 2025 – Aug 2026\n• Led design of reservation services.\nSoftware Engineer II | Apr 2023 – Jul 2025\n• Cut search latency by 35%.\nSoftware Engineer I | Jul 2021 – Apr 2023\n• Built the backend.');
  assert.deepEqual(profile.workHistory.map(w => [w.title, w.company, w.location, w.startDate, w.endDate]), [
    ['Senior Software Engineer', 'Northwind Labs', 'Shanghai, China', '2025-07', '2026-08'],
    ['Software Engineer II', 'Northwind Labs', 'Shanghai, China', '2023-04', '2025-07'],
    ['Software Engineer I', 'Northwind Labs', 'Shanghai, China', '2021-07', '2023-04'],
  ]);
});
test('employer-and-dates line followed by a title line keeps the location', () => {
  const { profile } = parser.parse('Avery Chen\nEXPERIENCE\nTaskly | Sep 2026 – Nov 2026\nSoftware Engineer (Contract) – task management SaaS | Toronto, ON\n• Built REST endpoints.');
  const [job] = profile.workHistory;
  assert.equal(job.company, 'Taskly'); assert.equal(job.title, 'Software Engineer'); assert.equal(job.location, 'Toronto, ON'); assert.equal(job.employmentType, 'Contract');
});
test('wrapped bullet lines join, and skill category labels are dropped', () => {
  const { profile } = parser.parse('Avery Chen\nEXPERIENCE\nEngineer | Acme\n2020 - Present\n• Built a pipeline syncing data with idempotent,\nretry-safe consumers.\n• Second bullet.\nTECHNICAL SKILLS\nLanguages: Java, Python\nCloud, DevOps & Testing: AWS, Docker');
  assert.deepEqual(profile.workHistory[0].bullets, ['• Built a pipeline syncing data with idempotent, retry-safe consumers.', '• Second bullet.']);
  assert.deepEqual(profile.technicalSkills, ['Java', 'Python', 'AWS', 'Docker']);
});
test('a Canadian province code expands to its name and implies Canada', () => {
  const { profile } = parser.parse('Avery Chen\nToronto, ON | avery@example.test\nEXPERIENCE\nEngineer | Acme\n2020 - Present');
  assert.equal(profile.state, 'Ontario'); assert.equal(profile.country, 'Canada');
});
test('AI profile merges over the local draft and keeps local values it omits', () => {
  const llm = require('../extension/ai-extract.js');
  const draft = parser.parse('Avery Chen\navery@example.test\nEXPERIENCE\nEngineer | Acme\n2020 - Present\n• Built APIs.').profile;
  const { profile, changed } = llm.merge(draft, { firstName: 'Avery', lastName: 'Chen', email: '', phone: '+1 416 555 0100', city: 'Toronto', state: 'Ontario', country: 'Canada',
    workHistory: [{ title: 'Backend Engineer', company: 'Acme Corp', location: 'Toronto, ON', startDate: '2020-01', endDate: 'garbage', current: true, employmentType: '', bullets: ['Built APIs in Java.'] }],
    education: [], technicalSkills: ['Java'], certifications: [], spokenLanguages: ['French (C1)'] });
  assert.equal(profile.email, 'avery@example.test', 'empty model values never erase local ones');
  assert.equal(profile.phone, '+1 416 555 0100'); assert.equal(profile.jobTitle, 'Backend Engineer'); assert.equal(profile.currentCompany, 'Acme Corp');
  assert.equal(profile.workHistory[0].endDate, ''); assert.deepEqual(profile.workHistory[0].bullets, ['• Built APIs in Java.']); assert.deepEqual(profile.workHistory[0].technologies, ['Java']);
  assert.deepEqual(profile.spokenLanguages, ['French (C1)']); assert.ok(changed.includes('work history'));
});
test('AI extraction calls each provider directly with the user key and validates the JSON it returns', async () => {
  const ai = require('../extension/ai-extract.js');
  const reply = JSON.stringify({ firstName: 'Avery', lastName: 'Chen', linkedin: 'linkedin.com/in/avery/', extra: 'ignored',
    workHistory: [{ title: 'Engineer', company: 'Acme', startDate: 'Jul 2021', endDate: '2023-01', current: true, bullets: ['• Built APIs.', ''] }, { title: '', company: '' }],
    technicalSkills: ['Java', 'Java', 3] });
  const bodies = { claude: { stop_reason: 'end_turn', content: [{ type: 'text', text: reply }] }, openai: { choices: [{ message: { content: reply } }] },
    groq: { choices: [{ message: { content: '```json\n' + reply + '\n```' } }] }, gemini: { candidates: [{ content: { parts: [{ text: reply }] } }] } };
  const hosts = { claude: 'https://api.anthropic.com/v1/messages', openai: 'https://api.openai.com/v1/chat/completions', groq: 'https://api.groq.com/openai/v1/chat/completions', gemini: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent' };
  for (const provider of Object.keys(bodies)) {
    let call; globalThis.fetch = async (url, init) => { call = { url, init, body: JSON.parse(init.body) }; return { ok: true, json: async () => bodies[provider] }; };
    const result = await ai.extract({ provider, keys: { [provider]: 'key-123' } }, 'Avery Chen resume');
    assert.equal(call.url, hosts[provider], provider);
    assert.ok(Object.values(call.init.headers).some(v => String(v).includes('key-123')), provider + ' sends the key');
    assert.match(JSON.stringify(call.body), /Avery Chen resume/);
    const p = result.profile;
    assert.equal(p.linkedin, 'https://linkedin.com/in/avery'); assert.equal(p.extra, undefined); assert.equal(p.email, '');
    assert.deepEqual(p.workHistory, [{ title: 'Engineer', company: 'Acme', location: '', startDate: '2021-07', endDate: '', current: true, employmentType: '', bullets: ['Built APIs.'] }]);
    assert.deepEqual(p.technicalSkills, ['Java', '3']);
  }
  globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'bad key' } }) });
  await assert.rejects(() => ai.extract({ provider: 'openai', keys: { openai: 'x' } }, 't'), /rejected the API key/);
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'not json' } }] }) });
  await assert.rejects(() => ai.extract({ provider: 'groq', keys: { groq: 'x' } }, 't'), /not valid JSON/);
  await assert.rejects(() => ai.extract({ provider: 'gemini', keys: {} }, 't'), /Add your Google Gemini API key/);
  delete globalThis.fetch;
});
test('AI-inferred projects and years of experience reach the draft and are not overwritten by import defaults', async () => {
  const ai = require('../extension/ai-extract.js'), model = require('../extension/profile-model.js');
  const reply = { firstName: 'Avery', yearsOfExperience: 5.4,
    workHistory: [{ title: 'Engineer', company: 'Acme', startDate: '2023-01', current: true, bullets: [] }],
    projects: [{ name: 'Trip Planner', role: 'Creator', startDate: '2024-01', endDate: '2024-06', url: 'github.com/avery/trip', technologies: ['React', 'FastAPI'], bullets: ['• Built itinerary search.'] }, { name: '' }] };
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(reply) } }] }) });
  const { profile: inferred } = await ai.extract({ provider: 'openai', keys: { openai: 'k' } }, 'resume');
  delete globalThis.fetch;
  assert.equal(inferred.yearsOfExperience, '5');
  assert.deepEqual(inferred.projects, [{ name: 'Trip Planner', role: 'Creator', startDate: '2024-01', endDate: '2024-06', url: 'https://github.com/avery/trip', technologies: ['React', 'FastAPI'], bullets: ['Built itinerary search.'] }]);
  const draft = parser.parse('Avery Chen\nEXPERIENCE\nEngineer | Acme\n2023 - Present').profile;
  const { profile, changed } = ai.merge(draft, inferred);
  assert.deepEqual(profile.projects, [{ name: 'Trip Planner', description: 'Creator · 2024-01 – 2024-06\n• Built itinerary search.\nTechnologies: React, FastAPI', urls: ['https://github.com/avery/trip'] }]);
  assert.ok(changed.includes('projects') && changed.includes('years of experience'));
  const filled = model.withImportDefaults(profile, 'resume', new Date('2026-11-30'));
  assert.equal(filled.profile.yearsOfExperience, '5', 'the AI figure wins over the date-based default');
  assert.ok(!filled.defaulted.includes('Years of experience'));
});
