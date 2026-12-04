// All facts: every preference ApplyKit uses to answer screening questions, by topic. Yes/No facts are three-way
// (Yes · No · Ask me): "Ask me" leaves the question for you in the dock. Each change saves on its own, with Undo.
import { useMemo, useState } from 'react';
import { ChoiceField, Grid, Icon, SearchField, Select, TextField, Tile, span } from '../components/index.js';
import { COUNTRIES } from '../lib/flags.js';
import { cx } from '../lib/cx.js';
import { pathGet, prefsOf, profileOf } from './data.js';

const YEARS = { professional: 'Professional experience', fullTime: 'Full-time experience', internship: 'Internships', backend: 'Backend', frontend: 'Frontend', fullStack: 'Full stack', ai: 'AI / ML' };
function topics(country) {
  const c = 'countries.' + country + '.';
  return [
    ['eligibility', 'Eligibility', 'shield', 'violet', `Work authorization in ${country}, age, licence`, [
      [c + 'workAuthorized', `I'm authorized to work in ${country}`, 'boolean'], [c + 'requiresSponsorship', 'I need visa sponsorship now', 'boolean'],
      [c + 'futureSponsorship', 'I will need sponsorship in the future', 'boolean'], [c + 'workPermitRequired', 'I need a work permit', 'boolean'],
      [c + 'travelVisaRequired', 'I need a travel visa', 'boolean'], [c + 'immigrationStatus', 'Immigration status', 'text', 'e.g. Permanent resident'],
      [c + 'citizenship', 'Citizenship', 'text', 'Never guessed from where you live'], ['eligibility.legalAge', "I'm 18 or older", 'boolean'],
      ['eligibility.driversLicense', "I have a valid driver's licence", 'boolean'], ['eligibility.criminalConviction', 'I have a criminal conviction', 'boolean']]],
    ['availability', 'Availability', 'calendar', 'green', 'Start date, notice, hours, job types', [
      ['availability.immediate', 'I can start immediately', 'boolean'], ['availability.noticePeriod', 'Notice period', 'text', 'e.g. 2 weeks'],
      ['availability.earliestStartDate', 'Earliest start date', 'text', 'YYYY-MM-DD'], ['availability.workHours', 'Days and hours I can work', 'text'],
      ['availability.commitment', 'How long I can commit', 'text', 'e.g. Long term'], ['availability.fullTime', 'Open to full-time', 'boolean'],
      ['availability.partTime', 'Open to part-time', 'boolean'], ['availability.contract', 'Open to contracts', 'boolean']]],
    ['pay', 'Pay', 'coin', 'amber', 'Salary expectations', [
      ['compensation.annualBaseSalary', 'Expected base salary', 'number', 'Per year'], ['compensation.minimumSalary', 'Lowest salary I would accept', 'number'],
      ['compensation.expectedRange', 'Expected range', 'text', 'e.g. 120,000–140,000'], ['compensation.totalCompensation', 'Expected total compensation', 'text'],
      ['compensation.hourlyRate', 'Hourly contract rate', 'number'], ['compensation.negotiable', 'My salary is negotiable', 'boolean']]],
    ['where', 'Where & how I work', 'home', 'blue', 'Location, office, travel, schedule', [
      ['location.city', 'City'], ['location.state', 'Province / state'], ['location.provinceAbbreviation', 'Province abbreviation', 'text', 'e.g. ON'], ['location.country', 'Country'],
      ['location.address', 'Street address'], ['location.postalCode', 'Postal code'], ['location.timeZone', 'Time zone', 'text', 'e.g. America/Toronto'],
      ['employment.willingToRelocate', "I'm open to relocating", 'boolean'], ['employment.preferredOffice', 'Preferred office'],
      ['employment.remote', 'Open to remote work', 'boolean'], ['employment.hybrid', 'Open to hybrid work', 'boolean'], ['employment.onsite', 'Open to working on site', 'boolean'],
      ['employment.commuting', 'Willing to commute', 'boolean'], ['employment.businessTravel', 'Willing to travel for work', 'boolean'], ['employment.travelPercentage', 'Most travel I would do (% of time)', 'number'],
      ['employment.overtime', 'Willing to work overtime', 'boolean'], ['employment.onCall', 'Willing to be on call', 'boolean'], ['employment.weekends', 'Willing to work weekends', 'boolean'], ['employment.shiftWork', 'Willing to do shift work', 'boolean']]],
    ['about', 'About me', 'user', 'teal', 'Current job, how I find roles, experience', [
      ['employment.currentlyEmployed', "I'm currently employed", 'boolean'], ['employment.applicationSource', 'Where I usually find jobs', 'text', 'Answers "How did you hear about us?"'],
      ['employment.referredByEmployee', 'I was referred by an employee', 'boolean'], ['employment.contactMethod', 'Best way to reach me', 'text', 'e.g. Email'],
      ['employment.talentPool', 'Consider me for other roles', 'boolean'], ['employment.aiCodingTools', 'AI coding tools I have used'],
      ...Object.entries(YEARS).map(([k, label]) => ['employment.' + k + 'Years', label + ' (years)', 'number'])]],
    ['skills', 'Technology experience', 'code', 'blue', 'Actual years with each technology', (globalThis.ApplyKitPolicy?.TECHNOLOGIES || []).map(name => ['technicalExperience.' + name + '.years', name + ' (years)', 'number'])],
    ['agreements', 'Agreements & checks', 'doc', 'gray', 'Background checks, non-compete, clearance', [
      ['availability.backgroundCheck', "I'll complete a background check", 'boolean'], ['availability.referenceCheck', "I'll complete reference checks", 'boolean'],
      ['availability.drugScreening', "I'll complete a drug screening", 'boolean'], ['employment.nonCompete', 'Non-compete agreement', 'text', 'e.g. None'],
      ['employment.confidentialInfo', "I've been trusted with confidential information", 'boolean'], ['employment.securityClearance', 'Security clearance', 'text', 'e.g. None']]],
    ['conflicts', 'Conflicts & history', 'chat', 'pink', 'Previous employment, relatives, referrals', [
      ['profile.previouslyEmployed', "I've worked for the company before", 'pbool'], ['profile.previouslyApplied', "I've applied to the company before", 'pbool'],
      ['profile.knowsEmployee', 'I know someone who works there', 'pbool'], ['profile.relativesAtEmployer', 'A relative or partner works there', 'pbool'],
      ['profile.governmentOfficial', "I'm, or am related to, a senior government official", 'pbool'], ['profile.seniorCommercialReferral', 'I was referred by a senior executive of another company', 'pbool'],
      ['profile.conflictOfInterest', 'I have another conflict of interest', 'pbool']]],
  ];
}
const YNA = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'ask', label: 'Ask me' }];
const toYna = v => v === true ? 'yes' : v === false ? 'no' : 'ask';

export function Facts({ S, act }) {
  const P = prefsOf(S), me = profileOf(S) || {};
  const [country, setCountry] = useState(() => me.country && COUNTRIES.includes(me.country) ? me.country : Object.keys(P.countries || {})[0] || 'Canada');
  const [q, setQ] = useState(''), [open, setOpen] = useState('');
  const list = useMemo(() => topics(country), [country]);
  const field = ([path, label, type = 'text', hint = ''], tone) => {
    const isProfile = type === 'pbool', key = isProfile ? path.slice(8) : path, raw = isProfile ? me[key] : pathGet(P, path);
    if (type === 'boolean' || type === 'pbool') {
      const v = isProfile ? (/^yes$/i.test(raw || '') ? true : /^no$/i.test(raw || '') ? false : undefined) : raw;
      return <ChoiceField key={path} label={label} icon="help" value={toYna(v)} options={YNA} style={span(6)}
        onChange={x => { const b = x === 'yes' ? true : x === 'no' ? false : undefined, word = x === 'yes' ? 'Yes' : x === 'no' ? 'No' : 'Ask me';
          return isProfile ? act.saveProfiles({ [key]: b === true ? 'Yes' : b === false ? 'No' : '' }, `${label}: ${word}`) : act.saveShared({ [path]: b }, `${label}: ${word}`); }} />;
    }
    return <TextField key={path} label={label} icon={type === 'number' ? 'list' : 'pen'} value={raw ?? ''} hint={hint || 'Leave empty: Ask me'} style={span(3)} type={type === 'number' ? 'number' : 'text'}
      onCommit={t => act.saveShared({ [path]: t === '' ? undefined : type === 'number' ? Number(t) : t }, t ? `${label}: ${t}` : `${label}: Ask me`)} />;
  };
  const query = q.trim().toLowerCase();
  const shown = list.map(([id, title, icon, tone, sub, rows]) => {
    const hits = query ? rows.filter(([path, label]) => `${title} ${label} ${path}`.toLowerCase().includes(query)) : rows;
    if (!hits.length) return null;
    const set = rows.filter(r => { const v = r[2] === 'pbool' ? me[r[0].slice(8)] : pathGet(P, r[0]); return v !== undefined && v !== '' && v !== null; }).length;
    const expanded = Boolean(query) || open === id;
    return <div key={id} className="border-b border-[#F1F2F4] last:border-b-0">
      <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? '' : id)} className="flex w-full items-center gap-3.5 px-4 py-3 text-left hover:bg-[#FAFBFC]">
        <Tile icon={icon} tone={tone} size={34} /><span className="flex min-w-0 flex-1 flex-col"><b className="text-[14.5px] font-medium">{title}</b><span className="text-[13px] text-ink-3">{sub} · {set} of {rows.length} set</span></span>
        <Icon name="chevron" size={14} className={cx('text-ink-4 transition-transform', expanded && 'rotate-180')} /></button>
      {expanded ? <div className="px-4 pb-4"><Grid cols={6}>
        {id === 'eligibility' ? <Select label="Country" icon="globe" value={country} style={span(6)} onChange={setCountry} options={COUNTRIES.map(n => ({ value: n, label: n, country: n }))} /> : null}
        {hits.map(r => field(r, tone))}</Grid></div> : null}</div>;
  }).filter(Boolean);
  return <div className="grid gap-3"><SearchField value={q} onChange={setQ} placeholder="Search every fact, e.g. sponsor, salary, notice" />
    <div className="overflow-visible rounded-2xl bg-white shadow-[0_0_0_1px_#EEF0F3]">{shown.length ? shown : <p className="m-0 p-6 text-center text-sm text-ink-3">Nothing matches.</p>}</div></div>;
}
