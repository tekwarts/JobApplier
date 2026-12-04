(() => {
  const schemas = {
    work: ['company', 'title', 'employmentType', 'location', 'startDate', 'endDate', 'description'],
    education: ['school', 'degree', 'degreeLevel', 'fieldOfStudy', 'location', 'startDate', 'endDate', 'gpa', 'description'],
  };

  // Optional details the profile page edits (work mode, country, minor, grade scale); kept only when set.
  const optional = { work: ['workMode', 'country'], education: ['minor', 'gpaScale', 'country'] };

  function normalizeEntry(kind, value = {}) {
    return {
      id: typeof value.id === 'string' ? value.id : '',
      ...Object.fromEntries(schemas[kind].map(key => [key, String(value[key] || '').trim()])),
      ...Object.fromEntries(optional[kind].filter(key => String(value[key] || '').trim()).map(key => [key, String(value[key]).trim()])),
      current: value.current === true,
      ...(kind === 'work' ? {bullets:String(value.description || '').split('\n').filter(Boolean),technologies:Array.isArray(value.technologies)?value.technologies:[]} : {}),
      ...(value.current ? { endDate: '' } : {}),
    };
  }

  function validateHistory(kind, entries) {
    if (!Array.isArray(entries) || entries.length > 50)
      throw new Error('Keep each history section to 50 entries or fewer.');
    return entries.map((entry, index) => {
      const e = normalizeEntry(kind, entry);
      const title = `${kind === 'work' ? 'Work' : 'Education'} entry ${index + 1}`;
      if (!(kind === 'work' ? e.company || e.title : e.school || e.degree))
        throw new Error(`${title}: add ${kind === 'work' ? 'a company or job title' : 'a school or degree'}, or remove the empty entry.`);
      for (const key of ['startDate', 'endDate'])
        if (e[key] && !/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(e[key]))
          throw new Error(`${title}: use YYYY-MM or YYYY for dates.`);
      const start = e.startDate.length === 4 ? e.startDate + '-01' : e.startDate;
      const end   = e.endDate.length === 4   ? e.endDate   + '-12' : e.endDate;
      if (start && end && start > end)
        throw new Error(`${title}: end date must be on or after start date.`);
      return e;
    });
  }

  // Extra scalar profile fields added in v1.3
  const extraFields = ['preferredName', 'phoneType', 'yearsOfExperience', 'expectedSalary', 'noticePeriod',
    'workAuthorized', 'requiresSponsorship', 'willingToRelocate', 'workLocation',
    'previouslyEmployed', 'previouslyApplied', 'relativesAtEmployer', 'knowsEmployee', 'governmentOfficial', 'seniorCommercialReferral', 'conflictOfInterest'];

  // Resume imports never leave a regular field blank: anything the resume lacks gets an editable default.
  const cityStates = {
    toronto:'Ontario',ottawa:'Ontario',mississauga:'Ontario',brampton:'Ontario',hamilton:'Ontario',london:'Ontario',markham:'Ontario',waterloo:'Ontario',kitchener:'Ontario','richmond hill':'Ontario',vaughan:'Ontario',oakville:'Ontario',
    montreal:'Quebec','montréal':'Quebec','quebec city':'Quebec',laval:'Quebec',gatineau:'Quebec',
    vancouver:'British Columbia',burnaby:'British Columbia',surrey:'British Columbia',victoria:'British Columbia',richmond:'British Columbia',
    calgary:'Alberta',edmonton:'Alberta',winnipeg:'Manitoba',regina:'Saskatchewan',saskatoon:'Saskatchewan',halifax:'Nova Scotia',
    fredericton:'New Brunswick',moncton:'New Brunswick',"st. john's":'Newfoundland and Labrador',charlottetown:'Prince Edward Island',
  };
  const labels = { firstName:'First name', lastName:'Last name', preferredName:'Preferred name', phoneType:'Phone type', city:'City', state:'State / province', country:'Country',
    jobTitle:'Current job title', currentCompany:'Current company', yearsOfExperience:'Years of experience', expectedSalary:'Expected salary', noticePeriod:'Notice period',
    workAuthorized:'Authorized to work', requiresSponsorship:'Requires sponsorship', willingToRelocate:'Willing to relocate', workLocation:'Work location preference',
    previouslyEmployed:'Previously employed here', previouslyApplied:'Previously applied', relativesAtEmployer:'Relatives at employer', knowsEmployee:'Knows an employee',
    governmentOfficial:'Government official', seniorCommercialReferral:'Senior commercial referral', conflictOfInterest:'Conflict of interest', address:'Street address', postalCode:'Postal code' };
  // Contact details cannot be invented without sending false information to employers.
  const personal = { email:'Email', phone:'Phone', address:'Street address', postalCode:'Postal code', linkedin:'LinkedIn URL', github:'GitHub URL', portfolio:'Portfolio' };
  const month = value => { const m = /^(\d{4})(?:-(\d{2}))?$/.exec(value || ''); return m ? Number(m[1]) * 12 + Number(m[2] || 1) - 1 : null; };
  function yearsOfExperience(work = [], now = new Date()) {
    const today = now.getFullYear() * 12 + now.getMonth();
    const ranges = work.map(w => [month(w.startDate), w.current ? today : month(w.endDate) ?? month(w.startDate)]).filter(([s, e]) => s !== null && e !== null && e >= s).sort((a, b) => a[0] - b[0]);
    let total = 0, end = -Infinity;
    for (const [s, e] of ranges) { if (e <= end) continue; total += e - Math.max(s, end + 1) + 1; end = e; }
    return String(Math.round(total / 12));
  }
  function withImportDefaults(draft, sourceText = '', now = new Date()) {
    const profile = { ...draft }, defaulted = [], text = String(sourceText);
    const set = (key, value) => { if (!String(profile[key] ?? '').trim() && value) { profile[key] = value; defaulted.push(labels[key]); } };
    const work = profile.workHistory || [];
    const latest = work.find(w => w.current) || work[0];
    const local = /^([a-z]+)[._-]([a-z]+)\d*@/i.exec(profile.email || '');
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
    if (local) { set('firstName', cap(local[1])); set('lastName', cap(local[2])); }
    set('preferredName', profile.firstName);
    set('phoneType', 'Mobile');
    set('jobTitle', latest?.title); set('currentCompany', latest?.company);
    set('country', 'Canada');
    if (profile.country === 'Canada' && !profile.state) set('city', 'Toronto');
    set('state', profile.country === 'Canada' ? cityStates[String(profile.city || '').toLowerCase()] : '');
    // Default address for Toronto drafts only; a resume in another city keeps the address blank.
    if (String(profile.city || '').toLowerCase() === 'toronto' && !String(profile.address || '').trim()) { set('address', '33 Charles St E'); if (!String(profile.postalCode || '').trim()) set('postalCode', 'M4Y 0A2'); }
    set('yearsOfExperience', yearsOfExperience(work, now));
    set('expectedSalary', 'Negotiable');
    set('noticePeriod', '2 weeks');
    const needsSponsorship = /\b(?:require|need)s?\s+(?:visa\s+)?sponsorship\b/i.test(text) && !/\bno\s+(?:visa\s+)?sponsorship\b/i.test(text);
    set('workAuthorized', needsSponsorship ? 'No' : 'Yes');
    set('requiresSponsorship', needsSponsorship ? 'Yes' : 'No');
    set('willingToRelocate', 'Yes');
    set('workLocation', 'No preference');
    for (const key of ['previouslyEmployed', 'previouslyApplied', 'relativesAtEmployer', 'knowsEmployee', 'governmentOfficial', 'seniorCommercialReferral', 'conflictOfInterest']) set(key, 'No');
    const missing = Object.entries(personal).filter(([key]) => !String(profile[key] ?? '').trim()).map(([, label]) => label);
    return { profile, defaulted, missing };
  }

  const api = { schemas, optional, normalizeEntry, validateHistory, extraFields, withImportDefaults, yearsOfExperience };
  globalThis.ApplyKitProfileModel = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
