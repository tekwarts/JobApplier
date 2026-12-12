const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function harness({enabled=true,granted=true,signedOut=false}={}){
 const listeners=[],registrations=[],external=[];
 const state={applicationPreferences:{automatic:{enabled}},profiles:[{id:'java',name:'Java',resumeId:'java-pdf'},{id:'python',name:'Python',resumeId:'python-pdf'}],selectedProfile:'java',resumeSelections:{java:'alternate-pdf'}};
 const chrome={runtime:{id:'fixture',getURL:p=>'chrome-extension://fixture/'+p,onMessage:{addListener:fn=>listeners.push(fn)},onMessageExternal:{addListener:fn=>external.push(fn)},getManifest:()=>({version:'4.0.0'})},storage:{local:{setAccessLevel:async()=>{},get:async()=>state,set:async update=>Object.assign(state,update)}},permissions:{getAll:async()=>({origins:granted?['https://jobs.ashbyhq.com/*']:[]}),contains:async()=>granted},scripting:{getRegisteredContentScripts:async()=>[],unregisterContentScripts:async()=>{},registerContentScripts:async values=>registrations.push(...values)},tabs:{onUpdated:{addListener(){}},onRemoved:{addListener(){}},query:async()=>[],sendMessage:async()=>{}}};
 const session={};chrome.storage.session={get:async key=>({[key]:session[key]}),set:async update=>Object.assign(session,update),remove:async keys=>[].concat(keys).forEach(k=>delete session[k])};
 const context=vm.createContext({chrome,console,URL,crypto:globalThis.crypto});context.importScripts=(...names)=>names.forEach(n=>vm.runInContext(fs.readFileSync('extension/'+n,'utf8'),context));vm.runInContext(fs.readFileSync('extension/background.js','utf8'),context);
 if(!signedOut)context.signedIn=async()=>true;
 context.ApplyKitResumeStore.get=async id=>({id,name:id+'.pdf',type:'application/pdf',size:3,data:'YWJj'});
 const sender={id:'fixture',tab:{id:7},url:'https://jobs.ashbyhq.com/example/application'};
 const request=(message,from=sender)=>new Promise(resolve=>{let pending=false;for(const l of listeners)if(l(message,from,resolve)===true)pending=true;if(!pending)resolve();});context.ApplyKitResumeStore.list=async()=>[{id:'java-pdf',name:'java-pdf.pdf'}];const ext=(message,from)=>new Promise(resolve=>{let pending=false;for(const l of external)if(l(message,from,resolve)===true)pending=true;if(!pending)resolve();});return{state,registrations,request,sender,session,ext,chrome};
}
test('persistent automatic content scripts register only for explicitly granted sites',async()=>{
 const h=harness();await h.request({type:'application:sync-auto'},{id:'fixture',url:'chrome-extension://fixture/you.html'});
 assert.equal(h.registrations.at(-1).allFrames,true);assert.deepEqual(Array.from(h.registrations.at(-1).matches),['https://jobs.ashbyhq.com/*']);assert.ok(h.registrations.at(-1).js.includes('auto-bootstrap.js'));
});
test('automatic broker returns only selected profile and its selected original file',async()=>{
 const h=harness(),r=await h.request({type:'application:auto-profile',profileId:'python',resumeId:'python-pdf'});
 assert.equal(r.ok,true);assert.equal(r.result.profile.id,'java');assert.equal(r.result.resume.id,'alternate-pdf');assert.equal(r.result.resume.data,'YWJj');assert.equal(r.result.profile.city,'');assert.equal(r.result.profile.country,'United States');
});
test('automatic broker: fills by itself on every site; only global off asks first; a paused site is paused',async()=>{
 const h=harness({enabled:false});const off=(await h.request({type:'application:auto-profile',key:'Ashby'})).result;assert.equal(off.enabled,true);assert.equal(off.auto,false,'automatic filling off means the Capsule asks first');
 h.state.applicationPreferences={automatic:{enabled:true,disabledSites:['jobs.ashbyhq.com']}};const paused=(await h.request({type:'application:auto-profile'})).result;assert.equal(paused.enabled,false);assert.equal(paused.reason,'site');
 assert.equal((await h.request({type:'application:enable-site'})).result.enabled,true);assert.deepEqual(h.state.applicationPreferences.automatic.disabledSites,[]);
 assert.equal((await h.request({type:'application:auto-profile',key:'Ashby'})).result.auto,true,'a new platform fills by itself');
 assert.equal((await h.request({type:'application:fill-trust',key:'Ashby',auto:false})).result.auto,false);
 assert.equal((await h.request({type:'application:auto-profile',key:'Ashby'})).result.auto,true,'an old "Not now" on a platform no longer stops it');
 h.state.applicationPreferences={automatic:{enabled:true,mode:'ask'}};assert.equal((await h.request({type:'application:auto-profile',key:'Lever'})).result.auto,true,'an old "ask first" mode is ignored');
});
test('automatic data access rejects ungranted origins and foreign senders',async()=>{
 const h=harness({granted:false});assert.equal((await h.request({type:'application:auto-profile'})).ok,false);
 const g=harness();assert.equal((await g.request({type:'application:auto-profile'},{...g.sender,id:'other-extension'})).ok,false);
});
test('saving an answer is explicit and cannot save legal authorizations',async()=>{
 const h=harness();assert.equal((await h.request({type:'application:save-answer',question:'I authorize a background check',answer:'Yes'})).ok,false);
 assert.equal(h.state.profiles[0].applicationPreferences,undefined);
 assert.equal((await h.request({type:'application:save-answer',question:'Which office?',answer:'Toronto',country:'Canada'})).ok,true);assert.equal(h.state.profiles[0].applicationPreferences.answers[0].answer,'Toronto');assert.equal(h.state.profiles[1].applicationPreferences,undefined);
});
test('Workday login is given only to Workday sites, never with profile data, and only when saved and enabled',async()=>{
 const h=harness(),wd={...h.sender,url:'https://acme.wd3.myworkdayjobs.com/en-US/careers/login'};
 assert.equal((await h.request({type:'application:workday-credentials'},wd)).result,null,'nothing saved yet');
 h.state.workdayAccount={email:'',password:'S3cret!',enabled:true,autoCreate:true};h.state.profiles[0].email='java@example.com';
 assert.deepEqual({...(await h.request({type:'application:workday-credentials'},wd)).result},{email:'java@example.com',password:'S3cret!',autoCreate:true});
 assert.equal((await h.request({type:'application:workday-credentials'})).ok,false,'non-Workday host is refused');
 assert.equal(JSON.stringify((await h.request({type:'application:auto-profile'},wd)).result).includes('S3cret!'),false,'profile payload never carries the password');
 h.state.workdayAccount.enabled=false;assert.equal((await h.request({type:'application:workday-credentials'},wd)).result,null);
});
test('application tracking keeps one record per job and freezes the profile once submitted',async()=>{
 const h=harness(),wd={...h.sender,url:'https://acme.wd3.myworkdayjobs.com/en-US/careers/job/X/apply'};
 const job={key:'acme.wd3.myworkdayjobs.com/en-US/careers/job/X',url:'https://acme.wd3.myworkdayjobs.com/en-US/careers/job/X',company:'Acme',jobTitle:'Engineer',platform:'Workday'};
 assert.equal((await h.request({type:'application:track',job},wd)).result.status,'In progress');
 await h.request({type:'application:track',job},wd);assert.equal(h.state.applications.length,1);
 assert.equal(h.state.applications[0].profileName,'Java');assert.equal(h.state.applications[0].appliedAt,'');
 assert.equal((await h.request({type:'application:track',job:{...job,submitted:true}},wd)).result.status,'Submitted');
 assert.match(h.state.applications[0].appliedAt,/^\d{4}-\d{2}-\d{2}$/);
 h.state.selectedProfile='python';await h.request({type:'application:track',job:{...job,jobTitle:'Renamed'}},wd);
 assert.equal(h.state.applications[0].profileName,'Java','submitted record keeps the profile that was used');assert.equal(h.state.applications[0].jobTitle,'Engineer');
 assert.equal((await h.request({type:'application:track',job:{...job,key:'',url:'javascript:alert(1)'}},wd)).ok,false);
});

test('a tab filled from the popup reports its application even without automatic access or with automatic filling off',async()=>{
 const job={key:'jobs.ashbyhq.com/example',url:'https://jobs.ashbyhq.com/example',company:'Example',jobTitle:'Engineer',platform:'Ashby'};
 for(const options of [{granted:false}]){
  const h=harness(options);
  await h.request({type:'application:track',job});assert.equal(h.state.applications,undefined,'no popup fill yet: nothing is recorded');
  h.session['applykit:track:7']={origin:'https://jobs.ashbyhq.com',profileId:'java',resumeId:'java-pdf',expiresAt:Date.now()+60000};
  assert.equal((await h.request({type:'application:track',job})).result.status,'In progress');
  assert.equal((await h.request({type:'application:track',job:{...job,submitted:true}})).result.status,'Submitted');
  assert.equal(h.state.applications[0].profileName,'Java');assert.equal(h.state.applications[0].resumeName,'java-pdf.pdf');
  await h.request({type:'application:track',job:{...job,key:'other'}},{...h.sender,url:'https://evil.example/apply'});assert.ok(!h.state.applications.some(a=>a.key==='other'),'another origin in the tab is refused');
  h.session['applykit:track:7'].expiresAt=Date.now()-1;await h.request({type:'application:track',job:{...job,key:'later'}});assert.ok(!h.state.applications.some(a=>a.key==='later'),'expired records are refused');
 }
});
// 3.1: the résumé version is chosen per job, per tab, and never changes the global default.
test('profile choice: title match, per-tab picks, frames share the tab, tracking records what was used',async()=>{
 const h=harness();h.state.profiles=[{id:'java',name:'Backend Engineer-Alex',resumeId:'java-pdf'},{id:'ml',name:'AI Engineer-Alex',resumeId:'ml-pdf'}];h.state.resumeSelections={};h.state.applications=[];
 const top={...h.sender,frameId:0},frame={...h.sender,frameId:3,url:'https://jobs.ashbyhq.com/embed/form'},other={...h.sender,frameId:0,tab:{id:8}};
 let r=(await h.request({type:'application:auto-profile',job:{key:'jobs.ashbyhq.com/acme/1',title:'LLM Engineer'}},top)).result;
 assert.equal(r.profile.id,'ml');assert.equal(r.choice.reason,'match');assert.equal(r.resume.id,'ml-pdf');
 assert.equal((await h.request({type:'application:auto-profile'},frame)).result.profile.id,'ml','an embedded frame uses its tab\'s job');
 assert.equal((await h.request({type:'application:auto-profile',job:{key:'jobs.ashbyhq.com/acme/2',title:'Software Developer'}},other)).result.choice.reason,'default');
 // Picking on tab 7 affects tab 7 only and keeps the default.
 assert.equal((await h.request({type:'application:select-profile',profileId:'java'},top)).ok,true);
 assert.equal(h.state.selectedProfile,'java');
 r=(await h.request({type:'application:auto-profile',job:{key:'jobs.ashbyhq.com/acme/1',title:'LLM Engineer'}},top)).result;assert.equal(r.profile.id,'java');assert.equal(r.choice.reason,'picked');
 h.state.selectedProfile='ml';
 assert.equal((await h.request({type:'application:auto-profile',job:{key:'jobs.ashbyhq.com/acme/1',title:'LLM Engineer'}},top)).result.profile.id,'java','a pick outlives a default change');
 assert.equal(h.state.profilePicks[0].title,'LLM Engineer');assert.equal(h.state.profilePicks[0].profileId,'java');
 // Tracking records the version this tab used, and a later visit to the same job keeps it.
 await h.request({type:'application:track',job:{key:'jobs.ashbyhq.com/acme/1',jobTitle:'LLM Engineer',company:'Acme'}},top);
 assert.equal(h.state.applications[0].profileId,'java');
 const fresh={...h.sender,frameId:0,tab:{id:9}};
 r=(await h.request({type:'application:auto-profile',job:{key:'jobs.ashbyhq.com/acme/1',title:'LLM Engineer'}},fresh)).result;assert.equal(r.profile.id,'java');assert.equal(r.choice.reason,'same-job');
 // Another job in the same tab decides afresh.
 r=(await h.request({type:'application:auto-profile',job:{key:'jobs.ashbyhq.com/acme/3',title:'Machine Learning Engineer'}},top)).result;assert.equal(r.profile.id,'ml');
});
test('with two or more profiles a new application asks which profile; once chosen for this job, or with one profile, it fills',async()=>{
 const h=harness();
 assert.equal((await h.request({type:'application:auto-profile',key:'Ashby'})).result.ask,true,'two profiles: ask first');
 await h.request({type:'application:select-profile',profileId:'python',learn:false});
 const next=(await h.request({type:'application:auto-profile',key:'Ashby'})).result;
 assert.equal(next.ask,false,'chosen for this job: go on');assert.equal(next.profile.id,'python');
 // A job started before with a profile still asks at the start (the choice is per tab).
 const again=harness();again.state.applications=[{key:'https://jobs.ashbyhq.com/example',profileId:'python',status:'In progress'}];
 assert.equal((await again.request({type:'application:auto-profile',key:'Ashby',job:{key:'https://jobs.ashbyhq.com/example',title:'Engineer'}},{...again.sender,frameId:0})).result.ask,true,'same job, new start: ask');
 const one=harness();await new Promise(r=>setTimeout(r,50));one.state.profiles=[one.state.profiles.find(x=>x.id==='java')];// after the bundled profiles are seeded
 assert.equal((await one.request({type:'application:auto-profile',key:'Ashby'})).result.ask,false,'one profile: fill at once');
 const withSample=harness();await new Promise(r=>setTimeout(r,50));withSample.state.profiles=withSample.state.profiles.filter(x=>x.id!=='python');
 assert.ok(withSample.state.profiles.length>=2,'own profile plus the bundled sample');
 assert.equal((await withSample.request({type:'application:auto-profile',key:'Ashby'})).result.ask,false,'the bundled sample profile does not count');
});
test('the website may only ask whether JobFiller is installed and open a few JobFiller pages',async()=>{
 const h=harness();h.chrome.tabs={...(h.chrome.tabs||{}),query:async()=>[],create:async t=>{h.opened=t.url;},update:async()=>{}};h.chrome.windows={update:async()=>{}};
 const site={origin:'https://jobfiller.app',url:'https://jobfiller.app/welcome'};
 const ping=await h.ext({type:'site:ping'},site);assert.equal(ping.ok,true);assert.equal(ping.version,'4.0.0');assert.equal(typeof ping.hasProfile,'boolean');assert.equal(ping.profiles,undefined);
 assert.equal((await h.ext({type:'site:open',page:'profiles/new'},site)).ok,true);assert.match(h.opened,/app\/window\.html#profiles\/new$/);
 assert.equal((await h.ext({type:'site:open',page:'../../evil'},site)).ok,false,'only listed pages');
 assert.equal((await h.ext({type:'site:ping'},{origin:'https://evil.example',url:'https://evil.example/'})).ok,false,'other sites are refused');
 assert.equal((await h.ext({type:'application:auto-profile'},site)).ok,false,'nothing else is reachable from the site');
});

test('signed out of JobFiller: pages get no profile, the dock asks to sign in, and the popup fill refuses',async()=>{
 const {request}=harness({signedOut:true});
 const reply=await request({type:'application:auto-profile',key:'Ashby'});
 assert.deepEqual({...reply.result},{enabled:false,reason:'signin'});assert.equal(JSON.stringify(reply).includes('Java'),false);
 const login=await request({type:'application:workday-credentials'},{id:'fixture',tab:{id:7},url:'https://acme.wd1.myworkdayjobs.com/en-US/careers/apply'});
 assert.deepEqual({...login.result},{enabled:false,reason:'signin'});
 const fill=await request({type:'application:fill',tabId:7,profileId:'java'},{id:'fixture',url:'chrome-extension://fixture/app/panel.html'});
 assert.equal(fill.ok,false);assert.match(fill.error,/Sign in/);
});

test('the bundled sample profile never wins over your own profile, unless you pick it for the job',async()=>{
 const h=harness();h.state.profiles=[{id:'mock-alex-morgan',name:'Senior Data Engineer',resumeId:'mock-pdf'},{id:'mine',name:'Senior Software Engineer',resumeId:'mine-pdf'}];
 h.state.selectedProfile='mock-alex-morgan';h.state.resumeSelections={};h.state.applications=[{key:'jobs.ashbyhq.com/acme/1',profileId:'mock-alex-morgan',status:'In progress'}];
 const top={...h.sender,frameId:0};
 let r=(await h.request({type:'application:auto-profile',job:{key:'jobs.ashbyhq.com/acme/1',title:'Senior AI Data Platform Engineer'}},top)).result;
 assert.equal(r.profile.id,'mine');assert.equal(r.ask,false);
 await h.request({type:'application:select-profile',profileId:'mock-alex-morgan'},top);
 r=(await h.request({type:'application:auto-profile',job:{key:'jobs.ashbyhq.com/acme/1',title:'Senior AI Data Platform Engineer'}},top)).result;
 assert.equal(r.profile.id,'mock-alex-morgan');assert.equal(r.choice.reason,'picked');
});
