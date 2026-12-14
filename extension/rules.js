(() => {
  const normalize = value => String(value || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  const patterns = [
    // Names
    ['fullName',  /^first and last name( required)?$/],
    ['fullName',  /^(your |candidate |applicant )?(full|legal)( legal| full)? name\b/],
    ['fullName',  /^(name|full name|full legal name|legal name|your name|candidate name|applicant name)( required)?$/],
    ['firstName', /\b(first|given|forename)\s*(name)?\b/],
    ['lastName',  /\b(last|family|sur)\s*name\b/],
    ['preferredName', /\b(preferred|preferred first|nickname)\s*name\b/],
    // Contact
    ['email',     /\be ?mail\b/],
    ['phoneType', /\b(?:phone|telephone) (?:device |number )?type\b|\btype of (?:phone|telephone)\b|\bphone device\b/],
    ['phone',     /\b(phone|telephone|mobile|tel|cell)\b/],
    // Professional URLs
    ['linkedin',  /\blinked ?in\b/],
    ['github',    /\bgit ?hub\b/],
    ['portfolio', /\b(portfolio|personal website|website|personal url)\b/],
    // Address
    ['postalCode',/\b(zip|postal|post code|postcode)\b/],
    ['address2',  /\b(address (line )?2|apartment|suite|unit number)\b/],
    ['address',   /(^address$|\b(street|address (line )?1|mailing address|home address)\b)/],
    ['city',      /\b(city|town)\b/],
    // "Country/Region" (HP, Workday) is the country; "State/Region" and "Region" alone stay the state.
    ['country',   /\bcountry[ \/-]*(?:or )?region\b/],
    ['state',     /\b(state|province|region)\b/],
    ['country',   /\bcountry\b/],
    ['location',  /^(?:current |home |candidate )?location(?: required)?$/],
    // Professional
    ['currentCompany', /\b(current (company|employer)|company name|employer name)\b/],
    ['jobTitle',  /\b(current (job )?title|job title|professional title)\b/],
    ['yearsOfExperience', /\byears (of )?experience\b/],
    ['expectedSalary', /\b(expected|desired|salary expectation|compensation expectation)\b.*\b(salary|compensation|pay)\b|\b(salary|compensation|pay)\b.*\b(expected|desired|expectation)\b/],
    ['noticePeriod', /\bnotice period\b/],
    ['summary', /^(professional |career )?summary( optional| required)?$/],
  ];

  // These labels are "sensitive" — meaningful questions whose label text is risky to autofill with
  // profile fields; they require an explicit customAnswer or will be left for the user.
  const sensitive = /\b(why|describe|explain|tell|how|years|experience|willing|relocate|relocation|preferred|desired|extension|phone country code|password|search|reference|referral|referred|emergency|salary|compensation|citizenship|nationality|sponsor(?:ship|ed|ing)?|authorized|authorization|visa|gender|race|ethnicity|veteran|disability|birth|ssn|social security|signature|school|university|previous|former)\b/;

  function classify(text, autocomplete = '') {
    const label = normalize(text);
    // "Preferred (first) name" is a name field, not one of the sensitive "preferred …" questions.
    if (/^(?:preferred (?:first )?name|preferred \/ nickname|nickname)(?: required| optional)?$/.test(label)) return 'preferredName';
    if (/^what (?:name|first name) (?:do|would) you (?:prefer|like) to (?:go by|be called|use)$|^(?:name|what) (?:do )?you (?:prefer|like) to be called$/.test(label)) return 'preferredName';
    if (sensitive.test(label)) return null;
    // Dialing-code pickers ("Country Phone Code", "Phone country code") are not the phone number.
    if (/\b(country|area|dial(?:ing)?|calling) ?(?:phone )?code\b|\bphone (?:country )?code\b|\bphone extension\b/.test(label)) return null;

    // HTML autocomplete token takes precedence
    const ac = {
      'given-name': 'firstName', 'family-name': 'lastName',
      name: 'fullName', email: 'email', tel: 'phone',
      'street-address': 'address', 'address-line1': 'address',
      'address-line2': 'address2', 'address-level2': 'city',
      'address-level1': 'state', 'postal-code': 'postalCode',
      'country-name': 'country', country: 'country',
      organization: 'currentCompany', 'organization-title': 'jobTitle',
      nickname: 'preferredName',
    };
    const token = autocomplete.trim().split(/\s+/).pop();
    if (ac[token]) return ac[token];

    const key = patterns.find(([, pattern]) => pattern.test(label))?.[0] || null;
    // "Did you include your LinkedIn profile?" is a yes/no question about the link, not the link field itself.
    if (['linkedin', 'github', 'portfolio'].includes(key) && /^(?:did|do|does|have|has|are|is|will|would|can|could|should)\b/.test(label)) return null;
    // Profile fields have short labels. A long sentence or a yes/no question that merely mentions "current employer",
    // "years of experience" or "email" ("Are you working on any projects … other than work for your current employer?",
    // "I understand that next steps will be sent via email") is a question for the question engine or the user.
    if (key && (label.split(' ').length > 12 || /^(?:are|is|do|does|did|have|has|will|would|can|could|should|i)\b/.test(label) && label.split(' ').length > 4)) return null;
    return key;
  }

  function fileKind(label, count) {
    const text = normalize(label);
    if (/cover|letter|transcript|certificate|photo|portfolio/.test(text)) return null;
    return /resume|cv|curriculum vitae/.test(text) || (count === 1 && !text) ? 'resume' : null;
  }

  const api = { normalize, classify, fileKind, isSensitive: value => sensitive.test(normalize(value)) };
  globalThis.ApplyKitRules = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
