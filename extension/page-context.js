(() => {
  const provinces=/\b(?:ontario|quebec|british columbia|alberta|manitoba|saskatchewan|nova scotia|new brunswick|newfoundland|prince edward island|toronto|montreal|vancouver|calgary|ottawa|mississauga|waterloo|edmonton|winnipeg)\b/;
  const states=/\b(?:alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|wisconsin|wyoming|irving|tampa|jacksonville|san francisco|seattle|chicago|boston|redwood city|san jose|santa clara|sunnyvale|mountain view|palo alto|menlo park|san mateo|oakland|berkeley|cupertino|fremont|los angeles|san diego|irvine|austin|dallas|houston|denver|atlanta|miami|ashburn|reston|herndon|washington dc|new york city|brooklyn|manhattan|philadelphia|pittsburgh|phoenix|portland|minneapolis|detroit|nashville|charlotte|raleigh|salt lake city|las vegas|baltimore|columbus|indianapolis|st louis|kansas city|san antonio|bellevue|redmond|kirkland|cambridge ma|somerville|jersey city|hoboken|stamford|plano|frisco|boulder|tempe|scottsdale)\b/;
  function placeCountry(text){const direct=ApplyKitQuestions.jurisdiction(text);if(direct)return direct;const q=ApplyKitQuestions.normalize(text);const ca=provinces.test(q),us=states.test(q);return ca&&!us?'Canada':us&&!ca?'United States':null;}
  function fromDocument(document,location,referrer='') {
    let posting;
    for(const script of document.querySelectorAll('script[type="application/ld+json"]')) {
      if((script.textContent||'').length>500000)continue;
      try{const data=JSON.parse(script.textContent),nodes=Array.isArray(data)?data:[data,...(data['@graph']||[])];posting=nodes.find(node=>[node['@type']].flat().includes('JobPosting'));if(posting)break;}catch{}
    }
    const countryValues=[posting?.jobLocation].flat().flatMap(place=>[place?.address?.addressCountry].flat()).filter(Boolean).map(value=>typeof value==='string'?value:value.name);
    let country=[...new Set(countryValues.map(value=>({CA:'Canada',US:'United States',GB:'United Kingdom',UK:'United Kingdom'}[value]||ApplyKitQuestions.jurisdiction(value))))].filter(Boolean);
    let company=String(posting?.hiringOrganization?.name||'').replace(/^\d+\s+/,''); // Workday: "100 Salesforce, Inc."
    if(!company&&location.hostname==='jobs.ashbyhq.com')try{company=decodeURIComponent(location.pathname.split('/')[1]||'');}catch{}
    if(!company)company=(document.title.match(/\s@\s(.+)$/)?.[1]||document.querySelector('[data-company-name]')?.getAttribute('data-company-name')||'');
    if(!company&&/lever\.co$/.test(location.hostname))company=document.title.match(/^(.+?) - /)?.[1]||'';
    if(!company&&/greenhouse\./.test(location.hostname))company=document.title.match(/ at (.+)$/)?.[1]||'';
    // Oracle Recruiting (Candidate Experience): "<Job> - Linamar Career Site - New Careers" names the company in its site.
    const oracle=/\.oraclecloud\.com$/.test(location.hostname)&&/\/CandidateExperience\//i.test(location.pathname),oracleParts=oracle?document.title.split(/\s+[-|–—]\s+/):[];
    if(!company&&oracle)company=oracleParts.slice(1).map(p=>p.replace(/\b(?:external |candidate )?(?:career site|careers?|jobs?|recruiting)\b/gi,'').trim()).find(p=>p&&!/^(?:new|home|external|site)$/i.test(p))||'';
    if(!country.length){
      const labels=[...document.querySelectorAll('h2,h3,[data-automation-id="locations"],.posting-categories .location')];
      const places=labels.filter(el=>/^(?:job )?locations?$/i.test(el.textContent.trim())).map(el=>el.nextElementSibling?.textContent||el.parentElement?.querySelector('p')?.textContent||'');
      // Greenhouse job boards (.job__location; classic boards #header .location), Ashby, SmartRecruiters and others.
      for(const node of document.querySelectorAll('.posting-categories .location,[data-automation-id="locations"],.job__location,#header .location,.app-title + .location,[data-qa="job-location"],[itemprop="jobLocation"],.job-location,.jobLocation'))places.push(node.textContent);
      // SmartRecruiters' top bar: a pin icon beside "New York, NY, USA" (posting and every application step).
      const pin=document.querySelector('.topbar-location-icon');if(pin)places.push(pin.parentElement?.textContent||'');
      country=[...new Set(places.map(placeCountry).filter(Boolean))];
    }
    // Career sites with no markup for it (Datadog: "Thailand, Remote" under the title): the first short place-like line
    // right after the page's main heading.
    if(!country.length){const title=String(document.title||'').toLowerCase(),h1=document.querySelector('h1')||[...document.querySelectorAll('h2,h3,[class*="title" i]')].find(e=>{const t=e.textContent.replace(/\s+/g,' ').trim().toLowerCase();return t.length>3&&t.length<120&&title.includes(t);});if(h1){
      const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);walker.currentNode=h1;let seen=0;
      for(let n=walker.nextNode();n&&seen<40;n=walker.nextNode()){const t=n.nodeValue.replace(/\s+/g,' ').trim();if(!t)continue;seen++;
        if(t.length<=60&&/,|\bremote\b|\bhybrid\b/i.test(t)){const c=placeCountry(t);if(c){country=[c];break;}}}}}
    // Workday application steps carry no posting data, but the URL keeps the location slug: /job/Mississauga-Ontario-Canada/Title_JR123/apply
    if(!country.length&&/\/job\/([^/]+)\/[^/]+/.test(location.pathname)){let slug='';try{slug=decodeURIComponent(location.pathname.match(/\/job\/([^/]+)\//)[1]);}catch{}country=[placeCountry(slug.replace(/[-_]+/g,' '))].filter(Boolean);}
    // Workday tenants are company slugs: short ones are acronyms (td → TD), others get a capital (adobe → Adobe).
    if(!company&&/\.myworkday(?:jobs|site)\.com$/.test(location.hostname)){const t=location.hostname.split('.')[0];company=t.length<=4?t.toUpperCase():t.charAt(0).toUpperCase()+t.slice(1);}
    // Remember the posting's facts for later application steps of the same job in this tab.
    const key='applykit:job:'+location.hostname+(location.pathname.split('/apply')[0]);
    try{const store=globalThis.sessionStorage;if(store){if(country.length===1||company){const prior=JSON.parse(store.getItem(key)||'{}');store.setItem(key,JSON.stringify({country:country.length===1?country[0]:prior.country,company:company||prior.company}));}const saved=JSON.parse(store.getItem(key)||'{}');if(!country.length&&saved.country)country=[saved.country];if(!company&&saved.company)company=saved.company;}}catch{}
    // An application on another path of the same site (SmartRecruiters: posting /Equinox/744… → /oneclick-ui/…/publication/…)
    // keeps the last posting's country and company seen in this tab.
    try{const store=globalThis.sessionStorage,LAST='applykit:job:last';if(store){
      if(posting&&(country.length===1||company))store.setItem(LAST,JSON.stringify({host:location.hostname,country:country.length===1?country[0]:'',company,at:Date.now()}));
      else{const last=JSON.parse(store.getItem(LAST)||'null');if(last&&last.host===location.hostname&&Date.now()-last.at<2*3600e3){if(!country.length&&last.country)country=[last.country];if(!company&&last.company)company=last.company;}}}}catch{}
    // Job title: posting data, then the page heading, then Workday's URL slug (/job/<place>/Software-Engineer-III_1040032/).
    // Oracle's apply steps have section headings ("Work Summary") and hidden dialogs as h1s; its tab title names the job.
    let jobTitle=posting?.title||(oracle&&oracleParts.length>1?oracleParts[0].trim():'')||[...document.querySelectorAll('h1,[data-automation-id="jobPostingHeader"]')].filter(el=>el.getClientRects?.().length!==0).map(el=>el.textContent.trim()).find(Boolean)||'';
    if(!jobTitle&&/\/job\/[^/]+\/([^/]+)/.test(location.pathname)){try{jobTitle=decodeURIComponent(location.pathname.match(/\/job\/[^/]+\/([^/]+)/)[1]).replace(/_[A-Za-z]*-?\d[\w-]*$/,'').replace(/-+/g,' ').trim();}catch{}}
    if(!jobTitle)jobTitle=document.querySelector('h2')?.textContent?.trim()||document.title;
    // Experience requirements ("5+ years of experience") help place the job's level; application steps reuse the posting's.
    const postingText=String(posting?.description||document.querySelector('[data-automation-id="jobPostingDescription"],.posting-page,.job-description,#content,main')?.innerText||'').replace(/<[^>]+>/g,' ');
    const requirement=(postingText.match(/[^.\n]{0,80}\b\d{1,2}\s*\+?\s*(?:-\s*\d{1,2}\s*)?(?:or more\s+)?years?\b[^.\n]{0,60}\b(?:experience|exp)\b[^.\n]{0,40}/gi)||[]).slice(0,4).join(' · ');
    let jobDescription=requirement;
    try{const store=globalThis.sessionStorage;if(store){const prior=JSON.parse(store.getItem(key)||'{}');if(requirement)store.setItem(key,JSON.stringify({...prior,requirement}));else jobDescription=prior.requirement||'';}}catch{}
    let discoverySource=null;
    try{
      const url=new URL(location.href),parameters=['utm_source','source','ref','gh_src','lever-source'];
      const raw=parameters.map(key=>url.searchParams.get(key)||'').join(' ')+' '+referrer;
      if(/linkedin/i.test(raw))discoverySource='LinkedIn';else if(/indeed/i.test(raw))discoverySource='Indeed';
      // Opaque source IDs and referral tokens are not evidence of a personal referral.
    }catch{}
    return {company,country:country.length===1?country[0]:null,jobTitle,jobDescription,discoverySource,url:location.href};
  }
  // ── The job posting, trimmed for the AI: only what helps answer questions (role, duties, requirements, pay, location). ──
  // Legal boilerplate (EEO, accommodation, privacy, cookies), page chrome and repeats are dropped; ~3,500 characters max.
  const BOILERPLATE=/\b(?:equal (?:employment )?opportunit|without regard to|regardless of (?:race|age|gender)|affirmative action|reasonable accommodation|accommodations? (?:is|are) available|protected (?:veteran|characteristic|class)|e-?verify|know your rights|privacy (?:policy|notice|statement)|cookie|candidate data|personal (?:data|information) (?:will|we)|recruitment fraud|scam|unsolicited (?:resumes|agency)|agency (?:resumes|submissions)|all rights reserved|follow us|share this job|apply (?:now|for this job)|back to (?:jobs|search)|similar jobs|sign in|create (?:an )?account)\b/i;
  // Over budget, sections are kept by what they tell the model: requirements, duties and pay first, company blurbs and
  // perks last. Kept sections stay in page order.
  const HEADING=/^[^.!?]{2,70}:?$/,KEY=/requirement|qualifications?|what (?:you(?:'|’)?ll|you will|we(?:'|’)?re looking|you bring|you need)|who you are|responsibilit|you will|must.have|nice.to.have|bonus|preferred|skills|experience|the role|the job|position|salary|compensation|pay\b|location|remote|hybrid|visa|sponsor|travel/i,
    LOW=/about (?:us|the company|the team)|who we are|our (?:mission|story|values|culture)|benefits|perks|why (?:join|work)|life at|what we offer|we offer/i;
  function trimJobText(raw,max=3500){
    const text=String(raw||'').replace(/<(?:br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi,'\n').replace(/<li[^>]*>/gi,'\n• ').replace(/<[^>]+>/g,' ')
      .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'");
    const seen=new Set(),sections=[{head:'',lines:[],rank:1}];
    for(let line of text.split(/\n+/)){
      line=line.replace(/[ \t ]+/g,' ').trim();
      if(line.length<3||seen.has(line.toLowerCase()))continue;seen.add(line.toLowerCase());
      // Pay ranges stay even inside a pay-transparency paragraph: salary questions need them.
      const pay=/[$€£]\s?\d|\b\d{2,3},?\d{3}\b.*\b(?:salary|base|pay|compensation)\b/i.test(line);
      if(BOILERPLATE.test(line)&&!pay)continue;
      if(!pay&&HEADING.test(line)&&!/^•/.test(line)&&line.split(' ').length<=9)sections.push({head:line,lines:[line],rank:KEY.test(line)?2:LOW.test(line)?0:1});
      else{const s=sections[sections.length-1];s.lines.push(line);if(pay)s.rank=2;}
    }
    const size=list=>list.reduce((n,l)=>n+l.length+1,0);
    if(size(sections.flatMap(s=>s.lines))<=max)return sections.flatMap(s=>s.lines).join('\n');
    let left=max;
    for(const s of [...sections].sort((a,b)=>b.rank-a.rank)){
      const keep=[];for(const l of s.lines){if(l.length+1>left){if(left>200)keep.push(l.slice(0,left-2)+'…');left=0;break;}keep.push(l);left-=l.length+1;}
      s.keep=keep;if(!left)break;
    }
    // A heading whose body did not fit is dropped; a heading-only line (often the job title) stays.
    return sections.flatMap(s=>s.keep?.length&&(s.keep.length>1||s.lines.length===1)?s.keep:[]).join('\n');
  }
  // Posting data first, then the page's description region. Application steps without the posting reuse the one seen
  // earlier for this job in this tab.
  function jobText(document,location){
    const key='applykit:jobtext:'+location.hostname+(location.pathname.split('/apply')[0]);
    let raw='';
    for(const script of document.querySelectorAll('script[type="application/ld+json"]')){
      if((script.textContent||'').length>500000)continue;
      try{const data=JSON.parse(script.textContent),nodes=Array.isArray(data)?data:[data,...(data['@graph']||[])];const posting=nodes.find(node=>[node['@type']].flat().includes('JobPosting'));
        if(posting?.description){raw=[posting.title,posting.description,posting.qualifications,posting.responsibilities,posting.baseSalary?.value?`Salary: ${JSON.stringify(posting.baseSalary.value)} ${posting.baseSalary.currency||''}`:''].filter(v=>typeof v==='string'&&v).join('\n');break;}}catch{}
    }
    if(!raw){
      const node=document.querySelector('[data-automation-id="jobPostingDescription"],#job-description,.job-description,.job__description,.posting-page .section-wrapper,[data-qa="job-description"],.jobdescription,.job-details,[class*="jobDescription"],[class*="job-description"],[class*="JobDescription"]')
        ||[...document.querySelectorAll('[class*="description"],article,main')].find(el=>!el.closest('form')&&!el.querySelector('form')&&(el.innerText||'').length>400);
      raw=node?.innerText||'';
    }
    let text=trimJobText(raw);
    try{const store=globalThis.sessionStorage;if(store){if(text.length>300)store.setItem(key,text);else text=store.getItem(key)||text;}}catch{}
    return text;
  }
  globalThis.ApplyKitPageContext={fromDocument,jobText,trimJobText};if(typeof module!=='undefined')module.exports={fromDocument,jobText,trimJobText};
})();
