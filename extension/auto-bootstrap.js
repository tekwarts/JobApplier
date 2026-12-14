// Registered on every http(s) site by default; it only acts on pages that look like job applications. No page load or mutation can trigger submission.
(() => {
  const VERSION='2.2.0';
  if(globalThis.__applyKitAutomatic?.version===VERSION)return;
  globalThis.__applyKitAutomatic?.stop();
  const E=globalThis.ApplyKitFormEngine;
  // seen: fields already handled on this page (filled, preserved or left for you); corrected: one parser fix each.
  const userTyped=new Set();
  let state={cancelled:false,touched:new WeakSet(),manual:new WeakSet(),manualKeys:new Set(),added:new WeakSet(),attempts:new WeakMap(),machineParsed:new WeakSet(),expected:new Map(),seen:new Set(),corrected:new Set()};
  let lastPhase='',lastReport=null;
  let observer,timer,running=false,pending=false,selection=null,priorSelection=null,context,host,shadow,summary,details,lastManual,upload,route=location.href,enabled=true,generation=0,fillPaused=false;
  const counts=new Set();
  state.filledKeys=counts;
  const send=async message=>{const reply=await chrome.runtime.sendMessage(message);if(!reply?.ok)throw Error(reply?.error||'JobFiller could not load the selected application profile.');return reply.result;};
  // Listbox buttons count as fields: some steps (Workday "Application Questions") contain nothing else.
  // Plain "Select an option" buttons that open a list of options (Gem) are dropdowns too: marked like the engine marks
  // them, so they are asked in the dock when the profile has no answer.
  const PLACEHOLDER_BUTTON=/^(?:select|choose|pick)(?: an?| one| your)?(?: option| answer| one)?\.{0,3}$/i;
  function fields(){
    // Custom radios (SmartRecruiters <spl-radio> in <spl-radio-group>) with no role="radiogroup": their shared parent is the group.
    for(const r of E.all('[role="radio"]'))if(!r.closest('[role="radiogroup"],[data-applykit-radiogroup]')){const p=r.parentElement;if(p&&[...p.children].filter(c=>c.getAttribute('role')==='radio').length>1)p.setAttribute('data-applykit-radiogroup','');}
    for(const b of E.all('button[type="button"]:not([data-applykit-listbox])'))if(!b.closest('[data-applykit-ui]')&&PLACEHOLDER_BUTTON.test(String(b.textContent||'').replace(/^[\s\-–—_.:·•]+|[\s\-–—_.:·•]+$/g,'')))b.setAttribute('data-applykit-listbox','');
    // Workday puts a hidden search input right after each dropdown button: the button is the field, not that input.
    return E.all('input,textarea,select,[role="combobox"],[role="radio"],button[aria-pressed],button[aria-haspopup="listbox"],button[data-applykit-listbox]').filter(el=>!(el.tagName==='INPUT'&&el.type==='text'&&el.previousElementSibling?.matches?.('button[aria-haspopup="listbox"],button[data-applykit-listbox]')));
  }
  // "Autofill anyway": the user told JobFiller this page is an application although it doesn't look like one.
  // Kept for this site in this tab, so the next steps of the same form fill too.
  const FORCED='applykit:forced';
  let forced=(()=>{try{return sessionStorage.getItem(FORCED)===location.hostname;}catch{return false;}})(),anywayShown=false;
  function formDetected(){
    if(forced)return true;
    const nodes=fields().filter(el=>!el.disabled&&el.type!=='password');
    const file=nodes.some(el=>el.type==='file'&&ApplyKitRules.fileKind([E.label(el),el.id,el.name].join(' '),0))||Boolean(globalThis.ApplyKitUpload?.candidates().length);
    const contact=nodes.filter(el=>E.visible(el)&&['firstName','fullName','email','phone'].includes(ApplyKitRules.classify(E.label(el),el.autocomplete||'')||ApplyKitAdapters.alias(el.name||el.id)));
    // Workday's SPA has no <form>: applyFlowPage wraps every application step.
    // SmartRecruiters (and other web-component forms) keep the form inside shadow roots.
    const CONTAINER='form,[class*="application"],[data-automation-id="jobApplicationPage"],[data-automation-id="applyFlowPage"]';
    const container=document.querySelector(CONTAINER)||(nodes.length?E.all(CONTAINER)[0]:null);
    const screening=nodes.some(el=>E.visible(el)&&!['search','password','hidden','submit','reset'].includes(el.type)&&!/^search\b/i.test(E.label(el))&&!el.closest('header,[data-automation-id="utilityMenu"],[data-automation-id="globalNavigation"]'));
    // On a known job platform, its sign-in step belongs to the application too (iCIMS: /jobs/<id>/<title>/login).
    const continuation=Boolean(selection)||ApplyKitAdapters.detect(location.hostname,document,location)!=='Standard form'&&/apply|application|\/publication\/|\/screening\b|\/jobs\/\d+\/[^/]+\/(?:login|candidate)\b/i.test(location.pathname); // SmartRecruiters: /oneclick-ui/…/publication/<id>/screening
    // Experience steps can show only Add buttons (Workday "My Experience", Workable profile sections).
    const repeatable=Boolean(document.querySelector('[role="group"][aria-labelledby$="-section"] [data-automation-id="add-button"],[data-ui="experience"] [data-ui="add-section"],[data-ui="education"] [data-ui="add-section"]'));
    if(!jobApplication(file||repeatable))return false;
    // A known ATS host needs no <form> around its contact fields (SmartRecruiters' web components have none).
    const known=ApplyKitAdapters.detect(location.hostname,document,location)!=='Standard form';
    return file||repeatable||contact.length>=2&&(Boolean(container)||known)||(Boolean(container)||known)&&screening&&continuation;
  }
  // JobFiller runs on every website by default, so a contact form alone (sign-up, checkout, newsletter) must not
  // receive profile data: outside known ATS platforms, the page has to look like a job application.
  const jobWords=/\b(?:careers?|jobs?|apply|applying|application|applicants?|candidates?|recruit\w*|talent|hiring|vacanc(?:y|ies)|positions?|openings?|requisitions?|req)\b/i;
  function jobApplication(resumeOrHistory){
    if(selection||resumeOrHistory)return true;
    if(ApplyKitAdapters.detect(location.hostname,document,location)!=='Standard form')return true;
    if(jobWords.test(decodeURIComponent(location.hostname+' '+location.pathname).replace(/[-_./]+/g,' ')))return true;
    const headings=[document.title,...[...document.querySelectorAll('h1,h2,legend')].slice(0,12).map(el=>el.textContent)].join(' ');
    return jobWords.test(headings)||/\b(?:resume|cv|cover letter|work experience|work authori[sz]ation|sponsorship)\b/i.test(headings);
  }
  // ── The Capsule (capsule.js draws it; this wires it to the engine) ─────────────────────────────────────────
  // One element on the page, one primary action per state: offer → filling → review / ready → submitted → learn.
  let choice=null,ui=null,offerPick='',profileList=[],defaultProfileId='',activeProfile='',switching='',offerNext=null,paused=false,policy=null,trustAsked=false,progressTimer=0,progressTotal=0,learnTimer=0,suggested=new Set();
  const confirmed=new Set(),remembered=new Set(),flashed=new WeakSet(),resolutionsById=new Map();
  // Later passes only report new fields, so answers are kept per field for the whole page.
  const allResolutions=()=>[...resolutionsById.values()];
  const phases={LOADING_PROFILE:'Loading your profile…',UPLOADING_RESUME:'Attaching your résumé…',WAITING_FOR_RESUME_PARSING:'Waiting for the site to read your résumé…',VALIDATING:'Checking the page…',WORKDAY_SIGNING_IN:'Signing in…',WORKDAY_CREATING_ACCOUNT:'Creating your account…',WORKDAY_SIGNED_IN:'Signed in'};
  function friendly(phase){if(/^READY_FOR_REVIEW/.test(phase))return 'Ready for your review.';if(/^SCANNING/.test(phase))return 'Filling…';return phases[phase]||phase;}
  const role=p=>String(p?.name||'').replace(/\.(pdf|docx?)$/i,'').split(/\s*[-–—|·:(]\s*/)[0].trim()||'Profile';
  // The résumé version shown in "Fill with Alex · Backend": a short code in parentheses, else the role part of the profile name.
  const versionName=p=>globalThis.ApplyKitProfileMatch?.label?ApplyKitProfileMatch.label(p):legacyName(p);
  const legacyName=p=>{const name=String(p?.name||''),code=name.match(/\(([^)]{2,24})\)/)?.[1];const r=role(p);if(code)return code;if(!r||r.length<5||new RegExp(String(p?.firstName||'^$'),'i').test(r))return String(p?.jobTitle||r||'');return r;};
  const firstName=p=>String(p?.preferredName||p?.firstName||'').trim()||role(p);
  const clean=text=>String(text||'').replace(/\s+/g,' ').replace(/^[\s*✱]+|[\s*✱]+$/g,'').trim();
  const platformName=()=>ApplyKitAdapters.detect(location.hostname,document,location);
  const trustKey=()=>{const p=platformName();return p==='Standard form'?location.hostname:p;};
  const ACCEPTED='applykit:accepted',LEARN='applykit:learn',SNAPSHOT='applykit:snapshot';
  const wasAccepted=()=>{try{return sessionStorage.getItem(ACCEPTED)===trustKey();}catch{return false;}};
  const PRIVATE=new Set(Object.keys(ApplyKitPolicy.defaults().demographics));
  const scopeLabel=()=>context?.country?`Remember for ${context.country} jobs`:'Remember everywhere';
  function capsule(){
    if(ui)return ui;
    ui=ApplyKitCapsule.create({
      fill:()=>fillOffer(),
      menu:menuItems,
      jump:(item,reveal)=>reveal?revealField(item.el):focusField(item.el),
      reveal:item=>{revealField(item.el);loadComboChoices(item);},
      answer:(item,value,remember,ai)=>answerInline(item,value,remember,ai),
      typeIn:(item,value,remember)=>typeAnswer(item,value,remember),
      draft:(item,fresh)=>draftAnswer(item,fresh),
      choose:(item,index,remember)=>answerChoice(item,index,remember),
      profiles:()=>dockProfiles(),
      pickProfile:id=>pickProfile(id),
      job:()=>({jobTitle:context?.jobTitle||tracked()?.jobTitle||'',company:context?.company||tracked()?.company||''}),
      resolved:item=>{if(item.level==='check')confirmed.add(item.id);if(item.el)multiOpen.delete(E.identity(item.el));},
      allResolved:()=>showReady(),
      trust:yes=>{trustAsked=true;send({type:'application:fill-trust',key:trustKey(),auto:yes}).then(r=>{policy=r||policy;}).catch(()=>{});showReady(true);},
      resume:()=>send({type:'application:enable-site'}).then(()=>{paused=false;ui.set({kind:'hidden'});refresh();}).catch(showError),
      learnSave:(on)=>learnSave(on),learnSkip:()=>learnSkip(),
      detent:detent=>send({type:'application:capsule-detent',detent}).catch(()=>{}),
      press:()=>pressPrimary(),goSubmit:()=>goToSubmit(),changed:st=>badge(st),
      stayHere:()=>stayOnStep(),autoPress:()=>autoPress(),
    });
    host=ui.host;
    send({type:'application:capsule-detent'}).then(r=>{if(r?.detent)ui.setDetent(r.detent);}).catch(()=>{});
    loadProfiles();
    return ui;
  }
  function menuItems(){
    const items=[{label:'Fill again',run:()=>fillNow()}];
    if(selection?.resume)items.push({label:'Attach résumé again',run:()=>{state.uploadedResumeId=null;upload=null;state.forceUpload=true;schedule();}});
    if(profileList.length>1){items.push('-',{heading:'Fill as'});for(const p of profileList)items.push({label:versionName(p),checked:p.id===activeProfile,run:()=>{if(p.id!==activeProfile)useProfile(p.id);}});}
    const prefs=autoPrefs(),toggle=(key,on)=>send({type:'application:set-automatic',key,value:on}).then(r=>{if(context?.preferences)context.preferences.automatic={...context.preferences.automatic,[key]:on};if(!on)stayOnStep();}).catch(showError);
    items.push('-',{label:'Continue pages for me',checked:prefs.continueSteps!==false,run:()=>toggle('continueSteps',prefs.continueSteps===false)},{label:'Submit for me after the review',checked:prefs.submitForMe!==false,run:()=>toggle('submitForMe',prefs.submitForMe===false)});
    items.push('-',{label:'Show filling progress',run:()=>send({type:'application:open-panel'}).catch(()=>{})},{label:'Answers & settings…',run:()=>send({type:'application:open-preferences'}).catch(showError)},
      {label:'Pause on this site',run:()=>send({type:'application:disable-site'}).then(()=>{stop();paused=true;capsule().set({kind:'paused'});}).catch(showError)});
    return items;
  }
  async function loadProfiles(){
    try{const {profiles=[],selected}=await send({type:'application:profiles'});profileList=profiles;defaultProfileId=selected||'';activeProfile=selection?.profile.id||activeProfile||selected||'';}
    catch{profileList=[];}
    suggestProfile();ui?.refresh();
  }
  // The job this page belongs to (top page only): its key and title choose the résumé version in the worker.
  // The application page: the top page, or a frame that holds the form inside another site's page (Greenhouse's
  // job_app embed on a company careers site). Small frames (reCAPTCHA, payment, video) never count.
  // An embedded form (iframe) has no posting of its own: the tab's job (from the top page) fills in country and company.
  function withTabJob(ctx,next){const j=next?.job;if(j&&window.top!==window){if(!ctx.country&&j.country)ctx.country=j.country;if(!ctx.company&&j.company)ctx.company=j.company;}return ctx;}
  let tabJobSent='';
  function shareTabJob(){if(window.top!==window||tabJobSent===location.href)return;tabJobSent=location.href;const job=topJob();if(!job?.key||!job.country)return;
    // Only job postings: a page that names a job country and embeds a form or posting data. Nothing else is shared.
    const posting=[...document.querySelectorAll('script[type="application/ld+json"]')].some(x=>/"JobPosting"/.test(x.textContent||''))||[...document.querySelectorAll('iframe')].some(f=>/greenhouse|lever|ashby|workday|icims|smartrecruiters|jobvite|workable/i.test(f.src||''));
    if(posting)send({type:'application:tab-job',job}).catch(()=>{});}
  function appFrame(){return window.top===window||innerWidth>=420&&formDetected();}
  function topJob(){
    if(!appFrame())return null;
    try{const T=globalThis.ApplyKitTracker,j=T.info(document,location),top=window.top===window?ApplyKitPageContext.fromDocument(document,location,document.referrer):null;
      // The top page also tells embedded application forms (Greenhouse iframes) where the job is and who is hiring.
      return {key:j.key,title:T.isJobTitle(j.jobTitle)?j.jobTitle:'',...(top?{country:top.country||'',company:top.company||j.company||''}:{})};}catch{return null;}
  }
  // Why this version: shown on the offer ("✦ Best match", "✦ Your usual", "↺ Same as before") and in the side panel.
  function choiceBadge(){
    const r=choice?.reason;
    if(r==='match')return {best:true,badge:'✦ Best match',why:choice.detail};
    if(r==='learned')return {best:true,badge:'✦ Your usual',why:choice.detail};
    if(r==='same-job')return {best:true,badge:'↺ Used for this job before',why:choice.detail};
    return {best:false,badge:'',why:''};
  }
  // "Using Backend. This role looks like Data / ML. Switch?" Suggested once per page, never switched silently. Only when
  // the worker had no title to go on (it already matched, or you picked, otherwise).
  function suggestProfile(){
    if(choice&&choice.reason!=='default')return;
    const M=globalThis.ApplyKitProfileMatch,title=context?.jobTitle||ApplyKitPageContext?.fromDocument?.(document,location,document.referrer)?.jobTitle;
    if(!ui||!M||!title||profileList.length<2||suggested.has(location.pathname))return;
    // The bundled sample profile is never suggested over a profile of your own.
    const own=profileList.filter(p=>!p.sample);if(own.length<2)return;
    const match=M.best(own,title);if(!match||match.profile.id===activeProfile)return;
    suggested.add(location.pathname);
    // Before filling, the better résumé simply becomes the offer: one tap fills with it. The ⋯ menu still lists the others.
    if(ui.state.kind==='offer'){ui.set({...ui.state,version:versionName(match.profile),best:true,bestId:match.profile.id});return;}
    ui.suggest({title:`${versionName(match.profile)} fits this job`,sub:'Using '+versionName(profileList.find(p=>p.id===activeProfile)),action:'Switch',run:()=>useProfile(match.profile.id)});
  }
  // The dock's profile chip and picker: every profile, the one filling now, and the one that fits this job best.
  function dockProfiles(){
    const st=ui?.state,showing=st?.kind==='offer'&&st.bestId?st.bestId:activeProfile;
    return profileList.map(p=>({id:p.id,label:versionName(p),firstName:p.firstName,preferredName:p.preferredName,lastName:p.lastName,email:p.email,city:p.city,country:p.country,
      active:p.id===showing,best:st?.kind==='offer'&&st.best&&p.id===st.bestId,isDefault:p.id===defaultProfileId}));
  }
  // Before filling, picking a profile only changes what Fill will use; on a filled page it switches (your typing stays).
  function pickProfile(id){
    const p=profileList.find(x=>x.id===id);if(!p)return;
    // Asked which profile to use: the pick starts filling with it.
    if(ui?.state.kind==='offer'){offerPick=id;ui.set({...ui.state,version:versionName(p),bestId:id,best:false});if(ui.state.ask)fillOffer();return;}
    useProfile(id);
  }
  // When JobFiller asked which profile to use, Fill is that choice: tell the background (as a pick from the list does),
  // or the next run is asked again and the dock goes straight back to "Ready to fill".
  function fillOffer(){const st=ui?.state;if(st?.kind==='offer'&&(st.ask||st.bestId&&st.bestId!==activeProfile))return useProfile(st.bestId||activeProfile);fillNow();}
  function fillNow(){
    try{sessionStorage.setItem(ACCEPTED,trustKey());}catch{}
    // Only the page itself counts as a filled site; embedded frames (reCAPTCHA, tag managers, widgets) never do.
    if(!state.acceptSent&&appFrame()){state.acceptSent=true;send({type:'application:fill-accepted',key:trustKey()}).then(r=>{policy=r||policy;}).catch(()=>{});}
    offerNext=null;paused=false;state.seen=new Set();state.corrected=new Set();globalThis.ApplyKitWorkdayAuth?.reset();globalThis.ApplyKitSuccessFactorsAuth?.reset();state.attempts=new WeakMap();state.touched=new WeakSet();enabled=true;state.cancelled=false;
    capsule().set({kind:'filling',text:'Filling…',done:0,total:0});schedule();
  }
  // Switching profile: values JobFiller entered for the previous profile are replaced; anything the user typed stays.
  async function useProfile(id){
    if(switching)return;switching=id;
    try{
      if(id!==activeProfile||!selection)await send({type:'application:select-profile',profileId:id});
      choice={reason:'picked',detail:'You chose it for this job'};
      if(selection&&selection.profile.id!==id){
        for(const [el] of state.expected){
          if(!el.isConnected||state.manual.has(el)||state.manualKeys.has(E.identity(el)))continue;
          state.machineParsed.add(el);
          if(el.tagName==='TEXTAREA'||el.tagName==='INPUT'&&/^(text|email|tel|url|number|)$/.test(el.type||'')&&!el.closest('[role="combobox"]')&&!el.getAttribute('role')){
            setValue(el,'');state.expected.delete(el);
          }
        }
        priorSelection=selection;selection=null;counts.clear();aiDrafts.clear();generation++;state.overwriteNext=true;
      }
      activeProfile=id;offerNext=null;fillNow();
    }catch(error){showError(error);}
    finally{switching='';}
  }
  function setValue(el,value){
    const setter=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value')?.set;setter?setter.call(el,value):el.value=value;
    el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));el.dispatchEvent(new FocusEvent('focusout',{bubbles:true,composed:true}));
  }
  // An answer typed in the Review sheet goes into the real field, counts as the user's own, and is remembered only
  // when the user left "Remember for …" on.
  // ai: the AI that wrote the draft the user kept unchanged, so the review still marks it as AI-written.
  function answerInline(item,value,remember,ai){
    const el=item.el;if(!el?.isConnected)return;
    state.manual.add(el);state.manualKeys.add(E.identity(el));state.touched.add(el);state.machineParsed.delete(el);
    setValue(el,value);
    if(ai)aiFilled.set(E.identity(el),{el,question:item.question,value,by:ai});else aiFilled.delete(E.identity(el));
    const question=clean(E.questionFor(el)||item.question);
    if(remember&&question){remembered.add(question);send({type:'application:save-answer',question,answer:value,country:context?.country||null}).catch(()=>{});}
    else recordLearn(el,value);
    schedule();
  }
  // ── New-account passwords inside an application (iCIMS): "new-password" boxes, or a password box with its re-enter box.
  // A sign-in box (one current-password field) is never one of them. Filled with the saved job-site password when
  // "Create accounts for me" is on; otherwise the dock asks, and the answer is never saved or learned.
  function accountPasswords(){
    const all=fields().filter(el=>el.type==='password'&&E.visible(el)&&!el.disabled&&!el.readOnly&&!el.closest('[data-applykit-ui]'));
    return all.length>=2||all.some(el=>el.autocomplete==='new-password')?all:[];
  }
  let passwordTried=false;
  async function fillPasswords(){
    const boxes=accountPasswords().filter(el=>!el.value);if(!boxes.length||passwordTried)return false;
    passwordTried=true;
    const login=await send({type:'application:site-credentials'}).catch(()=>null);
    if(!login?.password||login.autoCreate===false)return false;
    for(const el of boxes){setValue(el,login.password);el.dispatchEvent(new KeyboardEvent('keyup',{key:'a',bubbles:true}));counts.add(E.identity(el));}
    ui?.flash?.(boxes);return true;
  }
  function typePassword(item,value){
    for(const el of accountPasswords()){setValue(el,value);el.dispatchEvent(new KeyboardEvent('keyup',{key:'a',bubbles:true}));state.manual.add(el);state.manualKeys.add(E.identity(el));state.touched.add(el);}
    schedule();return {ok:true};
  }
  // Any other question is typed in the dock too: a dropdown is searched with the text and its match picked (iCIMS address
  // lookups, type-to-search lists); anything else gets the text. Only file uploads are left to the page.
  async function typeAnswer(item,value,remember){
    const el=item.el;if(!el?.isConnected)return {error:'This question is no longer on the page.'};
    if(el.type==='password')return typePassword(item,value);
    if(!(customCombo(el)||el.tagName==='SELECT')){answerInline(item,value,remember);return {ok:true};}
    const key=E.identity(el);state.manual.add(el);state.manualKeys.add(key);state.touched.add(el);state.machineParsed.delete(el);
    let ok=false;try{ok=await E.selectCombo(el,value,'answer',selection?.profile||{},state);}catch{}
    if(!ok){state.manual.delete(el);state.manualKeys.delete(key);return {error:`The site’s list has nothing matching “${value}”. Try other words.`};}
    const question=clean(E.questionFor(el)||item.question);
    if(remember&&question){remembered.add(question);send({type:'application:save-answer',question,answer:value,country:context?.country||null}).catch(()=>{});}
    else recordLearn(el,value);
    schedule();return {ok:true};
  }
  // A question with fixed options (a native select, a radio group or a dropdown) is answered in the dock with the same
  // options: chips for a few, a select menu for many, tick boxes for "check all that apply".
  // Dropdowns (div/button role=combobox, react-select inputs) list their options only when asked; they are read once,
  // when the question becomes current in the dock. Type-to-search boxes (city lookups) have no fixed list.
  const comboChoices=new Map(),multiOpen=new Set();
  const customCombo=el=>el&&(E.isIcims?.(el)||el.tagName!=='SELECT'&&(el.getAttribute('role')==='combobox'||el.getAttribute('aria-haspopup')==='listbox'||el.hasAttribute('data-applykit-listbox')));
  const placeholderOption=l=>/^(?:select|select one|select\.\.\.|choose|please select|--|—)$/i.test(String(l).trim());
  async function loadComboChoices(item){
    const el=item?.el,key=el&&E.identity(el);if(!customCombo(el)||comboChoices.has(key))return;
    comboChoices.set(key,'loading');if(ui?.state.kind==='review')showReview();
    let r={labels:[],multi:false,chosen:[]};try{r=await E.comboOptions(el)||r;}catch{}
    comboChoices.set(key,{labels:(r.labels||[]).filter(l=>!placeholderOption(l)).slice(0,300),multi:Boolean(r.multi),chosen:r.chosen||[]});
    if(ui?.state.kind==='review')showReview();
  }
  // Yes/No toggle buttons (Ashby): buttons with aria-pressed in one question, often beside a hidden checkbox.
  function toggleButtons(el){
    if(!el?.isConnected)return null;
    if(!el.hasAttribute?.('aria-pressed')&&el.type!=='checkbox')return null;
    const box=el.closest?.('.ashby-application-form-field-entry,[data-field-path],fieldset,[role="group"]');
    const peers=box?[...box.querySelectorAll('button[aria-pressed]')].filter(b=>E.visible(b)):[];
    return peers.length>1&&peers.length<=12?peers:null;
  }
  // A group of tick boxes ("check all that apply": As an employee / … / Not Applicable): the boxes of one question,
  // found the same way the form's questions are grouped, or by a shared name. A lone "I agree" box is not a group.
  function boxPeers(el){
    if(el?.type!=='checkbox'||isAck(el))return null;
    const box=el.closest('fieldset,[role="group"],[data-automation-id^="formField"],.ashby-application-form-field-entry,[data-field-path],.field,.application-question');
    let peers=box?[...box.querySelectorAll('input[type=checkbox]')]:[];
    if(peers.length<2&&el.name)peers=[...document.getElementsByName(el.name)].filter(b=>b.type==='checkbox');
    peers=peers.filter(b=>E.visible(b)||b.labels?.[0]&&E.visible(b.labels[0]));
    return peers.length>1&&peers.length<=40?peers:null;
  }
  function choicesFor(el){
    if(!el?.isConnected)return null;
    if(el.type==='checkbox'&&isAck(el))return [{label:'Tick the box',on:el.checked}];
    const toggles=toggleButtons(el);if(toggles)return toggles.map(b=>({label:clean(b.textContent).slice(0,60),on:b.getAttribute('aria-pressed')==='true'}));
    const boxes=boxPeers(el);if(boxes){const list=boxes.map(b=>({label:clean(E.label(b)).slice(0,80)||b.value,on:b.checked}));list.multi=true;return list;}
    if(customCombo(el)){const c=comboChoices.get(E.identity(el));if(!c?.labels?.length)return null;const now=clean(E.displayValue(el)||''),picked=new Set(c.multi?c.chosen:[now]);
      const list=c.labels.map(label=>({label:label.slice(0,80),on:picked.has(label)}));list.multi=c.multi;return list;}
    if(el.tagName==='SELECT'){const opts=[...el.options].filter(o=>!o.disabled&&o.value!==''&&!placeholderOption(o.textContent));return opts.length&&opts.length<=200?opts.map(o=>({label:o.textContent.trim().slice(0,80),on:o.selected&&el.value!==''})):null;}
    if(el.type==='radio'||el.getAttribute?.('role')==='radio'){const peers=radioPeers(el).filter(r=>E.visible(r)||r.labels?.[0]&&E.visible(r.labels[0]));return peers.length>1&&peers.length<=12?peers.map(r=>({label:optionLabel(r).slice(0,300)||r.value,on:r.checked??r.getAttribute('aria-checked')==='true'})):null;}
    return null;
  }
  // index: one option; an array of indexes: the ticked options of a multi-select (others are un-ticked).
  function answerChoice(item,index,remember){
    const el=item.el;if(!el?.isConnected)return;
    let label='';
    if(customCombo(el)){
      const c=comboChoices.get(E.identity(el));if(!c?.labels)return;
      const want=[].concat(index).map(i=>c.labels[i]).filter(Boolean);if(!want.length&&!c.multi)return;
      if(c.multi)multiOpen.add(E.identity(el));
      state.manual.add(el);state.manualKeys.add(E.identity(el));state.touched.add(el);state.machineParsed.delete(el);
      const profile=selection?.profile||{};
      (async()=>{
        if(c.multi)for(const old of c.chosen||[])if(!want.includes(old))E.comboRemove(el,old);
        for(const w of want)if(!(c.multi&&(c.chosen||[]).includes(w)))await E.selectCombo(el,w,'answer',profile,state).catch(()=>false);
        c.chosen=want;
      })().finally(()=>schedule());
      label=want.join(', ');
      const question=clean(E.questionFor(el)||item.question);
      if(remember&&question){remembered.add(question);send({type:'application:save-answer',question,answer:label,country:context?.country||null}).catch(()=>{});}
      else recordLearn(el,label);
      return;
    }
    const boxes=boxPeers(el);
    if(boxes){
      // Tick exactly the chosen boxes, untick the rest; the question stays open while the user is ticking.
      const want=new Set([].concat(index));multiOpen.add(E.identity(el));
      boxes.forEach((b,i)=>{if(b.checked!==want.has(i))b.click();state.manual.add(b);state.manualKeys.add(E.identity(b));state.touched.add(b);state.machineParsed.delete(b);});
      label=boxes.filter((b,i)=>want.has(i)).map(b=>clean(E.label(b))).join(', ');
      const question=clean(E.questionFor(el)||item.question);
      if(remember&&question&&label){remembered.add(question);send({type:'application:save-answer',question,answer:label,country:context?.country||null}).catch(()=>{});}
      else if(label)recordLearn(el,label);
      schedule();return;
    }
    if(el.type==='checkbox'&&isAck(el)){if(!el.checked)el.click();state.manual.add(el);state.manualKeys.add(E.identity(el));state.touched.add(el);schedule();return;}
    const toggles=toggleButtons(el);
    if(toggles){const b=toggles[index];if(!b)return;label=clean(b.textContent);b.click();for(const m of toggles){state.manual.add(m);state.manualKeys.add(E.identity(m));state.touched.add(m);}}
    else if(el.tagName==='SELECT'){const opts=[...el.options].filter(o=>!o.disabled&&o.value!==''&&!/^(select|choose|please|--|—)/i.test(o.textContent.trim()));const o=opts[index];if(!o)return;label=o.textContent.trim();setValue(el,o.value);}
    else{const peers=radioPeers(el).filter(r=>E.visible(r)||r.labels?.[0]&&E.visible(r.labels[0]));const r=peers[index];if(!r)return;label=optionLabel(r)||r.value;r.click();}
    for(const m of el.type==='radio'||el.getAttribute?.('role')==='radio'?radioPeers(el):[el]){state.manual.add(m);state.manualKeys.add(E.identity(m));state.touched.add(m);state.machineParsed.delete(m);}
    const question=clean(E.questionFor(el)||item.question);
    if(remember&&question&&label){remembered.add(question);send({type:'application:save-answer',question,answer:label,country:context?.country||null}).catch(()=>{});}
    else if(label)recordLearn(el,label);
    schedule();
  }
  // ── Review model: Needs you (we don't know) and Check (we guessed) ──
  const GUESS=new Set(['level-salary-default','profile-evidence']);
  const PROVENANCE={'level-salary-default':'A typical figure for this level, not one you gave','profile-evidence':'From your résumé'};
  const isEssay=el=>el?.tagName==='TEXTAREA'||el?.isContentEditable;
  const inlineable=el=>el&&el.tagName==='INPUT'&&/^(text|email|tel|url|number|)$/i.test(el.type||'')&&!el.closest('[role="combobox"]')&&!el.getAttribute('role')&&!el.readOnly;
  // The site's own message for a field it rejected ("Enter a phone number in the valid format…"), when it shows one.
  function siteError(el){
    const ids=[el.getAttribute('aria-errormessage'),...String(el.getAttribute('aria-describedby')||'').split(/\s+/)].filter(Boolean);
    const near=el.closest('[data-automation-id^="formField"],.ashby-application-form-field-entry,.application-question,.field,fieldset,[role="group"]');
    const nodes=[...ids.map(id=>document.getElementById(id)),...(near?near.querySelectorAll('[role="alert"],[data-automation-id="errorMessage"],[data-automation-id="inputAlert"],[class*="error-message"],[class*="errorMessage"],.error'):[])].filter(n=>n&&E.visible(n));
    const t=nodes.map(n=>n.textContent.replace(/\s+/g,' ').trim()).find(x=>x&&x.length<200&&/\w/.test(x));
    return t?t.replace(/^error:?\s*/i,''):'';
  }
  // The dock's answer box starts with what JobFiller would use: the question's answer, else the profile's value for
  // that kind of field (City → San Jose), so a search list only needs "Use".
  function prefillFor(el){const r=resolutionsById.get?.(E.identity(el));const v=r?.resolvedAnswer;if(v!=null&&typeof v!=='object'&&String(v).trim())return String(v).trim().slice(0,200);
    const k=ApplyKitRules.classify(E.label(el),el.autocomplete||''),p=selection?.profile?.[k];return k&&!/password/i.test(k)&&typeof p==='string'?p.trim().slice(0,200):'';}
  function reviewModel(){
    const items=[],seen=new Set();
    for(const i of fieldItems()){
      // A "check all that apply" question being ticked in the dock stays open until the user moves on.
      if(i.status!=='missing'&&i.status!=='invalid'&&!multiOpen.has(E.identity(i.el)))continue;
      const id='n:'+E.identity(i.el);if(seen.has(id))continue;seen.add(id);
      // One password answer fills the box and its re-enter box, so only the first is asked.
      if(i.secret&&items.some(x=>x.secret))continue;
      const inline=inlineable(i.el)&&!isEssay(i.el),choices=choicesFor(i.el);
      items.push({id,el:i.el,level:'needs',question:clean(i.label)||'This field',detail:i.detail||'',inline,essay:isEssay(i.el),choices,multi:Boolean(choices?.multi),loading:comboChoices.get(E.identity(i.el))==='loading',
        provenance:i.status==='invalid'?(siteError(i.el)||'The site says this needs a fix.'):i.el.type==='file'?'Attach a file on the page.':'',
        remember:(inline||choices||customCombo(i.el))&&!PRIVATE.has(ApplyKitQuestions.classify?.(i.label))&&ApplyKitQuestions.classify?.(i.label)!=='LEGAL_CONSENT'?{label:scopeLabel(),on:true}:null,
        suggestions:isEssay(i.el)?pastAnswers(clean(E.questionFor(i.el)||i.label)):undefined,
        // Typed in the dock: a search box for dropdowns, pre-filled with what the profile says when the page didn't take it.
        search:!inline&&!isEssay(i.el)&&(customCombo(i.el)||i.el.tagName==='SELECT'),prefill:i.secret?'':prefillFor(i.el),secret:Boolean(i.secret)});
    }
    const all=fields();
    for(const r of allResolutions()){
      if(r.fillResult!=='populated'||!(GUESS.has(r.source)||(r.confidence||1)<=.85))continue;
      const id='c:'+r.fieldIdentity;if(seen.has(id)||confirmed.has(id))continue;
      const el=all.find(x=>E.identity(x)===r.fieldIdentity);if(!el||!E.visible(el)||state.manual.has(el)||state.manualKeys.has(r.fieldIdentity))continue;
      const value=String(E.displayValue(el)||r.resolvedAnswer||'').trim();if(!value)continue;
      seen.add(id);
      items.push({id,el,level:'check',question:clean(r.originalQuestion||r.fieldLabel)||'This answer',value:value.length>40?value.slice(0,38)+'…':value,provenance:r.source==='profile-evidence'&&r.reason?r.reason:PROVENANCE[r.source]||'A best guess from your profile'});
    }
    for(const [key,ai] of aiFilled){
      const id='c:'+key;if(seen.has(id)||confirmed.has(id))continue;
      const el=ai.el;if(!el?.isConnected||!E.visible(el)||state.manual.has(el)||state.manualKeys.has(key))continue;
      seen.add(id);
      items.push({id,el,level:'check',question:ai.question,value:ai.value.length>40?ai.value.slice(0,38)+'…':ai.value,provenance:`Written by ${ai.by} from your profile, résumé and the job`,ai:ai.by});
    }
    return items;
  }
  // ── AI answers: questions the profile rules could not answer go to the user's own LLM, once per field. ──
  // Filled answers count as ours and are shown as "Check our guess"; demographic and legal-consent questions never go.
  const CONSENT_OPTION=/\b(?:i (?:do not |don['’]t )?(?:consent|agree|authori[sz]e|acknowledge|accept)|opt(?:-| )?(?:in|out))\b/i;
  // aiDrafts: every written answer already paid for (field key → {answer, by}), so the dock's drafts reuse them for free.
  const aiAsked=new Set(),aiFilled=new Map(),aiDrafts=new Map(),draftWait=new Map();
  // Human-verification challenges ("prove you're not a bot: decode this secret") are the person's to answer, never AI's.
  const HUMAN_CHECK=/\b(?:not a (?:ro)?bot|are you (?:a )?human|prove (?:that )?you(?:'re| are) (?:a )?human|captcha|figure out the (?:correct )?secret|encoded in a common format|decode (?:this|the following)|auto-?applying)\b/i;
  const neverToAI=question=>{const kind=ApplyKitQuestions.classify?.(question);return HUMAN_CHECK.test(question)||PRIVATE.has(kind)||kind==='LEGAL_CONSENT'||/\b(?:signature|sign your name|i certify|i agree|i consent|i acknowledge)\b/i.test(question);};
  function aiCandidates(){
    const out=[];
    for(const item of reviewModel()){
      if(item.level!=='needs'||!item.el?.isConnected||item.el.type==='file'||item.el.isContentEditable)continue;
      const key=E.identity(item.el);if(aiAsked.has(key))continue;
      if(neverToAI(item.question))continue;
      // A question whose options are consents ("I consent to the recording…" / "I do not consent…") is consent too,
      // whatever its title says (HelloFresh's "Interview Recording and AI Notetaker — Notice").
      if((item.choices||[]).some(c=>CONSENT_OPTION.test(c.label)))continue;
      // Closed questions reach this point only when the rules and the JobFiller API's question matching could not answer
      // them (reviewModel lists what is still open); AI is the fallback for those, and writes open text.
      if(item.choices)out.push({item,key,q:{id:key,question:item.question,kind:'choice',options:item.choices.map(c=>c.label)}});
      else if(item.essay||item.inline)out.push({item,key,q:{id:key,question:item.question,kind:item.essay?'essay':'text',...(item.el.maxLength>0?{maxLength:item.el.maxLength}:{})}});
    }
    return out;
  }
  async function aiAnswer(gen){
    // Dropdowns whose options only show in a pop-up list (Gem, Greenhouse react-select): read their options first, so AI
    // can answer what the rules and question matching could not.
    for(const item of reviewModel())if(item.level==='needs'&&item.el?.isConnected&&customCombo(item.el)&&!comboChoices.has(E.identity(item.el))&&!neverToAI(item.question)){if(gen!==generation||state.cancelled)return false;await loadComboChoices(item);}
    // "Paste/attach your résumé" text boxes: the résumé's own text, before anything goes to AI.
    for(const item of reviewModel()){
      if(item.level!=='needs'||item.el?.tagName!=='TEXTAREA'||!item.el.isConnected||state.manual.has(item.el)||!/\b(?:paste|attach|upload|copy|insert)\b.{0,20}\b(?:resume|résumé|cv)\b|^(?:resume|résumé|cv)(?: text)?\s*\*?$/i.test(item.question))continue;
      const r=await send({type:'application:resume-text'}).catch(()=>null);if(gen!==generation||!r?.text)break;
      const max=item.el.maxLength>0?item.el.maxLength:20000;setValue(item.el,r.text.slice(0,max));state.expected.set(item.el,E.displayValue(item.el));counts.add(E.identity(item.el));aiAsked.add(E.identity(item.el));
    }
    const list=aiCandidates();if(!list.length)return false;
    for(const x of list)aiAsked.add(x.key);
    const c=capsule(),quiet=['review','ready','learn','submitted','saved','submitting','trust','paused','offer'].includes(c.state.kind);
    if(!quiet)c.set({kind:'filling',text:`Answering ${list.length} question${list.length===1?'':'s'} with AI…`,done:0,total:0});
    // The questions sparkle on the page while AI writes them; each stops as its answer lands.
    ui?.aiGlow?.(list.map(x=>x.item.el));
    let reply;
    try{
      const jobText=ApplyKitPageContext.jobText(document,location);
      reply=await send({type:'application:ai-answers',job:{jobTitle:context?.jobTitle||'',company:context?.company||'',description:jobText},questions:list.map(x=>x.q)});
    }catch(error){ui?.aiGlow?.([]);console.warn('JobFiller AI answers:',error.message);if(!quiet&&!/^(?:review|ready)$/.test(capsule().state.kind))c.set({kind:'filling',text:'Filling…',done:0,total:0});return false;}
    ui?.aiGlow?.([]);
    if(gen!==generation||state.cancelled||!reply?.answers?.length)return false;
    const by=aiName(reply.provider);
    for(const a of reply.answers){const x=list.find(l=>l.key===a.id);if(x&&x.q.kind!=='choice'&&String(a.answer||'').trim())aiDrafts.set(x.key,{answer:String(a.answer).trim(),by});}
    let filled=0;
    for(const a of reply.answers){
      const x=list.find(l=>l.key===a.id),el=x?.item.el;
      // A radio's value is its option's fixed value, so a radio question is answered only when one in the group is checked.
      const tg=toggleButtons(el),bx=boxPeers(el),answered=tg?tg.some(b=>b.getAttribute('aria-pressed')==='true'):bx?bx.some(b=>b.checked):el?.type==='radio'?(el.name?[...document.getElementsByName(el.name)]:[el]).some(r=>r.checked):Boolean(E.displayValue(el));
      if(!el?.isConnected||state.manual.has(el)||state.manualKeys.has(x.key)||answered)continue;
      if(x.q.kind==='choice'){
        const index=x.q.options.indexOf(a.answer);if(index<0)continue;
        const toggles=toggleButtons(el);
        if(toggles){if(!toggles[index])continue;toggles[index].click();for(const b of toggles)counts.add(E.identity(b));}
        else if(bx){if(!bx[index])continue;bx[index].click();for(const b of bx)counts.add(E.identity(b));}
        else if(customCombo(el)){const c=comboChoices.get(E.identity(el));if(!c?.labels?.[index])continue;if(!await E.selectCombo(el,c.labels[index],'answer',selection?.profile||{},state).catch(()=>false))continue;state.expected.set(el,E.displayValue(el));}
        else if(el.tagName==='SELECT'){const opts=[...el.options].filter(o=>!o.disabled&&o.value!==''&&!/^(select|choose|please|--|—)/i.test(o.textContent.trim()));if(!opts[index])continue;setValue(el,opts[index].value);}
        else{const peers=el.name?[...document.getElementsByName(el.name)].filter(r=>r.type==='radio'&&E.visible(r)):[el];if(!peers[index])continue;peers[index].click();for(const r of peers)counts.add(E.identity(r));}
      }else{setValue(el,a.answer);state.expected.set(el,E.displayValue(el));}
      counts.add(x.key);aiFilled.set(x.key,{el,question:x.item.question,value:a.answer,by});filled++;
      ui?.flash?.([el],'ai');
    }
    return filled>0;
  }
  const aiName=provider=>provider==='applykit'?'JobFiller AI':provider==='openai'?'ChatGPT':'AI';  // the server may switch JobFiller AI's model
  // A draft for the question the user is answering in the dock. It only goes into the dock's text box; the user edits it
  // and presses Use. To save tokens: an answer the automatic pass already wrote is reused for free, and one request drafts
  // every essay still waiting in the dock (the profile, résumé and job are sent once, not once per question).
  // fresh ("Rewrite with AI"): a new draft for this question alone.
  async function draftAnswer(item,fresh){
    const el=item?.el;if(!el?.isConnected)return {error:'This question is no longer on the page.'};
    const key=E.identity(el),question=clean(E.questionFor(el)||item.question);
    if(neverToAI(question))return {error:'JobFiller never sends this question to AI.'};
    if(!fresh){
      if(aiDrafts.has(key))return aiDrafts.get(key);
      if(draftWait.has(key)){await draftWait.get(key).catch(()=>{});if(aiDrafts.has(key))return aiDrafts.get(key);}
    }
    const asks=[{el,key,question,essay:Boolean(item.essay)}];
    if(!fresh)for(const i of reviewModel()){
      if(asks.length>=6)break;
      if(i.level!=='needs'||!i.essay||!i.el?.isConnected)continue;
      const k=E.identity(i.el),q=clean(E.questionFor(i.el)||i.question);
      if(k===key||aiDrafts.has(k)||draftWait.has(k)||neverToAI(q))continue;
      asks.push({el:i.el,key:k,question:q,essay:true});
    }
    const gen=generation;
    const done=send({type:'application:ai-answers',job:{jobTitle:context?.jobTitle||'',company:context?.company||'',description:ApplyKitPageContext.jobText(document,location)},
      questions:asks.map(a=>({id:a.key,question:a.question,kind:a.essay?'essay':'text',draft:true,...(a.el.maxLength>0?{maxLength:a.el.maxLength}:{})}))})
      .then(reply=>{if(gen===generation&&!reply?.off)for(const a of reply?.answers||[]){const t=String(a.answer||'').trim();if(t)aiDrafts.set(String(a.id),{answer:t,by:aiName(reply.provider)});}return reply;});
    for(const a of asks)draftWait.set(a.key,done);
    let reply;
    try{reply=await done;}
    catch(error){return {error:error.message||'AI could not write an answer just now.'};}
    finally{for(const a of asks)if(draftWait.get(a.key)===done)draftWait.delete(a.key);}
    if(reply?.off)return {error:'AI answers are off. Sign in to JobFiller and turn on AI answers to use them.'};
    const answer=String((reply?.answers||[]).find(a=>String(a.id)===key)?.answer||'').trim();
    // An empty draft is asked once more on its own; if that is empty too, the box simply waits for the user (no error).
    if(!answer&&!fresh)return draftAnswer(item,true);
    return answer?{answer,by:aiName(reply.provider)}:{empty:true};
  }
  // Essay questions: your two closest saved answers (by shared words), offered as starting points. Never filled silently.
  function pastAnswers(question){
    const words=q=>new Set((String(q).toLowerCase().match(/[a-z]{4,}/g)||[]).filter(w=>!/^(your|what|with|have|this|that|would|about|which|when|where|please|describe|tell)$/.test(w)));
    const w=words(question);if(!w.size)return [];
    const list=[...(selection?.preferences?.answers||[]),...(selection?.profile?.applicationPreferences?.answers||[])];
    const seen=new Set(),out=[];
    for(const a of list){const ans=String(a?.answer||'').trim();if(ans.length<30||seen.has(ans))continue;seen.add(ans);const o=words(a.question);let n=0;for(const x of w)if(o.has(x))n++;const score=n/Math.max(1,Math.min(w.size,o.size));if(score>=.34)out.push({score,question:String(a.question).slice(0,200),answer:ans.slice(0,2000)});}
    return out.sort((a,b)=>b.score-a.score).slice(0,2).map(({question,answer})=>({question,answer}));
  }
  // ── The page's own primary button: Continue on a step, Submit on the last one. Pressed only from the Capsule. ──
  // iCIMS's candidate step says "Submit Profile": it saves the profile and goes on to the next step (not the final submit).
  const PRIMARY=/^(?:submit(?: (?:my |your )?(?:application|profile)| (?:and|&) continue)?|apply(?: now| for this (?:job|position|role))?|send(?: (?:my )?application)?|finish|continue|next(?: step)?|proceed|save (?:and|&) (?:continue|next)|review(?: (?:my |your )?application)?)$/i;
  // Web-component buttons (SmartRecruiters <spl-button>) slot their label in from the host element.
  // The words a person sees on a button, in the page's own letters: innerText drops hidden extras (iCIMS) but follows
  // CSS uppercase (Lever's "SUBMIT APPLICATION"), so it decides only which words, not their case.
  const visibleText=b=>{const raw=clean(b.textContent||''),vis=clean(b.innerText||'');if(!vis)return raw;if(vis.toLowerCase()===raw.toLowerCase())return raw;
    const i=raw.toLowerCase().indexOf(vis.toLowerCase());return i>=0?raw.slice(i,i+vis.length):vis;};
  const buttonText=b=>clean(b.tagName==='INPUT'?b.value:(b.getAttribute('aria-label')&&!b.textContent.trim()?b.getAttribute('aria-label'):!b.textContent.trim()&&b.querySelector?.('slot')&&b.getRootNode?.()?.host?b.getRootNode().host.textContent:visibleText(b))); // visible text: iCIMS adds a hidden "Apply" to "Apply for this job online"
  function formRoot(){
    const wd=document.querySelector('[data-automation-id="applyFlowPage"]');if(wd)return wd;
    const forms=[...document.forms].filter(f=>E.visible(f)||f.offsetHeight);
    return forms.sort((a,b)=>b.elements.length-a.elements.length)[0]||document.body;
  }
  function submitCandidates(){
    const root=formRoot();
    // Buttons tied to the form by its form="…" attribute count too (BambooHR puts Submit in a page footer, outside <form>).
    const outside=root.id&&root.tagName==='FORM'?[...document.querySelectorAll(`button[form="${CSS.escape(root.id)}"],input[type=submit][form="${CSS.escape(root.id)}"]`)].filter(b=>!root.contains(b)):[];
    // With no <form>, buttons inside shadow roots count too (SmartRecruiters).
    return [...(root===document.body?E.all('button,input[type=submit],[role="button"]'):root.querySelectorAll('button,input[type=submit],[role="button"]')),...outside].filter(b=>E.visible(b)&&!b.disabled&&b.getAttribute('aria-disabled')!=='true'&&!b.closest('[data-applykit-ui],header,nav')&&PRIMARY.test(buttonText(b)));
  }
  function primaryAction(){
    // Workday's footer button: Next/Continue on steps; the Review step may use a submit-specific id.
    let el=[...document.querySelectorAll('[data-automation-id="pageFooterNextButton"],[data-automation-id="pageFooterSubmitButton"],[data-automation-id="submitButton"]')].find(b=>E.visible(b)&&!b.disabled&&b.getAttribute('aria-disabled')!=='true');
    if(!el){
      let list=submitCandidates();
      // The page's own footer can sit outside the application area (Workday Review): look page-wide for one clear button.
      if(!list.length&&formRoot()!==document.body)list=[...document.querySelectorAll('button,input[type=submit],[role="button"]')].filter(b=>E.visible(b)&&!b.disabled&&b.getAttribute('aria-disabled')!=='true'&&!b.closest('[data-applykit-ui],header,nav')&&PRIMARY.test(buttonText(b)));
      if(list.length>1){const typed=list.filter(b=>b.type==='submit');if(typed.length)list=typed;}
      if(list.length!==1)return null;el=list[0];
    }
    const label=buttonText(el).slice(0,40)||'Continue';
    const final=/\b(?:submit|apply|send|finish)\b/i.test(label)&&!/\b(?:continue|next|review|save|profile)\b/i.test(label);
    return {el,label,final,verb:/apply/i.test(label)?'Apply':/send/i.test(label)?'Send':/finish/i.test(label)?'Finish':'Submit'};
  }
  let pressTimer=0;
  // What earlier pages of this application were filled with (kept for this tab while the flow goes on), for the
  // review before Submit. Cleared once the application is submitted.
  const EARLIER='applykit:earlier-fields';
  function earlierFields(){try{const v=JSON.parse(sessionStorage.getItem(EARLIER)||'null');return v&&v.job===(tracked()?.key||location.hostname)?v.fields:[];}catch{return [];}}
  function rememberPage(){
    try{const step=stepInfo()?.name||location.pathname,items=answeredItems().map(i=>({label:i.label.slice(0,160),value:String(i.value||'').slice(0,300),...(i.ai?{ai:i.ai}:{}),step})).filter(f=>f.label&&f.value);
      const keep=earlierFields().filter(f=>f.step!==step);sessionStorage.setItem(EARLIER,JSON.stringify({job:tracked()?.key||location.hostname,fields:[...keep,...items].slice(-200)}));}catch{}
  }
  // The site's page-level error summary (Workday "Errors Found"; role=alert banners), as one short line.
  function pageErrorEl(){
    const head=[...document.querySelectorAll('h2,h3,div,span,p')].find(e=>!e.children.length&&/^errors? found$/i.test(e.textContent.trim())&&E.visible(e));
    if(head)return head.closest('[data-automation-id="errorBanner"],[role="alert"],section,div[tabindex]')||head.parentElement;
    return [...document.querySelectorAll('[role="alert"],[data-automation-id="errorBanner"]')].find(e=>E.visible(e)&&e.textContent.trim()&&!e.closest('[data-applykit-ui],[data-automation-id^="formField"]'));
  }
  function pageError(){
    const el=pageErrorEl();if(!el)return '';
    const lines=String(el.innerText||'').split('\n').map(l=>l.trim()).filter(l=>l&&!/^errors? found$/i.test(l)&&!/^\d+$/.test(l));
    return lines.map(l=>l.replace(/^error\s*[-:–]\s*/i,'')).slice(0,2).join(' · ').slice(0,160);
  }
  function pressPrimary(){
    const p=primaryAction();
    if(!p||reviewModel().length){showReview();return;}
    if(p.final){try{sessionStorage.removeItem(EARLIER);}catch{}}else rememberPage();
    if(p.final){const job=tracked();capsule().set({kind:'submitting',company:job?.company||context?.company||'',jobTitle:job?.jobTitle||context?.jobTitle||''});}
    else capsule().set({kind:'filling',text:'Continuing…',done:0,total:0});
    p.el.click();
    // If the site stays on this page (a validation error), show what it flagged.
    // While submitting, keep checking for the site's confirmation even if the page stops mutating.
    if(p.final){let n=0;const poll=setInterval(()=>{if(ui?.state.kind!=='submitting'||++n>20){clearInterval(poll);return;}watchSubmission();},1000);}
    clearTimeout(pressTimer);pressTimer=setTimeout(()=>{
      if(!(ui?.state.kind==='submitting'||ui?.state.kind==='filling'&&/…$/.test(ui.state.text||''))||tracked()?.submitted)return;
      if(ui.state.kind==='submitting'&&globalThis.ApplyKitTracker?.submitted(document,location,{lenient:true})){watchSubmission();return;}
      try{validate(lastReport||{});showReview();}catch(error){console.warn('JobFiller: review after submit failed',error);}
      // Still on the page with the site's own error summary ("Errors Found: Page Error") and nothing for the user in the
      // dock: say so, with the site's words, instead of "This page is done".
      if(ui?.state.kind!=='review'){const err=pageError();if(err)capsule().set({kind:'notice',tone:'amber',text:'The site didn\'t accept this page',sub:err,action:{label:'Show',quiet:true,run:()=>pageErrorEl()?.scrollIntoView({block:'center',behavior:'smooth'})}});}
      // Never leave the dock spinning on "Submitting…".
      if(ui?.state.kind==='submitting')try{showReady();}catch{capsule().set({kind:'notice',tone:'amber',text:'Check the page',sub:'We couldn\'t confirm the submission.'});}
    },6000);
  }
  function goToSubmit(){const b=submitCandidates().at(-1);if(b)focusField(b);}
  function stepInfo(){
    const bar=document.querySelector('[data-automation-id="progressBar"]');
    if(bar){const steps=[...bar.querySelectorAll('[data-automation-id^="progressBar"][data-automation-id$="Step"]')];const at=steps.findIndex(x=>x.getAttribute('data-automation-id')==='progressBarActiveStep');
      if(steps.length>1)return {index:Math.max(0,at),total:steps.length,name:clean(steps[Math.max(0,at)]?.querySelector('label')?.textContent||steps[Math.max(0,at)]?.textContent||'').replace(/^(?:current step|step)\s*\d+\s*(?:of\s*\d+)?\s*/i,'').slice(0,40)};}
    const cur=document.querySelector('[aria-current="step"]');
    if(cur){const list=cur.closest('ol,ul,[role="list"]'),items=list?[...list.children]:[];const at=items.indexOf(cur.closest('li')||cur);if(items.length>1&&at>=0)return {index:at,total:items.length,name:clean(cur.textContent).slice(0,40)};}
    return null;
  }
  // What will be sent, for the Hold to Submit summary.
  let pastNote=null,pastKey='';
  function sendSummary(){
    const job=tracked(),items=answeredItems(),company=job?.company||context?.company||'';
    const salary=items.find(i=>/salary|compensation|pay expectation|desired pay|expected pay/i.test(i.label));
    const typed=items.filter(i=>i.source==='Typed by you').length;
    const priv=allResolutions().filter(r=>r.fillResult==='populated'&&/demographic|non-disclosure/.test(r.source||'')).length;
    if(company&&pastKey!==company+'|'+(salary?.value||'')){pastKey=company+'|'+(salary?.value||'');pastNote=null;
      send({type:'application:past-salary',company,key:job?.key||''}).then(r=>{
        const num=v=>{const m=String(v||'').replace(/,/g,'').match(/\d+(?:\.\d+)?\s*k?/i);return m?parseFloat(m[0])*(/k/i.test(m[0])?1000:1):NaN;};
        if(r?.answer&&salary&&Math.abs(num(r.answer)-num(salary.value))>1){const when=new Date(r.appliedAt+'T12:00:00');pastNote=`Last time you told ${r.company} ${r.answer} (${isNaN(when)?r.appliedAt:when.toLocaleDateString(undefined,{month:'short',day:'numeric'})}).`;if(ui?.state.kind==='ready'&&ui.state.summary)ui.set({...ui.state,summary:{...ui.state.summary,warn:pastNote}});}
      }).catch(()=>{});}
    const rows=[['Role',job?.jobTitle||context?.jobTitle||document.title.slice(0,60)],['Profile',selection?.profile?versionName(selection.profile):''],['Answers',`${items.length}${typed?`, ${typed} typed by you`:''}`]];
    if(salary)rows.push(['Salary',salary.value]);
    if(priv)rows.push(['Private',`${priv} × Prefer not to say`]);
    // Every field and the answer that goes with it, as the employer will see it.
    // Pages filled earlier in a multi-page flow come first, so the review shows the whole application.
    const here=items.map(i=>({label:i.label.slice(0,160),value:String(i.value||'').slice(0,300),...(i.ai?{ai:i.ai}:{})})).filter(f=>f.label&&f.value);
    const seen=new Set(here.map(f=>f.label+'\u0000'+f.value));
    const fields=[...earlierFields().filter(f=>!seen.has(f.label+'\u0000'+f.value)),...here].slice(0,200);
    return {company,rows:rows.filter(([,v])=>v),fields,warn:pastNote};
  }
  // Toolbar badge: how many things need you on this tab, or a check when ready.
  let lastBadge='';
  function badge(st){
    if(!appFrame())return;
    const text=st.kind==='review'?String(st.count||st.items?.length||''):['ready','submitted','saved','learn'].includes(st.kind)?'✓':'';
    const key=text+st.kind;if(key===lastBadge)return;lastBadge=key;
    send({type:'application:badge',text,color:st.kind==='review'?'#ff9f0a':'#34c759'}).catch(()=>{});
  }
  function summaryLine(){
    const items=fieldItems(),filled=items.filter(i=>i.status==='filled'||i.status==='yours').length;
    const priv=allResolutions().filter(r=>r.fillResult==='populated'&&/demographic|non-disclosure/.test(r.source||'')).length;
    return `${filled} filled`+(priv?` · ${priv} private`:'');
  }
  function showReview(){
    const c=capsule(),items=reviewModel();
    if(!items.length)return showReady();
    c.set({kind:'review',items,count:items.length,summary:summaryLine(),step:stepInfo()});
    // Dropdown choices: react-select lists come from the component (nothing opens on the page), so all load now;
    // other dropdowns are opened only for the question in view.
    for(const it of items)if(it.level==='needs'&&E.isReactSelect?.(it.el))loadComboChoices(it);
    const cur=c.curItem?.();if(cur)loadComboChoices(cur);
  }
  let readyRetry=0,readingTries=0;
  function showReady(afterTrust){
    const c=capsule();
    if(!afterTrust&&!trustAsked&&policy&&!policy.auto&&!policy.asked&&policy.accepts>=3){c.set({kind:'trust',platform:platformName()==='Standard form'?location.hostname.replace(/^www\./,''):platformName()});return;}
    const items=fieldItems(),filled=items.filter(i=>i.status==='filled').length;
    const p=primaryAction(),step=stepInfo();
    // Mid-application with no page button yet (Workday is drawing the next step): not "All filled · Submit on the page",
    // just a moment of reading; the next pass offers Continue or Submit.
    if(p||!step)readingTries=0;
    if(!p&&step&&step.index<step.total-1&&++readingTries<=4){c.set({kind:'filling',text:'Reading the page…',done:0,total:0});clearTimeout(readyRetry);readyRetry=setTimeout(()=>{if(ui?.state.kind==='filling'&&ui.state.text==='Reading the page…'){if(primaryAction())showReady(true);else schedule();}},1500);return;}
    if(!p&&platformName()==='Standard form'&&!/apply|application|career|job/i.test(location.hostname))c.set({kind:'best-effort',filled});
    else{const auto=autoKey(p,step,filled);let wait=auto&&!p.final?Math.max(CONTINUE_DELAY,AFTER_UPLOAD-(Date.now()-uploadAt)):0;
      // A countdown already running for the same button keeps going: page updates (iCIMS parsing the résumé) must not
      // restart it forever.
      const cur=ui?.state,keep=auto&&!p.final&&cur?.kind==='ready'&&cur.auto==='continue'&&cur.primary?.label===p.label&&cur.deadline>Date.now();
      if(keep)wait=cur.deadline-Date.now();
      c.set({kind:'ready',filled,step,primary:p?{label:p.label,final:p.final,verb:p.verb}:null,canGo:!p&&submitCandidates().length>0,summary:p?.final?sendSummary():null,
        auto:auto?(p.final?'submit':'continue'):'',since:keep?cur.since:Date.now(),deadline:auto&&!p.final?(keep?cur.deadline:Date.now()+wait):0});
      // The last page has no timer here: the dock scrolls the review and asks for Submit (autoPress) 3 s after the end.
      if(p&&!p.final)autoGo(auto,wait);}
  }
  // Hands-free: once a page is filled with nothing left for the user, JobFiller presses the page's own Continue after a
  // short pause, and on the last page shows everything the employer will receive (the dock grows and scrolls through
  // it), then presses Submit when the countdown ends. Any click or key on the page, or "Stop" in the dock, stops it
  // there and leaves the button to the user. Never twice on the same page (one the site sends back to stays for the
  // user). Settings: automatic.continueSteps and automatic.submitForMe (both on by default).
  // Sites that read the résumé after it is attached (eBay/Phenom "Resume Import") need a moment before Continue: pressing
  // it right away gets "Resume Import is mandatory". The pause counts from the attachment.
  const CONTINUE_DELAY=1500,AFTER_UPLOAD=8000;let autoTimer=0,uploadAt=0;const autoDone=new Set();
  const autoPrefs=()=>context?.preferences?.automatic||selection?.preferences?.automatic||{};
  // The query counts: Phenom (eBay) keeps one path for every step and changes only ?step=…&stepname=….
  const pageKey=(p,step)=>`${location.pathname}${location.search.replace(/[?&](?:utm_[a-z]+|source|src|ref)=[^&]*/gi,'')}|${step?.index??''}|${step?.name||''}|${p?.label||''}|${p?.final?'submit':'continue'}`;
  function autoKey(p,step,filled){
    if(!p||!(filled||lastReport||autoDone.size))return '';
    const prefs=autoPrefs();if(p.final?prefs.submitForMe===false:prefs.continueSteps===false)return '';
    if(p.final&&reviewModel().length)return '';
    const key=pageKey(p,step);return autoDone.has(key)?'':key;
  }
  function autoGo(key,wait){
    clearTimeout(autoTimer);if(!key)return;
    autoTimer=setTimeout(()=>{
      if(ui?.state.kind!=='ready'||!ui.state.auto||!ui.state.primary||autoDone.has(key))return;
      autoDone.add(key);pressPrimary();
    },wait);
  }
  // Automatic Submit, asked for by the dock once the review has scrolled to its end and 3 seconds have passed.
  function autoPress(){
    const st=ui?.state;if(st?.kind!=='ready'||st.auto!=='submit'||!st.primary?.final)return;
    const key=pageKey(st.primary,st.step);if(autoDone.has(key))return;autoDone.add(key);pressPrimary();
  }
  function stayOnStep(){
    clearTimeout(autoTimer);
    if(ui?.state.kind==='ready'&&ui.state.auto){autoDone.add(pageKey(ui.state.primary,ui.state.step));ui.set({...ui.state,auto:'',deadline:0});}
  }
  // A click or key press on the page itself (not in the dock) means the user is taking over.
  const interrupt=e=>{if(!ui?.state.auto||!e.isTrusted)return;if(e.composedPath().some(n=>n?.hasAttribute?.('data-applykit-ui')))return;stayOnStep();};
  document.addEventListener('pointerdown',interrupt,true);document.addEventListener('keydown',interrupt,true);
  // Progress ring while the engine fills, and a soft green halo on each field as it is filled.
  function startProgress(){
    if(progressTimer)return;
    progressTotal=Math.max(1,fieldItems().filter(i=>!(i.status==='yours')).length);
    progressTimer=setInterval(()=>{
      const fresh=[...state.expected.keys()].filter(el=>!flashed.has(el)&&el.isConnected);
      fresh.forEach(el=>flashed.add(el));if(fresh.length)ui?.flash(fresh);
      // The dock names the field just filled ("Filled: Email").
      const last=fresh.at(-1),name=last?clean(E.label(last)||E.questionFor(last)||'').slice(0,60):'';
      if(ui?.state.kind==='filling')ui.set({kind:'filling',text:ui.state.text,field:name||ui.state.field||'',done:Math.min(counts.size,progressTotal),total:progressTotal});
    },150);
  }
  function stopProgress(){clearInterval(progressTimer);progressTimer=0;}
  // Sign-in walls: plain words, and never a retry that could lock the account.
  function authNotice(message){
    const c=capsule();
    if(/won't try again|won’t try again/i.test(message)){
      const exists=/already has an account/i.test(message),created=/creation failed/i.test(message);
      // Say what happened and what to do: sign in on the page (JobFiller fills the rest after that) or fix the saved login.
      c.set({kind:'notice',tone:'amber',text:exists?'You already have an account on this site':created?'Couldn\'t create the account':'That password didn\'t work',
        sub:exists?'Your saved password didn\'t match. Sign in or reset it on the page; JobFiller fills the rest.':created?'Fix it on the page (e.g. the password rules); JobFiller fills the rest.':'Sign in on the page; JobFiller fills the rest. We won\'t retry, so you stay unlocked.',
        action:{label:'Update login',quiet:true,run:()=>send({type:'application:open-preferences',section:'accounts'}).catch(()=>{})}});}
    // The account was made but the site won't sign it in until its email is verified. "Create again" is there for a
    // creation that didn't take: one more create + one sign-in, still capped.
    else if(/verification|verify/i.test(message)){const wd=/(^|\.)myworkday(?:jobs|site)\.com$/i.test(location.hostname)&&globalThis.ApplyKitWorkdayAuth?.forget;
      c.set({kind:'notice',tone:'accent',text:'Verify your account to continue',sub:'Open the email from Workday, then reload this page.',...(wd?{action:{label:'Create again',quiet:true,run:()=>{ApplyKitWorkdayAuth.forget();c.set({kind:'filling',text:'Creating your account…',done:0,total:0});schedule();}}}:{})});}
    else if(/save your .*password/i.test(message))c.set({kind:'notice',tone:'amber',text:'Sign in yourself',sub:'or save a job-site login in JobFiller',action:{label:'Settings',quiet:true,run:()=>send({type:'application:open-preferences',section:'sites'}).catch(()=>{})}});
    else if(/create it yourself/i.test(message))c.set({kind:'notice',tone:'amber',text:'Create the account yourself.',sub:'Automatic account creation is off.'});
    else c.set({kind:'notice',tone:'amber',text:message.length>70?message.slice(0,68)+'…':message});
  }
  // Tell the side panel the moment something changes, so it never lags behind the page (it also polls as a fallback).
  let notifyTimer=0;const notify=()=>{clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>{try{chrome.runtime.sendMessage({type:'applykit:changed'}).catch(()=>{});}catch{}},120);};
  function status(phase,report){notify();
    lastPhase=phase;if(report){lastReport=report;for(const r of report.resolutions||[])if(r.fieldIdentity)resolutionsById.set(r.fieldIdentity,r);}
    const c=capsule(),ready=/^READY_FOR_REVIEW/.test(phase);
    if(ready){stopProgress();
      const job=tracked();try{sessionStorage.setItem(SNAPSHOT,JSON.stringify({key:job?.key||'',answers:answeredItems().slice(0,80).map(a=>({q:a.label,a:a.value})),resume:selection?.resume?.name||'',at:new Date().toISOString()}));}catch{}
      if(['learn','submitted','saved','submitting'].includes(c.state.kind))return;
      if(c.state.kind==='trust')return;
      return showReview();}
    if(phases[phase]||/^SCANNING/.test(phase)){
      if(phase==='WORKDAY_SIGNED_IN')return;
      if(/^(?:WORKDAY_SIGNING_IN|WORKDAY_CREATING_ACCOUNT)$/.test(phase)){c.set({kind:'filling',text:phases[phase],done:0,total:0});return;}
      // Later passes on a page already filled (conditional questions, a re-check) stay quiet.
      if(['review','ready','best-effort','trust','learn','submitted','saved','paused','offer','submitting'].includes(c.state.kind))return;
      c.set({kind:'filling',text:/^SCANNING/.test(phase)?'Filling…':phases[phase],done:Math.min(counts.size,progressTotal||0),total:progressTotal||0});
      if(/^SCANNING/.test(phase))startProgress();
      return;
    }
    stopProgress();
    if(/workday|successfactors|account|sign/i.test(phase))return authNotice(String(phase));
    c.set({kind:'error',text:String(phase).length>80?String(phase).slice(0,78)+'…':String(phase),action:{label:'Try again',run:()=>fillNow()}});
  }
  function showError(error){status(error.message);}
  // ── Learning: answers the user typed are offered once, after submission. Never mid-form, never silently saved. ──
  function learnList(){try{return JSON.parse(sessionStorage.getItem(LEARN)||'[]');}catch{return [];}}
  function recordLearn(el,typed){
    if(!el?.isConnected||!selection)return;
    const question=clean(E.questionFor(el)||''),label=E.label(el);
    let answer=typed??(el.type==='radio'||el.getAttribute?.('role')==='radio'||el.hasAttribute?.('aria-pressed')?(el.tagName==='INPUT'?E.label(el):el.textContent.trim()):E.displayValue(el));
    answer=String(answer||'').trim();
    if(!question||question.length<6||!answer||answer.length>600||remembered.has(question))return;
    if(['password','file','checkbox','hidden','email','tel','url'].includes(el.type)||ApplyKitRules.classify(label,el.autocomplete||'')||ApplyKitRules.classify(question,''))return;
    if(/\b(consent|agree|certify|terms|privacy|signature|password)\b/i.test(question))return;
    const known=ApplyKitQuestions.resolve(question,[],selection.profile,{...context,preferences:selection.preferences});
    const changed=known.resolvedAnswer!==null&&known.resolvedAnswer!==undefined;
    if(changed&&String(known.resolvedAnswer).trim().toLowerCase()===answer.toLowerCase())return;
    const intent=ApplyKitQuestions.classify?.(question);
    const list=learnList().filter(x=>x.question!==question);
    list.push({question:question.slice(0,300),answer:answer.slice(0,600),country:context?.country||'',long:answer.length>80||isEssay(el),private:PRIVATE.has(intent),changed:Boolean(changed)});
    try{sessionStorage.setItem(LEARN,JSON.stringify(list.slice(-20)));}catch{}
  }
  function learnCard(company){
    const items=learnList().filter(x=>!remembered.has(x.question)).slice(0,5);
    if(!items.length)return false;
    capsule().set({kind:'learn',company,items:items.map(x=>({...x,scope:(x.private?'Private · off by default':x.long?'Long answer · off by default':x.country?`For ${x.country} jobs`:'Everywhere')+(x.changed?' · you changed our answer':''),on:!x.long&&!x.private}))});
    clearTimeout(learnTimer);
    const wait=()=>{learnTimer=setTimeout(()=>{if(document.activeElement===host)wait();else learnSkip();},12000);};wait();
    return true;
  }
  async function learnSave(items){
    clearTimeout(learnTimer);
    if(!items.length){try{sessionStorage.removeItem(LEARN);}catch{}const job=tracked();capsule().set({kind:'submitted',added:historyAdded,company:job?.company||context?.company||''});return;}
    let saved=0;for(const x of items){try{await send({type:'application:save-answer',question:x.question,answer:x.answer,country:x.long?null:x.country||null});remembered.add(x.question);saved++;}catch{}}
    try{sessionStorage.removeItem(LEARN);}catch{}
    capsule().set({kind:'saved',text:saved?'Saved.':'Couldn\'t save.',sub:saved?"You'll see these next time.":'Your answers wait in You → Answers.'});
  }
  function learnSkip(){
    clearTimeout(learnTimer);
    const items=learnList().filter(x=>!remembered.has(x.question));
    if(items.length)send({type:'application:queue-answers',answers:items.map(x=>({question:x.question,answer:x.answer,country:x.long?'':x.country}))}).catch(()=>{});
    try{sessionStorage.removeItem(LEARN);}catch{}
    const job=tracked();capsule().set({kind:'submitted',added:historyAdded,company:job?.company||context?.company||''});
  }
  // One-question wrappers (Ashby, data-field-path forms) mark required questions on the label's class; the asterisk is
  // drawn by CSS, so it is not in the label text.
  const ACK=/^(?:i (?:have )?read\b|i confirm\b|i acknowledge\b|i certify\b|i attest\b|i understand\b|i declare\b)/i;
  function isAck(el){const t=clean(E.label(el)||'');return ACK.test(t)&&ApplyKitQuestions.classify?.(t)==='LEGAL_CONSENT'&&!/\b(?:market|newsletter|email me|receive (?:emails|updates|communications)|job alerts|text messages|sms)\b/i.test(t);}
  // Radios that belong together: by name, or (sites that give radios no name, e.g. Gem) the radios of the nearest block
  // that holds several.
  const optionLabel=r=>r.type==='radio'?clean(E.label(r)):clean(r.textContent||r.getAttribute('label')||r.getAttribute('aria-label')||'');
  function radioPeers(el){
    if(el?.getAttribute?.('role')==='radio'&&el.type!=='radio'){const g=el.closest('[role="radiogroup"],[data-applykit-radiogroup]');return g?[...g.querySelectorAll('[role="radio"]')]:[el];}
    if(el?.type!=='radio')return [el];
    if(el.name)return [...document.getElementsByName(el.name)].filter(r=>r.type==='radio');
    for(let n=el.parentElement,i=0;n&&n!==document.body&&i<8;n=n.parentElement,i++){const rs=[...n.querySelectorAll('input[type=radio]')];if(rs.length>1)return rs.length<=12&&rs.every(r=>!r.name)?rs:[el];}
    return [el];
  }
  // The block that holds one question: the widest ancestor around these controls with no other field in it.
  function questionBox(members){
    const set=new Set(members);let box=null;
    for(let n=members[0]?.parentElement,i=0;n&&n!==document.body&&i<10;n=n.parentElement,i++){
      if([...n.querySelectorAll('input:not([type=hidden]),textarea,select,[role="combobox"],[role="radio"],button[aria-pressed]')].some(c=>!set.has(c)))break;box=n;}
    return box;
  }
  // The question's own words in its block (not the options' labels): its title (the first text element) and, apart, any
  // longer explanation under it (a policy, a description).
  function boxQuestion(box){
    if(!box)return {title:'',detail:''};const w=document.createTreeWalker(box,NodeFilter.SHOW_TEXT);let title='',titleEl=null,detail='';
    for(let n=w.nextNode();n;n=w.nextNode()){
      if(!n.nodeValue.trim()||n.parentElement?.closest('label'))continue;
      if(!titleEl){titleEl=n.parentElement.closest('h1,h2,h3,h4,h5,h6,legend,p,div,span')||n.parentElement;
        while(titleEl.parentElement&&titleEl.parentElement!==box&&clean(titleEl.parentElement.textContent)===clean(titleEl.textContent))titleEl=titleEl.parentElement;
        title=clean(titleEl.textContent);continue;}
      if(titleEl.contains(n))continue;
      if(detail.length<1200)detail+=n.nodeValue+' ';
    }
    return {title:title.replace(/\s*\*\s*$/,''),detail:clean(detail).slice(0,1200)};
  }
  // A separate required marker (Gem: <span class="requiredAsterisk">*</span>) beside the question, not in its text.
  const starred=box=>Boolean(box&&[...box.querySelectorAll('[class*="required" i],[class*="asterisk" i]')].some(x=>x.textContent.trim()==='*'));
  function labelRequired(el){
    const box=el.closest?.('.ashby-application-form-field-entry,[data-field-path]');
    return Boolean(box&&box.querySelector('label[class*="required"],legend[class*="required"],[class*="question-title"][class*="required"]'));
  }
  // Every visible field on the page, grouped like the user sees them, with what it holds now.
  function fieldItems(){
    const out=[],seen=new Set();
    // Resume uploads are file inputs, so they are listed from the upload state rather than their (empty) value.
    for(const el of globalThis.ApplyKitUpload?.candidates()||[]){
      if(seen.has(el))continue;seen.add(el);
      const done=['attachment-confirmed','server-upload-completed','file-selected','attached-earlier'].includes(upload?.status)||Boolean(el.files?.length);
      const required=el.required||el.getAttribute('aria-required')==='true'||/\*\s*$/.test(E.questionFor(el)||'');
      // An upload link's own words ("My Computer (Opens new window)", "Browse") are not a question: it is the résumé.
      let label=String(E.questionFor(el)||E.label(el)||'Resume').replace(/\s*\*\s*$/,'').replace(/\s+/g,' ').trim()||'Resume';
      if(/^(?:my computer|browse|choose file|upload|attach|select file|drop)\b|opens? (?:in )?(?:a )?new window/i.test(label))label='Resume';
      out.push({el,label:label.length>60?'Resume':label,required,status:done?'filled':required?'missing':'empty',value:done?(selection?.resume?.name||el.files?.[0]?.name||'Attached'):selection?.resume?'Attaching…':'No resume chosen for this profile'});
    }
    // A new account's password (iCIMS asks for one inside the application): a required field like any other, shown masked.
    for(const el of accountPasswords()){
      if(seen.has(el))continue;seen.add(el);
      const label=String(E.questionFor(el)||E.label(el)||'Password').replace(/\s*\*\s*$/,'').replace(/\s+/g,' ').trim()||'Password';
      out.push({el,label,required:true,status:el.value?'filled':'missing',value:el.value?'••••••••':'',secret:true});
    }
    for(const el of fields()){
      // Toggle buttons (Ashby Yes/No) are type=submit by default; aria-pressed marks them as answers, not form submits.
      if(!E.visible(el)||['file','hidden','password','submit','reset','image','search'].includes(el.type)&&!el.hasAttribute('aria-pressed')||el.closest('[data-applykit-ui],header,nav,[data-automation-id="utilityMenu"],[data-automation-id="globalNavigation"]'))continue;
      if(el.readOnly&&el.getAttribute('role')!=='combobox'&&!el.getAttribute('aria-haspopup'))continue;
      if(/leave (?:this|it) (?:field )?(?:blank|empty)/i.test(E.label(el)||''))continue;
      const choice=el.type==='radio'||el.type==='checkbox'||el.getAttribute('role')==='radio'||el.hasAttribute('aria-pressed');
      // An acknowledgement box ("I have read the above statement", "I confirm … is true") needs the user's own tick:
      // it is its own question and counts as required. Marketing opt-ins ("I agree to receive emails") do not.
      const ack=el.type==='checkbox'&&isAck(el);
      let group=el;
      if(choice&&!ack){const box=el.closest('fieldset,[role="radiogroup"],[data-applykit-radiogroup],[role="group"],[data-automation-id^="formField"],.ashby-application-form-field-entry,[data-field-path],.field,.application-question');if(box&&box.querySelectorAll('input[type=radio],input[type=checkbox],[role="radio"],button[aria-pressed]').length>1)group=box;}
      let nameless=false,detail='';
      if(el.type==='radio'&&group===el){const peers=radioPeers(el);if(peers.length>1){const box=questionBox(peers);if(box){group=box;nameless=!el.name;}}}
      if(seen.has(group))continue;seen.add(group);
      const members=group===el?[el]:[...group.querySelectorAll('input[type=radio],input[type=checkbox],[role="radio"],button[aria-pressed]')];
      const picked=choice?members.filter(m=>m.checked||m.getAttribute('aria-checked')==='true'||m.getAttribute('aria-pressed')==='true'):[];
      const asked=nameless?boxQuestion(group):null;detail=asked?.detail||'';
      const question=String(asked?.title||(group===el?E.label(el)||E.questionFor(el):E.questionFor(el)||E.label(el))||'Untitled field').replace(/\s+/g,' ').trim();
      const value=choice?(group===el?(picked.length?'Checked':''):[...new Set(picked.map(m=>m.tagName==='INPUT'?E.label(m):optionLabel(m)).filter(v=>v&&clean(v).replace(/[\s*]+$/,'')!==clean(question).replace(/[\s*]+$/,'')))].join(', ')):String(E.displayValue(el)||'').trim();
      // A middle name is optional by nature (iCIMS marks it aria-required with no visible *); nobody is asked for one.
      const middle=/^(?:middle|middle name|middle initial|middle name or initial)$/i.test(clean(E.label(el)).replace(/[\s*]+$/,''));
      const required=!middle&&(members.some(m=>m.required||m.getAttribute('aria-required')==='true')||Boolean(group!==el&&group.hasAttribute?.('required'))||/\*\s*$/.test(question)||Boolean(choice&&group!==el&&group.querySelector('[aria-required="true"]'))||labelRequired(el)||ack||starred(group!==el?group:questionBox([el])));
      // Workday date boxes get no aria-invalid: its field-level alert ("…is required and must have a value") says it instead.
      const invalid=members.some(m=>m.getAttribute('aria-invalid')==='true')||Boolean([...(el.closest?.('[data-automation-id^="formField"]')?.querySelectorAll('[data-automation-id="inputAlert"]')||[])].some(a=>E.visible(a)&&a.textContent.trim()));
      const ours=members.some(m=>state.expected.has(m)||counts.has(E.identity(m)))&&!members.some(m=>state.manual.has(m));
      const status=invalid?'invalid':value?(ours?'filled':'yours'):required?'missing':'empty';
      out.push({el,label:question.replace(/\s*\*\s*$/,'').slice(0,400),...(detail?{detail}:{}),value:value.length>90?value.slice(0,87)+'…':value,required,status});
    }
    return out;
  }
  // Bring a field into view above the dock without taking focus (the dock keeps it).
  function revealField(el){
    if(!el?.isConnected)return;
    const r=el.getBoundingClientRect();
    if(r.top<80||r.bottom>Math.max(200,innerHeight-460))el.scrollIntoView({behavior:'smooth',block:'center'});
  }
  function focusField(el){
    if(!el?.isConnected)return;
    el.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>el.focus?.({preventScroll:true}),350);
    el.animate?.([{boxShadow:'0 0 0 0 rgba(0, 113, 227,0)'},{boxShadow:'0 0 0 6px rgba(0, 113, 227,.45)'},{boxShadow:'0 0 0 0 rgba(0, 113, 227,0)'}],{duration:1100,iterations:2});
  }
  function snapshot(){return new Map(fields().map(el=>[E.identity(el),el.type==='radio'||el.type==='checkbox'?String(el.checked):E.displayValue(el)]));}
  function parsingChanges(before){for(const el of fields()){const key=E.identity(el),value=el.type==='radio'||el.type==='checkbox'?String(el.checked):E.displayValue(el);if(before.has(key)&&before.get(key)!==value&&!state.manual.has(el)&&!state.manualKeys.has(key))state.machineParsed.add(el);}}
  function validate(report){
    const nodes=fields(),unmatched=new Set(report.unmatched||[]);let remaining=0,failed=0;
    for(const el of nodes){
      if(!E.visible(el)||['file','hidden','password','submit','reset'].includes(el.type)&&!el.hasAttribute('aria-pressed'))continue;
      const group=el.closest?.('fieldset,[role="group"],[role="radiogroup"],[data-applykit-radiogroup],.ashby-application-form-field-entry,[data-field-path]');
      const choice=el.type==='radio'||el.getAttribute('role')==='radio'||el.hasAttribute('aria-pressed');
      // Group-level "required" markers only apply to radio-style choices; Workday groups whole sections.
      const peers=el.type==='radio'?radioPeers(el):[el];
      const required=el.required||el.getAttribute('aria-required')==='true'||choice&&Boolean(group?.querySelector('label[class*="required"],[aria-required="true"]'))||labelRequired(el)||starred(questionBox(peers));
      // Radios without a group box (Lever) are answered when any radio with the same name is checked.
      const sameName=el.type==='radio'&&peers.length>1?peers.some(r=>r.checked):false;
      // A checkbox group ("select the province…") is answered when any of its boxes is ticked.
      const boxGroup=el.type==='checkbox'?el.closest('fieldset,[role="group"],.application-question,[data-field-path],.field,ul'):null;
      const anyBox=boxGroup&&boxGroup.querySelectorAll('input[type="checkbox"]').length>1?Boolean(boxGroup.querySelector('input[type="checkbox"]:checked')):false;
      const populated=choice?sameName||Boolean(group?.querySelector('input:checked,[aria-checked="true"],[aria-pressed="true"]')):el.type==='checkbox'?el.checked||anyBox:Boolean(E.displayValue(el));
      // Sites mark every box of a group required; once the group is answered, the browser's per-box "invalid" means nothing.
      const answeredGroup=(el.type==='checkbox'&&anyBox)||(el.type==='radio'&&sameName);
      const invalid=el.getAttribute('aria-invalid')==='true'||el.validity?.valid===false&&!answeredGroup;
      const missing=!populated&&required;
      const unknown=unmatched.has(E.label(el))&&!populated;
      if(missing)remaining++;
      if(invalid)failed++;
      if(missing||invalid||unknown){if(!el.hasAttribute('data-applykit-review'))el.setAttribute('data-applykit-review','true');}
      else if(el.hasAttribute('data-applykit-review')){el.removeAttribute('data-applykit-review');el.style.removeProperty('outline');el.style.removeProperty('outline-offset');}
    }
    if(upload?.status==='upload-failed')failed++;
    if(ApplyKitUpload.candidates().some(el=>el.required||el.getAttribute('aria-required')==='true')&&!['attachment-confirmed','server-upload-completed'].includes(upload?.status))remaining++;
    report.detected=nodes.length;report.remaining=remaining;report.failed=failed;report.questions=new Set((report.resolutions||[]).filter(r=>r.fillResult==='populated').map(r=>r.originalQuestion)).size;
    if(selection?.preferences.automatic.debug)console.debug('JobFiller answers',report.resolutions||[]);
    return report;
  }
  // ── Job posting → application: press the posting's own Apply button once, so the user lands on the form (or the
  // site's sign-in, which the Workday / SuccessFactors sign-in then handles). Workday's "Start Your Application" chooser
  // gets "Apply Manually": JobFiller fills every field itself. One press per page per tab; never in frames; never on a
  // page with several different Apply targets (a search-results list), and never sign-in-with-LinkedIn style buttons.
  const APPLY=/^(?:apply|apply now|apply here|apply online|apply for (?:this|the) (?:job|position|role|opportunity|vacancy)(?: online| now)?|apply (?:to|for) (?:this )?(?:job|position|role)|apply for job|start (?:your |my )?application|i(?:'|’)?m interested)$/i;
  const AUTO_APPLY='applykit:auto-apply:';
  // Job boards list other companies' jobs: their Apply opens the employer's site or the board's own apply flow
  // (LinkedIn Easy Apply). JobFiller never presses Apply there; the user chooses where to apply.
  const JOB_BOARD=/(^|\.)(?:linkedin|indeed|glassdoor|ziprecruiter|monster|simplyhired|careerbuilder|dice|seek|jobstreet|jora|wellfound|angel|handshake|joinhandshake|builtin|otta|welcometothejungle|adzuna|totaljobs|reed|stepstone|naukri|jobbank|workopolis|eluta|talent)\.[a-z.]+$/i;
  function applyTarget(){
    // A known ATS posting framed in the employer's site (iCIMS: careers-quest.icims.com/…?in_iframe=1) may press its Apply
    // too, unless a job board frames it.
    const framed=window.top!==window,host=(()=>{try{return new URL([...(location.ancestorOrigins||[])].pop()||document.referrer).hostname;}catch{return '';}})();
    if(framed&&(ApplyKitAdapters.detect(location.hostname)==='Standard form'||innerWidth<420||JOB_BOARD.test(host)))return null;
    if(paused||JOB_BOARD.test(location.hostname)||/(^|\.)google\.[a-z.]+$/i.test(location.hostname))return null;
    const shown=el=>el&&E.visible(el)&&!el.disabled&&el.getAttribute('aria-disabled')!=='true'&&!el.closest('[data-applykit-ui],nav,footer,[role="dialog"][aria-hidden="true"]');
    if(/(^|\.)myworkday(?:jobs|site)\.com$/i.test(location.hostname)){
      // The chooser offers Autofill with Resume / Apply Manually / Use My Last Application.
      const manual=[...document.querySelectorAll('[data-automation-id="applyManually"]')].find(shown);if(manual)return {el:manual,what:'manual'};
      const adventure=[...document.querySelectorAll('[data-automation-id="adventureButton"]')].find(el=>shown(el)&&APPLY.test(clean(el.textContent)));
      // A started application shows "Continue Application" instead of Apply: it reopens your own draft.
      const resume=[...document.querySelectorAll('[data-automation-id="continueButton"]')].find(el=>shown(el)&&/^continue (?:application|applying)$/i.test(clean(el.textContent)));
      return adventure?{el:adventure,what:'apply'}:resume?{el:resume,what:'apply'}:null;
    }
    const posting=[...document.querySelectorAll('script[type="application/ld+json"]')].some(s=>/"JobPosting"/.test(s.textContent||''))||/\/(?:jobs?|careers?|postings?|positions?|vacanc(?:y|ies)|openings?|requisitions?|o)\//i.test(location.pathname)||/^(?:jobs\.(?:lever\.co|ashbyhq\.com|smartrecruiters\.com)|apply\.workable\.com)$/i.test(location.hostname);
    if(!posting)return null;
    const list=[...document.querySelectorAll('a,button,[role="button"],input[type="button"],input[type="submit"]')].filter(el=>shown(el)&&APPLY.test(buttonText(el))&&!/linkedin|indeed|seek|google|facebook|resume|later|save/i.test(el.className+' '+(el.getAttribute('aria-label')||'')));
    // A posting often repeats its Apply (top link + bottom button); a results list has one per job.
    const isLink=el=>el.tagName==='A'&&el.getAttribute('href')&&!/^#|^javascript:/i.test(el.getAttribute('href'));
    const links=list.filter(isLink),hrefs=new Set(links.map(el=>el.href.split('#')[0])),buttons=list.filter(el=>!isLink(el));
    if(!list.length||hrefs.size>1||buttons.length>2)return null;
    return {el:links[0]||buttons[0],what:'apply'};
  }
  let applying=false,applyPressedThisLoad=false;
  // A page JobFiller doesn't recognise but that looks like it could be an application (a job-ish address or title, or a
  // file upload, plus at least three fields): the dock offers "Autofill anyway". Never on
  // ordinary sites, never in frames, once per page.
  function anywayCandidate(){
    if(window.top!==window||forced||anywayShown||paused)return false;
    const nodes=fields().filter(el=>E.visible(el)&&!el.disabled&&!['password','search','hidden','submit','reset','button','image'].includes(el.type)&&!el.closest('header,nav,footer,[data-applykit-ui]'));
    if(nodes.length<3)return false;
    return nodes.some(el=>el.type==='file')||/\b(?:apply|application|careers?|jobs?|positions?|vacanc(?:y|ies)|recruit\w*|talent|hiring|candidate)\b/i.test(location.hostname.replace(/[.-]/g,' ')+' '+location.pathname.replace(/[\/_-]/g,' ')+' '+document.title);
  }
  function offerAnyway(){
    anywayShown=true;
    capsule().set({kind:'notice',tone:'blue',text:'Autofill this page?',sub:'JobFiller doesn’t recognise this form',action:{label:'Autofill anyway',run:()=>{
      forced=true;try{sessionStorage.setItem(FORCED,location.hostname);sessionStorage.setItem(ACCEPTED,trustKey());}catch{}
      enabled=true;state.cancelled=false;capsule().set({kind:'filling',text:'Filling…',done:0,total:0});schedule();}}});
  }
  function autoApply(){
    if(applying)return true;
    const target=applyTarget();if(!target)return false;
    const key=AUTO_APPLY+target.what+':'+location.href.split('#')[0];
    // Once per page per tab, so Back from the form never bounces the user forward again; a reload presses again.
    const reloaded=(()=>{try{return performance.getEntriesByType('navigation')[0]?.type==='reload'&&!applyPressedThisLoad;}catch{return false;}})();
    try{if(sessionStorage.getItem(key)&&!reloaded)return false;sessionStorage.setItem(key,'1');}catch{return false;}
    applyPressedThisLoad=true;
    applying=true;
    (async()=>{
      try{
        // Same gate as filling: a paused site or a disabled automatic mode means hands off.
        const next=await send({type:'application:auto-profile',key:trustKey(),job:topJob()}).catch(()=>null);
        if(!next?.enabled||!target.el.isConnected)return;
        const c=capsule();c.set({kind:'notice',tone:'blue',text:target.what==='manual'?'Starting your application…':'Opening the application…',sub:[context?.jobTitle||ApplyKitPageContext.fromDocument(document,location).jobTitle].filter(Boolean).join('')});
        const wrap=target.el.parentElement?.querySelector(':scope > [data-automation-id="click_filter"]');
        const el=wrap&&E.visible(wrap)?wrap:target.el;
        for(const type of ['pointerdown','mousedown','pointerup','mouseup'])el.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true,composed:true}));
        el.click();
        setTimeout(()=>{if(ui?.state.kind==='notice'&&/^(?:Opening|Starting)/.test(ui.state.text||''))ui.set({kind:'hidden'});},6000);
      }finally{applying=false;schedule();}
    })();
    return true;
  }
  async function run(){
    if(running){pending=true;return;}
    if(!enabled||(state.cancelled&&!fillPaused))return;
    shareTabJob();
    // After a popup fill this runner only keeps the Applications dashboard up to date.
    if(fillPaused){if(formDetected())track();return;}
    // iCIMS' central sign-in (login.icims.com: email, then password) for returning candidates.
    if(location.hostname==='login.icims.com'){await icimsLogin();return;}
    // Workday / SuccessFactors sign-in and create-account pages are handled before (and instead of) form filling.
    // SuccessFactors career sites have the same kind of sign-in / create-account step.
    const auth=[globalThis.ApplyKitWorkdayAuth,globalThis.ApplyKitSuccessFactorsAuth].find(a=>a?.active());
    if(!auth)globalThis.ApplyKitWorkdayAuth?.settle?.();
    if(auth){
      running=true;
      try{const message=await auth.run(async m=>{const r=await send(m);if(r?.reason==='signin')needSignIn();return r;},phase=>status(phase));if(message)status(message);}
      catch(error){showError(error);}
      finally{running=false;if(pending){pending=false;schedule();}}
      return;
    }
    // A step with no fields (a Review page): the Capsule offers the page's Continue / Submit instead of spinning.
    // Workday swaps steps without a URL change, so a field-less step (Review) re-checks the page's own button each time
    // the page changes: the dock offers Submit as soon as Workday shows it.
    if(!formDetected()){if(autoApply())return;
      // Also from hidden while this tab is inside an application: Workday draws Review's Submit a moment after the step.
      if(ui&&!running&&(['filling','ready'].includes(ui.state.kind)||ui.state.kind==='hidden'&&selection&&!paused)){const p=primaryAction(),cur=ui.state.primary;
        if(p){if(ui.state.kind==='filling'||!cur||cur.label!==p.label||cur.final!==p.final)showReady(true);}
        else if(ui.state.kind==='filling')ui.set({kind:'hidden'});}
      if(!running&&(!ui||ui.state.kind==='hidden')&&anywayCandidate())offerAnyway();
      return;}
    running=true;const currentGeneration=generation;
    try{
      const next=selection||offerNext||await send({type:'application:auto-profile',key:trustKey(),job:topJob()});
      if(next?.choice)choice=next.choice;
      if(!next?.enabled){stop();if(next?.reason==='site'){paused=true;capsule().set({kind:'paused'});}else if(next?.reason==='signin')needSignIn();return;}
      if(currentGeneration!==generation)return;
      if(next.policy)policy=next.policy;
      // The dock offers instead of filling when the user has several profiles and hasn't chosen one for this job yet (it
      // opens on the profile list; picking one starts filling), on every site and whatever was filled before in this tab;
      // or when automatic filling is off and this site wasn't accepted in this tab.
      if(!selection&&(next.ask||!next.auto&&!wasAccepted())){
        offerNext=next;activeProfile=next.profile.id;
        context=context||withTabJob({...ApplyKitPageContext.fromDocument(document,location,document.referrer),preferences:next.preferences},next);
        const st=capsule().state,badge=choiceBadge();
        if(!paused&&!(offerPick&&st.kind==='offer'&&st.bestId===offerPick)&&(st.kind!=='offer'||st.version!==versionName(next.profile)||st.badge!==badge.badge))ui.set({kind:'offer',ask:Boolean(next.ask),who:firstName(next.profile),version:versionName(next.profile),jobTitle:context.jobTitle||'',company:context.company||'',...badge});
        suggestProfile();return;
      }
      offerNext=null;
      if(!selection)status('LOADING_PROFILE');
      // A profile ball may have switched profiles: compare with the profile used before the switch.
      const prior=selection||priorSelection;priorSelection=null;
      const changed=prior&&(next.profile.id!==prior.profile.id||next.resume?.id!==prior.resume?.id);
      // Switching profiles replaces the attached resume too, including one attached before this page load.
      if(changed&&next.resume&&next.resume.id!==prior.resume?.id){state.forceUpload=true;state.uploadedResumeId=null;}
      selection=next;context=withTabJob({...ApplyKitPageContext.fromDocument(document,location,document.referrer),preferences:next.preferences},next);
      track();
      if(!state.initialized){state.initialized=true;for(const el of fields()){const populated=['radio','checkbox'].includes(el.type)?el.checked:Boolean(E.displayValue(el))&&!/^\s*\+\d{1,4}\s*$/.test(E.displayValue(el));if(populated&&ApplyKitRules.classify(E.label(el),el.autocomplete||'')!=='country'){state.manual.add(el);state.manualKeys.add(E.identity(el));(state.siteKept||(state.siteKept=new Set())).add(E.identity(el));}}}
      // A text field kept only because the site pre-filled it (a saved candidate account) and that the site has since
      // cleared (Workday re-draws the address after the country loads) is filled again, unless you are typing in it.
      if(state.siteKept?.size)for(const el of fields()){const key=E.identity(el);if(!state.siteKept.has(key)||['radio','checkbox','file'].includes(el.type)||E.displayValue(el)||document.activeElement===el)continue;
        state.siteKept.delete(key);state.manual.delete(el);state.manualKeys.delete(key);state.touched.delete(el);}
      if(changed){state.touched=new WeakSet();state.attempts=new WeakMap();upload=null;}
      if(selection.profile.id!==activeProfile){activeProfile=selection.profile.id;}
      for(const [el,value] of state.expected){
        // Workday re-draws a section (Address after Country) with new inputs: the replacement with the same identity is
        // filled again once if it came back empty or different.
        if(!el.isConnected){state.expected.delete(el);const key=E.identity(el),now=fields().find(f=>f.isConnected&&E.identity(f)===key);
          if(now&&!state.corrected.has(key)&&!state.manualKeys.has(key)&&E.displayValue(now)!==value){state.corrected.add(key);state.machineParsed.add(now);state.touched.delete(now);}continue;}
        if(!state.manual.has(el)&&!state.manualKeys.has(E.identity(el))&&E.displayValue(el)!==value&&!state.corrected.has(E.identity(el))){state.corrected.add(E.identity(el));state.machineParsed.add(el);state.touched.delete(el);}
      }
      // Sites that reload after reading the résumé (iCIMS "Parsing resume…" → ?resumeSubmitted=1) must not get it again and
      // again: two automatic attaches per job in this tab, then only "Attach résumé again" in the menu.
      const sentKey='applykit:resume-sent:'+(tracked()?.key||location.host+location.pathname),sent=(()=>{try{return JSON.parse(sessionStorage.getItem(sentKey)||'null');}catch{return null;}})();
      const tooMany=!state.forceUpload&&next.resume&&sent?.id===next.resume.id&&sent.n>=2;
      // iCIMS reloads with ?resumeSubmitted=1 once it has the file: it was sent; the empty upload box is expected.
      if((tooMany||/[?&]resumeSubmitted=1\b/.test(location.search)&&sent?.id===next.resume?.id)&&!upload&&!state.forceUpload)upload={status:'attached-earlier'};
      if(!tooMany&&upload?.status!=='attached-earlier'&&(!upload||state.forceUpload||upload.status==='manual-upload-required'&&next.resume&&ApplyKitUpload.candidates().length&&!state.uploadedResumeId)){
        const before=snapshot();status('UPLOADING_RESUME');
        upload=await ApplyKitUpload.attach(next.resume,state,{force:state.forceUpload,autoConsent:next.preferences?.automatic?.autoConsent===true,onStatus:value=>{upload=value;status(value.status==='uploading'?'WAITING_FOR_RESUME_PARSING':'UPLOADING_RESUME');}});state.forceUpload=false;
        status('WAITING_FOR_RESUME_PARSING');parsingChanges(before);if(['file-selected','attachment-confirmed','server-upload-completed'].includes(upload?.status))uploadAt=Date.now();
        if(next.resume&&['file-selected','attachment-confirmed','server-upload-completed','uploading'].includes(upload?.status))try{sessionStorage.setItem(sentKey,JSON.stringify({id:next.resume.id,n:(sent?.id===next.resume.id?sent.n:0)+1}));}catch{}
      }
      if(state.cancelled||currentGeneration!==generation)return;
      // Only show filling progress when this page has fields not handled yet; otherwise the pass is a quiet check.
      const fresh=fields().some(el=>E.visible(el)&&!['file','hidden','reset','image','password','search'].includes(el.type)&&!(el.type==='submit'&&!el.hasAttribute('aria-pressed'))&&![...state.seen].some(key=>key===E.identity(el)||key.startsWith(E.identity(el)+':'))||state.machineParsed.has(el));
      if(fresh)status('SCANNING_FIELDS → CLASSIFYING_QUESTIONS → RESOLVING_ANSWERS → FILLING_FIELDS');
      const overwrite=Boolean(state.overwriteNext);
      await classifyQuestions();
      const report=await E.fill(next.profile,null,{progressive:true,overwrite,addHistory:true,context},state);
      if(overwrite)state.lastOverwrite={filled:report.filled,preserved:report.preserved,unmatched:report.unmatched,cancelled:state.cancelled};
      if(!state.cancelled&&currentGeneration===generation)state.overwriteNext=false;
      if(state.cancelled)return;
      status('VALIDATING');
      await fillPasswords();
      validate(report);
      if(await aiAnswer(currentGeneration))validate(report);
      if(state.cancelled||currentGeneration!==generation)return;
      status('READY_FOR_REVIEW',report);
    }catch(error){showError(error);}
    finally{running=false;if(pending){pending=false;schedule();}}
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(run,250);watchSubmission();}
  // Before filling, the page's questions go to the JobFiller API once each; where its embeddings clearly know the
  // question better than the rules (new wordings), the question engine uses that intent. Profile fields are not sent.
  const classified=new Set();
  async function classifyQuestions(){
    const Q=globalThis.ApplyKitQuestions;if(!Q?.hint)return;
    const list=[];
    for(const el of fields()){
      if(list.length>=60)break;
      if(!E.visible(el)||['file','hidden','password','submit','search','reset','image'].includes(el.type))continue;
      const question=clean(E.questionFor(el)||'');if(question.length<3||question.length>1500||classified.has(question))continue;
      const key=ApplyKitRules.classify(E.label(el),el.autocomplete||'');if(key&&key!=='answer')continue;
      classified.add(question);list.push({id:String(list.length),question,rules:Q.rulesIntent(question)});
    }
    if(!list.length)return;
    const reply=await Promise.race([send({type:'application:classify',questions:list}).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),16000))]);  // the background enforces the API's own timeout
    for(const x of reply?.results||[]){const q=list[Number(x.id)];if(q&&x.intent)Q.hint(q.question,x.intent);}
  }
  // Applications dashboard: record each job once per page, then mark it submitted on the site's confirmation.
  const TRACKED='applykit:tracked';let trackedKey='',submissionTimer=0,historyAdded=false;
  function tracked(){try{return JSON.parse(sessionStorage.getItem(TRACKED)||'null');}catch{return null;}}
  function track(){
    const T=globalThis.ApplyKitTracker;if(!T)return;
    // Only the top page is an application; embedded frames (reCAPTCHA, payment, video) never are.
    if(!appFrame())return;
    let job;try{job=T.info(document,location);}catch{return;}
    if(T.isJobTitle&&!T.isJobTitle(job.jobTitle))return;
    if(job.key===trackedKey)return;trackedKey=job.key;
    const platform=ApplyKitAdapters.detect(location.hostname,document,location);
    try{sessionStorage.setItem(TRACKED,JSON.stringify({...job,platform,submitted:tracked()?.key===job.key&&tracked()?.submitted}));}catch{}
    send({type:'application:track',job:{...job,platform}}).catch(()=>{});
  }
  // Sent and confirmed by the site: the success shows for a moment, then the tab closes itself (top frame only).
  // Never while the user is typing on the page.
  function closeAfterSubmit(){
    if(window.top!==window)return;
    setTimeout(()=>{const a=document.activeElement;if(a&&(a.tagName==='TEXTAREA'||a.tagName==='INPUT'&&!['button','submit'].includes(a.type)||a.isContentEditable))return;send({type:'application:close-tab'}).catch(()=>{});},4000);
  }
  function watchSubmission(){
    if(submissionTimer)return;
    submissionTimer=setTimeout(()=>{submissionTimer=0;
      // Right after our Submit press, be lenient and never require the job to have been tracked first.
      const sending=ui?.state.kind==='submitting';
      let job=tracked();if(!sending&&(!job||job.submitted))return;
      if(!globalThis.ApplyKitTracker?.submitted(document,location,{lenient:sending}))return;
      if(job?.submitted){capsule().set({kind:'submitted',added:historyAdded,company:job.company||context?.company||'',jobTitle:job.jobTitle||context?.jobTitle||''});return;}
      if(!job){try{job={...globalThis.ApplyKitTracker.info(document,location),platform:ApplyKitAdapters.detect(location.hostname,document,location)};}catch{job={key:location.href,url:location.href,company:context?.company||'',jobTitle:context?.jobTitle||''};}}
      job.submitted=true;try{sessionStorage.setItem(TRACKED,JSON.stringify(job));}catch{}
      // What was sent, kept with the application: every answer and the résumé, as they were at submission.
      let snap=null;try{const s=JSON.parse(sessionStorage.getItem(SNAPSHOT)||'null');if(s&&(!s.key||s.key===job.key))snap={answers:s.answers,resume:s.resume,at:s.at};}catch{}
      send({type:'application:track',job:{...job,submitted:true,snapshot:snap}}).then(r=>{
        // Only a record the history really holds is announced as added to it.
        historyAdded=r?.status==='Submitted';
        stopProgress();
        // Answers typed on this application wait in Answers → New to review; the dock only celebrates and leaves.
        const items=learnList().filter(x=>!remembered.has(x.question));
        if(items.length)send({type:'application:queue-answers',answers:items.map(x=>({question:x.question,answer:x.answer,country:x.long?'':x.country}))}).catch(()=>{});
        try{sessionStorage.removeItem(LEARN);}catch{}
        capsule().set({kind:'submitted',added:historyAdded,company:job.company||context?.company||'',jobTitle:job.jobTitle||context?.jobTitle||''});
        closeAfterSubmit();
      }).catch(()=>{historyAdded=false;stopProgress();capsule().set({kind:'submitted',added:false,company:job.company||context?.company||'',jobTitle:job.jobTitle||context?.jobTitle||''});closeAfterSubmit();});
    },1500);
  }
  function manual(event){notify();
    if(!event.isTrusted){schedule();return;}
    const el=event.composedPath?.().find(node=>node.matches?.('input,textarea,select,[role="combobox"],[role="radio"],button[aria-pressed]'))||event.target;
    if(!event.isTrusted||!el?.matches?.('input,textarea,select,[role="combobox"],[role="radio"],button[aria-pressed]'))return;
    // Events from JobFiller's own clicks (reported as trusted by Chrome) are not the user's answers.
    if(E.actedRecently?.(el)){schedule();return;}
    state.manual.add(el);state.manualKeys.add(E.identity(el));state.touched.add(el);state.machineParsed.delete(el);if(event.type==='input'||event.type==='click'&&event.detail>0||event.type==='change'&&!['checkbox','radio'].includes(el.type))userTyped.add(E.identity(el));
    const choice=el.type==='radio'||el.getAttribute('role')==='radio'||el.hasAttribute('aria-pressed');
    let answer=choice?(el.tagName==='INPUT'?E.label(el):el.textContent.trim()):E.displayValue(el);
    if(el.type==='checkbox'){
      const peers=[...(el.closest('fieldset,[role="group"],.field')?.querySelectorAll('input[type="checkbox"]')||[])];
      answer=peers.length>1?peers.filter(peer=>peer.checked).map(E.label).join(', '):el.checked?'Yes':'No';
    }
    lastManual={question:E.questionFor(el),answer};recordLearn(el);
    schedule();
  }
  function refresh(){
    generation++;state.cancelled=true;
    const previous=state;state={...previous,cancelled:false,touched:new WeakSet(),attempts:new WeakMap(),expected:new Map(),seen:new Set(),corrected:new Set()};
    for(const [el]of previous.expected)if(!previous.manual.has(el)&&!previous.manualKeys.has(E.identity(el)))state.machineParsed.add(el);
    selection=null;upload=null;enabled=true;offerNext=null;
    watched=new WeakSet();watchRoots();schedule();
  }
  // Fields still needing the user, in page order; the side panel lists them and can scroll to each one.
  function reviewItems(){
    const seen=new Set(),items=[];
    for(const el of E.all('[data-applykit-review]')){
      if(!el.isConnected||!E.visible(el))continue;
      const group=el.closest?.('[data-automation-id^="formField"],fieldset,[role="radiogroup"],[data-applykit-radiogroup],.field,.application-question')||el;
      if(seen.has(group))continue;seen.add(group);
      // Sites decorate labels with required markers ("✱", "**Describe…"); the list shows clean text and a Required pill.
      const label=String(E.questionFor(el)||E.label(el)||'Field').replace(/\s+/g,' ').replace(/^[\s*✱]+|[\s*✱]+$/g,'').trim()||'Field';
      const required=el.required||el.getAttribute('aria-required')==='true'||/\*\s*$/.test(E.questionFor(el)||'');
      items.push({el,label:label.length>140?label.slice(0,137)+'…':label,required});
    }
    return items;
  }
  // Why this answer: every answered field with the source of its value, in words people use.
  const SOURCES={'confirmed-question-answer':'From a saved answer','country-preference':'From your work authorization','profile-default':'From your profile','profile-location':'From your address','profile-links':'From your profile links',
    'profile-conflict-of-interest':'From your profile','employment-preference':'From your preferences','eligibility-preference':'From your preferences','availability-preference':'From your availability','compensation-preference':'From your salary preference',
    'location-preference':'From your location','screening-willingness':'From your preferences','demographic-preference':'Private by default','mandatory-non-disclosure':'Private by default','consent-preference':'Auto-consent is on',
    'level-salary-default':'Default salary for this level','confirmed-employment-history':'From your work history','confirmed-complete-history':'From your work history','confirmed-or-observed-source':'From your preferences',
    'technology-experience-preference':'From your skills','profile-evidence':'From your resume','completed-education':'From your education','confirmed-experience-duration':'From your experience','confirmed-history-union':'From your work history','company-preference':'From your company notes'};
  // Which AI wrote this field's answer ('' when none). A radio group counts as answered by AI through any of its buttons.
  // value: for a field the user answered, only an AI draft they kept word for word counts.
  function aiBy(el,value){
    for(const a of aiFilled.values())if(value!=null?a.el===el&&String(a.value).trim()===String(value).trim():a.el===el||(el.type==='radio'&&a.el?.type==='radio'&&el.name&&a.el.name===el.name&&a.el.form===el.form))return a.by;
    return '';
  }
  function answeredItems(){
    const byId=new Map();for(const r of allResolutions())if(r.fillResult==='populated'||r.resolvedAnswer!=null)byId.set(r.fieldIdentity,r);
    // One row per question: iCIMS keeps a hidden select behind each visible dropdown link (same question, same answer).
    const shown=new Set();
    return fieldItems().filter(i=>i.status==='filled'||i.status==='yours').filter(i=>{const k=clean(i.label)+'|'+clean(String(i.value||''));if(shown.has(k)&&!['file'].includes(i.el.type))return false;shown.add(k);return true;}).map(i=>{const r=byId.get(E.identity(i.el));
      // A value the site wrote itself (Lever re-reads the uploaded résumé into its fields) is not the user's typing.
      // "Typed by you" only for a field the person actually typed in or picked; else the site wrote it (a restored draft,
      // Lever re-reading the résumé, a location list shortening "San Jose, California" to "San Jose").
      const source=i.status==='yours'&&i.el.closest?.('[data-applykit-filled]')?(i.el.closest('[data-applykit-filled]').getAttribute('data-applykit-filled')==='start'?'From your availability':'Today\'s date'):i.status==='yours'?(userTyped.has(E.identity(i.el))?'Typed by you':state.siteKept?.has(E.identity(i.el))?'Already on the page':'Filled in by the site'):r?(SOURCES[r.source]||'From your preferences'):i.el.type==='file'||/resume/i.test(i.label)?'Your resume':'From your profile';
      const ai=aiBy(i.el,i.status==='yours'?i.value:null);
      if(i.secret)return {el:i.el,label:i.label,value:'••••••••',source:'Your job-site password',ai:'',rememberable:false,question:i.label};
      return {el:i.el,label:String(i.label).replace(/^[\s*✱]+|[\s*✱]+$/g,''),value:i.value,source:ai?`Written by ${ai}`:source,ai,rememberable:Boolean(r&&r.source!=='confirmed-question-answer'&&!/Private|Auto-consent/.test(source))||i.status==='yours',question:r?.originalQuestion||E.questionFor(i.el)};});
  }
  function statusReport(){
    if(!selection&&!lastReport&&!offerNext&&!paused)return null;
    const who=selection?.profile||offerNext?.profile;
    const prim=ui?.state.kind==='ready'?ui.state.primary:null;
    return {kind:ui?.state.kind||'',paused,trust:{key:trustKey(),platform:platformName(),auto:Boolean(policy?.auto)},step:stepInfo(),primary:prim,summary:prim?.final?ui.state.summary:null,
      items:ui?.state.kind==='review'?reviewModel().filter(i=>!ui.isResolved(i.id)).map(({id,question,level,value,provenance,ai})=>({id,label:question,level,value:value||'',provenance:provenance||'',ai:ai||''})):[],
      phase:friendly(lastPhase||''),ready:/^READY_FOR_REVIEW/.test(lastPhase||''),enabled,
      company:context?.company||'',jobTitle:context?.jobTitle||'',country:context?.country||'',platform:lastReport?.platform||ApplyKitAdapters.detect(location.hostname,document,location),
      profile:who?{id:who.id,name:who.name}:null,choice,resume:selection?.resume?.name||'',upload:upload?.status||'',
      filled:counts.size,kept:fields().filter(el=>(state.manual.has(el)||state.manualKeys.has(E.identity(el)))&&E.visible(el)&&(['radio','checkbox'].includes(el.type)?el.checked:Boolean(E.displayValue(el)))).length,questions:lastReport?.questions||0,remaining:lastReport?.remaining||0,failed:lastReport?.failed||0,
      review:reviewItems().map(({label,required},index)=>({index,label,required})),answers:answeredItems().slice(0,60).map(({label,value,source,rememberable},index)=>({index,label,value,source,rememberable})),url:location.href,title:document.title};
  }
  function listener(message,sender,respond){
    if(sender.id!==chrome.runtime.id)return;
    if(message.type==='applykit:auto-stop')stop();
    if(message.type==='applykit:auto-refresh')refresh();
    if(message.type==='applykit:auto-fill'){fillOffer();respond?.({ok:true});return;}
    if(message.type==='applykit:focus-answer'){const item=answeredItems()[message.index];if(item)focusField(item.el);respond?.({ok:Boolean(item)});return;}
    if(message.type==='applykit:remember-answer'){const item=answeredItems()[message.index];if(!item||!item.value){respond?.({ok:false});return;}
      send({type:'application:save-answer',question:String(item.question||item.label).replace(/\s*\*\s*$/,'').trim(),answer:item.value,country:context?.country||null}).then(()=>respond?.({ok:true}),e=>respond?.({ok:false,error:e.message}));return true;}
    if(message.type==='applykit:reattach'){if(selection?.resume){state.uploadedResumeId=null;upload=null;state.forceUpload=true;schedule();}respond?.({ok:Boolean(selection?.resume)});return;}
    if(message.type==='applykit:use-profile'&&message.profileId){ui?.suggest(null);useProfile(message.profileId);respond?.({ok:true});return;}
    if(message.type==='applykit:focus-item'){const item=reviewModel().find(i=>i.id===message.id);if(item){ui?.closeReview();focusField(item.el);}respond?.({ok:Boolean(item)});return;}
    if(message.type==='applykit:press-primary'){const ok=ui?.state.kind==='ready'&&Boolean(ui.state.primary);if(ok)pressPrimary();respond?.({ok});return;}
    if(message.type==='applykit:open-review'){if(ui?.state.kind==='review')ui.openReview();respond?.({ok:true});return;}
    if(message.type==='applykit:auto-status'){const report=statusReport();if(report)respond?.(report);return;}
    if(message.type==='applykit:focus-review'){
      const item=reviewItems()[message.index];if(!item)return;
      item.el.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>item.el.focus?.({preventScroll:true}),350);
      item.el.animate?.([{boxShadow:'0 0 0 0 rgba(91,108,255,.0)'},{boxShadow:'0 0 0 6px rgba(91,108,255,.45)'},{boxShadow:'0 0 0 0 rgba(91,108,255,0)'}],{duration:1100,iterations:2});
      respond?.({ok:true});
    }
  }
  // A popup fill takes over filling; tracking and submission detection continue.
  function pause(){fillPaused=true;state.cancelled=true;generation++;clearTimeout(timer);schedule();}
  function stop(){state.cancelled=true;enabled=false;generation++;observer?.disconnect();clearTimeout(timer);}
  // Signed out: JobFiller fills nothing until you sign in. The dock offers Google sign-in right here; once it finishes,
  // the background asks every open page to start again (applykit:auto-refresh), this one included.
  // login.icims.com (Auth0): the saved job-site email on the first page, the password on the second; one try per page,
  // and an error on the page stops it with a notice, so an account is never locked.
  async function icimsLogin(){
    if(window.top!==window)return;
    const KEY='applykit:icims-login:'+location.pathname;
    // "Trust this device?" (passkey enrollment) is the person's security choice: one tap to skip it, never pressed for them.
    if(/mfa-webauthn|passkey/i.test(location.pathname)){const later=[...document.querySelectorAll('button,a')].find(b=>E.visible(b)&&/^remind me later$/i.test(b.textContent.trim()));
      capsule().set({kind:'notice',tone:'blue',text:'iCIMS offers sign-in with this device',sub:'Your choice. Skip it to go on to the application.',action:later?{label:'Remind me later',run:()=>later.click()}:null});return;}
    const user=document.querySelector('input#username,input[name="username"]'),pass=document.querySelector('input#password,input[name="password"][type="password"]');
    const err=[...document.querySelectorAll('[id^="error-element"],.ulp-input-error-message,.ulp-error-info')].find(e=>E.visible(e)&&e.textContent.trim());
    if(err){capsule().set({kind:'notice',tone:'amber',text:'That sign-in didn\'t work',sub:'Sign in on the page (or reset the password); JobFiller fills the application after that.',action:{label:'Update login',quiet:true,run:()=>send({type:'application:open-preferences',section:'accounts'}).catch(()=>{})}});return;}
    const field=pass||user;if(!field||!E.visible(field))return;
    try{if(sessionStorage.getItem(KEY))return;}catch{}
    const login=await send({type:'application:site-credentials'}).catch(()=>null);
    if(!login?.email||!login?.password)return; // nothing saved: the person signs in themselves
    try{sessionStorage.setItem(KEY,'1');}catch{}
    capsule().set({kind:'notice',tone:'blue',text:'Signing you in…',sub:'With your saved job-site login'});
    if(pass)setValue(pass,login.password);else setValue(user,login.email);
    await new Promise(r=>setTimeout(r,300));
    [...document.querySelectorAll('button[type="submit"],button[name="action"]')].find(b=>E.visible(b)&&/continue|log ?in|sign ?in|next/i.test(b.textContent))?.click();
  }
  function needSignIn(note=''){
    stop();
    capsule().set({kind:'notice',tone:'blue',text:'Sign in to fill this application',sub:note||'Free account · one tap with Google',action:{label:'Sign in',run:()=>{
      capsule().set({kind:'notice',tone:'blue',text:'Finish signing in with Google',sub:'In the window that just opened'});
      send({type:'application:sign-in'}).then(()=>{ui?.set({kind:'hidden'});refresh();}).catch(error=>needSignIn(/cancel/i.test(error.message)?'':error.message));}}});
  }
  // ⌥↓ / ⌥↑ walk what needs you (not inside a multi-line text box, where ⌥↓ moves by paragraph).
  function walk(event){
    if(!ui||ui.state.kind!=='review'||!event.altKey||event.shiftKey||event.metaKey||event.ctrlKey||!['ArrowDown','ArrowUp'].includes(event.key))return;
    const a=document.activeElement;if(a?.tagName==='TEXTAREA'||a?.isContentEditable)return;
    const list=ui.unresolved();if(!list.length)return;event.preventDefault();event.stopPropagation();
    const at=list.findIndex(i=>i.el===a||i.el.contains?.(a));
    const next=list[(at<0?(event.key==='ArrowDown'?0:list.length-1):at+(event.key==='ArrowDown'?1:-1)+list.length)%list.length];
    if(ui.reviewOpen)ui.closeReview();focusField(next.el);
  }
  document.addEventListener('keydown',walk,true);
  document.addEventListener('input',manual,true);document.addEventListener('change',manual,true);document.addEventListener('click',manual,true);
  let watched=new WeakSet();
  function watchRoots(root=document.documentElement){
    if(!watched.has(root)){observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','aria-hidden','disabled','class','style']});watched.add(root);}
    for(const el of root.querySelectorAll('*'))if(el.shadowRoot)watchRoots(el.shadowRoot);
  }
  observer=new MutationObserver(mutations=>{
    if(!enabled)return;
    watchRoots();
    if(location.href!==route){route=location.href;trackedKey='';state.seen=new Set();state.corrected=new Set();state.touched=new WeakSet();state.expected=new Map();state.manualKeys=new Set();state.manual=new WeakSet();state.uploadedResumeId=null;upload=null;selection=null;counts.clear();lastReport=null;resolutionsById.clear();confirmed.clear();aiAsked.clear();aiFilled.clear();aiDrafts.clear();passwordTried=false;generation++;stopProgress();progressTotal=0;
      // The next step of a multi-step application fills again: show it.
      if(ui&&!['offer','paused','hidden','learn','submitted','saved'].includes(ui.state.kind))ui.set({kind:'filling',text:'Filling…',done:0,total:0});}
    if(mutations.some(m=>!m.target.closest?.('[data-applykit-ui]')&&!m.target.getRootNode?.().host?.closest?.('[data-applykit-ui]')&&(m.type==='childList'||['hidden','aria-hidden','disabled','class','style'].includes(m.attributeName))))schedule();
  });
  watchRoots();
  chrome.runtime.onMessage.addListener(listener);
  globalThis.__applyKitAutomatic={version:VERSION,inspect:()=>({capsule:ui?.state.kind||'',review:ui?reviewModel().map(({id,level,question,value})=>({id,level,question,value})):[],resolutions:allResolutions().map(r=>({q:r.originalQuestion,source:r.source,confidence:r.confidence,fill:r.fillResult,id:r.fieldIdentity})),manual:fields().filter(el=>state.manual.has(el)||state.manualKeys.has(E.identity(el))).map(el=>el.id||el.name||E.identity(el)),manualKeys:[...state.manualKeys],lastOverwrite:state.lastOverwrite||null,phase:lastPhase,overwriteNext:Boolean(state.overwriteNext),profile:selection?.profile?.id||null,report:lastReport&&{filled:lastReport.filled,preserved:lastReport.preserved,unmatched:lastReport.unmatched}}),useProfile:id=>useProfile(id),pause,stop(){stop();chrome.runtime.onMessage.removeListener(listener);document.removeEventListener('input',manual,true);document.removeEventListener('change',manual,true);document.removeEventListener('click',manual,true);document.removeEventListener('keydown',walk,true);stopProgress();ui?.destroy();}};
  schedule();
})();
