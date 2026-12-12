// File assignment and website confirmation are separate observable states.
(() => {
  const MAX_WAIT = 10000;
  // Workday's file inputs have no label, id or name; their purpose is only in ancestor automation ids
  // such as "resumeUpload". Split camelCase so the resume/cover-letter rules can read them.
  function automationHints(input) {
    const ids=[];for(let node=input;node&&ids.length<8;node=node.parentElement){const id=node.getAttribute?.('data-automation-id')||node.getAttribute?.('data-ui')||(/(?:resume|cv|cover)/i.test(node.getAttribute?.('data-test')||'')&&!/apply-with-resume/i.test(node.getAttribute('data-test'))?node.getAttribute('data-test'):'');if(id&&!/^(?:file-upload-input-ref|applyFlowPage|formField-)$/.test(id))ids.push(id.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[-_]/g,' '));}
    // Phenom (HelloFresh): an id-less hidden input whose wrappers say what it is (resume-upload-wrapper, resume-section,
    // cover-letter-…). Only class names that name a document count, and only from the nearest few wrappers.
    if(!ids.length)for(let node=input.parentElement,depth=0;node&&depth<4;node=node.parentElement,depth++){
      const hit=String(node.className||'').split(/\s+/).find(c=>/(?:^|[-_])(?:resume|cv|cover)(?:[-_]|$)/i.test(c));
      if(hit){ids.push(hit.replace(/[-_]/g,' '));break;}
    }
    return ids.join(' ');
  }
  // Generic control names ("file-input", "Choose File") say nothing about which document a field wants.
  const generic=/^(?:file(?:[ _-]?input)?|upload|browse|attach(?:ment|ments)?:?|drop files? here|(?:upload|attach|select|choose|add) (?:a |an |your )?(?:file|files|document|documents)(?: \([^)]*\))?)\s*\*?$/i;
  // BambooHR puts the purpose in a caption before the upload widget (<p>Resume*</p>) and in a hidden
  // companion input (resumeFileId / coverLetterFileId); read the nearest such hint.
  function caption(input) {
    // Workday: <div role="group" aria-labelledby="Resume/CV-section"> around "Upload a file (5MB max)".
    const section=input.closest?.('[role="group"][aria-labelledby], fieldset[aria-labelledby]');
    const heading=section&&document.getElementById(section.getAttribute('aria-labelledby'))?.textContent?.trim();
    if(heading&&heading.length<=80)return heading;
    for(let node=input,depth=0;node&&depth<5;node=node.parentElement,depth++){
      const hidden=[...(node.parentElement?.querySelectorAll?.(':scope > input[type="hidden"], :scope > * > input[type="hidden"]')||[])].map(h=>h.name||h.id).find(n=>/resume|cv|cover/i.test(n||''));
      if(hidden)return hidden.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/file ?id$/i,'').trim();
      for(let prev=node.previousElementSibling,hops=0;prev&&hops<2;prev=prev.previousElementSibling,hops++){
        if(prev.matches?.('input,select,textarea')||prev.querySelector?.('input:not([type="hidden"]),select,textarea'))break;
        const text=(prev.textContent||'').replace(/\s+/g,' ').trim();
        // The upload widget's own button and status text ("Choose File", "No file selected") are not captions.
        if(prev.matches?.('button')||prev.querySelector?.('button')||/choose file|no file|browse|drag|drop|selected/i.test(text))continue;
        if(text&&text.length<=80)return text;
      }
    }
    // Dayforce: each upload sits under its own section heading ("Resume Upload", "Cover Letter"); use the last
    // heading before the input in page order.
    const headings=[...document.querySelectorAll('h1,h2,h3,h4,h5,legend,[role="heading"]')].filter(h=>h.compareDocumentPosition?.(input)&Node.DOCUMENT_POSITION_FOLLOWING);
    const nearest=headings.at(-1)?.textContent?.replace(/\s+/g,' ').trim();
    return nearest&&nearest.length<=80?nearest:'';
  }
  // UI5 file uploaders (SuccessFactors) keep the native input in their shadow root; read hints around the component.
  const anchor=input=>input.getRootNode?.()?.host||input;
  function candidates() {
    const engine=ApplyKitFormEngine;
    return engine.all('input[type="file"]').filter(input=>{
      if(input.disabled||/honeypot|honey.?pot|bot.?trap/i.test([input.id,input.name].join(' ')))return false;
      const own=engine.label(input),named=own&&!generic.test(own.trim())?own:'';
      const host=anchor(input);
      const primary=[named,input.id,input.name,automationHints(host),named?'':caption(host)].filter(Boolean).join(' ');
      return ApplyKitRules.fileKind(primary || host.closest?.('[data-field-path],[data-automation-id*="resume"],.field,.application-question')?.textContent?.slice(0,300),0);
    });
  }
  function wrapper(input) {return input.closest?.('.ashby-application-form-field-entry,[data-field-path],[data-automation-id^="formField"],.application-question,.field,fieldset,[data-automation-id="resumeSection"]') || input.parentElement;}
  // Workday replaces the file input after a successful upload; the remembered region (still on the page) is read instead.
  function probe(input,filename,region) {
    const live=input.isConnected?input:(input.id&&document.getElementById(input.id));
    // innerText keeps line breaks between elements ("…pdf loading" vs textContent's "…pdf loadingNext").
    const area=live?wrapper(live):region?.isConnected?region:null,text=area?.innerText??area?.textContent??'';
    // Live regions also announce progress ("file.pdf loading") and success; only other alert text is an error.
    const progressText=/\b(?:loading|uploading|processing|parsing|uploaded|success(?:ful(?:ly)?)?)\b/i;
    const error=[...(area?.querySelectorAll?.('[role="alert"],[data-upload-status="failed"],.upload-error')||[])].find(el=>el.textContent.trim()&&(!el.matches('[role="alert"]')||!progressText.test(el.textContent)));
    if(input.getAttribute('aria-invalid')==='true'||error)return {status:'upload-failed',reason:error?.textContent?.trim()||'Website rejected the attachment.'};
    const busy=Boolean(area?.querySelector?.('[role="progressbar"],progress,[aria-busy="true"],[data-state="uploading"]'))||/\b(?:uploading|loading|parsing|processing (?:resume|file))\b/i.test(text);
    if(busy)return {status:'uploading'};
    let named=text.includes(filename);
    // Gem: the filename is shown a few levels above the hidden input's own wrapper.
    if(!named&&live){for(let node=live.parentElement,depth=0;node&&depth<5;node=node.parentElement,depth++){if(node.querySelectorAll('input[type="file"]').length>1)break;if((node.innerText||'').includes(filename)){named=true;break;}}}
    const explicit=area?.querySelector?.('[data-upload-status="complete"],[data-state="uploaded"],[data-automation-id="uploadSuccess"],[data-automation-id="file-upload-successful"]');
    if(named&&(explicit||/\b(?:uploaded successfully|successfully uploaded|upload complete)\b/i.test(text)))return {status:'server-upload-completed',evidence:'Website completion indicator and filename'};
    if(named)return {status:'attachment-confirmed',evidence:'Filename displayed by the website'};
    return {status:input.files?.[0]?.name===filename?'file-selected':'resume-field-detected',evidence:'No website confirmation yet'};
  }
  // Replacing (profile switch): Greenhouse and similar widgets drop the file input once a file is attached and show
  // the filename with a "Remove file" button. Remove the old attachment so the input comes back.
  function removeButtons() {
    return ApplyKitFormEngine.all('button,[role="button"]').filter(b=>{
      const name=(b.getAttribute('aria-label')||b.title||b.textContent||'').replace(/\s+/g,' ').trim();
      if(!/^(?:remove|delete|clear)(?: (?:the )?(?:file|attachment|resume|cv|document))?$|^(?:remove|delete) (?:file|attachment)\b/i.test(name))return false;
      const area=b.closest('[role="group"][aria-labelledby],.file-upload,[data-field-path],[data-automation-id^="formField"],.field,fieldset')||b.parentElement?.parentElement;
      const heading=area?.getAttribute?.('aria-labelledby')&&document.getElementById(area.getAttribute('aria-labelledby'))?.textContent||area?.textContent?.slice(0,200)||'';
      return ApplyKitRules.fileKind(heading,0)==='resume'||/\b(?:resume|cv)\b/i.test(heading)&&!/cover/i.test(heading.slice(0,40));
    });
  }
  // Eightfold opens a "Data Privacy Agreement" dialog after a file is chosen and only uploads once it is accepted.
  // With auto-consent on (Preferences), the acknowledgement is accepted; optional marketing boxes stay unticked.
  function acceptUploadConsent() {
    const dialog=ApplyKitFormEngine.all('[role="dialog"],[role="alertdialog"],dialog[open]').find(d=>ApplyKitFormEngine.visible(d)&&/\b(?:privacy|personal data|data protection|consent)\b/i.test(d.textContent||''));
    const button=dialog&&[...dialog.querySelectorAll('button')].find(b=>/^(?:i agree|agree|i accept|accept|accept (?:and|&) continue|agree (?:and|&) continue|i acknowledge|acknowledge|continue)$/i.test((b.textContent||'').replace(/\s+/g,' ').trim()));
    if(!button||button.disabled)return false;button.click();return true;
  }
  async function attach(resume,state={},options={}) {
    let inputs=candidates();
    if(options.force&&resume&&!inputs.length){
      const remove=removeButtons()[0];
      if(remove){remove.click();const began=Date.now();while(Date.now()-began<3000&&!(inputs=candidates()).length)await new Promise(r=>setTimeout(r,80));}
    }if(!resume)return {status:'manual-upload-required',reason:'Select a resume in your application profile.'};
    if(resume.type!=='application/pdf'||!/^.*\.pdf$/i.test(resume.name))return {status:'manual-upload-required',reason:'Automatic upload requires the selected original PDF. Other formats remain available for manual attachment.'};
    if(!inputs.length)return {status:'manual-upload-required',reason:'No identifiable resume file input is available yet.'};
    // One logical resume field only. Never upload the same file to a resume-parsing widget as well.
    // Prefer the attachment under a "Resume" heading over an "Import Resume" / autofill parser box (Dayforce).
    const heading=el=>[...document.querySelectorAll('h1,h2,h3,h4,h5,legend')].filter(h=>h.compareDocumentPosition?.(anchor(el))&Node.DOCUMENT_POSITION_FOLLOWING).at(-1)?.textContent||'';
    const parser=el=>/\b(?:import|autofill|auto-fill|auto fill|parse|quick apply)\b/i.test(el.closest?.('.ant-form-item,[class*="autofill"],[class*="Autofill"]')?.textContent||'')&&!/\b(?:resume|cv)\b/i.test(heading(el));
    const input=inputs.find(el=>el.id==='_systemfield_resume'||el.required)||inputs.find(el=>/\b(?:resume|cv)\b/i.test(heading(el))&&!parser(el))||inputs.find(el=>!parser(el))||inputs[0];
    state.uploads ||= new WeakMap();const previous=state.uploads.get(input);
    if(state.uploadedResumeId===resume.id&&!options.force)return state.lastUploadResult||{status:'file-selected',filename:resume.name,reason:'Previously selected on this application; no duplicate upload attempted.'};
    if(previous?.resumeId===resume.id&&!options.force)return previous.result;
    if(!options.force&&!input.files?.length){
      const existing=probe(input,resume.name);
      if(['attachment-confirmed','server-upload-completed'].includes(existing.status)){
        return {...existing,filename:resume.name,reason:'An attachment with this filename is already displayed. Its binary version cannot be verified; review it or explicitly replace it.'};
      }
    }
    if(input.files?.length&&!options.force){
      const same=input.files[0].name===resume.name&&input.files[0].size===resume.size;
      return {status:same?'file-selected':'replacement-required',filename:input.files[0].name,reason:same?'Existing file preserved; inspect website upload confirmation.':'A different attachment is already present. Choose Replace resume to authorize replacement.'};
    }
    const accepts=(input.accept||'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
    if(accepts.length&&!accepts.some(s=>['.pdf','application/pdf','application/*','*/*'].includes(s)))return {status:'manual-upload-required',reason:'This upload field does not accept PDF.'};
    const marker={resumeId:resume.id,result:{status:'resume-field-detected',filename:resume.name}};state.uploads.set(input,marker);
    const region=input.closest?.('[data-automation-id="resumeUpload"],[data-automation-id^="formField"],[data-automation-id*="esume"]')||wrapper(input);
    try{
      const bytes=Uint8Array.from(atob(resume.data),c=>c.charCodeAt(0));
      if(resume.size!==undefined&&bytes.byteLength!==resume.size)throw Error('Stored PDF size does not match its original bytes. Re-import the PDF.');
      const file=new File([bytes],resume.name,{type:resume.type,lastModified:resume.updatedAt});
      const transfer=new DataTransfer();transfer.items.add(file);input.files=transfer.files;
      state.uploadedResumeId=resume.id;
      input.dispatchEvent(new Event('input',{bubbles:true,composed:true}));input.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
      marker.result={status:'file-selected',filename:resume.name,evidence:'Original PDF assigned; server completion is not yet verified.'};
      const began=Date.now();
      let consented=false;
      while(!state.cancelled&&Date.now()-began<MAX_WAIT){
        if(options.autoConsent&&!consented&&acceptUploadConsent()){consented=true;marker.result={...marker.result,consent:'Accepted the site\'s data-privacy acknowledgement (auto-consent is on).'};}
        const result=probe(input,resume.name,region);marker.result={...result,filename:resume.name,...(consented?{consent:marker.result.consent}:{})};state.lastUploadResult=marker.result;options.onStatus?.(marker.result);
        if(['attachment-confirmed','server-upload-completed','upload-failed'].includes(result.status))return marker.result;
        if(result.status==='file-selected'&&Date.now()-began>1500)return marker.result;
        await new Promise(resolve=>setTimeout(resolve,80));
      }
      marker.result={...marker.result,reason:'The website did not provide a completion signal within the bounded wait. Review the attachment.'};return marker.result;
    }catch(error){marker.result={status:'upload-failed',filename:resume.name,reason:error.message};return marker.result;}
  }
  const api={attach,probe,candidates};globalThis.ApplyKitUpload=api;if(typeof module!=='undefined')module.exports=api;
})();
