// Writes tests/fixtures/mock-resume.pdf: a one-page text PDF for a fictional candidate (no real person's data).
const fs = require('node:fs'), path = require('node:path');
const lines = [
  [18, 'Jordan Rivera'], [10, 'Toronto, ON, Canada | jordan.rivera.mock@example.com | +1 416 555 0199 | linkedin.com/in/jordan-rivera-mock'], [10, ''],
  [12, 'SUMMARY'], [10, 'Backend engineer with 7 years building payment and data platforms.'], [10, ''],
  [12, 'EXPERIENCE'], [10, 'Senior Backend Engineer, Ledgerline - Toronto, ON          Jan 2021 - Present'], [10, '- Built a Kafka event pipeline processing 40k payments per second'], [10, '- Led migration of 30 services to Kubernetes'],
  [10, 'Software Engineer, Maplewave - Waterloo, ON          Jun 2017 - Dec 2020'], [10, '- Designed Postgres sharding for the ledger service'], [10, ''],
  [12, 'EDUCATION'], [10, 'University of Waterloo - Bachelor of Applied Science, Computer Engineering          Sep 2013 - Apr 2017'], [10, ''],
  [12, 'SKILLS'], [10, 'Go, Java, Python, Kafka, Kubernetes, PostgreSQL, AWS, Terraform'],
];
let y = 760, ops = 'BT\n';
for (const [size, text] of lines) { ops += `/F1 ${size} Tf 1 0 0 1 50 ${y} Tm (${text.replace(/[()\\]/g, m => '\\' + m)}) Tj\n`; y -= size + 8; }
ops += 'ET';
const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
  `<< /Length ${ops.length} >>\nstream\n${ops}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
let pdf = '%PDF-1.4\n', offsets = [];
objs.forEach((o, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
const xref = pdf.length; pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
fs.writeFileSync(path.join(__dirname, 'mock-resume.pdf'), pdf, 'latin1');
console.log('wrote mock-resume.pdf');
