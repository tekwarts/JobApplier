// Local, versioned preferences. Defaults below are editable under Common Q&A.
(() => {
  const TECHNOLOGIES = ['Java','Python','JavaScript','TypeScript','Spring Boot','Node.js','Express.js','NestJS','React','FastAPI','PostgreSQL','MySQL','MongoDB','Redis','Kafka','Elasticsearch','AWS','Azure','GCP','Docker','Kubernetes','LLMs','RAG','LangChain','LangGraph','AI Agents','MCP'];
  function defaults() {
    return {
      version: 1, automatic: { enabled: true, disabledSites: [], debug: false, autoConsent: true, continueSteps: true, submitForMe: true },
      // No street address here: the profile in use gives it. Jobs default to the United States.
      location: { country: 'United States', timeZone: 'America/New_York' },
      countries: { 'United States': { workAuthorized: true, requiresSponsorship: false, futureSponsorship: false, workPermitRequired: false } },
      // Self-identification (gender, race, veteran, disability…) always defaults to "prefer not to say"; enter your own
      // answer to disclose.
      demographics: Object.fromEntries(['SEX', 'GENDER', 'GENDER_IDENTITY', 'SEXUAL_ORIENTATION', 'LGBTQ_IDENTIFICATION',
        'VETERAN_STATUS', 'PROTECTED_VETERAN_STATUS', 'DISABILITY_STATUS', 'RACE_ETHNICITY', 'HISPANIC_LATINO',
        'VISIBLE_MINORITY', 'INDIGENOUS_IDENTIFICATION', 'PRONOUNS', 'AGE_RANGE'].map(name => [name, 'non-disclosure']).concat([
        // "Are you serving, or have you ever served in the Armed Forces…?" is a plain Yes/No (no "prefer not to say"
        // option), so it defaults to No and is edited as a Yes/No under Common Q&A → Right to work.
        ['MILITARY_SERVICE', false]])),
      // Every common screening question has a default (Common Q&A); each can be changed. Salary, when unset, uses the
      // job-level default in the question engine (75k entry / 85k mid / 100k senior).
      compensation: { currency: 'USD', negotiable: true },
      employment: {
        willingToRelocate: true, preferredOffice: '', onsite: true, hybrid: true, remote: true, commuting: true,
        businessTravel: true, travelPercentage: 25, overtime: true, onCall: true, weekends: true, shiftWork: false,
        referredByEmployee: false, applicationSource: 'LinkedIn', nonCompete: 'No', securityClearance: 'No', talentPool: true, confidentialInfo: true, contactMethod: 'Email',
        relativesAtEmployer: false, knowsEmployee: false, conflictOfInterest: false,
      },
      availability: { noticePeriod: '2 weeks', immediate: false, fullTime: true, contract: true, partTime: false,
        workHours: 'Monday to Friday, 9:00 AM – 5:00 PM; flexible when needed', commitment: 'Long term',
        backgroundCheck: true, drugScreening: true, referenceCheck: true },
      eligibility: { legalAge: true, driversLicense: true, criminalConviction: false, debarred: false, governmentOfficial: false, securitiesLicense: false, regulatoryDiscipline: false, citizenship: '', otherPermanentResidence: 'None', otherResidence: 'None',
        // Where you can work with no sponsorship (citizen, permanent resident, open permit); empty = where you live. Every
        // other country follows sponsorshipElsewhere. visaStatus: your current visa or permit, said in free-text answers.
        workCountries: [], sponsorshipElsewhere: true, visaStatus: '' },
      companies: {}, answers: [],
      technicalExperience: Object.fromEntries(TECHNOLOGIES.map(name => [name, { years: null }])),
    };
  }
  function merge(base, update) {
    const output = { ...base };
    for (const [key, value] of Object.entries(update || {})) {
      if (['__proto__','constructor','prototype'].includes(key)) continue;
      output[key] = value && typeof value === 'object' && !Array.isArray(value)
        ? merge(base?.[key] && typeof base[key] === 'object' ? base[key] : {}, value) : value;
    }
    return output;
  }
  function effective(globalPreferences, profile = {}) {
    const legacy={employment:{},availability:{},compensation:{},countries:{}};
    const boolean=value=>typeof value==='boolean'?value:/^(?:yes|true)$/i.test(value||'')?true:/^(?:no|false)$/i.test(value||'')?false:undefined;
    if(profile.noticePeriod)legacy.availability.noticePeriod=profile.noticePeriod;
    if(profile.expectedSalary)legacy.compensation.expectedRange=profile.expectedSalary;
    if(profile.yearsOfExperience!==undefined&&profile.yearsOfExperience!==null&&profile.yearsOfExperience!==''&&Number.isFinite(Number(profile.yearsOfExperience))&&Number(profile.yearsOfExperience)>=0)legacy.employment.professionalYears=Number(profile.yearsOfExperience);
    const relocate=boolean(profile.willingToRelocate);if(relocate!==undefined)legacy.employment.willingToRelocate=relocate;
    if(profile.country){
      const facts={};for(const [old,key]of [['workAuthorized','workAuthorized'],['requiresSponsorship','requiresSponsorship']]){const value=boolean(profile[old]);if(value!==undefined)facts[key]=value;}
      if(Object.keys(facts).length)legacy.countries[profile.country]=facts;
    }
    const value = merge(merge(merge(defaults(), globalPreferences),legacy), profile.applicationPreferences);
    // Older installs stored military service as "non-disclosure" (it was never editable) or as the text "No"/"Yes".
    const served=value.demographics?.MILITARY_SERVICE;if(typeof served!=='boolean')value.demographics.MILITARY_SERVICE=boolean(served)===true;
    // Conflict-of-interest answers are edited with the profile's personal details; an explicit Yes/No there wins.
    for(const [field,section]of [['relativesAtEmployer','employment'],['knowsEmployee','employment'],['conflictOfInterest','employment'],['governmentOfficial','eligibility'],['seniorCommercialReferral','eligibility']]){const answer=boolean(profile[field]);if(answer!==undefined)value[section][field]=answer;}
    value.answers=[...(globalPreferences?.answers||[]),...(profile.applicationPreferences?.answers||[]).map(answer=>({...answer,profileId:profile.id}))];
    delete value.finalSubmission; // replaced by automatic.submitForMe
    return value;
  }
  // Plain facts about the candidate for JobFiller AI, so a free-text question about work rights, location, relocation,
  // remote work, notice or pay is answered from what the user confirmed (never invented). No demographics, no contact data.
  function factsFor(preferences, profile = {}) {
    const p = effective(preferences, profile), e = p.eligibility || {}, m = p.employment || {}, a = p.availability || {}, c = p.compensation || {};
    const yn = v => v === true ? 'yes' : v === false ? 'no' : '';
    const home = profile.country || '', lives = [profile.city, profile.state, profile.country].filter(Boolean).join(', ');
    const listed = (Array.isArray(e.workCountries) ? e.workCountries : []).filter(Boolean);
    const homeFacts = p.countries?.[home];
    const free = listed.length ? listed : home && homeFacts?.workAuthorized !== false && homeFacts?.requiresSponsorship !== true ? [home] : [];
    const out = [];
    if (lives) out.push(`Lives in: ${lives}`);
    if (free.length) out.push(`Authorized to work without visa sponsorship in: ${free.join(', ')}`);
    for (const [country, f] of Object.entries(p.countries || {})) if (!free.includes(country) && (listed.length ? !(country === 'United States' && JSON.stringify(f) === JSON.stringify(defaults().countries['United States'])) : country === home))
      out.push(`${country}: authorized to work ${yn(f.workAuthorized) || 'unknown'}; needs sponsorship now ${yn(f.requiresSponsorship) || 'unknown'}, in future ${yn(f.futureSponsorship) || 'unknown'}`);
    if (free.length) out.push(`Needs visa sponsorship to work in any other country: ${e.sponsorshipElsewhere === false ? 'no' : 'yes'}`);
    if (e.citizenship) out.push(`Citizenship: ${e.citizenship}`);
    if (e.visaStatus) out.push(`Current visa or permit: ${e.visaStatus}`);
    out.push(`Open to relocating: ${yn(m.willingToRelocate) || 'unknown'}; remote ${yn(m.remote)}, hybrid ${yn(m.hybrid)}, in office ${yn(m.onsite)}; business travel ${yn(m.businessTravel)}`);
    if (a.noticePeriod) out.push(`Notice period / start: ${a.noticePeriod}${a.immediate ? ' (can start immediately)' : ''}`);
    if (c.expectedRange) out.push(`Salary expectation: ${c.expectedRange} ${c.currency || ''}`.trim());
    if (m.applicationSource) out.push(`Heard about this job via: ${m.applicationSource}`);
    if (m.securityClearance && !/^no$/i.test(m.securityClearance)) out.push(`Security clearance: ${m.securityClearance}`);
    if (Array.isArray(profile.spokenLanguages) && profile.spokenLanguages.length) out.push(`Languages: ${profile.spokenLanguages.map(l => typeof l === 'string' ? l : [l.language || l.name, l.level].filter(Boolean).join(' ')).filter(Boolean).join(', ')}`);
    return out.map(x => x.slice(0, 300)).slice(0, 20);
  }
  const api = { defaults, merge, effective, factsFor, TECHNOLOGIES };
  globalThis.ApplyKitPolicy = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
