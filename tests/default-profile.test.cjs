const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const seed=require('../extension/default-profile.js');
async function boot(initial){
  const state=JSON.parse(JSON.stringify(initial));
  const chrome={runtime:{id:'fixture',getURL:p=>'chrome-extension://fixture/'+p,onMessage:{addListener(){}}},storage:{local:{setAccessLevel:async()=>{},get:async()=>state,set:async update=>Object.assign(state,update)}},permissions:{getAll:async()=>({origins:[]}),contains:async()=>false},scripting:{getRegisteredContentScripts:async()=>[],unregisterContentScripts:async()=>{},registerContentScripts:async()=>{}},tabs:{onRemoved:{addListener(){}},query:async()=>[],sendMessage:async()=>{}}};
  const context=vm.createContext({chrome,console,URL});context.importScripts=(...names)=>names.forEach(n=>vm.runInContext(fs.readFileSync('extension/'+n,'utf8'),context));
  vm.runInContext(fs.readFileSync('extension/background.js','utf8'),context);
  await new Promise(resolve=>setTimeout(resolve,20));return state;
}
test('first run seeds the mock US profile and selects it',async()=>{
  const state=await boot({});
  assert.deepEqual(Array.from(state.profiles,p=>p.id),['mock-alex-morgan']);
  assert.equal(state.selectedProfile,'mock-alex-morgan');assert.equal(state.defaultProfileSeeded,seed.seedVersion);
  const p=state.profiles[0];assert.equal(p.country,'United States');assert.match(p.summary,/MOCK/);
});
test('an existing install keeps its profiles and selection; nothing is added or overwritten',async()=>{
  const own={id:'own',name:'Own',phone:'mine'};
  const state=await boot({profiles:[own,{...seed.profile,phone:'edited'}],selectedProfile:'own',defaultProfileSeeded:11});
  assert.deepEqual(Array.from(state.profiles,p=>p.id),['own','mock-alex-morgan']);
  assert.equal(state.profiles[1].phone,'edited');assert.equal(state.selectedProfile,'own');
});
test('a bundled profile deleted after an earlier seed is not recreated',async()=>{
  const state=await boot({profiles:[{id:'own',name:'Own'}],selectedProfile:'own',defaultProfileSeeded:11});
  assert.deepEqual(Array.from(state.profiles,p=>p.id),['own']);
});
test('seeded profiles pass the history validation',()=>{
  const model=require('../extension/profile-model.js');
  for(const profile of seed.profiles){model.validateHistory('work',profile.workHistory);model.validateHistory('education',profile.education);}
});
test('the bundled profile is made up and US-based',()=>{
  for(const p of seed.profiles){assert.match(p.email,/@example\.com$/);assert.equal(p.country,'United States');assert.match(p.phone,/555-01\d\d/);}
});
