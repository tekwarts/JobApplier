// Local, versioned preferences. Defaults below are editable under Answers & facts; personal facts stay undefined.
(() => {
  const TECHNOLOGIES = ['Java','Python','JavaScript','TypeScript','Spring Boot','Node.js','Express.js','NestJS','React','FastAPI','PostgreSQL','MySQL','MongoDB','Redis','Kafka','Elasticsearch','AWS','Azure','GCP','Docker','Kubernetes','LLMs','RAG','LangChain','LangGraph','AI Agents','MCP'];
  function defaults() {
    return {
      version: 1, automatic: { enabled: true, disabledSites: [], debug: false, autoConsent: true, continueSteps: true, submitForMe: true },
      location: { address: '33 Charles St E', postalCode: 'M4Y 0A2', country: 'Canada', city: 'Toronto', state: 'Ontario', provinceAbbreviation: 'ON', timeZone: 'America/Toronto' },
      countries: { Canada: { immigrationStatus: 'Permanent Resident', workAuthorized: true,
        requiresSponsorship: false, futureSponsorship: false, workPermitRequired: false } },
      // Optional self-identification defaults to "prefer not to answer"; enter your own answer to disclose.
      demographics: Object.fromEntries(['SEX', 'GENDER', 'GENDER_IDENTITY', 'SEXUAL_ORIENTATION', 'LGBTQ_IDENTIFICATION',
        'VETERAN_STATUS', 'PROTECTED_VETERAN_STATUS', 'MILITARY_SERVICE', 'DISABILITY_STATUS', 'RACE_ETHNICITY', 'HISPANIC_LATINO',
        'VISIBLE_MINORITY', 'INDIGENOUS_IDENTIFICATION', 'PRONOUNS', 'AGE_RANGE'].map(name => [name, 'non-disclosure'])),
      // Editable defaults for common screening questions (Answers & facts). Start date, licence, criminal record and
      // experience durations stay unset: they are personal facts and are never guessed. Salary, when unset, uses the
      // job-level default in the question engine (75k entry / 85k mid / 100k senior).
      compensation: { currency: 'CAD', negotiable: true },
      employment: {
        willingToRelocate: true, preferredOffice: 'Toronto, ON', onsite: true, hybrid: true, remote: true, commuting: true,
        businessTravel: true, travelPercentage: 25, overtime: true, onCall: true, weekends: true, shiftWork: false,
        referredByEmployee: false, applicationSource: 'LinkedIn', nonCompete: 'No', securityClearance: 'No', talentPool: true, confidentialInfo: true, contactMethod: 'Email',
      },
      availability: { noticePeriod: '2 weeks', immediate: false, fullTime: true, contract: true, partTime: false,
        workHours: 'Monday to Friday, 9:00 AM – 5:00 PM; flexible when needed', commitment: 'Long term',
        backgroundCheck: true, drugScreening: true, referenceCheck: true },
      eligibility: { legalAge: true },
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
    // Conflict-of-interest answers are edited with the profile's personal details; an explicit Yes/No there wins.
    for(const [field,section]of [['relativesAtEmployer','employment'],['knowsEmployee','employment'],['conflictOfInterest','employment'],['governmentOfficial','eligibility'],['seniorCommercialReferral','eligibility']]){const answer=boolean(profile[field]);if(answer!==undefined)value[section][field]=answer;}
    value.answers=[...(globalPreferences?.answers||[]),...(profile.applicationPreferences?.answers||[]).map(answer=>({...answer,profileId:profile.id}))];
    delete value.finalSubmission; // replaced by automatic.submitForMe
    return value;
  }
  const api = { defaults, merge, effective, TECHNOLOGIES };
  globalThis.ApplyKitPolicy = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
