const { test } = require('node:test'); const assert = require('node:assert/strict');
const M = require('../extension/fill-model.js');

const backend = { id: 'b', name: 'Backend Engineer-Alex Morgan.pdf', jobTitle: 'Backend Engineer', summary: 'Builds APIs in Go.', technicalSkills: 'Go, Kafka, PostgreSQL', email: 'alex@example.com',
  workHistory: [{ company: 'Acme', title: 'Engineer', startDate: '2020-01', description: 'Built payment APIs' }], education: [{ school: 'U of T', degree: 'BSc' }], resumeId: 'f1' };
const ai = { id: 'a', name: 'AI Engineer-Alex Morgan.pdf', jobTitle: 'ML Engineer', summary: 'Trains models.', technicalSkills: 'Python, PyTorch, Kafka', email: 'alex@example.com',
  workHistory: [{ company: 'Acme', title: 'Engineer', startDate: '2020-01', description: 'Shipped ranking models' }, { company: 'Lab', title: 'Intern', startDate: '2019-05' }], education: [{ school: 'U of T', degree: 'BSc' }], resumeId: 'f2' };

test('chip maps the content script\'s source words to one of six chips', () => {
  assert.equal(M.chip('From your resume').kind, 'resume');
  assert.equal(M.chip('From your work history').kind, 'resume');
  assert.equal(M.chip('From your profile links').kind, 'profile');
  assert.equal(M.chip('From a saved answer').kind, 'rule');
  assert.equal(M.chip('Private by default').kind, 'rule');
  assert.equal(M.chip('Default salary for this level').kind, 'guess');
  assert.equal(M.chip('Typed by you').kind, 'you');
  assert.equal(M.chip('').kind, 'missing');
});

test('ledger puts what needs you first and groups the rest by source', () => {
  const l = M.ledger({ filled: 4,
    items: [{ id: 'n1', level: 'needs', label: 'Notice period *' }, { id: 'c1', level: 'check', label: 'Expected salary', value: '$120,000', provenance: 'A typical figure' }],
    review: [{ index: 0, label: 'Visa sponsorship', required: true }, { index: 1, label: 'Notice period', required: true }, { index: 2, label: 'Fun fact', required: false }],
    answers: [{ index: 0, label: 'Email', value: 'a@x.co', source: 'From your profile' }, { index: 1, label: 'Summary', value: 'Hi', source: 'From your resume' },
      { index: 2, label: 'Expected salary', value: '$120,000', source: 'Default salary for this level' }, { index: 3, label: 'Pronouns', value: 'they', source: 'Typed by you' }] });
  assert.deepEqual(l.needs.map(r => r.label), ['Notice period', 'Visa sponsorship']);
  assert.deepEqual(l.check.map(r => r.label), ['Expected salary']);
  assert.deepEqual(l.groups.map(g => g.kind), ['resume', 'profile', 'you']); // the salary shows once, under Check
  assert.deepEqual(l.counts, { filled: 4, needs: 2, check: 1 });
});

test('fit explains why a résumé suits a job, and points to the better one', () => {
  const both = [backend, ai];
  const good = M.fit(backend, both, 'Senior Backend Engineer, Payments');
  assert.equal(good.level, 'best'); assert.ok(good.reasons[0].ok);
  const bad = M.fit(backend, both, 'LLM Engineer');
  assert.equal(bad.level, 'weak');
  assert.ok(bad.reasons.some(r => r.ok === false && /AI Engineer covers it/.test(r.text)));
  assert.equal(M.fit(backend, both, 'Senior Software Engineer').level, 'unknown');
});

test('diff lists what changes between two résumés, section by section', () => {
  const d = M.diff(backend, ai, { names: { f1: 'Backend.pdf', f2: 'AI.pdf' } });
  const by = s => d.filter(x => x.section === s);
  assert.equal(by('Headline')[0].to, 'ML Engineer');
  assert.deepEqual(by('Skills')[0].added, ['Python', 'PyTorch']);
  assert.deepEqual(by('Skills')[0].removed, ['Go', 'PostgreSQL']);
  assert.deepEqual(by('Experience').map(x => x.kind), ['changed', 'added']);
  assert.equal(by('Education').length, 0);
  assert.equal(by('File')[0].to, 'AI.pdf');
  assert.equal(by('Contact').length, 0);
  assert.equal(M.diff(backend, backend).length, 0);
});

test('impact names the page values a switch would replace, never what you typed', () => {
  const answers = [{ label: 'Headline', value: 'Backend Engineer', source: 'From your resume' }, { label: 'Email', value: 'alex@example.com', source: 'From your profile' },
    { label: 'Why us?', value: 'Backend Engineer', source: 'Typed by you' }, { label: 'Skills', value: 'Go, Kafka, PostgreSQL', source: 'From your skills' }];
  assert.deepEqual(M.impact(answers, backend, ai), [{ label: 'Headline', from: 'Backend Engineer', to: 'ML Engineer' }, { label: 'Skills', from: 'Go, Kafka, PostgreSQL', to: 'Python, PyTorch, Kafka' }]);
});

test('readiness counts what a typical form needs', () => {
  assert.deepEqual(M.readiness(backend, true).missing, ['First name', 'Last name', 'Phone', 'City', 'Country', 'LinkedIn']);
  const r = M.readiness({ firstName: 'A' }, false);
  assert.ok(r.pct < 20); assert.ok(r.missing.includes('Résumé file'));
});

test('skills reads category lines in strings and arrays', () => {
  assert.deepEqual(M.skills({ technicalSkills: ['Languages: Python, SQL', 'Cloud & DevOps: AWS, Docker'] }), ['Python', 'SQL', 'AWS', 'Docker']);
  assert.deepEqual(M.skills({ technicalSkills: 'Data: Spark, Kafka\nGo; Rust' }), ['Spark', 'Kafka', 'Go', 'Rust']);
});

test('keywords finds the skills a job description asks for, per résumé', () => {
  const k = M.keywords('We use Go and Kafka at scale; PyTorch is a plus. Experience with Gopher? no.', [backend, ai]);
  assert.deepEqual(k.asked, ['Go', 'Kafka', 'PyTorch']);
  assert.deepEqual(k.by.b, { has: ['Go', 'Kafka'], lacks: ['PyTorch'] });
  assert.deepEqual(k.by.a, { has: ['Kafka', 'PyTorch'], lacks: ['Go'] });
});

test('fit summary states facts, never a verdict', () => {
  assert.equal(M.fit(backend, [backend, ai], 'Senior Backend Engineer').summary, 'Best match for this backend role');
  assert.equal(M.fit(backend, [backend, ai], 'LLM Engineer').summary, 'Written for backend roles');
});

test('keywords: "Apache Kafka" on a résumé covers "Kafka" in a posting', () => {
  const k = M.keywords('Kafka and Go', [{ id: 'x', technicalSkills: 'Apache Kafka, Python' }, { id: 'y', technicalSkills: 'Kafka, Go' }]);
  assert.deepEqual(k.asked, ['Kafka', 'Go']);
  assert.deepEqual(k.by.x, { has: ['Kafka'], lacks: ['Go'] });
});

test('one name per résumé: chosen name first, then one read from the file name', () => {
  const PM = require('../extension/profile-match.js');
  assert.equal(PM.label({ name: 'Backend Engineer-Alex Doe-Canada PR.pdf' }), 'Backend Engineer');
  assert.equal(PM.label({ name: 'Data / ML Engineer (Data/ML)' }), 'Data/ML');
  assert.equal(PM.label({ name: 'Mock — Alex Morgan', firstName: 'Alex', jobTitle: 'Senior Data Engineer' }), 'Senior Data Engineer');
  assert.equal(PM.label({ name: 'Backend Engineer.pdf', displayName: 'Payments Backend' }), 'Payments Backend');
});
