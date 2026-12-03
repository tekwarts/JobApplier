// You → Answers → All facts: every preference ApplyKit uses to answer screening questions, edited in place.
// Replaces the old Settings/Answers page. Yes/No facts are three-way (Yes · No · Ask me): "Ask me" leaves the
// question for you. Each change saves on its own, with Undo, through You's saveShared (global, clears overrides).
(() => {
  const COUNTRIES = ['Canada', 'United States', 'United Kingdom', 'Australia', 'Germany', 'India', 'Ireland', 'Netherlands', 'Singapore', 'France'];
  const YEARS = { professional: 'Professional experience', fullTime: 'Full-time experience', internship: 'Internships', backend: 'Backend', frontend: 'Frontend', fullStack: 'Full stack', ai: 'AI / ML' };
  function topics(country) {
    const c = 'countries.' + country + '.';
    return [
      ['eligibility', 'Eligibility', 'work', `Work authorization in ${country}, age, licence`, [
        [c + 'workAuthorized', `I'm authorized to work in ${country}`, 'boolean'], [c + 'requiresSponsorship', 'I need visa sponsorship now', 'boolean'],
        [c + 'futureSponsorship', 'I will need sponsorship in the future', 'boolean'], [c + 'workPermitRequired', 'I need a work permit', 'boolean'],
        [c + 'travelVisaRequired', 'I need a travel visa', 'boolean'], [c + 'immigrationStatus', 'Immigration status', 'text', 'e.g. Permanent resident'],
        [c + 'citizenship', 'Citizenship', 'text', 'Never guessed from where you live'], ['eligibility.legalAge', "I'm 18 or older", 'boolean'],
        ['eligibility.driversLicense', "I have a valid driver's licence", 'boolean'], ['eligibility.criminalConviction', 'I have a criminal conviction', 'boolean']]],
      ['availability', 'Availability', 'follow', 'Start date, notice, hours, job types', [
        ['availability.immediate', 'I can start immediately', 'boolean'], ['availability.noticePeriod', 'Notice period', 'text', 'e.g. 2 weeks'],
        ['availability.earliestStartDate', 'Earliest start date', 'date'], ['availability.workHours', 'Days and hours I can work', 'text'],
        ['availability.commitment', 'How long I can commit', 'text', 'e.g. Long term'], ['availability.fullTime', 'Open to full-time', 'boolean'],
        ['availability.partTime', 'Open to part-time', 'boolean'], ['availability.contract', 'Open to contracts', 'boolean']]],
      ['pay', 'Pay', 'looking', 'Salary expectations', [
        ['compensation.annualBaseSalary', 'Expected base salary', 'number', 'Per year'], ['compensation.minimumSalary', 'Lowest salary I would accept', 'number'],
        ['compensation.expectedRange', 'Expected range', 'text', 'e.g. 120,000–140,000'], ['compensation.totalCompensation', 'Expected total compensation', 'text'],
        ['compensation.hourlyRate', 'Hourly contract rate', 'number'], ['compensation.currency', 'Currency', 'text', 'e.g. CAD'], ['compensation.negotiable', 'My salary is negotiable', 'boolean']]],
      ['where', 'Where & how I work', 'home', 'Location, office, travel, schedule', [
        ['location.city', 'City'], ['location.state', 'Province / state'], ['location.provinceAbbreviation', 'Province abbreviation', 'text', 'e.g. ON'], ['location.country', 'Country'],
        ['location.address', 'Street address'], ['location.postalCode', 'Postal code'], ['location.timeZone', 'Time zone', 'text', 'e.g. America/Toronto'],
        ['employment.willingToRelocate', "I'm open to relocating", 'boolean'], ['employment.preferredOffice', 'Preferred office'],
        ['employment.remote', 'Open to remote work', 'boolean'], ['employment.hybrid', 'Open to hybrid work', 'boolean'], ['employment.onsite', 'Open to working on site', 'boolean'],
        ['employment.commuting', 'Willing to commute', 'boolean'], ['employment.businessTravel', 'Willing to travel for work', 'boolean'], ['employment.travelPercentage', 'Most travel I would do', 'number', '% of time'],
        ['employment.overtime', 'Willing to work overtime', 'boolean'], ['employment.onCall', 'Willing to be on call', 'boolean'], ['employment.weekends', 'Willing to work weekends', 'boolean'], ['employment.shiftWork', 'Willing to do shift work', 'boolean']]],
      ['about', 'About me', 'overview', 'Current job, how I find roles, experience', [
        ['employment.currentlyEmployed', "I'm currently employed", 'boolean'], ['employment.applicationSource', 'Where I usually find jobs', 'text', 'Answers "How did you hear about us?"'],
        ['employment.referredByEmployee', 'I was referred by an employee', 'boolean'], ['employment.contactMethod', 'Best way to reach me', 'text', 'e.g. Email'],
        ['employment.talentPool', 'Consider me for other roles', 'boolean'], ['employment.aiCodingTools', 'AI coding tools I have used'],
        ...Object.entries(YEARS).map(([k, label]) => ['employment.' + k + 'Years', label + ' (years)', 'number'])]],
      ['skills', 'Technology experience', 'story', 'Actual years with each technology', (globalThis.ApplyKitPolicy?.TECHNOLOGIES || []).map(name => ['technicalExperience.' + name + '.years', name + ' (years)', 'number'])],
      ['agreements', 'Agreements & checks', 'resumes', 'Background checks, non-compete, clearance', [
        ['availability.backgroundCheck', "I'll complete a background check", 'boolean'], ['availability.referenceCheck', "I'll complete reference checks", 'boolean'],
        ['availability.drugScreening', "I'll complete a drug screening", 'boolean'], ['employment.nonCompete', 'Non-compete agreement', 'text', 'e.g. None'],
        ['employment.confidentialInfo', "I've been trusted with confidential information", 'boolean'], ['employment.securityClearance', 'Security clearance', 'text', 'e.g. None']]],
      ['conflicts', 'Conflicts & history', 'answers', 'Previous employment, relatives, referrals', [
        ['profile.previouslyEmployed', "I've worked for the company before", 'pbool'], ['profile.previouslyApplied', "I've applied to the company before", 'pbool'],
        ['profile.knowsEmployee', 'I know someone who works there', 'pbool'], ['profile.relativesAtEmployer', 'A relative or partner works there', 'pbool'],
        ['profile.governmentOfficial', "I'm, or am related to, a senior government official", 'pbool'], ['profile.seniorCommercialReferral', 'I was referred by a senior executive of another company', 'pbool'],
        ['profile.conflictOfInterest', 'I have another conflict of interest', 'pbool']]],
      ['companies', 'Company notes', 'applications', 'Facts about specific employers', [['companies', 'Notes by employer', 'json']]],
    ];
  }
  const pathFor = path => path.startsWith('technicalExperience.') ? ['technicalExperience', path.slice(20, -6), 'years'] : path.split('.');
  const read = (o, path) => pathFor(path).reduce((v, k) => v?.[k], o);
  let country = '', query = '', openTopic = '';
  function render(box, ctx) {
    const { h, prefs, profile, saveShared, saveProfiles, tile } = ctx;
    const P = prefs(), me = profile() || {};
    if (!country) country = me.country && COUNTRIES.includes(me.country) ? me.country : Object.keys(P.countries || {})[0] || 'Canada';
    const q = query.trim().toLowerCase();
    const yesNo = (value, set, label) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, ...[[true, 'Yes'], [false, 'No'], [undefined, 'Ask me']].map(([v, l]) =>
      h('button', { type: 'button', 'aria-pressed': String(value === v || (v === undefined && value !== true && value !== false)), text: l, onclick: () => set(v) })));
    const row = ([path, label, type = 'text', hint = '']) => {
      const isProfile = type === 'pbool', key = isProfile ? path.slice(8) : path;
      const raw = isProfile ? me[key] : read(P, path);
      const value = isProfile ? (/^yes$/i.test(raw || '') ? true : /^no$/i.test(raw || '') ? false : undefined) : raw;
      let control;
      if (type === 'boolean' || type === 'pbool') control = yesNo(value, v => isProfile ? saveProfiles({ [key]: v === true ? 'Yes' : v === false ? 'No' : '' }, `${label}: ${v === true ? 'Yes' : v === false ? 'No' : 'Ask me'}`)
        : saveShared({ [path]: v }, `${label}: ${v === true ? 'Yes' : v === false ? 'No' : 'Ask me'}`), label);
      else if (type === 'json') {
        control = h('textarea', { rows: '5', spellcheck: 'false', 'aria-label': label, value: value && Object.keys(value).length ? JSON.stringify(value, null, 2) : '', placeholder: '{ "Northwind Labs": { "previouslyApplied": "No" } }' });
        control.addEventListener('change', () => { try { const v = control.value.trim() ? JSON.parse(control.value) : {}; if (typeof v !== 'object' || Array.isArray(v)) throw 0; saveShared({ companies: v }, 'Company notes saved'); control.removeAttribute('aria-invalid'); } catch { control.setAttribute('aria-invalid', 'true'); ctx.toast('Company notes must be valid JSON, e.g. { "Company": { … } }'); } });
      } else {
        control = h('input', { type: type === 'number' ? 'number' : type === 'date' ? 'date' : 'text', value: value ?? '', placeholder: hint || 'Ask me', 'aria-label': label, min: type === 'number' ? '0' : null });
        control.addEventListener('change', () => { const t = control.value.trim(); saveShared({ [path]: t === '' ? undefined : type === 'number' ? Number(t) : t }, t ? `${label}: ${t}` : `${label}: Ask me`); });
      }
      return h('div', { class: 'fact bank' }, h('span', { class: 'fk', text: label }), control, type === 'json' ? null : h('span'));
    };
    const list = topics(country).map(([id, title, icon, sub, rows]) => {
      const shown = q ? rows.filter(([path, label]) => `${title} ${label} ${path}`.toLowerCase().includes(q)) : rows;
      if (!shown.length) return null;
      const set = rows.filter(r => { const v = r[2] === 'pbool' ? me[r[0].slice(8)] : read(P, r[0]); return v !== undefined && v !== '' && v !== null && !(typeof v === 'object' && !Object.keys(v).length); }).length;
      const expanded = Boolean(q) || openTopic === id;
      return h('div', { class: 'topic' }, h('button', { type: 'button', class: 'li', 'aria-expanded': String(expanded), onclick: () => { openTopic = expanded ? '' : id; render(box, ctx); } },
        tile(icon), h('span', { class: 't' }, h('b', { text: title }), h('span', { text: `${sub} · ${set} of ${rows.length} set` })), h('span', { class: 'chev', text: expanded ? '⌄' : '›' })),
        expanded && id === 'eligibility' ? h('div', { class: 'fact bank' }, h('span', { class: 'fk', text: 'Country' }), h('select', { 'aria-label': 'Country for work authorization', onchange: e => { country = e.target.value; render(box, ctx); } },
          ...COUNTRIES.map(n => { const o = h('option', { value: n, text: n }); o.selected = n === country; return o; })), h('span')) : null,
        ...(expanded ? shown.map(row) : []));
    }).filter(Boolean);
    // The search box stays put while typing; only the list below it is redrawn.
    let head = box.querySelector(':scope > .row2'), listBox = box.querySelector(':scope > .banklist');
    if (!head) {
      head = h('div', { class: 'row2' }, h('input', { type: 'search', id: 'bank-q', placeholder: 'Search, e.g. sponsor, salary, notice', value: query, 'aria-label': 'Search all facts', oninput: e => { query = e.target.value; render(box, ctx); } }));
      listBox = h('div', { class: 'banklist', 'data-live-edit': '' }); box.replaceChildren(head, listBox);
    }
    // One inset list, like Settings: a row per topic that opens in place.
    ctx.keepFocus(() => listBox.replaceChildren(h('div', { class: 'grp' }, ...(list.length ? list : [h('div', { class: 'empty', text: 'Nothing matches.' })]))));
  }
  globalThis.ApplyKitAnswerBank = { render };
})();
