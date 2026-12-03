const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function store(outcome) {
  let closes = 0;
  const db = {close(){closes++;},objectStoreNames:{contains:()=>true},transaction(){
    const tx = { objectStore(){return {get(){const req={};queueMicrotask(()=>{if(outcome==='abort'){tx.error=new Error('disk quota');tx.onabort();}else{req.result={id:'resume'};tx.oncomplete();}});return req;}};}};return tx;
  }};
  const indexedDB={open(){const req={result:db};queueMicrotask(()=>{if(outcome==='blocked'){req.onblocked();req.onsuccess();}else if(outcome==='error'){req.error=new Error('Access denied');req.onerror();}else req.onsuccess();});return req;}};
  const context=vm.createContext({indexedDB});vm.runInContext(fs.readFileSync('extension/resume-store.js','utf8'),context);
  return {api:context.ApplyKitResumeStore,closes:()=>closes};
}
test('IndexedDB commit completes before file reads resolve and connections close', async()=>{
  const s=store();assert.equal((await s.api.get('resume')).id,'resume');assert.equal(s.closes(),1);
});
test('blocked databases, unavailable storage, and aborted transactions explain their cause',async()=>{
  const blocked=store('blocked');await assert.rejects(()=>blocked.api.get('r'),/Close other management tabs/);assert.equal(blocked.closes(),1);
  await assert.rejects(()=>store('error').api.get('r'),/Access denied/);
  const aborted=store('abort');await assert.rejects(()=>aborted.api.get('r'),/disk quota/);assert.equal(aborted.closes(),1);
});
test('invalid files are rejected before opening storage',()=>{
  assert.throws(()=>store().api.save({id:'r',name:'resume.pdf',data:'abc',size:NaN}),/up to 8 MB/);
  assert.throws(()=>store().api.save({id:'r',name:'resume.pdf',data:'<script>',size:8}),/up to 8 MB/);
});
