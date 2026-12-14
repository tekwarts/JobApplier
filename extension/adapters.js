(() => {
  const normalize = value => String(value ?? '').replace(/([a-z])([A-Z])/g, '$1 $2').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  // ── P0 (highest priority) ────────────────────────────────────────────────────
  // ── P1 (high priority) ──────────────────────────────────────────────────────
  // ── P2 (additional) ─────────────────────────────────────────────────────────
  // ── P3 (company-specific, path-guarded) ─────────────────────────────────────
  const platforms = [
    // P0
    ['Greenhouse',        /(^|\.)greenhouse\.(io|com)$/],
    ['Ashby',             /(^|\.)ashbyhq\.com$/],
    ['Lever',             /(^|\.)lever\.co$/],
    ['Workday',           /(^|\.)myworkday(jobs|site)\.com$/],
    ['Workable',          /(^|\.)workable\.com$/],
    ['SmartRecruiters',   /(^|\.)smartrecruiters\.com$/],
    ['iCIMS',             /(^|\.)icims\.com$/],
    // P1
    ['Rippling',          /(^|\.)rippling\.com$/],
    ['Oracle Recruiting', /(^|\.)oraclecloud\.com$/],
    ['SuccessFactors',    /(^|\.)(?:successfactors\.(com|eu)|sapsf\.(com|eu|cn))$/],
    ['Taleo',             /(^|\.)taleo\.net$/],
    ['Jobvite',           /(^|\.)jobvite\.com$/],
    ['BambooHR',          /(^|\.)bamboohr\.com$/],
    ['Dayforce',          /(^|\.)dayforcehcm\.com$/],
    ['Recruitee',         /(^|\.)recruitee\.com$/],
    ['Teamtailor',        /(^|\.)teamtailor\.com$/],
    // P2
    ['UKG Pro',           /(^|\.)ultipro\.com$/],
    ['ADP',               /(^|\.)adp\.com$/],
    ['Paylocity',         /(^|\.)paylocity\.com$/],
    ['Paycom',            /(^|\.)paycomonline\.net$/],
    ['Breezy HR',         /(^|\.)breezy\.hr$/],
    ['JazzHR',            /(^|\.)applytojob\.com$/],
    ['Pinpoint',          /(^|\.)pinpointhq\.com$/],
    ['Personio',          /(^|\.)personio\.(com|de|es|fr|it|nl|se)$/],
    ['Zoho Recruit',      /(^|\.)zohorecruit\.com$/],
    ['Avature',           /(^|\.)avature\.net$/],
    ['Eightfold AI',      /(^|\.)eightfold\.ai$/],
    ['Dover',             /(^|\.)dover\.com$/],
    ['Gem',               /(^|\.)gem\.com$/],
    ['BrassRing',         /(^|\.)brassring\.com$/],
    ['Cornerstone',       /(^|\.)csod\.com$/],
    ['PageUp',            /(^|\.)pageuppeople\.com$/],
    ['ApplicantPro',      /(^|\.)applicantpro\.com$/],
    ['TriNet Hire',       /(^|\.)trinethire\.com$/],
    ['Homerun',           /(^|\.)homerun\.co$/],
    ['Freshteam',         /(^|\.)freshteam\.com$/],
    // P3 — company-specific (path-guarded)
    ['Google Careers',    /(^|\.)google\.com$/, url => /\/careers\/|\/jobs\//.test(url?.pathname || '')],
    ['Amazon Jobs',       /(^|\.)amazon\.(jobs|com)$/, url => /\/en\/search|\/jobs\/|\/dp\//.test(url?.pathname || '')],
    ['Apple Careers',     /(^|\.)apple\.com$/, url => /\/careers\//.test(url?.pathname || '')],
    ['Meta Careers',      /(^|\.)meta\.com$/, url => /\/careers\//.test(url?.pathname || '')],
    ['Microsoft Careers', /(^|\.)microsoft\.com$/, url => /\/careers\//.test(url?.pathname || '')],
    ['Uber Careers',      /(^|\.)uber\.com$/, url => /\/careers\//.test(url?.pathname || '')],
    ['Netflix Jobs',      /(^|\.)netflix\.com$/, url => /\/jobs\//.test(url?.pathname || '')],
    ['LinkedIn Easy Apply', /(^|\.)linkedin\.com$/],
    ['Indeed Apply',      /(^|\.)indeed\.com$/],
  ];

  // All optional host permissions (shown in popup "Enable embedded ATS forms")
  const origins = [
    '*.greenhouse.io', '*.greenhouse.com',
    '*.ashbyhq.com', '*.lever.co',
    '*.myworkdayjobs.com', '*.myworkdaysite.com',
    '*.workable.com', '*.smartrecruiters.com', '*.icims.com',
    '*.rippling.com',
    '*.oraclecloud.com', '*.successfactors.com', '*.successfactors.eu', '*.sapsf.com', '*.sapsf.eu',
    '*.taleo.net', '*.jobvite.com', '*.bamboohr.com',
    '*.dayforcehcm.com', '*.recruitee.com', '*.teamtailor.com',
    '*.ultipro.com', 'workforcenow.adp.com',
    'recruiting.paylocity.com', '*.paycomonline.net',
    '*.breezy.hr', '*.applytojob.com', '*.pinpointhq.com',
    '*.personio.com', '*.zohorecruit.com', '*.avature.net',
    '*.eightfold.ai', 'app.dover.com', 'jobs.gem.com',
    '*.brassring.com', '*.csod.com', '*.pageuppeople.com',
    '*.applicantpro.com', '*.trinethire.com',
    '*.homerun.co', '*.freshteam.com',
    '*.linkedin.com', '*.indeed.com',
  ].map(host => `https://${host}/*`);

  function detect(host = '', document, url) {
    // URL-based with optional path guard for P3 platforms
    for (const entry of platforms) {
      const [name, pattern, guard] = entry;
      if (!pattern.test(host)) continue;
      if (guard && url && !guard(url)) continue;
      return name;
    }
    // DOM-signature fallback for embedded / custom-domain forms
    if (document?.querySelector?.('[class*="ashby-application-form"]')) return 'Ashby';
    if (document?.querySelector?.('#grnhse_app, #application_form[action*="greenhouse"]')) return 'Greenhouse';
    if (document?.querySelector?.('[data-automation-id="jobApplicationPage"], [data-automation-id="applyFlowPage"]')) return 'Workday';
    if (document?.querySelector?.('[data-automation-id="wd-InputContainer"]')) return 'Workday';
    if (document?.querySelector?.('.icims-container, [class*="icims-"]')) return 'iCIMS';
    if (document?.querySelector?.('[class*="bamboohr"], .BambooHR-ATS')) return 'BambooHR';
    if (document?.querySelector?.('[class*="teamtailor"], [data-tt-form]')) return 'Teamtailor';
    if (document?.querySelector?.('[class*="recruitee-"]')) return 'Recruitee';
    if (document?.querySelector?.('[class*="lever-"], .lever-job-posting')) return 'Lever';
    if (document?.querySelector?.('[data-qa="job-apply"], [data-qa="candidate-apply"]')) return 'SmartRecruiters';
    if (document?.querySelector?.('.jv-job-detail-apply, [data-jobvite]')) return 'Jobvite';
    if (document?.querySelector?.('.sf-apply-container, [id*="sf-"], [class*="sfSubmitFinal"]')) return 'SuccessFactors';
    if (document?.querySelector?.('[class*="csod-"], .csod-container')) return 'Cornerstone';
    if (document?.querySelector?.('[class*="avature-"], .avt-form')) return 'Avature';
    if (document?.querySelector?.('[class*="eightfold"]')) return 'Eightfold AI';
    if (document?.querySelector?.('.pageup-apply, [class*="pageup"]')) return 'PageUp';
    if (document?.querySelector?.('.brassring-container, [class*="brassring"]')) return 'BrassRing';
    if (document?.querySelector?.('.li-easy-apply, [data-easy-apply]')) return 'LinkedIn Easy Apply';
    if (document?.querySelector?.('[data-indeed-apply-apikey], [data-indeed-apply]')) return 'Indeed Apply';
    return 'Standard form';
  }

  function alias(identifier) {
    const name = normalize(identifier)
      .replace(/^job application /, '')
      .replace(/^form field /, '')
      .replace(/^formfield /, '')
      .replace(/^(legal name section|contact information|address section) /, '');
    const table = {
      // Names
      'systemfield name': 'fullName', name: 'fullName', fullname: 'fullName',
      'full name': 'fullName', 'legal name': 'fullName', 'your name': 'fullName',
      'candidate name': 'fullName', 'applicant name': 'fullName',
      first: 'firstName', 'first name': 'firstName', firstname: 'firstName',
      'given name': 'firstName', forename: 'firstName',
      last: 'lastName', lastname: 'lastName', 'last name': 'lastName',
      'family name': 'lastName', surname: 'lastName',
      'preferred name': 'preferredName', 'preferred first name': 'preferredName',
      // Contact
      'systemfield email': 'email', email: 'email', 'email address': 'email',
      'systemfield phone': 'phone', phone: 'phone', 'phone number': 'phone',
      mobile: 'phone', telephone: 'phone', 'cell phone': 'phone', 'mobile number': 'phone',
      // Location
      'systemfield location': 'city', city: 'city', town: 'city',
      location: 'city', 'current location': 'city', 'home location': 'city',
      state: 'state', province: 'state', 'state province': 'state', region: 'state',
      country: 'country', 'country region': 'country',
      'postal code': 'postalCode', 'zip code': 'postalCode', zipcode: 'postalCode', postcode: 'postalCode',
      'address line 1': 'address', 'street address': 'address', address: 'address', 'mailing address': 'address',
      'address line 2': 'address2', 'apartment suite': 'address2', 'apt suite unit': 'address2',
      // Professional
      org: 'currentCompany', organization: 'currentCompany', 'current company': 'currentCompany',
      'current employer': 'currentCompany', 'employer name': 'currentCompany', 'company name': 'currentCompany',
      'job title': 'jobTitle', 'current title': 'jobTitle', 'professional title': 'jobTitle',
      title: 'jobTitle', position: 'jobTitle',
      'years of experience': 'yearsOfExperience', 'years experience': 'yearsOfExperience',
      'expected salary': 'expectedSalary', 'desired salary': 'expectedSalary', 'salary expectation': 'expectedSalary',
      'notice period': 'noticePeriod',
      // URLs
      linkedin: 'linkedin', 'urls linked in': 'linkedin', 'urls linkedin': 'linkedin',
      'linkedin url': 'linkedin', 'linkedin profile': 'linkedin',
      github: 'github', 'urls github': 'github', 'github url': 'github', 'github profile': 'github',
      portfolio: 'portfolio', website: 'portfolio', 'urls portfolio': 'portfolio',
      'personal website': 'portfolio', 'personal url': 'portfolio',
      // Files
      'systemfield resume': 'resume', resume: 'resume', cv: 'resume', 'curriculum vitae': 'resume',
      'cover letter': 'coverLetter',
      // Opaque IDs → null (do not autofill)
      'country phone code': null,
    };
    return Object.hasOwn(table, name) ? table[name] : null;
  }

  const countries = {
    us: 'united states', usa: 'united states', 'united states of america': 'united states',
    ca: 'canada', gb: 'united kingdom', uk: 'united kingdom', 'great britain': 'united kingdom',
    au: 'australia', de: 'germany', fr: 'france', in: 'india', nz: 'new zealand',
    ie: 'ireland', sg: 'singapore', cn: 'china', jp: 'japan', br: 'brazil',
    mx: 'mexico', nl: 'netherlands', se: 'sweden', no: 'norway', dk: 'denmark',
    fi: 'finland', ch: 'switzerland', at: 'austria', be: 'belgium', es: 'spain',
    it: 'italy', pt: 'portugal', pl: 'poland',
  };
  const regions = {
    on: 'ontario', bc: 'british columbia', qc: 'quebec', ab: 'alberta', mb: 'manitoba',
    ns: 'nova scotia', nb: 'new brunswick', nl: 'newfoundland and labrador',
    pe: 'prince edward island', sk: 'saskatchewan', nt: 'northwest territories',
    nu: 'nunavut', yt: 'yukon',
    ca: 'california', ny: 'new york', wa: 'washington', tx: 'texas', ma: 'massachusetts',
    il: 'illinois', fl: 'florida', nj: 'new jersey', va: 'virginia', co: 'colorado',
    pa: 'pennsylvania', ga: 'georgia', nc: 'north carolina', oh: 'ohio', az: 'arizona',
    mi: 'michigan', mn: 'minnesota', or: 'oregon', ut: 'utah', md: 'maryland',
    ct: 'connecticut', wi: 'wisconsin', mo: 'missouri', tn: 'tennessee', in: 'indiana',
    sc: 'south carolina', ky: 'kentucky', al: 'alabama', la: 'louisiana', ok: 'oklahoma',
    ia: 'iowa', ks: 'kansas', nv: 'nevada', ar: 'arkansas', ms: 'mississippi',
    ne: 'nebraska', nm: 'new mexico', wv: 'west virginia', id: 'idaho', hi: 'hawaii',
    nh: 'new hampshire', me: 'maine', ri: 'rhode island', mt: 'montana', de: 'delaware',
    sd: 'south dakota', nd: 'north dakota', ak: 'alaska', vt: 'vermont', wy: 'wyoming',
    dc: 'district of columbia',
  };

  function canonical(value, key) {
    let text = normalize(value);
    if (key === 'country') return countries[text] || text;
    if (key === 'state') return regions[text] || text;
    if (key === 'degree') {
      if (/^(bachelor|bachelors|bachelor s|bsc|bs|ba|beng|b s|b a)( degree| of .*| s degree)?( or equivalent)?$/.test(text)) return 'bachelor';
      if (/^(master|masters|master s|msc|ms|ma|meng|m s|m a)( degree| of .*| s degree)?( or equivalent)?$/.test(text)) return 'master';
      if (/^(phd|ph d|doctorate|doctoral|doctor of philosophy)( degree)?( or equivalent)?$/.test(text)) return 'doctorate';
      if (/^(associate|associates|aa|as|aas)( degree| of .*)?( or equivalent)?$/.test(text)) return 'associate';
    }
    return text;
  }

  function matches(option, value, key, profile = {}) {
    if(globalThis.ApplyKitQuestions?.isNonDisclosure(value))return ApplyKitQuestions.isNonDisclosure(option);
    if (canonical(option, key) === canonical(value, key)) return true;
    // A country answer to a generic question ("Country of residence"): "United States of America" / "USA" are "United States".
    if (key !== 'country' && canonical(option, 'country') === canonical(value, 'country') && (canonical(option, 'country') !== normalize(option) || canonical(value, 'country') !== normalize(value))) return true;
    // Country-tagged options: "(CAN) Ontario", "Ontario (CA)" name the same place as "Ontario".
    const untagged = String(option ?? '').replace(/^\s*\([A-Za-z]{2,4}\)\s*/, '').replace(/\s*\([A-Za-z]{2,4}\)\s*$/, '');
    if (untagged !== String(option ?? '') && untagged && canonical(untagged, key) === canonical(value, key)) return true;
    // A school listed per campus ("University of Washington - Seattle", "… (Main Campus)") is your school when the
    // campus is where you studied (the education entry's city) or the main campus.
    if (/\b(?:university|college|institute|school|polytechnic)\b/i.test(String(value ?? ''))) {
      const m = /^(.+?)\s*(?:\s[-–—]\s|,\s*|\()\s*([^()]+?)\)?\s*$/.exec(String(option ?? ''));
      if (m && normalize(m[1]) === normalize(value)) {
        const campus = normalize(m[2]), entry = (profile.education || []).find(e => normalize(e.school) === normalize(value));
        const city = normalize(String(entry?.location || entry?.city || '').split(',')[0]);
        if (/\bmain campus\b/.test(campus) || city && campus.includes(city)) return true;
      }
    }
    // Skill lists name a skill with its kind: "Python (Programming Language)", "Kubernetes - Container Orchestration".
    if (key === 'skill') { const o = normalize(String(option ?? '').replace(/\s*[(\[].*$|\s+[-–—].*$/, '')), v = normalize(value); return Boolean(o && v && o === v); }
    if (key?.endsWith(':month')) {
      const names = ['january','february','march','april','may','june','july','august','september','october','november','december'];
      const month = names[Number(value) - 1];
      return Boolean(month && [month, month.slice(0, 3), String(Number(value))].includes(normalize(option).replace(/^0(?=\d)/, '')));
    }
    if (key === 'city' && String(option).includes(',')) {
      const parts = String(option).split(',').map(s => s.trim());
      if (normalize(parts[0]) !== normalize(value)) return false;
      return Boolean(
        (profile.state && parts.slice(1).some(p => canonical(p, 'state') === canonical(profile.state, 'state'))) ||
        (profile.country && parts.slice(1).some(p => canonical(p, 'country') === canonical(profile.country, 'country')))
      );
    }
    // Dialing codes: "🇨🇦 +1 Canada" / "Canada +1" / "+1 (Canada)" match "Canada (+1)" by exact country and code.
    if (key === 'phoneCountryCode') {
      const want = /^(.*?)\s*\(\+?(\d{1,4})\)$/.exec(String(value || '').trim());
      if (want) {
        const raw = String(option || ''), name = normalize(raw.replace(/\+?\d+/g, ' ').replace(/[^\p{L}\s'-]/gu, ' '));
        return name === normalize(want[1]) && new RegExp(`(?:^|\\D)${want[2]}(?:\\D|$)`).test(raw);
      }
    }
    // Schools: pickers list "The University of Texas at Austin" for "University of Texas at Austin", and may write
    // "University of Texas - Austin" or "University of Texas, Austin".
    if (key === 'school') {
      const bare = x => normalize(String(x ?? '').replace(/\s+[-–—,]\s+|,\s*/g, ' at ')).replace(/^the /, '').replace(/\bat at\b/g, 'at').replace(/\s+/g, ' ').trim();
      if (bare(option) && bare(option) === bare(value)) return true;
    }
    // Screening answers compare by meaning (degree level, Yes ↔ "Agree", ranges), as the question engine does.
    if (key === 'answer' && globalThis.ApplyKitQuestions?.optionMatch(option, value)) return true;
    return false;
  }

  function explicitAnswer(profile, question) {
    const q = normalize(question).replace(/\b(required|optional)\b/g, '').trim();
    if (!q || /\b(consent|agree|certify|terms|privacy|signature)\b/.test(q)) return null;
    return (profile.customAnswers || []).find(a =>
      normalize(a.question).replace(/\b(required|optional)\b/g, '').trim() === q
    )?.answer ?? null;
  }

  const api = { normalize, detect, origins, alias, canonical, matches, explicitAnswer };
  globalThis.ApplyKitAdapters = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
