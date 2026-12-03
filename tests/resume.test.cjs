const { test } = require('node:test');
const assert = require('node:assert/strict');
const { File } = require('node:buffer');
const text = require('../extension/resume-text.js');
const parser = require('../extension/resume-parser.js');
const model = require('../extension/profile-model.js');
const fixtures = require('./resume-fixtures.cjs');
test('extracts multiple work and education entries, contact information, and dates into a draft', () => {
  const { profile: p } = parser.parse(fixtures.sample, 'Engineering.pdf');
  assert.equal(p.name, 'Engineering'); assert.equal(p.firstName, 'Avery'); assert.equal(p.lastName, 'Chen');
  assert.equal(p.email, 'avery@example.com'); assert.equal(p.linkedin, 'https://linkedin.com/in/avery'); assert.equal(p.github, 'https://github.com/avery');
  assert.equal(p.phone, '+1 (416) 555-0100'); assert.equal(p.workHistory.length, 2); assert.equal(p.currentCompany, 'Northstar Labs');
  assert.equal(p.workHistory[0].startDate, '2023-01'); assert.equal(p.workHistory[0].current, true); assert.equal(p.workHistory[0].endDate, '');
  assert.equal(p.workHistory[1].company, 'Maple Systems'); assert.equal(p.workHistory[1].endDate, '2022-12');
  assert.equal(p.workHistory[1].description, '• Delivered APIs.');
  assert.equal(p.education[0].school, 'University of Toronto'); assert.equal(p.education[0].fieldOfStudy, 'Computer Science');
  assert.equal(p.education[0].startDate, '2016-09'); assert.equal(p.education[0].endDate, '2020-05'); assert.equal(p.education[0].gpa, '3.8/4.0');
  assert.equal(p.id, undefined, 'import is unsaved'); assert.equal(model.validateHistory('work', p.workHistory).length, 2);
});
test('preserves year-only precision and recognizes common date formats', () => {
  assert.equal(parser.parseDateRange('2019 – 2023').startDate, '2019');
  assert.equal(parser.parseDateRange('09/2018 to 05/2022').endDate, '2022-05');
  assert.equal(parser.parseDateRange('2020-01 - 2022-02').startDate, '2020-01');
  assert.equal(parser.parseDateRange('Sept. 2024 — Current').startDate, '2024-09');
  assert.equal(parser.parseDateRange('No dates here'), null);
});
test('reports missing information and does not invent dates or discard undated history', () => {
  const result = parser.parse('EXPERIENCE\nEngineer | Acme\nBuilt a product\nEDUCATION\nExample University\nBachelor of Arts');
  assert.equal(result.profile.firstName, ''); assert.equal(result.profile.email, '');
  assert.equal(result.profile.workHistory[0].startDate, ''); assert.match(result.profile.workHistory[0].description, /Built a product/);
  assert.ok(result.warnings.length >= 3); assert.throws(() => parser.parse('   '));
});
for (const compressed of [false, true]) {
  test(`extracts ${compressed ? 'compressed' : 'uncompressed'} PDF bytes and parses work/education`, async () => {
    const source = await text.extract(new File([fixtures.pdf(fixtures.sample, compressed)], 'resume.pdf'));
    const { profile } = parser.parse(source);
    assert.equal(profile.firstName, 'Avery'); assert.equal(profile.workHistory[0].company, 'Northstar Labs'); assert.equal(profile.education[0].school, 'University of Toronto');
  });
  test(`extracts ${compressed ? 'deflated' : 'stored'} DOCX paragraphs and Unicode without uploading`, async () => {
    const source = await text.extract(new File([fixtures.docx(fixtures.sample, compressed)], 'resume.docx'));
    assert.equal(source, fixtures.sample); assert.equal(parser.parse(source).profile.education[0].fieldOfStudy, 'Computer Science');
  });
}
test('supports PDF Unicode character maps and CID text operators', () => {
  const map = text.cmap('2 beginbfchar <0001> <0041> <0002> <0062> endbfchar 1 beginbfrange <0003> <0004> <0063> endbfrange');
  assert.equal(map.get('0001'), 'A'); assert.equal(map.get('0004'), 'd');
  const fonts = new Map([['/F1', { map }]]);
  assert.equal(text.contentText('BT /F1 12 Tf 1 0 0 1 20 700 Tm [<00010002> 0 <00030004>] TJ ET', fonts), 'Abcd');
  assert.equal(text.contentText('BT /F1 12 Tf (A \\(literal\\) parenthesis) Tj ET', new Map()), 'A (literal) parenthesis');
});
test('rejects unsupported, malformed, encrypted and image-only inputs with recovery instructions', async () => {
  await assert.rejects(() => text.extract(new File(['legacy'], 'resume.doc')), /Convert older DOC/);
  await assert.rejects(() => text.extract(new File(['not PDF'], 'resume.pdf')), /valid PDF/);
  await assert.rejects(() => text.docxText(new Uint8Array([1,2,3])), /valid Word/);
  await assert.rejects(() => text.pdfText(new TextEncoder().encode('%PDF-1.4\n/Encrypt 3 0 R')), /Encrypted/);
  await assert.rejects(() => text.pdfText(new TextEncoder().encode('%PDF-1.4\n%%EOF')), /No reliable text/);
  assert.throws(() => text.docxXmlToText('<!DOCTYPE document [<!ENTITY x SYSTEM "file:///etc/passwd">]>'), /Unsupported XML/);
  assert.equal(text.docxXmlToText('<w:p><w:r><w:t>A &amp; B &lt;test&gt;</w:t></w:r></w:p>'), 'A & B <test>');
});
test('validates histories, permits unknown months, and clears current-entry end dates', () => {
  assert.throws(() => model.validateHistory('work', [{ company: 'Acme', startDate: '2024-13' }]), /YYYY/);
  assert.throws(() => model.validateHistory('work', [{ company: 'Acme', startDate: '2024-03', endDate: '2023-12' }]), /on or after/);
  assert.throws(() => model.validateHistory('education', [{}]), /school or degree/);
  const [entry] = model.validateHistory('work', [{ company: 'Acme', startDate: '2020-12', endDate: '2020' }]); assert.equal(entry.endDate, '2020');
  const [current] = model.validateHistory('education', [{ school: 'University', startDate: '2024', endDate: '2023', current: true }]); assert.equal(current.endDate, ''); assert.equal(current.current, true);
});
test('reads "Title | Dates" then "Company | Location" layouts and uses the latest role when none is current', () => {
  const { profile: p } = parser.parse(['Sam Lee', 'sam@example.com | Toronto, Canada', 'Experience',
    'AI Full Stack Engineer (Contract) | Sep 2025 - Nov 2025', 'Acme AI | Toronto, Canada', '• Built agents.',
    'Software Engineer II | Nov 2023 - July 2025', 'Ruiting Tech | Shanghai, China', '• Built services.',
    'Education', 'Shanghai University | Shanghai, China', 'Bachelor of Engineering in Information Engineering | Sep 2017 - July 2021'].join('\n'));
  assert.equal(p.workHistory[0].title, 'AI Full Stack Engineer'); assert.equal(p.workHistory[0].company, 'Acme AI');
  assert.equal(p.workHistory[0].location, 'Toronto, Canada'); assert.equal(p.workHistory[0].employmentType, 'Contract');
  assert.equal(p.workHistory[0].description, '• Built agents.');
  assert.equal(p.workHistory[1].company, 'Ruiting Tech'); assert.equal(p.workHistory[1].location, 'Shanghai, China');
  assert.equal(p.currentCompany, 'Acme AI'); assert.equal(p.jobTitle, 'AI Full Stack Engineer');
});
test('imports fill every regular field with an editable default and only leave unguessable personal details blank', () => {
  const { profile: draft } = parser.parse(['Sam Lee', 'sam.lee@example.com | Toronto, Canada', 'Experience',
    'Software Engineer | Jan 2020 - Dec 2022', 'Acme | Toronto, Canada', 'Developer | Jan 2022 - Dec 2024', 'Beta | Toronto, Canada'].join('\n'));
  const { profile: p, defaulted, missing } = model.withImportDefaults(draft, '', new Date(2026, 0, 1));
  assert.equal(p.state, 'Ontario'); assert.equal(p.country, 'Canada'); assert.equal(p.phoneType, 'Mobile'); assert.equal(p.preferredName, 'Sam');
  assert.equal(p.yearsOfExperience, '5', 'overlapping roles are counted once'); assert.equal(p.jobTitle, 'Developer'); assert.equal(p.currentCompany, 'Beta');
  assert.equal(p.workAuthorized, 'Yes'); assert.equal(p.requiresSponsorship, 'No'); assert.equal(p.conflictOfInterest, 'No'); assert.equal(p.expectedSalary, 'Negotiable');
  assert.ok(defaulted.includes('State / province'));
  assert.equal(p.address, '33 Charles St E'); assert.equal(p.postalCode, 'M4Y 0A2'); assert.ok(defaulted.includes('Street address'));
  assert.deepEqual(missing, ['Phone', 'LinkedIn URL', 'GitHub URL', 'Portfolio']);
  const vancouver = model.withImportDefaults({ ...draft, city: 'Vancouver', state: '' }).profile;
  assert.equal(vancouver.address, '', 'a Toronto street is never put on a draft in another city'); assert.equal(vancouver.postalCode, '');
  assert.equal(model.withImportDefaults({ ...draft, email: '' }, 'I will require visa sponsorship.').profile.requiresSponsorship, 'Yes');
  assert.equal(model.withImportDefaults({ ...draft, city: 'Vancouver', state: '' }).profile.state, 'British Columbia');
});
