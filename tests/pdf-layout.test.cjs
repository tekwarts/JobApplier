const {test}=require('node:test');const assert=require('node:assert/strict');const {File}=require('node:buffer');const {pathToFileURL}=require('node:url');const path=require('node:path');
const layout=require('../extension/pdf-layout.js'),legacy=require('../extension/resume-text.js'),fixtures=require('./resume-fixtures.cjs');globalThis.ApplyKitResumeText=legacy;
// No canvas is rendered by these text-only tests. PDF.js needs the browser type at import.
globalThis.DOMMatrix ||= class DOMMatrix {};
async function dependencies(){return {pdfjs:await import('../extension/vendor/pdfjs/pdf.mjs'),baseUrl:pathToFileURL(path.resolve('extension/vendor/pdfjs')+path.sep).href};}
test('the bundled PDF.js parses real compressed PDF bytes and preserves pages, fonts and coordinates',async()=>{
 const result=await layout.extractDocument(new File([fixtures.pdf()], 'resume.pdf',{type:'application/pdf'}),await dependencies());
 assert.match(result.parser,/^pdfjs-6/);assert.equal(result.pages.length,1);assert.match(result.text,/Avery Chen/);assert.ok(result.pages[0].items[0].transform.length===6);assert.ok(result.pages[0].items[0].fontName);assert.ok(result.rawText.includes('Avery'));
});
test('logical reading order separates sustained columns but not right-aligned dates',()=>{
 const item=(str,x,top,width=150,index=0)=>({str,x,y:800-top,top,width,height:12,index});
 const left=Array.from({length:8},(_,i)=>item(i?'Left experience description '+i:'WORK EXPERIENCE',40,110+i*20,150,i));
 const right=Array.from({length:8},(_,i)=>item(i?'Right education description '+i:'EDUCATION',340,110+i*20,170,i+8));
 const result=layout.reconstruct({width:612,items:[item('Avery Chen',40,30),...left,...right],links:[]});assert.equal(result.columns,2);assert.equal(result.lines[1].text,'WORK EXPERIENCE');assert.equal(result.lines[9].text,'EDUCATION');
 const dates=left.map((_,i)=>item('Jan 2020 - Dec 2022',440,110+i*20,130,i+8));const single=layout.reconstruct({width:612,items:[...left,...dates],links:[]});assert.equal(single.columns,1);assert.match(single.lines[0].text,/WORK EXPERIENCE.*2020/);
});
test('embedded hyperlink annotations are attached to the corresponding visible text',()=>{
 const result=layout.reconstruct({width:612,items:[{str:'LinkedIn',x:40,y:750,top:50,width:60,height:12,index:0}],links:[{url:'https://linkedin.com/in/example',rect:[40,745,100,765]}]});assert.match(result.lines[0].text,/LinkedIn \| https:\/\/linkedin/);
});
test('ligatures normalize without destroying the preserved original string',()=>assert.equal(layout.normalize('ofﬁce ﬂow\u00a0engineer'),'office flow engineer'));
test('empty text-layer PDFs report OCR/manual recovery without changing the original file',async()=>{
 const file=new File([fixtures.pdf('     ')],'scanned.pdf',{type:'application/pdf'});const original=await file.arrayBuffer(),deps=await dependencies();await assert.rejects(()=>layout.extractDocument(file,deps),/usable text/);assert.deepEqual(await file.arrayBuffer(),original);
});
test('actual PDF annotation URLs survive extraction when the visible text is only a label',async()=>{
 const result=await layout.extractDocument(new File([fixtures.pdf('LinkedIn\nAvery Chen\navery@example.test',true,{hyperlink:true})],'linked.pdf',{type:'application/pdf'}),await dependencies());
 assert.equal(result.hyperlinks[0].url,'https://linkedin.com/in/synthetic-avery');assert.ok(result.pages[0].links[0].rect.length===4);assert.match(result.text,/linkedin.com\/in\/synthetic-avery/);
});
