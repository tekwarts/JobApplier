export async function collect(start,end){
 const fs=await import('node:fs/promises');const root='/Users/lixiong/Desktop/JobApplyAssistant/tests/research/';
 const task=await taskSpace(1),page=task.page('p1');await page.cdp('Network.setBlockedURLs',{urls:[]});
 const entries=JSON.parse(await fs.readFile(root+'urls.json','utf8'));let records=[];try{records=JSON.parse(await fs.readFile(root+'observed-forms.json','utf8'));}catch{}
 for(const entry of entries.slice(start,end)){
  try{
   await page.goto(entry.url);
   await page.waitForFunction(()=>document.querySelector("input,textarea,select")||/not found|no longer accepting|position (?:is )?closed|job (?:is )?unavailable/i.test(document.body.innerText),undefined,{timeout:8000}).catch(()=>{});
   const form=await page.evaluate(()=>{
    const elements=[...document.querySelectorAll('input,textarea,select,[role="combobox"],button[aria-pressed]')];
    const seen=new Set(),questions=[];
    for(const el of elements){
     if(['hidden','password','submit'].includes(el.type)&&!el.hasAttribute('aria-pressed'))continue;
     const wrapper=el.closest('.ashby-application-form-field-entry,[data-field-path],.application-question,.field,.application-field,fieldset,[role="group"],.form-field');
     const groupLabel=wrapper?.querySelector(':scope > legend,:scope > label,:scope > .application-label,:scope > .ashby-application-form-question-title,:scope > h3');
     const own=[...(el.labels||[])].map(l=>l.textContent.trim()).join(' ');
     const question=(groupLabel?.textContent||own||el.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim();if(!question)continue;
     const key=question+'|'+(el.name||wrapper?.getAttribute('data-field-path')||el.id);if(seen.has(key))continue;seen.add(key);
     let options=[];
     if(el.tagName==='SELECT')options=[...el.options].map(o=>o.text);
     else if(el.type==='radio'&&el.name)options=elements.filter(p=>p.type==='radio'&&p.name===el.name).map(p=>[...(p.labels||[])].map(l=>l.textContent.trim()).join(' '));
     else if(wrapper)options=[...wrapper.querySelectorAll('button[data-option]')].map(b=>b.textContent.trim());
     questions.push({originalQuestion:question,inputType:el.getAttribute('role')||el.type||el.tagName.toLowerCase(),availableOptions:options,optionsObserved:options.length>0,required:el.required||el.getAttribute('aria-required')==='true'||Boolean(groupLabel?.className?.includes('required')),visible:el.getClientRects().length>0,conditionalDependencies:el.getAttribute('aria-controls')?[{type:'aria-controls',target:el.getAttribute('aria-controls')}]:null});
    }
    return {title:document.title,questions,bodyText:document.body.innerText.slice(0,400)};
   });
   const record={...entry,collectionDate:new Date().toISOString(),status:form.questions.length?'observed':'no-application-fields-observed',title:form.title,questions:form.questions};
   records=records.filter(r=>r.url!==entry.url);records.push(record);await fs.writeFile(root+'observed-forms.json',JSON.stringify(records,null,2)+'\n');
   console.log({employer:entry.employer,status:record.status,questions:record.questions.length});
   if(entry.ats==='Ashby'){
    const html=await page.evaluate(()=>{const node=document.querySelector('[role="tabpanel"]')?.cloneNode(true);if(!node)return '';node.querySelectorAll('script,iframe,style,link').forEach(el=>el.remove());for(const el of node.querySelectorAll('*'))for(const attr of [...el.attributes])if(attr.name.startsWith('on'))el.removeAttribute(attr.name);return node.outerHTML;});
    await fs.writeFile(root+'ashby-forward-financing.html','<!doctype html><html><head><meta charset="utf-8"><title>Sanitized Ashby form fixture</title></head><body>'+html+'</body></html>');
   }
  }catch(error){console.log({employer:entry.employer,error:error.message});records=records.filter(r=>r.url!==entry.url);records.push({...entry,collectionDate:new Date().toISOString(),status:'unavailable',reason:error.message,questions:[]});await fs.writeFile(root+'observed-forms.json',JSON.stringify(records,null,2)+'\n');}
 }
}
