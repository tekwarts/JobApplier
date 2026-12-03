const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function fixture() {
  let listener,observerCallback;const calls=[],timers=new Map();let timerId=0;
  const context=vm.createContext({
    chrome:{runtime:{id:'extension',onMessage:{addListener(fn){listener=fn;},removeListener(){}}}},
    ApplyKitFormEngine:{async fill(profile,resume,opts,state){calls.push({profile,opts,state});return {filled:['First name']};},all:()=>[]},
    document:{documentElement:{}},MutationObserver:class{constructor(fn){observerCallback=fn;}observe(){}disconnect(){}},
    setTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,ms});return id;},clearTimeout(id){timers.delete(id);},console
  });
  vm.runInContext(fs.readFileSync('extension/content.js','utf8'),context);
  const send=message=>new Promise(resolve=>{const pending=listener(message,{id:'extension'},resolve);if(pending!==true)resolve(undefined);});
  const flush=async()=>{const items=[...timers].filter(([,v])=>v.ms<=250);for(const [id,v] of items){timers.delete(id);v.fn();}await new Promise(resolve=>setImmediate(resolve));};
  return {send,calls,flush,mutation:()=>observerCallback?.()};
}
test('auto-fill observes dependent fields while progressive passes never overwrite',async()=>{
  const app=fixture();await app.send({type:'applykit:fill',profile:{id:'p'},auto:true,overwrite:true});
  assert.equal(app.calls.length,1);await app.flush();assert.equal(app.calls[1].opts.progressive,true);assert.equal(app.calls[1].opts.overwrite,false);
  app.mutation();await app.flush();assert.equal(app.calls.length,3);
  await app.send({type:'applykit:stop'});app.mutation();await app.flush();assert.equal(app.calls.length,3);
});
test('a one-time fill does not install automatic filling',async()=>{
  const app=fixture();await app.send({type:'applykit:fill',profile:{id:'p'},auto:false});await app.flush();assert.equal(app.calls.length,1);
});
