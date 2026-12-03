// Run with ego-browser nodejs; all forms and PDFs are synthetic, on data: pages.
export async function run() {
 const fs=await import('node:fs/promises');const root='/Users/lixiong/Desktop/JobApplyAssistant/';
 const task=await taskSpace("applykit automatic fixtures"),page=task.page("p1");
 const names=['rules','history-rules','adapters','application-policy','question-engine','page-context','form-engine','upload-manager'];
 const sources=await Promise.all(names.map(n=>fs.readFile(root+'extension/'+n+'.js','utf8')));
 const boot=await fs.readFile(root+'extension/auto-bootstrap.js','utf8');
 const results=[];
 async function setup(html,extra={}){
  await page.goto('data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html><title>Synthetic application</title><body>'+html));
  await page.evaluate(({sources,boot,extra})=>{
   window.submitted=0;window.submitClicks=0;document.addEventListener('submit',e=>{e.preventDefault();submitted++});
   document.querySelectorAll('[type=submit]').forEach(el=>el.onclick=()=>submitClicks++);
   for(const source of sources)(0,eval)(source);
   const profile={id:'synthetic',name:'Backend',firstName:'Avery',lastName:'Chen',email:'avery@example.test',city:'Toronto',state:'Ontario',country:'Canada',...extra.profile};
   const preferences=ApplyKitPolicy.effective(extra.preferences,profile);window.requests=0;window.reports=[];window.runtimeListener=null;
   const original=ApplyKitFormEngine.fill;ApplyKitFormEngine.fill=async(...args)=>{const report=await original(...args);reports.push(report);return report;};
   window.chrome={runtime:{id:'fixture',sendMessage:async message=>{requests++;return {ok:true,result:{enabled:extra.enabled!==false,profile,preferences,resume:extra.resume||null}}},onMessage:{addListener(fn){runtimeListener=fn},removeListener(){}}}};
   if(extra.upload){const input=document.querySelector('[type=file]');window.uploadEvents=0;input.addEventListener('change',()=>{uploadEvents++;const area=input.closest('.field');const progress=document.createElement('progress');area.append(progress);document.querySelector('#email').value='incorrect@parser.test';setTimeout(()=>{progress.remove();const done=document.createElement('span');done.dataset.uploadStatus='complete';done.textContent=input.files[0].name+' uploaded successfully';area.append(done);},120);});}
   (0,eval)(boot);
  },{sources,boot,extra});
 }
 async function check(name,fn){try{await fn();results.push({name,pass:true});}catch(error){results.push({name,pass:false,error:error.message});}console.log(results.at(-1));}
 function assert(v,m){if(!v)throw Error(m);}
 await check('zero-click original PDF upload, parser correction, Canada rules, nondisclosure, unknown and legal consent (auto-consent off)',async()=>{
  await setup('<form class="application"><label>First name<input id="first_name"></label><label>Email<input id="email" type="email"></label><div class="field"><label>Resume<input id="resume" type="file" accept=".pdf" hidden></label></div><label>Do you require sponsorship in Canada?<select id="sponsor"><option value="">Select</option><option>Yes</option><option>No</option></select></label><label>Are you legally authorized to work in Canada?<select id="auth"><option value="">Select</option><option>Yes</option><option>No</option></select></label><label>What is your gender identity?<select id="gender"><option value="">Select</option><option>Woman</option><option>I do not wish to disclose</option></select></label><label>Favorite unknown invention?<input id="unknown" required></label><label><input type="checkbox" id="consent">I agree to the terms</label><button type="submit">Submit Application</button></form>',{upload:true,preferences:{automatic:{autoConsent:false}},resume:{id:'pdf1',name:'backend.pdf',type:'application/pdf',size:16,data:btoa('%PDF-1.7\nfixture')}});
  await page.waitForFunction(()=>reports.length>0,undefined,{timeout:12000});
  const data=await page.evaluate(async()=>({first:first_name.value,email:email.value,sponsor:sponsor.value,auth:auth.value,gender:gender.value,unknown:unknown.value,highlight:unknown.dataset.applykitReview,consent:consent.checked,bytes:await resume.files[0].text(),events:uploadEvents,submitted,submitClicks}));
  assert(data.first==='Avery'&&data.email==='avery@example.test',JSON.stringify(data));
  assert(data.sponsor==='No'&&data.auth==='Yes'&&data.gender==='I do not wish to disclose',JSON.stringify(data));
  assert(data.bytes==='%PDF-1.7\nfixture'&&data.events===1,JSON.stringify(data));
  assert(!data.unknown&&data.highlight==='true'&&!data.consent&&!data.submitted&&!data.submitClicks,JSON.stringify(data));
 });
 await check('trusted manual correction survives conditional rescans without duplicate upload',async()=>{
  await page.evaluate(()=>{email.focus();email.select()});await page.cdp('Input.insertText',{text:'corrected@example.test'});
  await page.evaluate(()=>{const label=document.createElement('label');label.textContent='Are you legally authorized to work in Canada?';const select=document.createElement('select');select.id='conditional';select.innerHTML='<option value="">Select</option><option>Yes</option><option>No</option>';label.append(select);document.querySelector('form').append(label);});
  await page.waitForFunction(()=>document.getElementById('conditional')?.value==='Yes',undefined,{timeout:6000});
  const data=await page.evaluate(()=>({email:email.value,events:uploadEvents,submitted,submitClicks}));assert(data.email==='corrected@example.test'&&data.events===1&&!data.submitted&&!data.submitClicks,JSON.stringify(data));
 });
 await check('Ashby segmented Yes/No choices and preservation of pre-existing manual values',async()=>{
  await setup('<div class="application"><label>Name<input id="_systemfield_name"></label><label>Email<input id="email" value="manual@example.test"></label><div class="ashby-application-form-field-entry"><label class="ashby-application-form-question-title">Will you now or in the future require sponsorship in Canada?</label><button data-option="yes" aria-pressed="false">Yes</button><button data-option="no" aria-pressed="false">No</button></div><label>First name<input id="broken"></label></div>');
  await page.evaluate(()=>document.querySelectorAll('button[data-option]').forEach(b=>b.onclick=()=>{b.parentElement.querySelectorAll('button').forEach(p=>p.setAttribute('aria-pressed',String(p===b)))}));
  await page.waitForFunction(()=>reports.length>0,undefined,{timeout:6000});
  const data=await page.evaluate(()=>({name:document.getElementById('_systemfield_name').value,email:email.value,no:document.querySelector('[data-option=no]').getAttribute('aria-pressed')}));assert(data.name==='Avery Chen'&&data.email==='manual@example.test'&&data.no==='true',JSON.stringify(data));
 });
 await check('global disable stops all automatic filling',async()=>{
  await setup('<form class="application"><label>First name<input id="first_name"></label><label>Email<input id="email"></label></form>',{enabled:false});
  await page.waitForFunction(()=>requests>0,undefined,{timeout:3000});
  const data=await page.evaluate(()=>({first:first_name.value,email:email.value,requests,reports:reports.length}));assert(!data.first&&!data.email&&data.requests===1&&!data.reports,JSON.stringify(data));
 });
 await check('file selection is not server success; changed selected PDF requires explicit replacement',async()=>{
  await setup('<form class="application"><label>First name<input id="first_name"></label><label>Email<input id="email"></label><div class="field"><label>Resume<input type="file" id="resume" accept=".pdf"></label></div></form>');
  const data=await page.evaluate(async()=>{const state={};const file={id:'one',name:'one.pdf',type:'application/pdf',size:3,data:btoa('abc')};const first=await ApplyKitUpload.attach(file,state);const duplicate=await ApplyKitUpload.attach(file,state);const different=await ApplyKitUpload.attach({...file,id:'two',name:'two.pdf'},state);const replaced=await ApplyKitUpload.attach({...file,id:'two',name:'two.pdf'},state,{force:true});return {first:first.status,duplicate:duplicate.status,different:different.status,replaced:replaced.status,name:resume.files[0].name};});
  assert(data.first==='file-selected'&&data.duplicate==='file-selected'&&data.different==='replacement-required'&&data.name==='two.pdf',JSON.stringify(data));
 });
 await check('upload failure continues filling other fields',async()=>{
  await setup('<form class="application"><label>First name<input id="first_name"></label><label>Email<input id="email"></label><div class="field"><label>Resume<input type="file" id="resume" accept=".pdf"></label><p role="alert">File rejected by this test widget</p></div></form>',{resume:{id:'failed',name:'failed.pdf',type:'application/pdf',size:3,data:btoa('abc')}});
  await page.waitForFunction(()=>reports.length>0,undefined,{timeout:6000});const data=await page.evaluate(()=>({first:first_name.value,email:email.value,status:ApplyKitUpload.probe(resume,'failed.pdf').status}));assert(data.first==='Avery'&&data.email==='avery@example.test'&&data.status==='upload-failed',JSON.stringify(data));
 });
 await check('explicit checkbox groups and dropdown failures do not block later fields',async()=>{
  await setup('<form class="application"><label>First name<input id="first_name"></label><label>Email<input id="email"></label><fieldset><legend>Which tools do you use?</legend><label><input type="checkbox" value="Java" id="java">Java</label><label><input type="checkbox" value="Python" id="python">Python</label><label><input type="checkbox" value="React" id="react">React</label></fieldset><label>Country<input id="broken" role="combobox"></label><label>City<input id="city"></label></form>',{profile:{customAnswers:[{question:'Which tools do you use?',answer:'Java, Python'}]}});
  await page.waitForFunction(()=>reports.length>0,undefined,{timeout:6000});const data=await page.evaluate(()=>({java:java.checked,python:python.checked,react:react.checked,city:city.value,email:email.value}));assert(data.java&&data.python&&!data.react&&data.city==='Toronto'&&data.email==='avery@example.test',JSON.stringify(data));
 });
 await check('conditional fields inside an existing open Shadow DOM are detected automatically',async()=>{
  await setup('<form class="application"><label>First name<input id="first_name"></label><label>Email<input id="email"></label></form><div id="component"></div>');
  await page.evaluate(()=>{component.attachShadow({mode:'open'}).innerHTML='<div id="rows"></div>';document.querySelector('form').append(document.createElement('span'));});
  await page.waitForFunction(()=>reports.length>0,undefined,{timeout:4000});
  await page.evaluate(()=>{component.shadowRoot.getElementById('rows').innerHTML='<label>City<input id="shadow-city"></label>';});
  await page.waitForFunction(()=>document.getElementById('component').shadowRoot.getElementById('shadow-city')?.value==='Toronto',undefined,{timeout:4000});
 });
 await check('a later application step containing only screening questions fills without another click',async()=>{
  await setup('<form class="application"><label>First name<input id="first_name"></label><label>Email<input id="email"></label></form>');
  await page.waitForFunction(()=>reports.length>0,undefined,{timeout:4000});
  await page.evaluate(()=>{document.querySelector('form').innerHTML='<label>Will you require sponsorship in Canada?<select id="step2"><option value="">Choose</option><option>Yes</option><option>No</option></select></label>';});
  await page.waitForFunction(()=>document.getElementById('step2')?.value==='No',undefined,{timeout:4000});
 });
 await check('existing server attachment prevents a duplicate upload after input replacement',async()=>{
  await setup('<form class="application"><label>First name<input id="first_name"></label><label>Email<input id="email"></label><div class="field"><label>Resume<input type="file" id="resume"></label><span data-upload-status="complete">existing.pdf uploaded successfully</span></div></form>');
  const data=await page.evaluate(async()=>{let changes=0;resume.onchange=()=>changes++;const result=await ApplyKitUpload.attach({id:'existing',name:'existing.pdf',type:'application/pdf',size:3,data:btoa('abc')},{});return{status:result.status,changes,files:resume.files.length,reason:result.reason};});assert(data.status==='server-upload-completed'&&data.changes===0&&data.files===0&&/cannot be verified/.test(data.reason),JSON.stringify(data));
 });
 const output={date:new Date().toISOString(),environment:'Ego Chromium real DOM; mocked Chrome runtime; synthetic data: forms, no employer uploads',results};
 await fs.writeFile(root+'tests/browser-runs/automatic-results.json',JSON.stringify(output,null,2)+'\n');return output;
}
