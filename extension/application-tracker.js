// Identifies the job behind an application page and notices the site's "application submitted" confirmation.
(() => {
  const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
  const workday = host => /(^|\.)myworkday(jobs|site)\.com$/i.test(host);
  // Steps of one application share a key: /job/X/apply/applyManually and /job/X are the same job.
  const stepSuffix = /\/(?:apply|application|applyManually|autofillWithResume|useMyLastApplication|confirmation|thank[-_]?you|thanks|submitted|success)(?:\/.*)?$/i;
  const idParameters = ['gh_jid', 'jobId', 'jid', 'job', 'id', 'token'];
  function normalize(href) {
    const url = new URL(href);
    let path = url.pathname.replace(/\/+$/, '');
    if (workday(url.hostname)) path = path.split('/apply')[0];
    path = path.replace(stepSuffix, '') || '/';
    const ids = idParameters.filter(key => url.searchParams.get(key)).map(key => `${key}=${encodeURIComponent(url.searchParams.get(key))}`);
    return { key: url.hostname.toLowerCase() + path + (ids.length ? '?' + ids.join('&') : ''), url: url.origin + path + (ids.length ? '?' + ids.join('&') : '') };
  }
  // "Principal Software Engineer - Citi Careers" → "Citi".
  function companyFromTitle(title) {
    // Page-type words ("Application", "Apply", "Careers") are not company names: skip them from the end
    // ("Software Engineer - Fable - Application" → "Fable").
    const generic = /^(?:application|applications|apply|apply now|job application|application form|careers?|jobs?|job board|home|portal|recruiting)$/i;
    const parts = clean(title).split(/\s+[-|–—·]\s+/);
    while (parts.length > 1 && generic.test(clean(parts.at(-1)))) parts.pop();
    if (parts.length < 2) return '';
    return clean(parts.at(-1).replace(/\b(?:careers?|jobs|logo|job board|external career site|career site|recruiting|portal|home)\b/gi, '').replace(/[|·-]+$/, ''));
  }
  // Workday tenants are company slugs: short ones are acronyms (cibc → CIBC, td → TD, rbc → RBC); others get a capital.
  const capital = value => !value ? '' : value.length <= 4 ? value.toUpperCase() : value.charAt(0).toUpperCase() + value.slice(1);
  function cacheKey(key) { return 'applykit:job-info:' + key; }
  function info(doc = document, loc = location) {
    const { key, url } = normalize(loc.href);
    const context = globalThis.ApplyKitPageContext?.fromDocument(doc, loc, doc.referrer) || {};
    let title = clean(doc.querySelector('[data-automation-id="jobTitleHeading"],[data-automation-id="jobPostingHeader"]')?.textContent);
    if (!title && context.jobTitle && context.jobTitle !== doc.title) title = clean(context.jobTitle);
    if (!title) title = clean(doc.querySelector('meta[property="og:title"]')?.content) || clean(doc.title.split(/\s+[-|–—·]\s+/)[0]);
    if (/^(?:my information|my experience|application questions|voluntary disclosures|self identify|review|apply|application|create account|sign in)$/i.test(title)) title = '';
    // Workday: the posting's employer ("100 Salesforce, Inc." → "Salesforce"), else the page title's tail unless it is part
    // of the job title itself ("Senior Member of Technical Staff - AI Research (SMTS)"), else the tenant name.
    const legal = v => clean(String(v || '').replace(/^\d+\s+/, '').replace(/,?\s+(?:inc|llc|ltd|limited|corp|corporation|co|gmbh|plc|s\.?a\.?)\.?$/i, ''));
    const tail = companyFromTitle(doc.title), heading = clean(doc.querySelector('[data-automation-id="jobPostingHeader"],[data-automation-id="jobTitleHeading"]')?.textContent || title);
    let company = workday(loc.hostname) ? legal(context.company) || (tail && !heading.includes(tail) ? tail : '') || capital(loc.hostname.split('.')[0]) : clean(context.company) || companyFromTitle(doc.title);
    if (/^(?:workday|greenhouse|lever|ashby|workable|smartrecruiters|icims)$/i.test(company)) company = '';
    let location = clean(doc.querySelector('[data-automation-id="locations"] dd,[data-automation-id="locations"]')?.textContent).replace(/^locations?\s*/i, '');
    // Remember what the posting page showed for the later application steps of the same job in this tab.
    let saved = {};
    try { saved = JSON.parse(sessionStorage.getItem(cacheKey(key)) || '{}'); } catch {}
    const merged = { key, url, company: company || saved.company || '', jobTitle: title || saved.jobTitle || '', location: location || saved.location || '' };
    try { sessionStorage.setItem(cacheKey(key), JSON.stringify(merged)); } catch {}
    return merged;
  }
  const confirmation = /\b(?:application (?:has been |was )?(?:successfully )?(?:submitted|received|complete(?:d)?)|thank(?:s| you) for (?:applying|your application|submitting|your interest)|we(?:'ve| have) received your application|successfully (?:applied|submitted)|your application (?:has been|was) (?:sent|submitted|received))\b/i;
  const shown = el => el.getClientRects?.().length > 0 && !el.closest?.('[hidden],[aria-hidden="true"],[data-applykit-ui]');
  // Platform success containers count whatever text the employer customised them with.
  const successContainers = '.ashby-application-form-success-container, #application_confirmation, .application-confirmation, [data-automation-id="applicationSubmittedConfirmation"]';
  // Confirmation pages reached by navigation, e.g. Lever's /apply/thanks or Greenhouse's /confirmation.
  const confirmationPath = /\/(?:thanks|thank[-_]?you|confirmation|application[-_]?submitted|submitted|success)\/?$/i;
  // `lenient` is for the moments right after JobFiller pressed the site's Submit: any short visible line that says
  // the application went through counts (job descriptions are not scanned the rest of the time).
  function submitted(doc = document, loc = globalThis.location, { lenient = false } = {}) {
    if (loc && confirmationPath.test(loc.pathname || '') && !doc.querySelector('form input:not([type=hidden]), form textarea')) return true;
    for (const node of doc.querySelectorAll(successContainers)) if (shown(node) && clean(node.textContent)) return true;
    for (const node of doc.querySelectorAll('h1,h2,h3,h4,[role="dialog"],[role="alert"],[role="status"],[data-automation-id*="onfirm"],[class*="onfirmation"],[class*="success"],[class*="thank"]')) {
      if (shown(node) && confirmation.test(clean(node.textContent).slice(0, 400))) return true;
    }
    // A bare "Thank you!" heading whose block says the application was submitted (Workable).
    for (const h of doc.querySelectorAll('h1,h2,h3,h4,[role="heading"]')) {
      if (!shown(h) || !/^thank(?:s| you)\b/i.test(clean(h.textContent))) continue;
      for (let n = h.parentElement, i = 0; n && i < 3; n = n.parentElement, i++) {
        const text = clean(n.textContent); if (text.length > 600) break;
        if (confirmation.test(text)) return true;
      }
    }
    if (lenient) for (const node of doc.querySelectorAll('p,div,span,section,strong')) {
      if (node.children.length > 3 || !shown(node)) continue;
      const text = clean(node.textContent);
      const m = text.length < 180 && text.match(confirmation);
      // "Once your application has been submitted, …" describes the future, not this page.
      if (m && !/\b(?:once|after|when|if|until|before)\b/i.test(text.slice(0, m.index))) return true;
    }
    return false;
  }
  // Pages that are not a job: verification frames, sign-in / account screens, session timeouts, privacy notices.
  const notAJob = /^(?:recaptcha|hcaptcha|warmup page|are you still with us\??|session (?:expired|timeout)|(?:career opportunities: )?(?:create (?:an )?account|sign in|log in|login|register)|enter your information|verify (?:your )?(?:email|identity)|general data protection regulation(?: \(gdpr\))?|privacy (?:notice|policy)|cookie (?:settings|preferences))$/i;
  const isJobTitle = title => Boolean(clean(title)) && !notAJob.test(clean(title));
  const api = { normalize, companyFromTitle, info, submitted, confirmation, isJobTitle };
  globalThis.ApplyKitTracker = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
