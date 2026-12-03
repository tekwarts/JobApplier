/* Local text extraction for ordinary text PDFs and DOCX. No document code is executed. */
(() => {
  const MAX_FILE = 8 * 1024 * 1024, MAX_EXPANDED = 16 * 1024 * 1024;
  const binary = bytes => { let out = ''; for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192)); return out; };
  const bytesOf = string => Uint8Array.from(string, c => c.charCodeAt(0));
  async function inflate(bytes, format) {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader();
    const chunks = []; let size = 0;
    try {
      while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > MAX_EXPANDED) throw new Error('Expanded document is too large to import.'); chunks.push(value); }
    } finally { await reader.cancel().catch(() => {}); }
    const result = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; } return result;
  }
  function entities(text) {
    return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (all, key) => {
      if (key[0] === '#') { const cp = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1)); return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ''; }
      return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[key.toLowerCase()];
    });
  }
  function docxXmlToText(xml) {
    if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Unsupported XML declarations in document.');
    const pieces = []; const pattern = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t\s*>|<\/(?:\w+:)?p\s*>|<(?:\w+:)?(?:tab|br)\b[^>]*\/?\s*>/g;
    for (const match of xml.matchAll(pattern)) pieces.push(match[1] !== undefined ? entities(match[1]) : /tab\b/.test(match[0]) ? '\t' : '\n');
    return pieces.join('').replace(/\n{3,}/g, '\n\n').trim();
  }
  async function docxText(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) { if (view.getUint32(i, true) === 0x06054b50) { end = i; break; } }
    if (end < 0) throw new Error('This DOCX is damaged or is not a valid Word document.');
    const count = view.getUint16(end + 10, true); let pos = view.getUint32(end + 16, true);
    if (count > 2000) throw new Error('This document contains too many archive entries.');
    for (let i = 0; i < count; i++) {
      if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) throw new Error('Invalid DOCX directory.');
      const flags = view.getUint16(pos + 8, true), method = view.getUint16(pos + 10, true), size = view.getUint32(pos + 20, true), expanded = view.getUint32(pos + 24, true);
      const nameSize = view.getUint16(pos + 28, true), extra = view.getUint16(pos + 30, true), comment = view.getUint16(pos + 32, true), local = view.getUint32(pos + 42, true);
      const name = new TextDecoder().decode(bytes.subarray(pos + 46, pos + 46 + nameSize));
      if (name === 'word/document.xml') {
        if (flags & 1) throw new Error('Password-protected DOCX files cannot be imported.');
        if (expanded > MAX_EXPANDED || local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50) throw new Error('Invalid or oversized DOCX content.');
        const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        if (start + size > bytes.length) throw new Error('Truncated DOCX content.');
        const packed = bytes.subarray(start, start + size);
        if (method !== 0 && method !== 8) throw new Error('Unsupported DOCX compression. Save the file again as DOCX.');
        const data = method === 0 ? packed : await inflate(packed, 'deflate-raw');
        if (data.length !== expanded) throw new Error('DOCX content length is invalid.');
        return docxXmlToText(new TextDecoder().decode(data));
      }
      pos += 46 + nameSize + extra + comment;
    }
    throw new Error('No Word document content found.');
  }
  function ascii85(source) {
    const input = source.replace(/\s/g, '').replace(/^<~/, '').replace(/~>$/, ''); const result = []; let group = [];
    function emit(values, length) { let number = 0; for (const n of values) number = number * 85 + n; if (number > 0xffffffff) throw new Error('Invalid PDF ASCII85 data.'); const block = [(number >>> 24) & 255, (number >>> 16) & 255, (number >>> 8) & 255, number & 255]; result.push(...block.slice(0, length)); }
    for (const c of input) { if (c === 'z' && !group.length) { result.push(0, 0, 0, 0); continue; } const n = c.charCodeAt(0) - 33; if (n < 0 || n > 84) throw new Error('Invalid PDF ASCII85 data.'); group.push(n); if (group.length === 5) { emit(group, 4); group = []; } }
    if (group.length === 1) throw new Error('Invalid PDF ASCII85 tail.');
    if (group.length) { const size = group.length - 1; while (group.length < 5) group.push(84); emit(group, size); }
    return new Uint8Array(result);
  }
  function hexBytes(hex) { const clean = hex.replace(/\s/g, ''); const padded = clean.length % 2 ? clean + '0' : clean; return Uint8Array.from(padded.match(/.{2}/g) || [], pair => parseInt(pair, 16)); }
  function cmap(text) {
    const map = new Map();
    const unicode = hex => new TextDecoder('utf-16be').decode(hexBytes(hex));
    for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const m of block[1].matchAll(/<([\da-f]+)>\s*<([\da-f]+)>/gi)) map.set(m[1].toUpperCase(), unicode(m[2]));
    for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
      for (const m of block[1].matchAll(/<([\da-f]+)>\s*<([\da-f]+)>\s*(<([\da-f]+)>|\[([^\]]*)\])/gi)) {
        const start = parseInt(m[1], 16), end = parseInt(m[2], 16);
        if (end - start > 65536 || end < start) throw new Error('PDF character map is too large.');
        const array = m[5] ? [...m[5].matchAll(/<([\da-f]+)>/gi)].map(x => unicode(x[1])) : null;
        for (let code = start; code <= end; code++) {
          const key = code.toString(16).toUpperCase().padStart(m[1].length, '0');
          const value = array ? array[code - start] : unicode((BigInt('0x' + m[4]) + BigInt(code - start)).toString(16).padStart(m[4].length, '0'));
          if (value !== undefined) map.set(key, value);
        }
      }
    }
    return map;
  }
  // A lexer is necessary here: literal strings can contain parentheses, escapes, and operator names.
  function tokens(source) {
    const result = []; let i = 0;
    while (i < source.length) {
      const c = source[i]; if (/\s/.test(c)) { i++; continue; }
      if (c === '%') { while (i < source.length && !/[\r\n]/.test(source[i])) i++; continue; }
      if (c === '(') {
        i++; let depth = 1, value = '';
        while (i < source.length && depth) {
          let ch = source[i++];
          if (ch === '\\') {
            ch = source[i++]; if (ch === '\r' || ch === '\n') { if (ch === '\r' && source[i] === '\n') i++; continue; }
            if (/[0-7]/.test(ch || '')) { let octal = ch; while (octal.length < 3 && /[0-7]/.test(source[i] || '')) octal += source[i++]; value += String.fromCharCode(parseInt(octal, 8) & 255); }
            else value += ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' })[ch] ?? ch ?? '';
          } else if (ch === '(') { depth++; value += ch; }
          else if (ch === ')') { depth--; if (depth) value += ch; } else value += ch;
        }
        result.push({ string: bytesOf(value) }); continue;
      }
      if (c === '<' && source[i + 1] !== '<') { const end = source.indexOf('>', i + 1); if (end < 0) break; result.push({ string: hexBytes(source.slice(i + 1, end)) }); i = end + 1; continue; }
      if (c === '[' || c === ']') { result.push(c); i++; continue; }
      if (c === '<' || c === '>') { i++; continue; }
      let word = source[i++]; while (i < source.length && !/[\s()[\]<>%/]/.test(source[i])) word += source[i++];
      result.push(/^[-+]?(\d*\.)?\d+$/.test(word) ? Number(word) : word);
    }
    return result;
  }
  function contentText(source, fonts) {
    const ts = tokens(source), stack = [], fragments = []; let active = false, font = null, size = 12, x = 0, y = 0, lineX = 0;
    function show(token) {
      if (!active || !token?.string) return;
      const bytes = token.string; let text = '';
      if (font?.map?.size) {
        const hex = binary(bytes).split('').map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').toUpperCase();
        const lengths = [...new Set([...font.map.keys()].map(k => k.length))].sort((a, b) => b - a);
        for (let pos = 0; pos < hex.length;) { const length = lengths.find(n => font.map.has(hex.slice(pos, pos + n))); if (!length) { text += '�'; pos += 2; } else { text += font.map.get(hex.slice(pos, pos + length)); pos += length; } }
      } else if (font?.unsupported) return;
      else text = bytes[0] === 254 && bytes[1] === 255 ? new TextDecoder('utf-16be').decode(bytes.subarray(2)) : new TextDecoder('windows-1252').decode(bytes);
      if (text) fragments.push({ text, x, y, size }); x += text.length * size * 0.48;
    }
    for (const token of ts) {
      if (typeof token !== 'string' || token === '[' || token === ']' || token.startsWith('/')) { stack.push(token); continue; }
      if (token === 'BT') { active = true; x = 0; y = 0; lineX = 0; }
      if (token === 'ET') active = false;
      if (token === 'Tf') { font = fonts.get(stack.at(-2)); size = Number(stack.at(-1)) || 12; }
      if (token === 'Tm' && stack.length >= 6) { x = Number(stack.at(-2)); y = Number(stack.at(-1)); lineX = x; }
      if ((token === 'Td' || token === 'TD') && stack.length >= 2) { lineX += Number(stack.at(-2)); x = lineX; y += Number(stack.at(-1)); }
      if (token === 'T*' || token === "'" || token === '"') { y -= size * 1.2; x = lineX; }
      if (token === 'Tj' || token === "'" || token === '"') show(stack.at(-1));
      if (token === 'TJ') for (const part of stack) { if (part?.string) show(part); else if (typeof part === 'number') x -= part * size / 1000; }
      stack.length = 0;
    }
    const rows = [];
    for (const piece of fragments) { let row = rows.find(r => Math.abs(r.y - piece.y) < 2); if (!row) { row = { y: piece.y, pieces: [] }; rows.push(row); } row.pieces.push(piece); }
    return rows.sort((a, b) => b.y - a.y).map(row => {
      let end = -Infinity, line = ''; for (const p of row.pieces.sort((a, b) => a.x - b.x)) { const gap = p.x - end; line += line && gap > 100 ? ' | ' : line && gap > p.size * 0.18 && !/\s$/.test(line) ? ' ' : ''; line += p.text; end = p.x + p.text.length * p.size * 0.48; } return line;
    }).join('\n');
  }
  async function pdfText(bytes) {
    const source = binary(bytes); if (!source.startsWith('%PDF-')) throw new Error('This file is not a valid PDF.');
    if (/\/Encrypt\b/.test(source)) throw new Error('Encrypted PDFs cannot be imported. Export an unprotected copy.');
    const objects = new Map(); let expandedTotal = 0;
    for (const m of source.matchAll(/(\d+)\s+(\d+)\s+obj\b([\s\S]*?)endobj/g)) { objects.set(Number(m[1]), { body: m[3] }); if (objects.size > 10000) throw new Error('This PDF is too complex to import.'); }
    async function stream(obj) {
      if (obj.decoded !== undefined) return obj.decoded;
      const m = /\bstream\r?\n/.exec(obj.body); if (!m) return '';
      const header = obj.body.slice(0, m.index); const length = /\/Length\s+(\d+)\s*(?!\d|\s+\d+\s+R)/.exec(header);
      const end = obj.body.lastIndexOf('endstream'); if (end < 0) throw new Error('Truncated PDF stream.');
      let data = bytesOf(obj.body.slice(m.index + m[0].length, end));
      if (length && Number(length[1]) <= data.length) data = data.subarray(0, Number(length[1]));
      else { while (data.length && [10, 13].includes(data.at(-1))) data = data.subarray(0, data.length - 1); }
      const filters = /\/Filter\s*(\[[^\]]*\]|\/\w+)/.exec(header)?.[1].match(/\/(\w+)/g) || [];
      for (const filter of filters) {
        if (filter === '/FlateDecode' || filter === '/Fl') data = await inflate(data, 'deflate');
        else if (filter === '/ASCII85Decode' || filter === '/A85') data = ascii85(binary(data));
        else if (filter === '/ASCIIHexDecode' || filter === '/AHx') data = hexBytes(binary(data).replace(/>\s*$/, ''));
        else throw new Error(`Unsupported PDF text compression (${filter}). Export as DOCX or paste the resume text.`);
      }
      expandedTotal += data.length; if (expandedTotal > 32 * 1024 * 1024) throw new Error('Expanded PDF is too large to import.');
      obj.decoded = binary(data); return obj.decoded;
    }
    for (const obj of [...objects.values()]) if (/\/Type\s*\/ObjStm\b/.test(obj.body)) {
      const text = await stream(obj), first = Number(/\/First\s+(\d+)/.exec(obj.body)?.[1]), count = Number(/\/N\s+(\d+)/.exec(obj.body)?.[1]);
      if (!Number.isFinite(first) || !count || count > 10000) throw new Error('Invalid PDF object stream.');
      const index = text.slice(0, first).trim().split(/\s+/).map(Number);
      for (let i = 0; i < count; i++) objects.set(index[i * 2], { body: text.slice(first + index[i * 2 + 1], i + 1 < count ? first + index[i * 2 + 3] : undefined) });
    }
    const fontCache = new Map();
    async function fontFor(id) {
      if (fontCache.has(id)) return fontCache.get(id);
      const body = objects.get(id)?.body || '', ref = /\/ToUnicode\s+(\d+)\s+\d+\s+R/.exec(body); const obj = ref && objects.get(Number(ref[1]));
      const result = { map: obj ? cmap(await stream(obj)) : null, unsupported: /\/Subtype\s*\/Type0\b|\/Encoding\s*\/Identity/.test(body) || /\/Differences\s*\[/.test(body) };
      fontCache.set(id, result); return result;
    }
    function resources(page) {
      let current = page; const seen = new Set();
      while (current && !seen.has(current)) {
        seen.add(current); const ref = /\/Resources\s+(\d+)\s+\d+\s+R/.exec(current.body);
        if (ref) return objects.get(Number(ref[1]))?.body || '';
        if (/\/Resources\s*<</.test(current.body)) return current.body.slice(current.body.indexOf('/Resources'));
        const parent = /\/Parent\s+(\d+)\s+\d+\s+R/.exec(current.body); current = parent ? objects.get(Number(parent[1])) : null;
      } return '';
    }
    const pages = [], seen = new Set();
    function walk(id) { if (seen.has(id)) return; seen.add(id); const obj = objects.get(id); if (!obj) return; if (/\/Type\s*\/Page\b/.test(obj.body)) { pages.push(obj); return; } const kids = /\/Kids\s*\[([^\]]*)\]/.exec(obj.body); if (kids) for (const ref of kids[1].matchAll(/(\d+)\s+\d+\s+R/g)) walk(Number(ref[1])); }
    const catalog = [...objects.values()].find(o => /\/Type\s*\/Catalog\b/.test(o.body)); const root = catalog && /\/Pages\s+(\d+)\s+\d+\s+R/.exec(catalog.body); if (root) walk(Number(root[1]));
    if (!pages.length) pages.push(...[...objects.values()].filter(o => /\/Type\s*\/Page\b/.test(o.body)));
    if (pages.length > 50) throw new Error('Import resumes with 50 pages or fewer.');
    const output = [];
    for (const page of pages) {
      let resource = resources(page); const fontRef = /\/Font\s+(\d+)\s+\d+\s+R/.exec(resource); if (fontRef) resource = objects.get(Number(fontRef[1]))?.body || '';
      const fonts = new Map(); for (const m of resource.matchAll(/\/(\S+)\s+(\d+)\s+\d+\s+R/g)) if (/\/Type\s*\/Font\b|\/Subtype\s*\/(Type0|Type1|TrueType)\b/.test(objects.get(Number(m[2]))?.body || '')) fonts.set('/' + m[1], await fontFor(Number(m[2])));
      const contents = /\/Contents\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/.exec(page.body)?.[1] || ''; let content = '';
      for (const m of contents.matchAll(/(\d+)\s+\d+\s+R/g)) { const obj = objects.get(Number(m[1])); if (obj) content += await stream(obj) + '\n'; }
      output.push(contentText(content, fonts));
    }
    const text = output.join('\n\n').replace(/\u0000/g, '').trim();
    if (!text || (text.match(/�/g)?.length || 0) > text.length * 0.05) throw new Error('No reliable text found. This PDF may be scanned or use an unsupported font. Export to DOCX or paste its text below.');
    return text;
  }
  async function extract(file) {
    if (!file.size || file.size > MAX_FILE) throw new Error('Choose a nonempty resume up to 8 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (/\.docx$/i.test(file.name)) return docxText(bytes);
    if (/\.pdf$/i.test(file.name)) return pdfText(bytes);
    throw new Error('Automatic import supports text PDFs and DOCX. Convert older DOC files to DOCX, or paste the resume text below.');
  }
  const api = { extract, pdfText, docxText, docxXmlToText, cmap, contentText };
  globalThis.ApplyKitResumeText = api; if (typeof module !== 'undefined') module.exports = api;
})();
