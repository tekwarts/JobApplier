const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const seed=require('../extension/default-profile.js');
async function boot(initial){
  const state=JSON.parse(JSON.stringify(initial));
  const chrome={runtime:{id:'fixture',getURL:p=>'chrome-extension://fixture/'+p,onMessage:{addListener(){}}},storage:{local:{setAccessLevel:async()=>{},get:async()=>state,set:async update=>Object.assign(state,update)}},permissions:{getAll:async()=>({origins:[]}),contains:async()=>false},scripting:{getRegisteredContentScripts:async()=>[],unregisterContentScripts:async()=>{},registerContentScripts:async()=>{}},tabs:{onRemoved:{addListener(){}},query:async()=>[],sendMessage:async()=>{}}};
  const context=vm.createContext({chrome,console,URL});context.importScripts=(...names)=>names.forEach(n=>vm.runInContext(fs.readFileSync('extension/'+n,'utf8'),context));
  vm.runInContext(fs.readFileSync('extension/background.js','utf8'),context);
  await new Promise(resolve=>setTimeout(resolve,20));return state;
}
test('first run seeds the default and mock profiles and selects the default',async()=>{
  const state=await boot({});
  assert.deepEqual(Array.from(state.profiles,p=>p.id),['default-eddie-li','mock-alex-morgan']);
  assert.equal(state.selectedProfile,'default-eddie-li');assert.equal(state.defaultProfileSeeded,seed.seedVersion);
});
test('upgrading from seed v1 adds the mock profile without overwriting edits or the selection',async()=>{
  const edited={...seed.profile,phone:'edited'};
  const state=await boot({profiles:[edited,{id:'own',name:'Own'}],selectedProfile:'own',defaultProfileSeeded:1});
  assert.equal(state.profiles.find(p=>p.id==='default-eddie-li').phone,'edited');
  assert.ok(state.profiles.some(p=>p.id==='mock-alex-morgan'));assert.equal(state.selectedProfile,'own');
});
test('a default profile deleted after an earlier seed is not recreated',async()=>{
  const state=await boot({profiles:[],defaultProfileSeeded:1});
  assert.deepEqual(Array.from(state.profiles,p=>p.id),['mock-alex-morgan']);
});
test('seeded profiles pass the options-page history validation',()=>{
  const model=require('../extension/profile-model.js');
  for(const profile of seed.profiles){model.validateHistory('work',profile.workHistory);model.validateHistory('education',profile.education);}
});
test('seed v3 adds language levels only to seeded profiles that have none',async()=>{
  const {languages,...withoutLanguages}=seed.profile;
  const state=await boot({profiles:[withoutLanguages,{...seed.profiles[1],languages:[{language:'Edited',overall:'Fluent'}]}],selectedProfile:'default-eddie-li',defaultProfileSeeded:2});
  assert.equal(state.profiles.find(p=>p.id==='default-eddie-li').languages[0].fluent,true);
  assert.equal(state.profiles.find(p=>p.id==='mock-alex-morgan').languages[0].language,'Edited');
});
test('seed v4 adds common-question answers without overwriting existing preferences',async()=>{
  const state=await boot({profiles:[{...seed.profile,applicationPreferences:{employment:{travelPercentage:10}}}],selectedProfile:'default-eddie-li',defaultProfileSeeded:3});
  const prefs=state.profiles[0].applicationPreferences;
  assert.equal(prefs.employment.travelPercentage,10);assert.equal(prefs.employment.businessTravel,true);
  assert.equal(prefs.countries.Canada.requiresSponsorship,false);
});
test('seed v6 fills conflict-of-interest fields only where unset',async()=>{
  const {knowsEmployee,...rest}=seed.profile;
  const state=await boot({profiles:[{...rest,relativesAtEmployer:'Yes'}],selectedProfile:'default-eddie-li',defaultProfileSeeded:5});
  assert.equal(state.profiles[0].relativesAtEmployer,'Yes');assert.equal(state.profiles[0].knowsEmployee,'No');
});
test('seed v9 switches unchanged veteran non-disclosure to No and keeps user edits',async()=>{
  const prefs={demographics:{VETERAN_STATUS:'non-disclosure',PROTECTED_VETERAN_STATUS:'Yes',MILITARY_SERVICE:'non-disclosure',DISABILITY_STATUS:'non-disclosure'}};
  const state=await boot({profiles:[{...seed.profile,applicationPreferences:prefs}],selectedProfile:'default-eddie-li',defaultProfileSeeded:8});
  const d=state.profiles[0].applicationPreferences.demographics;
  assert.equal(d.VETERAN_STATUS,'No');assert.equal(d.MILITARY_SERVICE,'No');assert.equal(d.PROTECTED_VETERAN_STATUS,'Yes');assert.equal(d.DISABILITY_STATUS,'non-disclosure');
});
