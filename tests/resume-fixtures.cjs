const { deflateSync, deflateRawSync } = require('node:zlib');
const sample = `Avery Chen
avery@example.com | +1 (416) 555-0100
linkedin.com/in/avery | github.com/avery
WORK EXPERIENCE
Senior Software Engineer | Northstar Labs
Jan 2023 - Present
• Built developer tools.
Software Engineer | Maple Systems
Jun 2020 - Dec 2022
• Delivered APIs.
EDUCATION
University of Toronto
Bachelor of Science in Computer Science
Sep 2016 - May 2020
GPA: 3.8/4.0
SKILLS
JavaScript, Python`;
function pdf(text = sample, compressed = true, options = {}) {
  const literal = s => s.replace(/[^\x20-\x7e]/g, '-').replace(/[\\()]/g, '\\$&');
  const content = Buffer.from('BT /F1 12 Tf\n' + text.split('\n').map((line, i) => `1 0 0 1 40 ${760 - i * 18} Tm (${literal(line)}) Tj`).join('\n') + '\nET', 'latin1');
  const packed = compressed ? deflateSync(content) : content;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', Buffer.concat([Buffer.from(`<< /Length ${packed.length}${compressed ? ' /Filter /FlateDecode' : ''} >>\nstream\n`), packed, Buffer.from('\nendstream')])];
  if(options.hyperlink){objects[2]=objects[2].replace('/Contents 5 0 R','/Contents 5 0 R /Annots [6 0 R]');objects.push('<< /Type /Annot /Subtype /Link /Rect [40 748 160 776] /A << /S /URI /URI (https://linkedin.com/in/synthetic-avery) >> >>');}
  const parts = [Buffer.from('%PDF-1.4\n')], offsets = [0]; let position = parts[0].length;
  objects.forEach((body, index) => { offsets.push(position); const object = Buffer.concat([Buffer.from(`${index + 1} 0 obj\n`), Buffer.from(body), Buffer.from('\nendobj\n')]); parts.push(object); position += object.length; });
  parts.push(Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(n => String(n).padStart(10, '0') + ' 00000 n ').join('\n')}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${position}\n%%EOF`));
  return new Uint8Array(Buffer.concat(parts));
}
function docx(text = sample, compressed = true) {
  const xml = '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + text.split('\n').map(line => `<w:p><w:r><w:t>${line.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</w:t></w:r></w:p>`).join('') + '</w:body></w:document>';
  const data = Buffer.from(xml), packed = compressed ? deflateRawSync(data) : data, name = Buffer.from('word/document.xml');
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt16LE(compressed ? 8 : 0, 8); local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(compressed ? 8 : 0, 10); central.writeUInt32LE(packed.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(central.length + name.length, 12); end.writeUInt32LE(local.length + name.length + packed.length, 16);
  return new Uint8Array(Buffer.concat([local, name, packed, central, name, end]));
}
module.exports = { sample, pdf, docx };
