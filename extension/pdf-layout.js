// PDF.js is bundled under vendor/. Documents and links never leave this device.
(() => {
  const normalize = text => String(text || '').normalize('NFKC').replace(/\u00a0/g,' ').replace(/[\u200b\u00ad\u0000]/g,'');
  const dateLine = text => /(?:19|20)\d{2}\s*(?:[-–—]|to)\s*(?:(?:19|20)\d{2}|present)/i.test(text) || /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z.]*\s+\d{4}/i.test(text);
  function rows(items) {
    const result = [];
    for (const item of [...items].sort((a,b) => a.top-b.top || a.x-b.x)) {
      let row = result.find(row => Math.abs(row.top-item.top) <= Math.max(2,Math.min(row.height,item.height)*0.35));
      if (!row) { row = { top:item.top,height:item.height,items:[] };result.push(row); }
      row.items.push(item);
    }
    return result.sort((a,b) => a.top-b.top).map(row => {
      let end = -Infinity, value = '';
      for (const item of row.items.sort((a,b) => a.x-b.x)) {
        const gap = item.x-end;
        value += value && gap > Math.max(30,item.height*3) ? ' | ' : value && gap > item.height*0.12 && !/\s$/.test(value) ? ' ' : '';
        value += item.str; end = item.x + item.width;
      }
      return {...row,text:normalize(value).trim()};
    }).filter(row => row.text);
  }
  function reconstruct(page) {
    const items = page.items.filter(item => item.str.trim());
    let cut = null, best = Infinity;
    // Only split sustained prose columns, not a right-hand column of employment dates.
    for (const fraction of [0.35,0.4,0.45,0.5,0.55,0.6]) {
      const x = page.width*fraction, body = items.filter(item => item.top > 75);
      const crossing = body.filter(item => item.x < x-5 && item.x+item.width > x+5).length;
      const left = body.filter(item => item.x+item.width <= x+5 && item.str.length > 10 && !dateLine(item.str));
      const right = body.filter(item => item.x >= x-5 && item.str.length > 10 && !dateLine(item.str));
      if (left.length >= 6 && right.length >= 6 && crossing <= Math.max(1,body.length*0.04) && crossing < best) {cut=x;best=crossing;}
    }
    let lines;
    if (cut === null) lines = rows(items);
    else {
      const header = items.filter(item => item.top <= 75);
      const body = items.filter(item => item.top > 75);
      lines = [...rows(header),...rows(body.filter(item => item.x < cut)),...rows(body.filter(item => item.x >= cut))];
    }
    // A link belongs to the row whose glyphs contain the link's vertical centre and overlap it horizontally.
    // URLs already visible on that row (with or without scheme/www) are not repeated.
    const bare = value => String(value).toLowerCase().replace(/^(?:mailto:|https?:\/\/)?(?:www\.)?/,'').replace(/[/?#]+$/,'');
    for (const link of page.links) {
      if (!link.url || !/https?:|mailto:/i.test(link.url)) continue;
      const [x0,y0,x1,y1] = link.rect, cy = (y0+y1)/2;
      let row = null, bestOverlap = 0;
      for (const line of lines) {
        const overlap = line.items.reduce((sum,item) => item.y-item.height*0.3 <= cy && cy <= item.y+item.height*0.9 ? sum+Math.max(0,Math.min(item.x+item.width,x1)-Math.max(item.x,x0)) : sum,0);
        if (overlap > bestOverlap) { bestOverlap = overlap; row = line; }
      }
      const url = link.url.replace(/^mailto:/i,'');
      if (row && !row.text.toLowerCase().replace(/\s+/g,'').includes(bare(url))) row.text += ' | ' + url;
    }
    return { columns:cut === null?1:2, lines:lines.map(({text,top,height,items}) => ({text,top,height,itemIndexes:items.map(item=>item.index)})) };
  }
  async function extractDocument(file, dependencies = {}) {
    if (!file.size || file.size > 8*1024*1024) throw new Error('Choose a nonempty resume up to 8 MB.');
    if (!/\.pdf$/i.test(file.name)) {
      const text = await globalThis.ApplyKitResumeText.extract(file);
      return { parser:'docx-text',rawText:text,text,pages:[],hyperlinks:[],warnings:[],createdAt:new Date().toISOString() };
    }
    const data = new Uint8Array(await file.arrayBuffer());
    if (new TextDecoder().decode(data.subarray(0,5)) !== '%PDF-') throw new Error('This file is not a valid PDF.');
    const base = dependencies.baseUrl || globalThis.chrome?.runtime?.getURL('vendor/pdfjs/') || new URL('./vendor/pdfjs/',dependencies.moduleUrl || globalThis.location?.href).href;
    const pdfjs = dependencies.pdfjs || await import(base+'pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = base+'pdf.worker.mjs';
    const task = pdfjs.getDocument({ data,isEvalSupported:false,enableXfa:false,disableAutoFetch:true,
      cMapUrl:base+'cmaps/',cMapPacked:true,standardFontDataUrl:base+'standard_fonts/',useSystemFonts:true });
    const timeout = setTimeout(() => task.destroy(),30000);
    try {
      const pdf = await task.promise;
      if (pdf.numPages > 50) throw new Error('Import resumes with 50 pages or fewer.');
      const pages = [], hyperlinks = []; let count = 0, characters = 0;
      for (let number = 1;number <= pdf.numPages;number++) {
        const page = await pdf.getPage(number), viewport = page.getViewport({scale:1});
        const content = await page.getTextContent({includeMarkedContent:false}), annotations = await page.getAnnotations({intent:'display'});
        const items = content.items.filter(item => typeof item.str === 'string').map((item,index) => {
          const point = viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
          return {index,str:normalize(item.str),originalStr:item.str,x:item.transform[4],y:item.transform[5],top:point[1],width:item.width,height:Math.max(item.height,Math.abs(item.transform[3]),1),fontName:item.fontName,dir:item.dir,hasEOL:item.hasEOL,transform:[...item.transform]};
        });
        count += items.length; characters += items.reduce((n,item) => n+item.str.length,0);
        if (count > 100000 || characters > 1000000) throw new Error('Expanded resume text is too large to import safely.');
        const links = annotations.filter(item => item.subtype === 'Link' && typeof item.url === 'string' && item.url.length < 4096 && /^(https?:|mailto:)/i.test(item.url)).map(item => ({url:item.url,rect:[...(item.rect||[])],page:number}));
        hyperlinks.push(...links);
        const record = {number,width:viewport.width,height:viewport.height,rotation:viewport.rotation,fonts:content.styles,items,links};
        record.readingOrder = reconstruct(record);pages.push(record);page.cleanup();
      }
      const rawText = pages.map(page=>page.items.map(item=>item.originalStr+(item.hasEOL?'\n':' ')).join('')).join('\n\f\n');
      const text = pages.map(page=>page.readingOrder.lines.map(line=>line.text).filter(line=>!/^page \d+(?: of \d+)?$/i.test(line)).join('\n')).join('\n\f\n').trim();
      if (text.replace(/\W/g,'').length < 15) throw new Error('No usable text layer was found. This may be a scanned PDF. Use OCR on your device, upload DOCX, or paste its text. The original PDF remains in your library.');
      return {parser:'pdfjs-'+pdfjs.version,rawText,text,pages,hyperlinks,warnings:pages.some(page=>page.readingOrder.columns>1)?['Multiple columns were detected; review section order and dates.']:[],createdAt:new Date().toISOString()};
    } finally {clearTimeout(timeout);await task.destroy();}
  }
  const api = {extractDocument,reconstruct,rows,normalize};globalThis.ApplyKitPDF = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
