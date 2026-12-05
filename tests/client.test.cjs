const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function client(sendMessage = async () => undefined) {
  const saved = new Map(), context = vm.createContext({ chrome: { runtime: { id: 'extension', sendMessage } }, ApplyKitResumeStore: {
    async list() { return [...saved.values()]; }, async get(id) { return saved.get(id); }, async save(r) { saved.set(r.id,r); }, async remove(id) { saved.delete(id); }
  } });
  vm.runInContext(fs.readFileSync('extension/client.js','utf8'),context); return context.ApplyKitClient;
}
test('resume file operations bypass the worker completely', async () => {
  const api=client(async()=>{throw new Error('worker must not be used');});
  await api.request({type:'resume:save',resume:{id:'r',name:'resume.pdf'}});
  assert.equal((await api.request({type:'resume:list'}))[0].name,'resume.pdf');
  assert.equal((await api.request({type:'resume:download',id:'r'})).id,'r');
  await api.request({type:'resume:delete',id:'r'}); assert.equal((await api.request({type:'resume:list'})).length,0);
});
test('empty worker responses and worker exceptions have actionable errors', async()=>{
  await assert.rejects(()=>client().request({type:'application:fill'}),/background worker did not reply.*Reload/);
  await assert.rejects(()=>client(async()=>{throw new Error('Extension context invalidated');}).request({type:'application:fill'}),/Reload JobFiller.*Extension context invalidated/);
  await assert.rejects(()=>client(async()=>({ok:false,error:'Choose a profile'})).request({type:'application:fill'}),/Choose a profile/);
});
