// UI pages are authenticated by their extension URL, including when opened in a tab.
importScripts('resume-store.js', 'resume-text.js', 'adapters.js', 'application-policy.js', 'question-engine.js', 'default-profile.js', 'profile-match.js', 'application-tracker.js', 'ai-extract.js', 'config.js', 'plans.js', 'account.js', 'sync.js', 'practice-candidate.js');
chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }).catch(error => console.error('JobFiller storage:', error.message));
const scripts = ['rules.js', 'history-rules.js', 'adapters.js', 'application-policy.js', 'question-engine.js', 'page-context.js', 'language-model.js', 'history-platforms.js', 'form-engine.js', 'application-tracker.js', 'content.js'];
// A popup fill lets that tab report its application to the dashboard for a while, even without automatic access.
const manualTrackKey = tabId => `applykit:track:${tabId}`;
const MANUAL_TRACK_MS = 2 * 60 * 60 * 1000;
const inFlight = new Map();
const sessionKey = tabId => `applykit:${tabId}`;
async function getSession(tabId) {
  if (!chrome.storage.session) return null;
  const key = sessionKey(tabId), state = (await chrome.storage.session.get(key))[key];
  if (!state || state.expiresAt <= Date.now()) { if (state) await chrome.storage.session.remove(key); return null; }
  return state;
}
async function frames(tabId, topUrl) {
  const found = chrome.webNavigation ? await chrome.webNavigation.getAllFrames({ tabId }) : null;
  return found?.length ? found : [{ frameId: 0, parentFrameId: -1, url: topUrl }];
}
async function targets(tabId, topUrl) {
  const list = await frames(tabId, topUrl), origin = new URL(topUrl).origin, eligible = [], notes = [];
  const inherited = (frame, visited = new Set()) => {
    if (!frame || visited.has(frame.frameId)) return null; visited.add(frame.frameId);
    if (/^https?:/.test(frame.url)) return new URL(frame.url);
    if (/^about:(blank|srcdoc)/.test(frame.url)) return inherited(list.find(f => f.frameId === frame.parentFrameId), visited);
    return null;
  };
  for (const frame of list) {
    const url = inherited(frame); if (!url) continue;
    if (frame.frameId === 0 || url.origin === origin) { eligible.push(frame); continue; }
    if (ApplyKitAdapters.detect(url.hostname) === 'Standard form') continue;
    if (await chrome.permissions?.contains({ origins: [url.origin + '/*'] })) eligible.push(frame);
    else notes.push(`Embedded ${ApplyKitAdapters.detect(url.hostname)} form needs access. Click Enable embedded ATS forms in the popup, then fill again, or open the form directly.`);
  }
  return { eligible, notes };
}
async function performFill(message) {
  if (!await signedIn()) throw new Error('Sign in to JobFiller to fill applications.');
  const { profiles = [] } = await chrome.storage.local.get('profiles');
  const profile = profiles.find(p => p.id === message.profileId);
  if (!profile) throw new Error('Choose a saved profile first.');
  const resume = message.resumeId ? await ApplyKitResumeStore.get(message.resumeId) : null;
  if (message.resumeId && !resume) throw new Error('That resume was deleted. Choose another.');
  const tab = await chrome.tabs.get(message.tabId);
  if (!/^https?:/.test(tab.url || '')) throw new Error('Open a job application on an HTTP or HTTPS page first.');
  if (message.expectedOrigin && new URL(tab.url).origin !== message.expectedOrigin) return null;
  const expiresAt = message.expiresAt || Date.now() + 15 * 60 * 1000;
  if (message.auto && chrome.storage.session) await chrome.storage.session.set({ [sessionKey(tab.id)]: { origin: new URL(tab.url).origin, profileId: profile.id, resumeId: resume?.id || '', expiresAt } });
  else if (chrome.storage.session) await chrome.storage.session.remove(sessionKey(tab.id));
  if (chrome.storage.session) await chrome.storage.session.set({ [manualTrackKey(tab.id)]: { origin: new URL(tab.url).origin, profileId: profile.id, resumeId: resume?.id || '', expiresAt: Date.now() + MANUAL_TRACK_MS } });
  const { eligible, notes } = await targets(tab.id, tab.url);
  const results = await Promise.allSettled(eligible.map(async frame => {
    await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frame.frameId] }, files: ['react-select-bridge.js'], world: 'MAIN' }).catch(() => {});
    const injection = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frame.frameId] }, files: scripts });
    const documentId = injection?.find(r => r.frameId === frame.frameId)?.documentId;
    const report = await chrome.tabs.sendMessage(tab.id, { type: 'applykit:fill', profile, resume, overwrite: message.overwrite === true, auto: message.auto === true, expiresAt }, documentId ? { documentId } : { frameId: frame.frameId });
    if (!report) throw new Error('The form script did not reply. Reload the application page and retry.');
    if (report.error) throw new Error(report.error);
    return report;
  }));
  const reports = results.filter(r => r.status === 'fulfilled').map(r => r.value), failures = results.filter(r => r.status === 'rejected').map(r => r.reason?.message || 'Frame unavailable');
  if (!reports.length) throw new Error(`Could not access the application form. Reload the page and click JobFiller again. ${failures.join(' ')}`);
  return {
    filled: reports.flatMap(r => r.filled || []), attached: reports.flatMap(r => r.attached || []),
    unmatched: [...new Set(reports.flatMap(r => r.unmatched || []))], preserved: reports.reduce((n, r) => n + (r.preserved || 0), 0),
    uploadNotes: [...new Set([...reports.flatMap(r => r.uploadNotes || []).filter(note => !reports.some(r => r.attached?.length) || !note.startsWith('No resume upload field')), ...notes, ...failures.map(error => `A frame could not be filled: ${error}`)])],
    historyNotes: [...new Set(reports.flatMap(r => r.historyNotes || []).filter(note => { const kind = /saved (work|education) entries/.exec(note)?.[1]; return !kind || reports.reduce((n,r) => n + (r.historyGroups?.[kind] || 0), 0) < (kind === 'work' ? profile.workHistory : profile.education)?.length; }))], platform: [...new Set(reports.map(r => r.platform).filter(Boolean))].join(' / ') || 'Standard form', frames: reports.length, auto: message.auto === true
  };
}
function fill(message) {
  if (inFlight.has(message.tabId)) return inFlight.get(message.tabId);
  const task = performFill(message).finally(() => inFlight.delete(message.tabId)); inFlight.set(message.tabId, task); return task;
}
async function stop(tabId) {
  if (chrome.storage.session) await chrome.storage.session.remove(sessionKey(tabId));
  const tab = await chrome.tabs.get(tabId);
  const list = await frames(tabId, tab.url || '');
  await Promise.allSettled(list.map(frame => chrome.tabs.sendMessage(tabId, { type: 'applykit:stop' }, { frameId: frame.frameId })));
  return { stopped: true };
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const trusted = sender.id === chrome.runtime.id && ['options.html', 'sidepanel.html', 'you.html', 'welcome.html', 'app/panel.html', 'app/window.html'].some(page => sender.url?.split(/[?#]/)[0] === chrome.runtime.getURL(page));
  if (!trusted || message.type === 'application:sync-auto') return;
  (async () => {
    switch (message.type) {
      case 'resume:list': return ApplyKitResumeStore.list();
      case 'resume:save': return ApplyKitResumeStore.save(message.resume);
      case 'resume:delete': await ApplyKitResumeStore.remove(message.id); ApplyKitSync.forget(message.id).catch(() => {}); return;
      case 'resume:download': return ApplyKitResumeStore.get(message.id);
      case 'application:fill': return fill(message);
      case 'application:stop': return stop(message.tabId);
      case 'application:state': return getSession(message.tabId);
      // The optional JobFiller account (extension/account.js) and cloud sync (extension/sync.js).
      case 'account:state': return ApplyKitAccount.state();
      case 'account:sign-in': { const s = await ApplyKitAccount.signIn(); await ApplyKitSync.now().catch(() => {}); return s; }
      case 'account:sign-out': return ApplyKitAccount.signOut();
      case 'account:refresh': { await ApplyKitAccount.refreshAccount(); ApplyKitSync.now().catch(() => {}); return ApplyKitAccount.state(); }
      case 'account:sync': return ApplyKitSync.now();
      case 'account:forget-resume': return ApplyKitSync.forget(String(message.id || ''));
      case 'account:wipe-sync': return ApplyKitSync.wipe();
      case 'account:billing': return ApplyKitAccount.billing(message.action === 'portal' ? 'portal' : 'checkout');
      case 'account:delete': return ApplyKitAccount.remove();
      // A CV read by JobFiller AI for signed-in users (one AI response from the plan).
      case 'account:ai-extract': {
        const { aiSettings: ai = {} } = await chrome.storage.local.get('aiSettings'), settings = await ApplyKitAccount.hostedSettings(ai, 'cv');
        if (!settings) throw new Error('Sign in to JobFiller to use JobFiller AI.');
        const result = await ApplyKitAI.extract(settings, String(message.text || '').slice(0, 60000), { file: String(message.file || '').slice(0, 200) });
        ApplyKitAccount.refreshAccount().catch(() => {});
        return result;
      }
      default: throw new Error(`Unknown JobFiller request: ${message.type}`);
    }
  })().then(result => respond({ ok: true, result }), error => respond({ ok: false, error: error.message }));
  return true;
});
chrome.tabs.onUpdated?.addListener((tabId, change, tab) => {
  // A new page in the tab starts without a badge; its content script sets one if it is an application.
  if (change.status === 'loading' && change.url) chrome.action?.setBadgeText?.({ tabId, text: '' })?.catch?.(() => {});
  if (change.status !== 'complete') return;
  getSession(tabId).then(async session => {
    if (!session) return;
    if (!tab.url || new URL(tab.url).origin !== session.origin) { await chrome.storage.session.remove(sessionKey(tabId)); return; }
    await fill({ tabId, ...session, expectedOrigin: session.origin, auto: true, overwrite: false });
  }).catch(error => console.warn('JobFiller automatic fill:', error.message));
});
chrome.webNavigation?.onCommitted?.addListener(details => {
  if (details.frameId !== 0) return;
  getSession(details.tabId).then(async session => { if (session && new URL(details.url).origin !== session.origin) await chrome.storage.session.remove(sessionKey(details.tabId)); }).catch(() => {});
});
chrome.tabs.onRemoved?.addListener(tabId => { chrome.storage.session?.remove([sessionKey(tabId), manualTrackKey(tabId), tabJobKey(tabId), pickKey(tabId)]).catch(() => {}); });
// Dashboard context for a tab the user filled from the popup: same origin, not expired.
async function manualTrackContext(sender) {
  if (sender.id !== chrome.runtime.id || !sender.tab?.id || !/^https?:/.test(sender.url || '') || !chrome.storage.session) return null;
  const key = manualTrackKey(sender.tab.id), record = (await chrome.storage.session.get(key))[key];
  if (!record || record.expiresAt < Date.now() || record.origin !== new URL(sender.url).origin) return null;
  const { profiles = [] } = await chrome.storage.local.get('profiles');
  const profile = profiles.find(p => p.id === record.profileId);
  const resume = record.resumeId ? (await ApplyKitResumeStore.list()).find(r => r.id === record.resumeId) : null;
  return profile ? { profile, resume } : null;
}

// Automatic execution is installed only for origins the user has granted to JobFiller.
const automaticScripts = ['rules.js','history-rules.js','adapters.js','application-policy.js','question-engine.js','page-context.js','language-model.js','history-platforms.js','form-engine.js','upload-manager.js','workday-auth.js','successfactors-auth.js','application-tracker.js','profile-match.js','dock.js','auto-bootstrap.js'];
let automaticRegistration=Promise.resolve();
function syncAutomaticScripts(){
  const next=automaticRegistration.then(registerAutomaticScripts);
  automaticRegistration=next.catch(()=>{});return next;
}
// Seeds bundled profiles once per seedVersion. Profiles already present (even edited) are kept as is,
// and the default profile is selected only when no valid profile is selected.
async function seedDefaultProfile() {
  const seed=globalThis.ApplyKitDefaultProfile;if(!seed)return;
  const state=await chrome.storage.local.get(['profiles','selectedProfile','defaultProfileSeeded']);
  const seeded=state.defaultProfileSeeded||0;if(seeded>=seed.seedVersion)return;
  const profiles=(state.profiles||[]).map(p=>({...p}));
  for(const profile of seed.profiles||[seed.profile]){
    if(profiles.some(p=>p.id===profile.id))continue;
    // Bundled profiles are added on the first seed only; any the user deleted later stay deleted.
    // (The mock profile arrived in seed v2, so a v1 install still receives it once.)
    if(seeded&&(profile.id===seed.profile.id||seeded>=2))continue;
    profiles.push({...profile,updatedAt:Date.now()});
  }
  // v3: profiles seeded before structured languages existed receive the bundled language levels (never overwriting edits).
  for(const profile of profiles){const bundled=(seed.profiles||[]).find(p=>p.id===profile.id);if(bundled?.languages&&!Array.isArray(profile.languages))profile.languages=bundled.languages.map(l=>({...l}));}
  // v4: seeded profiles receive bundled common-question answers; any value the user already set wins.
  // v5: also marks the bundled profile's history complete (it was seeded incomplete and has no other entries).
  if(seeded<5)for(const profile of profiles){const bundled=(seed.profiles||[]).find(p=>p.id===profile.id);if(bundled?.applicationPreferences)profile.applicationPreferences=ApplyKitPolicy.merge(JSON.parse(JSON.stringify(bundled.applicationPreferences)),profile.applicationPreferences||{});if(bundled?.historyComplete===true&&profile.historyComplete===false&&seeded&&seeded<5)profile.historyComplete=true;}
  // v6: conflict-of-interest profile fields are filled only where unset.
  if(seeded<6)for(const profile of profiles){const bundled=(seed.profiles||[]).find(p=>p.id===profile.id);if(bundled)for(const key of ['relativesAtEmployer','knowsEmployee','governmentOfficial','seniorCommercialReferral','conflictOfInterest'])if(!profile[key]&&bundled[key])profile[key]=bundled[key];}
  // v7: phone device type (Workday "Phone Device Type") where unset.
  if(seeded<7)for(const profile of profiles){const bundled=(seed.profiles||[]).find(p=>p.id===profile.id);if(bundled?.phoneType&&!profile.phoneType)profile.phoneType=bundled.phoneType;}
  // v8: street address, postal code and previous-employment defaults where unset.
  if(seeded<8)for(const profile of profiles){const bundled=(seed.profiles||[]).find(p=>p.id===profile.id);if(bundled)for(const key of ['address','postalCode','previouslyEmployed','previouslyApplied'])if(!profile[key]&&bundled[key])profile[key]=bundled[key];}
  // v9: veteran/military answers seeded as non-disclosure in v4 become the bundled No; user-changed values are kept.
  if(seeded&&seeded<9)for(const profile of profiles){const bundled=(seed.profiles||[]).find(p=>p.id===profile.id),d=profile.applicationPreferences?.demographics;if(bundled&&d)for(const key of ['VETERAN_STATUS','PROTECTED_VETERAN_STATUS','MILITARY_SERVICE'])if(d[key]==='non-disclosure'&&bundled.applicationPreferences?.demographics?.[key])d[key]=bundled.applicationPreferences.demographics[key];}
  // v10: the default address moved; replace the previous bundled address only where the user has not changed it.
  if(seeded&&seeded<10)for(const profile of profiles){const bundled=(seed.profiles||[]).find(p=>p.id===profile.id);if(bundled&&profile.address==='75 St Nicholas Street'&&profile.postalCode==='M4Y 0A5'){profile.address=bundled.address;profile.postalCode=bundled.postalCode;}}
  const selectedProfile=profiles.some(p=>p.id===state.selectedProfile)?state.selectedProfile:profiles.some(p=>p.id===seed.profile.id)?seed.profile.id:profiles[0]?.id||'';
  // 11: profiles the user made for the same person as the bundled profile (same name and email) take its veteran /
  // military answers (No) where they never set their own, so Yes/No-only service questions are answered.
  if(seeded<11){const base=(seed.profiles||[])[0],same=p=>base&&String(p.email||'').toLowerCase()===String(base.email||'').toLowerCase()&&String(p.lastName||'').toLowerCase()===String(base.lastName||'').toLowerCase();
    for(const profile of profiles){if(profile.id===base?.id||!same(profile))continue;const src=base.applicationPreferences?.demographics||{};profile.applicationPreferences=profile.applicationPreferences||{};const d=profile.applicationPreferences.demographics=profile.applicationPreferences.demographics||{};
      for(const key of ['VETERAN_STATUS','PROTECTED_VETERAN_STATUS','MILITARY_SERVICE'])if((d[key]===undefined||d[key]==='non-disclosure')&&src[key]&&src[key]!=='non-disclosure')d[key]=src[key];}}
  await chrome.storage.local.set({profiles,selectedProfile,defaultProfileSeeded:seed.seedVersion});
}
async function registerAutomaticScripts() {
  if(!chrome.scripting.getRegisteredContentScripts || !chrome.permissions?.getAll)return;
  const state=await chrome.storage.local.get('applicationPreferences');
  if(!state.applicationPreferences)await chrome.storage.local.set({applicationPreferences:ApplyKitPolicy.defaults()});
  await seedDefaultProfile();
  const permissions=await chrome.permissions.getAll();
  const origins=(permissions.origins||[]).filter(origin=>/^https?:\/\//.test(origin));
  const ids=['applykit-react-select','applykit-automatic'];
  const previous=await chrome.scripting.getRegisteredContentScripts({ids});
  if(previous.length)await chrome.scripting.unregisterContentScripts({ids:previous.map(script=>script.id)});
  // react-select-bridge.js runs in the page's MAIN world so React dropdowns can be selected through their own API.
  if(origins.length)await chrome.scripting.registerContentScripts([{id:'applykit-react-select',matches:origins,js:['react-select-bridge.js'],world:'MAIN',runAt:'document_idle',allFrames:true,persistAcrossSessions:true},{id:'applykit-automatic',matches:origins,js:automaticScripts,runAt:'document_idle',allFrames:true,persistAcrossSessions:true}]);
}
// Which résumé version fills this tab's job (profile-match.js decides; see docs/3.1-profiles-history.md).
// The job a tab is on (key + title) comes from its top page; embedded frames (an ATS form inside a company site) use
// the same job and therefore the same version. A version you pick is kept for that job in that tab, never globally.
const tabJobKey=tabId=>`applykit:tabjob:${tabId}`,pickKey=tabId=>`applykit:pick:${tabId}`;
async function tabJob(sender,job){
  if(!chrome.storage.session||!sender.tab?.id)return job||null;
  const k=tabJobKey(sender.tab.id);
  if(sender.frameId===0&&job?.key){const clean={key:String(job.key).slice(0,600),title:String(job.title||job.jobTitle||'').slice(0,300),country:String(job.country||'').slice(0,80),company:String(job.company||'').slice(0,200)};await chrome.storage.session.set({[k]:clean});return clean;}
  return (await chrome.storage.session.get(k))[k]||null;
}
async function tabPick(sender,job){
  if(!chrome.storage.session||!sender.tab?.id)return '';
  const k=pickKey(sender.tab.id),p=(await chrome.storage.session.get(k))[k];
  if(!p)return '';
  // A pick belongs to one job: another job opened in the same tab decides afresh.
  if(job?.key&&p.jobKey&&p.jobKey!==job.key)return '';
  return p.profileId||'';
}
async function chooseProfile(sender,job,saved){
  const preferences=ApplyKitPolicy.effective(saved.applicationPreferences);
  // The bundled sample profile (Mock — Alex Morgan) never competes with a profile of your own (title match, history,
  // default); it is used only when it is all there is, or when you pick it for this job yourself.
  const sample=new Set((globalThis.ApplyKitDefaultProfile?.profiles||[]).map(p=>p.id)),all=saved.profiles||[],pick=await tabPick(sender,job);
  const own=all.filter(p=>!sample.has(p.id)||p.id===pick);
  return ApplyKitProfileMatch.decide({profiles:own.some(p=>!sample.has(p.id))?own:all,defaultId:saved.selectedProfile,title:job?.title||'',jobKey:job?.key||'',pick,
    applications:saved.applications||[],picks:saved.profilePicks||[],automatic:preferences.automatic.chooseResume!==false});
}
// The onboarding's practice application (practice.html) runs the real automatic scripts inside the extension. It fills
// with the user's profile like any site, but nothing there is tracked, learned, remembered or sent (see the handler).
const isPractice=sender=>sender?.id===chrome.runtime.id&&String(sender.url||'').split(/[?#]/)[0]===chrome.runtime.getURL('practice.html');
const PRACTICE_NOOP={'application:track':{status:'Practice'},'application:queue-answers':{queued:0},'application:save-answer':{saved:false,practice:true},'application:past-salary':null,
  'application:disable-site':{disabled:false},'application:enable-site':{enabled:true},'application:capsule-detent':{detent:'right'},'application:close-tab':{closed:false},
  'application:set-automatic':{practice:true},'application:fill-accepted':{key:'practice',auto:true,accepts:1,asked:true},'application:fill-trust':{key:'practice',auto:true,accepts:1,asked:true}};
// The practice page fills as the made-up candidate (practice-candidate.js) with the default preferences: the user's own
// profiles, résumés and settings never reach it.
let practiceFile=null;
async function practiceResume(){
  if(practiceFile)return practiceFile;
  const meta=ApplyKitPracticeCandidate.resume,bytes=new Uint8Array(await (await fetch(chrome.runtime.getURL(meta.path))).arrayBuffer());
  let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  practiceFile={id:meta.id,name:meta.name,type:meta.type,size:bytes.length,data:btoa(binary),updatedAt:0};return practiceFile;
}
async function practiceContext(){
  const profile=ApplyKitPracticeCandidate.profile,preferences=ApplyKitPolicy.effective(ApplyKitPolicy.defaults(),profile);
  return {enabled:true,auto:true,policy:{key:'practice',auto:true,accepts:1,asked:true},profile:{...profile},resume:await practiceResume(),preferences,choice:{reason:'practice',detail:'',defaultId:profile.id}};
}
// JobFiller needs a signed-in account to fill anything (a build without accounts configured runs fully local).
// A stored refresh token counts: an expired access token is refreshed on the next call, and being offline doesn't sign out.
async function signedIn(){
  if(!ApplyKitAccount.configured())return true;
  const {authSession}=await chrome.storage.local.get('authSession');return Boolean(authSession?.refresh);
}
async function automaticContext(sender,key,message={}) {
  const practice=isPractice(sender);
  if(practice&&sender.tab?.id)return practiceContext();
  if(sender.id!==chrome.runtime.id||!sender.tab?.id||!practice&&!/^https?:/.test(sender.url||''))throw Error('Untrusted automatic-fill request.');
  if(!await signedIn())return {enabled:false,reason:'signin'};
  const saved=await chrome.storage.local.get(['profiles','selectedProfile','applicationPreferences','resumeSelections','applications','profilePicks']);
  const preferences=ApplyKitPolicy.effective(saved.applicationPreferences);
  if(!practice){
    const origin=new URL(sender.url).origin;
    if(!await chrome.permissions?.contains({origins:[origin+'/*']}))throw Error('Enable JobFiller access for this application website first.');
    // A paused site shows the Capsule's Paused state; "Fill automatically" off means every site asks first.
    if((preferences.automatic.disabledSites||[]).includes(new URL(sender.url).hostname))return {enabled:false,reason:'site'};
  }
  const job=await tabJob(sender,message.job||null);
  const choice=(saved.profiles||[]).length?await chooseProfile(sender,job,saved):{profile:null};
  const profile=choice.profile;
  if(!profile)throw Error('Choose an application profile in JobFiller once to enable automatic filling.');
  const effective=ApplyKitPolicy.effective(saved.applicationPreferences,profile);
  const selected={...profile};
  for(const key of ['address','postalCode','city','state','country','timeZone'])if(!selected[key])selected[key]=effective.location[key]||'';
  const resumeId=saved.resumeSelections?.[profile.id]??profile.resumeId;
  const resume=resumeId?await ApplyKitResumeStore.get(resumeId):null;
  // Only the selected profile/file is disclosed to an enabled application context.
  const policy=practice?{key:'practice',auto:true,accepts:1,asked:true}:await fillPolicy(trustKeyFor(sender,key),preferences);
  // With two or more profiles, every application starts by asking which one to use (the dock's picker), on every site;
  // only the later pages of the job just chosen for in this tab go on without asking.
  // The bundled sample profile (Mock — Alex Morgan) doesn't count: one CV of your own fills without asking.
  const sample=new Set((globalThis.ApplyKitDefaultProfile?.profiles||[]).map(p=>p.id));
  const ask=!practice&&(saved.profiles||[]).filter(p=>!sample.has(p.id)).length>1&&choice.reason!=='picked';
  return {enabled:true,auto:policy.auto,ask,policy,profile:selected,resume,preferences:effective,job:job?{title:job.title||'',country:job.country||'',company:job.company||''}:null,choice:{reason:choice.reason,detail:choice.detail,defaultId:saved.selectedProfile||''}};
}
// Each ATS platform (or, for company sites, each host) keeps a count of fills; filling itself is automatic everywhere.
function trustKeyFor(sender,key){const k=String(key||'').trim().slice(0,120);return k||new URL(sender.url).hostname;}
async function fillPolicy(key,preferences){
  const {fillTrust={}}=await chrome.storage.local.get('fillTrust');const t=fillTrust[key]||{};
  // Filling starts by itself as soon as the user lands on any job site. The only ways out are turning automatic filling
  // off, or pausing a site (handled before this). Older builds' "ask first" mode and per-platform trust are ignored.
  const auto=preferences.automatic.enabled!==false;
  return {key,auto,accepts:Number(t.accepts)||0,asked:Boolean(t.asked)};
}
async function updateTrust(key,change){
  const {fillTrust={}}=await chrome.storage.local.get('fillTrust');
  const t={accepts:0,...(fillTrust[key]||{})};change(t);t.updatedAt=Date.now();fillTrust[key]=t;
  const keys=Object.keys(fillTrust);if(keys.length>300)for(const k of keys.sort((a,b)=>(fillTrust[a].updatedAt||0)-(fillTrust[b].updatedAt||0)).slice(0,keys.length-300))delete fillTrust[k];
  await chrome.storage.local.set({fillTrust});return t;
}
// The resume file the profile applies with, as plain text for AI answers. Read on this device (no pdf.js needed) and
// kept per file for the browser session, so each question batch does not parse the PDF again. "" when unreadable.
const resumeTexts=new Map();
async function resumeTextOf(resume){
  if(!resume?.id||!resume.data)return '';
  const key='resumeText:'+resume.id+':'+resume.size;
  if(resumeTexts.has(key))return resumeTexts.get(key);
  let text='';
  try{const saved=chrome.storage.session&&(await chrome.storage.session.get(key))[key];if(typeof saved==='string')text=saved;}catch{}
  if(!text)try{
    const binary=atob(resume.data),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    text=ApplyKitAI.trimResume(/\.docx$/i.test(resume.name)?await ApplyKitResumeText.docxText(bytes):/\.pdf$/i.test(resume.name)?await ApplyKitResumeText.pdfText(bytes):'');
    if(chrome.storage.session)await chrome.storage.session.set({[key]:text}).catch(()=>{});
  }catch(error){console.warn('JobFiller: resume text unavailable for AI answers:',error.message);}
  if(resumeTexts.size>8)resumeTexts.clear();resumeTexts.set(key,text);return text;
}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  const trusted=sender.id===chrome.runtime.id&&['options.html','sidepanel.html','you.html','welcome.html','app/panel.html','app/window.html'].some(page=>sender.url?.split(/[?#]/)[0]===chrome.runtime.getURL(page));
  const allowed=['application:tab-job','application:resume-text','application:sign-in','application:close-tab','application:past-salary','application:fill-accepted','application:fill-trust','application:enable-site','application:capsule-detent','application:queue-answers','application:week','application:track','application:workday-credentials','application:site-credentials','application:auto-profile','application:save-answer','application:disable-site','application:open-preferences','application:profiles','application:select-profile','application:open-panel','application:ai-answers','application:classify','application:set-automatic'];
  // Toolbar badge for the sending tab: amber count of things that need you, a green check when ready. Top frame only.
  if(message.type==='application:badge'&&sender.tab&&sender.id===chrome.runtime.id){
    const tabId=sender.tab.id,text=String(message.text||'').slice(0,3);
    Promise.all([chrome.action.setBadgeText({tabId,text}),text?chrome.action.setBadgeBackgroundColor({tabId,color:/^#[0-9a-f]{6}$/i.test(message.color||'')?message.color:'#34c759'}):null,text&&chrome.action.setBadgeTextColor?chrome.action.setBadgeTextColor({tabId,color:'#ffffff'}):null]).then(()=>respond({ok:true,result:{}}),e=>respond({ok:false,error:e.message}));return true;}
  if(message.type==='application:sync-auto'&&trusted){syncAutomaticScripts().then(()=>respond({ok:true,result:{registered:true}}),error=>respond({ok:false,error:error.message}));return true;}
  // The Companion and You can change how a platform fills (its "Fill automatically on this site" switch).
  if(message.type==='application:fill-trust'&&trusted){const key=String(message.key||'').slice(0,120);if(!key){respond({ok:false,error:'Missing site.'});return;}
    updateTrust(key,t=>{t.auto=message.auto===true;t.asked=true;}).then(t=>respond({ok:true,result:{key,auto:t.auto,accepts:t.accepts,asked:t.asked}}),e=>respond({ok:false,error:e.message}));return true;}
  if(!allowed.includes(message.type)||!sender.tab)return;
  (async()=>{
    if(isPractice(sender)&&message.type in PRACTICE_NOOP)return PRACTICE_NOOP[message.type];
    if(isPractice(sender)&&(message.type==='application:profiles'||message.type==='application:select-profile')){const p=ApplyKitPracticeCandidate.profile;
      return message.type==='application:select-profile'?{selected:p.id}:{profiles:[{id:p.id,name:p.name,displayName:p.displayName,jobTitle:p.jobTitle,firstName:p.firstName,preferredName:p.preferredName,lastName:p.lastName,email:p.email,city:p.city,country:p.country}],selected:p.id};}
    // Dashboard tracking also works after a popup fill, on sites without automatic access or with automatic filling off.
    // Resuming a paused site has to work while the site is paused.
    // The dock's "Sign in" (shown on application pages while signed out): Google sign-in, then every open page re-checks.
    if(message.type==='application:sign-in'){const s=await ApplyKitAccount.signIn();ApplyKitSync.now().catch(()=>{});return {signedIn:Boolean(s?.account)};}
    // The top page names the tab's job (key, title, country, company) for forms embedded in it. No profile data.
    if(message.type==='application:tab-job'){const j=await tabJob(sender,message.job||null);return {job:j?{key:j.key}:null};}
    if(message.type==='application:enable-site'){const saved=await chrome.storage.local.get('applicationPreferences');const preferences=ApplyKitPolicy.effective(saved.applicationPreferences);const host=new URL(sender.url).hostname;
      preferences.automatic.disabledSites=(preferences.automatic.disabledSites||[]).filter(h=>h!==host);await chrome.storage.local.set({applicationPreferences:preferences});return {enabled:true};}
    // Where the Capsule sits on this site: left, centre or right of the bottom edge.
    // After a confirmed submission the page asks to close its own tab.
    if(message.type==='application:close-tab'){if(!sender.tab?.id)throw Error('No tab');await chrome.tabs.remove(sender.tab.id);return {closed:true};}
    if(message.type==='application:capsule-detent'){const host=new URL(sender.url).hostname,{capsuleDetents={}}=await chrome.storage.local.get('capsuleDetents');
      if(message.detent===undefined)return {detent:capsuleDetents[host]||'right'};
      const d=['left','center','right'].includes(message.detent)?message.detent:'right';if(d==='right')delete capsuleDetents[host];else capsuleDetents[host]=d;await chrome.storage.local.set({capsuleDetents});return {detent:d};}
    let current;try{current=await automaticContext(sender,message.key,message);}catch(error){const manual=message.type==='application:track'&&await manualTrackContext(sender);if(manual)return trackApplication(message.job,manual);throw error;}
    if(!current.enabled){const manual=message.type==='application:track'&&await manualTrackContext(sender);return manual?trackApplication(message.job,manual):current;}
    if(message.type==='application:auto-profile')return current;
    // The salary you gave the same company last time, for the Hold to Submit summary. Read locally; nothing is sent anywhere.
    if(message.type==='application:past-salary'){
      const company=String(message.company||'').trim().toLowerCase();if(!company)return null;
      const {applications=[]}=await chrome.storage.local.get('applications');
      const past=applications.filter(a=>String(a.company||'').trim().toLowerCase()===company&&a.key!==message.key&&a.appliedAt&&a.snapshot?.answers).sort((a,b)=>String(b.appliedAt).localeCompare(String(a.appliedAt)));
      for(const a of past){const x=a.snapshot.answers.find(x=>/salary|compensation|pay expectation|desired pay|expected pay/i.test(x.q||'')&&/\d/.test(x.a||''));if(x)return {company:a.company,answer:x.a,appliedAt:a.appliedAt};}
      return null;
    }
    if(message.type==='application:fill-accepted'){const key=trustKeyFor(sender,message.key);const t=await updateTrust(key,t=>{t.accepts=(Number(t.accepts)||0)+1;});return {key,auto:current.auto||t.auto===true,accepts:t.accepts,asked:Boolean(t.asked)};}
    if(message.type==='application:fill-trust'){const key=trustKeyFor(sender,message.key);const t=await updateTrust(key,t=>{t.auto=message.auto===true;t.asked=true;});return {key,auto:t.auto,accepts:t.accepts,asked:true};}
    // Answers the user typed but did not save at submission wait in You → Answers to review. Nothing is applied.
    if(message.type==='application:queue-answers'){
      const text=(v,max)=>String(v||'').replace(/\s+/g,' ').trim().slice(0,max);
      const incoming=(Array.isArray(message.answers)?message.answers:[]).slice(0,20).map(a=>({id:crypto.randomUUID(),question:text(a.question,1000),answer:String(a.answer||'').trim().slice(0,5000),country:text(a.country,80),profileId:current.profile.id,learnedFrom:learnedFrom(sender.url),queuedAt:new Date().toISOString()})).filter(a=>a.question&&a.answer);
      const {pendingAnswers=[]}=await chrome.storage.local.get('pendingAnswers');
      const next=[...incoming,...pendingAnswers.filter(p=>!incoming.some(a=>a.question===p.question&&a.profileId===p.profileId))].slice(0,100);
      await chrome.storage.local.set({pendingAnswers:next});return {queued:incoming.length};
    }
    // The submission moment: this week's submitted count (Monday–Sunday, local time) and the weekly goal.
    if(message.type==='application:week'){const {applications=[],weeklyGoal}=await chrome.storage.local.get(['applications','weeklyGoal']);const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));
      const start=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      return {count:applications.filter(a=>a.appliedAt&&a.appliedAt>=start&&a.status!=='In progress'&&a.status!=='Withdrawn').length,goal:Number(weeklyGoal)||10};}
    // The floating ball lists profile names (only) and can switch the selected profile.
    if(message.type==='application:open-panel'){if(!sender.tab?.id)throw Error('No tab');await chrome.sidePanel.open({tabId:sender.tab.id});return {ok:true};}
    if(message.type==='application:profiles'){const saved=await chrome.storage.local.get(['profiles']),sample=new Set((globalThis.ApplyKitDefaultProfile?.profiles||[]).map(p=>p.id));return {profiles:(saved.profiles||[]).map(p=>({id:p.id,sample:sample.has(p.id),name:p.name,displayName:p.displayName||'',jobTitle:p.jobTitle||'',firstName:p.firstName||'',preferredName:p.preferredName||'',lastName:p.lastName||'',email:p.email||'',city:p.city||'',country:p.country||''})),selected:current.profile.id};}
    // Choosing a version on a page applies to this job in this tab and teaches the matcher; the default is unchanged.
    if(message.type==='application:select-profile'){const saved=await chrome.storage.local.get(['profiles','profilePicks']);if(!(saved.profiles||[]).some(p=>p.id===message.profileId))throw Error('That profile no longer exists.');
      const job=await tabJob(sender,null);
      if(chrome.storage.session)await chrome.storage.session.set({[pickKey(sender.tab.id)]:{profileId:message.profileId,jobKey:job?.key||'',at:Date.now()}});
      if(job?.title&&message.learn!==false){const picks=[{title:job.title,profileId:message.profileId,at:new Date().toISOString()},...(saved.profilePicks||[]).filter(p=>p.title!==job.title)].slice(0,200);await chrome.storage.local.set({profilePicks:picks});}
      return {selected:message.profileId};}
    // Which closed question each application question is, from the JobFiller API's embeddings. Only the employer's
    // question text is sent (no profile data), signed in or not, and never counted against the plan. Results are cached.
    if(message.type==='application:classify')return classifyQuestions(message.questions);
    // Questions the profile could not answer go, with the profile in use, to JobFiller AI (counted against the plan).
    if(message.type==='application:ai-answers'){
      const {aiSettings:ai={}}=await chrome.storage.local.get('aiSettings');
      if(ai.answerQuestions===false)return {answers:[],off:true};
      const settings=await ApplyKitAccount.hostedSettings(ai,'answers');
      if(!settings)return {answers:[],off:true};
      const job={jobTitle:String(message.job?.jobTitle||'').slice(0,200),company:String(message.job?.company||'').slice(0,200),description:String(message.job?.description||'').slice(0,4000)};
      const questions=Array.isArray(message.questions)?message.questions.slice(0,40):[];
      const result=await ApplyKitAI.answer(settings,{profile:current.profile,resumeText:await resumeTextOf(current.resume),job,questions,facts:ApplyKitPolicy.factsFor(current.preferences,current.profile)});
      // Logged locally: what was asked, what came back, and the tokens used.
      const by=new Map(result.answers.map(a=>[a.id,a.answer]));let url='';try{const u=new URL(sender.tab?.url||sender.url);url=u.origin+u.pathname;}catch{}
      await ApplyKitAI.record({kind:'answers',provider:result.provider,model:result.model,usage:result.usage,company:job.company,jobTitle:job.jobTitle,url,
        items:questions.map(q=>({question:String(q.question||'').slice(0,300),kind:q.kind||'text',answer:String(by.get(String(q.id))||'').slice(0,1500)}))}).catch(()=>{});
      if(settings.provider==='applykit')ApplyKitAccount.refreshAccount().catch(()=>{});
      return result;
    }
    // A "paste your résumé" text box gets the résumé's own text (read on this computer), never an AI rewrite.
    if(message.type==='application:resume-text')return {text:String(await resumeTextOf(current.resume)||'').slice(0,20000)};
    if(message.type==='application:track')return trackApplication(message.job,current);

    // The job-site login goes only to a Workday or SuccessFactors host's own content script, never with profile data.
    // The same saved job-site login serves SuccessFactors career sites (career*.sapsf.com/.eu).
    if(message.type==='application:workday-credentials'||message.type==='application:site-credentials'){
      // iCIMS creates the candidate account inside the application form (Password + Re-enter), so it gets the same login.
      if(!['Workday','SuccessFactors','iCIMS'].includes(ApplyKitAdapters.detect(new URL(sender.url).hostname)))throw Error('The saved job-site login is only available on Workday, SuccessFactors and iCIMS sites.');
      const {workdayAccount:account}=await chrome.storage.local.get('workdayAccount');
      if(!account?.password||account.enabled===false)return null;
      return {email:account.email||current.profile.email||'',password:account.password,autoCreate:account.autoCreate!==false};
    }
    if(message.type==='application:open-preferences'){const section=/^[a-z-]{1,20}$/.test(message.section||'')?message.section:'answers';const base=chrome.runtime.getURL('app/window.html'),url=base+'#'+section,[open]=await chrome.tabs.query({url:base+'*'}).catch(()=>[]);
      // One You window: reuse the open tab instead of piling up new ones.
      if(open){await chrome.tabs.update(open.id,{url,active:true});await chrome.windows.update(open.windowId,{focused:true}).catch(()=>{});}else await chrome.tabs.create({url});return {opened:true};}
    const saved=await chrome.storage.local.get(['profiles','applicationPreferences']);
    // The dock's "Continue pages for me" / "Submit for me after the review" switches.
    if(message.type==='application:set-automatic'){
      if(!['continueSteps','submitForMe'].includes(message.key))throw Error('Unknown setting.');
      const prefs=JSON.parse(JSON.stringify(saved.applicationPreferences||ApplyKitPolicy.defaults()));prefs.automatic={...(prefs.automatic||{}),[message.key]:message.value!==false};
      await chrome.storage.local.set({applicationPreferences:prefs});return {[message.key]:message.value!==false};
    }
    if(message.type==='application:disable-site'){
      const preferences=ApplyKitPolicy.effective(saved.applicationPreferences);preferences.automatic.disabledSites=[...new Set([...(preferences.automatic.disabledSites||[]),new URL(sender.url).hostname])];await chrome.storage.local.set({applicationPreferences:preferences});return {disabled:true};
    }
    const question=String(message.question||'').trim(),answer=String(message.answer||'').trim();
    if(!question||!answer||question.length>1000||answer.length>5000||ApplyKitQuestions.classify(question)==='LEGAL_CONSENT')throw Error('This answer cannot be saved as an automatic application rule.');
    const country=message.country?String(message.country):null;
    const entry={question,answer,...(country?{country}:{}),learnedFrom:learnedFrom(sender.url),savedAt:new Date().toISOString()};
    const profiles=(saved.profiles||[]).map(profile=>{
      if(profile.id!==current.profile.id)return profile;
      const p=profile.applicationPreferences||{},answers=(p.answers||[]).filter(rule=>!(rule.question===question&&rule.country===entry.country));
      if(answers.length>=100)throw Error('Keep confirmed answers to 100 or fewer per profile.');
      return {...profile,applicationPreferences:{...p,answers:[...answers,entry]}};
    });await chrome.storage.local.set({profiles});return {saved:true};
  })().then(result=>respond({ok:true,result}),error=>respond({ok:false,error:error.message}));return true;
});
// Intents from the JobFiller API (embeddings and its list of corrections, only where they beat the rules), cached per
// question and rules intent. The API decides how long a result is kept and how long to wait for one (`client` in each
// reply, used from the next request on), and the cache is dropped when it reports a new classifier version.
const CLASSIFY_DEFAULTS={timeoutMs:6000,ttlDays:14};
async function classifyQuestions(questions){
  const cfg=globalThis.ApplyKitConfig||{};
  const items=(Array.isArray(questions)?questions:[]).slice(0,60).filter(q=>typeof q?.question==='string'&&q.question.trim().length>=3)
    .map(q=>({id:String(q.id??''),question:q.question.trim().slice(0,1500),rules:String(q.rules||'UNKNOWN').slice(0,40)}));
  if(!cfg.apiUrl||!cfg.supabaseAnonKey||!items.length)return {results:[]};
  const now=Date.now(),key=q=>ApplyKitQuestions.normalize(q.question)+'|'+q.rules;
  let {intentCache:cache={},intentCacheVersion:version='',classifyClient:client={}}=await chrome.storage.local.get(['intentCache','intentCacheVersion','classifyClient']);
  const setting=(name,min,max)=>{const v=Number(client?.[name]);return Number.isFinite(v)?Math.min(max,Math.max(min,v)):CLASSIFY_DEFAULTS[name];};
  const ttl=setting('ttlDays',0,90)*864e5;
  const fresh=q=>Array.isArray(cache[key(q)])&&now-cache[key(q)][1]<ttl;
  const ask=items.filter(q=>!fresh(q));
  if(ask.length){
    try{
      const r=await fetch(cfg.apiUrl.replace(/\/$/,'')+'/v1/classify',{method:'POST',signal:AbortSignal.timeout(setting('timeoutMs',1000,15000)),
        headers:{'content-type':'application/json',apikey:cfg.supabaseAnonKey,'x-jobfiller-version':chrome.runtime.getManifest?.().version||''},
        body:JSON.stringify({questions:ask.map((q,i)=>({id:String(i),question:q.question,rules:q.rules}))})});
      if(r.ok){
        const {results=[],version:latest='',client:next}=await r.json();
        if(latest&&latest!==version){cache={};version=latest;}
        for(const x of results){const q=ask[Number(x.id)];if(q)cache[key(q)]=[x.intent||'',now];}
        const keys=Object.keys(cache);for(const k of keys.slice(0,Math.max(0,keys.length-3000)))delete cache[k];
        await chrome.storage.local.set({intentCache:cache,intentCacheVersion:version,...(next&&typeof next==='object'?{classifyClient:next}:{})});
      }
    }catch{}  // Offline or unavailable: the rules decide alone.
  }
  return {results:items.map(q=>({id:q.id,intent:fresh(q)&&cache[key(q)][0]||null}))};
}
// The employer a saved answer was learned on, for "Learned from Citi" in Answers: the board name on hosted job boards,
// the tenant on Workday-style hosts, otherwise the site's own name.
function learnedFrom(url){
  try{
    const u=new URL(url),host=u.hostname.replace(/^www\./,''),first=u.pathname.split('/').filter(Boolean)[0]||'';
    const nice=s=>decodeURIComponent(s).replace(/[-_]\d+$/,'').replace(/[-_]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase()).trim();
    if(/(^|\.)(greenhouse\.io|lever\.co|ashbyhq\.com|workable\.com|gem\.com|smartrecruiters\.com|bamboohr\.com)$/.test(host)&&first&&!/^(j|jobs?|embed|en|en-us)$/i.test(first))return nice(first);
    const label=host.split('.').find(x=>!/^(jobs|careers?|apply|job-boards|boards|recruiting|wd\d+|fa|en)$/i.test(x))||host;
    return nice(label);
  }catch{return '';}
}
// Applications dashboard records: one per job, keyed by the normalized job URL.
const APPLICATION_STATUSES=['In progress','Submitted','Interview','Offer','Rejected','Withdrawn'];
function localDate(date=new Date()){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
let trackQueue=Promise.resolve();
function trackApplication(job={},current){
  const task=trackQueue.then(async()=>{
    const text=(value,max=300)=>String(value||'').replace(/\s+/g,' ').trim().slice(0,max);
    const key=text(job.key,600);if(!key)throw Error('Missing job key.');
    let url='';try{const parsed=new URL(String(job.url||''));if(/^https?:$/.test(parsed.protocol))url=parsed.href.slice(0,2000);}catch{}
    const {applications=[]}=await chrome.storage.local.get('applications');
    const now=new Date().toISOString();let entry=applications.find(a=>a.key===key);
    if(!entry){entry={id:crypto.randomUUID(),key,startedAt:now,appliedAt:'',status:'In progress',notes:'',source:'auto'};applications.unshift(entry);if(applications.length>2000)applications.length=2000;}
    const open=entry.status==='In progress';
    // Once submitted, the record keeps the profile and resume that were actually sent.
    const fill=(field,value)=>{if(value&&(open||!entry[field]))entry[field]=value;};
    fill('company',text(job.company,200));fill('jobTitle',text(job.jobTitle,300));fill('url',url);fill('platform',text(job.platform,80));fill('location',text(job.location,200));
    fill('profileId',current.profile?.id);fill('profileName',text(current.profile?.name,200));fill('resumeName',text(current.resume?.name,200));
    if(job.submitted&&open){entry.status='Submitted';entry.appliedAt=localDate();
      // What was sent: each answer and the résumé file name, as they were at submission.
      const snap=job.snapshot;if(snap&&Array.isArray(snap.answers))entry.snapshot={answers:snap.answers.slice(0,80).map(a=>({q:text(a?.q,300),a:text(a?.a,600)})).filter(a=>a.q),resume:text(snap.resume||current.resume?.name,200),at:text(snap.at,40)||now};}
    entry.updatedAt=now;await chrome.storage.local.set({applications});return {id:entry.id,status:entry.status};
  });
  trackQueue=task.catch(()=>{});return task;
}
function refreshAutomaticTabs() {
  chrome.tabs.query({}).then(tabs=>Promise.allSettled(tabs.filter(tab=>/^https?:/.test(tab.url||'')).map(tab=>chrome.tabs.sendMessage(tab.id,{type:'applykit:auto-refresh'})))).catch(()=>{});
}
// Clicking the toolbar icon opens the side panel (profile card with copy buttons, live application status).
const panelOnClick=()=>chrome.sidePanel?.setPanelBehavior?.({openPanelOnActionClick:true}).catch(console.error);
panelOnClick();
// ChatGPT (OpenAI) is the only AI: keys and model choices saved for other providers (Groq, Gemini, Claude, NVIDIA) are dropped.
async function onlyOpenAI(){
  const {aiSettings:ai}=await chrome.storage.local.get('aiSettings');if(!ai)return;
  const keep=o=>Object.fromEntries(Object.entries(o||{}).filter(([k])=>k==='openai'));
  const next={...ai,keys:keep(ai.keys),models:keep(ai.models),provider:'openai',cvProvider:'openai'};
  if(JSON.stringify(next)!==JSON.stringify(ai))await chrome.storage.local.set({aiSettings:next});
}
chrome.runtime.onInstalled?.addListener(details=>{panelOnClick();syncAutomaticScripts().catch(console.error);onlyOpenAI().catch(console.error);
  // A new install opens the welcome page on the website (jobfiller.app/welcome), so onboarding can change without a store
  // release. The page knows JobFiller's ids (website/src/config.js), so the link stays clean. No site: the built-in one.
  if(details?.reason==='install')chrome.tabs.create({url:welcomeUrl()}).catch(()=>{});});
function welcomeUrl(){
  const site=String(globalThis.ApplyKitConfig?.siteUrl||'').replace(/\/+$/,'');
  if(!/^https:\/\//.test(site))return chrome.runtime.getURL('learn.html');
  return `${site}/welcome`;
}
// The website (jobfiller.app, and localhost while developing it) may ask two things, nothing else: whether JobFiller is
// installed (version, and whether a profile of your own exists; no profile data) and to open one of a few JobFiller pages.
const SITE_PAGES={'profiles/new':'profiles/new',profiles:'profiles',common:'common',accounts:'accounts'};
function fromSite(sender){
  let origin='';try{origin=new URL(sender.origin||sender.url).origin;}catch{return false;}
  let site='';try{site=new URL(globalThis.ApplyKitConfig?.siteUrl||'').origin;}catch{}
  return origin===site||/^http:\/\/localhost(?::\d+)?$/.test(origin);
}
async function openWindow(section){
  const base=chrome.runtime.getURL('app/window.html'),url=base+'#'+section,[open]=await chrome.tabs.query({url:base+'*'}).catch(()=>[]);
  if(open){await chrome.tabs.update(open.id,{url,active:true});await chrome.windows.update(open.windowId,{focused:true}).catch(()=>{});}else await chrome.tabs.create({url});
}
chrome.runtime.onMessageExternal?.addListener((message,sender,respond)=>{
  if(!fromSite(sender)){respond({ok:false,error:'Not allowed.'});return;}
  if(message?.type==='site:ping'){
    const sample=new Set((globalThis.ApplyKitDefaultProfile?.profiles||[]).map(p=>p.id));
    chrome.storage.local.get('profiles').then(({profiles=[]})=>respond({ok:true,version:chrome.runtime.getManifest().version,hasProfile:profiles.some(p=>!sample.has(p.id))}),()=>respond({ok:false}));
    return true;
  }
  if(message?.type==='site:open'){
    const page=SITE_PAGES[message.page];if(!page){respond({ok:false,error:'Unknown page.'});return;}
    openWindow(page).then(()=>respond({ok:true}),e=>respond({ok:false,error:e.message}));return true;
  }
  respond({ok:false,error:'Unknown request.'});
});
chrome.runtime.onStartup?.addListener(()=>{syncAutomaticScripts().catch(console.error);ApplyKitSync.now().catch(()=>{});});
chrome.storage.onChanged?.addListener((changes,area)=>ApplyKitSync.onChanged(changes,area));
chrome.permissions?.onAdded?.addListener(()=>syncAutomaticScripts().catch(console.error));
chrome.permissions?.onRemoved?.addListener(()=>{syncAutomaticScripts().catch(console.error);refreshAutomaticTabs();});
// Signing in or out anywhere wakes (or stops) the dock on every open page. Token refreshes alone don't.
chrome.storage.onChanged?.addListener((changes,area)=>{const c=area==='local'&&changes.authSession;if(c&&Boolean(c.oldValue?.refresh)!==Boolean(c.newValue?.refresh))refreshAutomaticTabs();});
chrome.storage.onChanged?.addListener((changes,area)=>{if(area==='local'&&['applicationPreferences','selectedProfile','profiles','resumeSelections','workdayAccount'].some(key=>changes[key]))refreshAutomaticTabs();});
chrome.webNavigation?.onHistoryStateUpdated?.addListener(details=>{chrome.tabs.sendMessage(details.tabId,{type:'applykit:auto-refresh'},{frameId:details.frameId}).catch(()=>{});});
syncAutomaticScripts().catch(error=>console.warn('JobFiller automatic registration:',error.message));

// Keyboard: ⌥⇧F fills the active application page (⌥⇧A opens the panel through the action command).
chrome.commands?.onCommand?.addListener(async command=>{
  if(command!=='fill-page')return;
  const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
  if(tab?.id&&/^https?:/.test(tab.url||''))chrome.tabs.sendMessage(tab.id,{type:'applykit:auto-fill'}).catch(()=>{});
});
