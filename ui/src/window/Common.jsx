// Common questions & answers: what JobFiller answers the same way on every application. Each starts from a sensible
// default (ApplyKitPolicy.defaults) and can be changed; a changed answer says so and resets in one click. "Ask me" leaves
// the question for you in the dock. Your own questions sit under "Your questions".
import { useMemo, useState } from 'react';
import { Button, Chip, Flag, Icon, IconButton, SearchField, Segmented, Select, TextField, Tile, toneVars } from '../components/index.js';
import { COUNTRIES, CURRENCIES } from '../lib/flags.js';
import { cx } from '../lib/cx.js';
import { POL, pathGet, prefsOf, profileOf } from './data.js';
import { PageTitle } from './bits.jsx';

const YEARS = { professional: 'Professional experience', fullTime: 'Full-time experience', internship: 'Internships', backend: 'Backend', frontend: 'Frontend', fullStack: 'Full stack', ai: 'AI / ML' };
const DEMO = { VETERAN_STATUS: 'Veteran status', PROTECTED_VETERAN_STATUS: 'Protected veteran', MILITARY_SERVICE: 'Military service', DISABILITY_STATUS: 'Disability', RACE_ETHNICITY: 'Race / ethnicity', HISPANIC_LATINO: 'Hispanic or Latino', VISIBLE_MINORITY: 'Visible minority', INDIGENOUS_IDENTIFICATION: 'Indigenous identity', PRONOUNS: 'Pronouns', AGE_RANGE: 'Age range' };
const LOCKED = ['Sex', 'Gender', 'Gender identity', 'Sexual orientation', 'LGBTQ+'];
// [path, question, type, hint]. type: boolean (Yes · No · Ask me), text, number, pbool (a Yes/No kept on every profile), demo.
function topics(country) {
  const c = 'countries.' + country + '.';
  return [
    ['rights', 'Right to work', 'shield', 'violet', [
      [c + 'workAuthorized', `Are you legally authorized to work in ${country}?`, 'boolean'], [c + 'requiresSponsorship', 'Do you need visa sponsorship now?', 'boolean'],
      [c + 'futureSponsorship', 'Will you need sponsorship in the future?', 'boolean'], [c + 'workPermitRequired', 'Do you need a work permit?', 'boolean'],
      [c + 'travelVisaRequired', 'Do you need a travel visa?', 'boolean'], [c + 'immigrationStatus', 'Immigration status', 'text', 'e.g. Permanent resident'],
      [c + 'citizenship', 'Citizenship', 'text', 'Never guessed from where you live'], ['eligibility.legalAge', 'Are you at least 18 years old?', 'boolean'],
      ['eligibility.driversLicense', "Do you have a valid driver's licence?", 'boolean'], ['eligibility.criminalConviction', 'Have you been convicted of a crime?', 'boolean']]],
    ['pay', 'Pay', 'coin', 'amber', [
      ['compensation.expectedRange', 'What are your salary expectations?', 'text', 'e.g. 120,000–140,000'], ['compensation.annualBaseSalary', 'Expected base salary (per year)', 'number'],
      ['compensation.minimumSalary', 'Lowest salary you would accept', 'number'], ['compensation.currency', 'Currency', 'currency'],
      ['compensation.totalCompensation', 'Expected total compensation', 'text'], ['compensation.hourlyRate', 'Hourly contract rate', 'number'], ['compensation.negotiable', 'Is your salary negotiable?', 'boolean']]],
    ['avail', 'Availability', 'calendar', 'green', [
      ['availability.immediate', 'Can you start immediately?', 'boolean'], ['availability.noticePeriod', 'Notice period / when can you start?', 'text', 'e.g. 2 weeks'],
      ['availability.earliestStartDate', 'Earliest start date', 'text', 'YYYY-MM-DD'], ['availability.workHours', 'Days and hours you can work', 'text'],
      ['availability.commitment', 'How long can you commit?', 'text', 'e.g. Long term'], ['availability.fullTime', 'Are you open to full-time work?', 'boolean'],
      ['availability.partTime', 'Are you open to part-time work?', 'boolean'], ['availability.contract', 'Are you open to contracts?', 'boolean']]],
    ['style', 'Work style', 'home', 'blue', [
      ['employment.remote', 'Are you open to remote work?', 'boolean'], ['employment.hybrid', 'Are you open to hybrid work?', 'boolean'], ['employment.onsite', 'Can you work in the office?', 'boolean'],
      ['employment.willingToRelocate', 'Are you open to relocating?', 'boolean'], ['employment.preferredOffice', 'Preferred office', 'text'], ['employment.commuting', 'Are you willing to commute?', 'boolean'],
      ['employment.businessTravel', 'Are you willing to travel for work?', 'boolean'], ['employment.travelPercentage', 'Most travel you would do (% of time)', 'number'],
      ['employment.overtime', 'Willing to work overtime?', 'boolean'], ['employment.onCall', 'Willing to be on call?', 'boolean'], ['employment.weekends', 'Willing to work weekends?', 'boolean'], ['employment.shiftWork', 'Willing to do shift work?', 'boolean'],
      ['location.timeZone', 'Time zone', 'text', 'e.g. America/Toronto']]],
    ['about', 'About you', 'user', 'teal', [
      ['employment.currentlyEmployed', 'Are you currently employed?', 'boolean'], ['employment.applicationSource', 'How did you hear about us?', 'text', 'e.g. LinkedIn'],
      ['employment.referredByEmployee', 'Were you referred by an employee?', 'boolean'], ['employment.contactMethod', 'Best way to reach you', 'text', 'e.g. Email'],
      ['employment.talentPool', 'Consider you for other roles?', 'boolean'], ['employment.aiCodingTools', 'AI coding tools you have used', 'text'],
      ...Object.entries(YEARS).map(([k, label]) => ['employment.' + k + 'Years', `Years of ${label.toLowerCase()}`, 'number'])]],
    ['tech', 'Technology years', 'code', 'blue', (POL()?.TECHNOLOGIES || []).map(name => ['technicalExperience.' + name + '.years', `Years with ${name}`, 'number'])],
    ['checks', 'Checks & conflicts', 'doc', 'gray', [
      ['availability.backgroundCheck', 'Will you consent to a background check?', 'boolean'], ['availability.referenceCheck', 'Will you complete reference checks?', 'boolean'],
      ['availability.drugScreening', 'Will you complete a drug screening?', 'boolean'], ['employment.nonCompete', 'Do you have a non-compete agreement?', 'text', 'e.g. None'],
      ['employment.confidentialInfo', 'Have you been trusted with confidential information?', 'boolean'], ['employment.securityClearance', 'Security clearance', 'text', 'e.g. None'],
      ['profile.previouslyEmployed', 'Have you worked for this company before?', 'pbool'], ['profile.previouslyApplied', 'Have you applied here before?', 'pbool'],
      ['profile.knowsEmployee', 'Do you know someone who works here?', 'pbool'], ['profile.relativesAtEmployer', 'Does a relative or partner work here?', 'pbool'],
      ['profile.governmentOfficial', 'Are you, or are you related to, a senior government official?', 'pbool'], ['profile.conflictOfInterest', 'Do you have another conflict of interest?', 'pbool']]],
    ['private', 'Diversity · private', 'lock', 'gray', Object.entries(DEMO).map(([k, label]) => ['demographics.' + k, label, 'demo'])],
  ];
}
const YNA = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'ask', label: 'Ask me' }];
const toYna = v => v === true ? 'yes' : v === false ? 'no' : 'ask';
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function Common({ S, act }) {
  const P = prefsOf(S), me = profileOf(S) || {}, D = useMemo(() => POL().defaults(), []);
  const known = [...new Set([...Object.keys(P.countries || {}), me.country].filter(Boolean))];
  const [country, setCountry] = useState(() => me.country || known[0] || 'Canada'), [cat, setCat] = useState('rights'), [q, setQ] = useState('');
  const [draft, setDraft] = useState(null);
  const list = useMemo(() => topics(country), [country]);
  const mine = (S.applicationPreferences?.answers || []).filter(a => a.common);
  const query = q.trim().toLowerCase();
  const valueOf = ([path, , type]) => type === 'pbool' ? (/^yes$/i.test(me[path.slice(8)] || '') ? true : /^no$/i.test(me[path.slice(8)] || '') ? false : undefined) : pathGet(P, path);
  const defOf = ([path, , type]) => type === 'pbool' ? undefined : pathGet(D, path);
  const set = ([path, label, type], v, word) => type === 'pbool'
    ? act.saveProfiles({ [path.slice(8)]: v === true ? 'Yes' : v === false ? 'No' : '' }, `${label} ${word}`)
    : act.saveShared({ [path]: v }, `Saved: ${word}`);

  const row = r => {
    const [path, label, type, hint] = r, v = valueOf(r), d = defOf(r), changed = type === 'demo' ? (v || 'non-disclosure') !== 'non-disclosure' : !same(v, d) && !(d === undefined && v === undefined);
    const control = type === 'boolean' || type === 'pbool'
      ? <Segmented size="sm" label={label} value={toYna(v)} options={YNA} onChange={x => { const b = x === 'yes' ? true : x === 'no' ? false : undefined; set(r, b, x === 'ask' ? 'Ask me' : x === 'yes' ? 'Yes' : 'No'); }} />
      : type === 'currency' ? <Select variant="pill" label={label} value={v || 'CAD'} options={CURRENCIES.map(([value, desc, c]) => ({ value, label: value, desc, country: c }))} onChange={x => set(r, x, x)} />
      : type === 'demo' ? <TextField label="Your answer" icon="lock" className="w-[260px] flex-none max-sm:w-full" value={v && v !== 'non-disclosure' ? v : ''} hint="Prefer not to say" onCommit={t => set(r, t || 'non-disclosure', t || 'Prefer not to say')} />
      : <TextField label={type === 'number' ? 'Number' : 'Answer'} icon={type === 'number' ? 'list' : 'pen'} type={type === 'number' ? 'number' : 'text'} className="w-[260px] flex-none max-sm:w-full" value={v ?? ''} hint={hint || 'Empty: Ask me'}
        onCommit={t => set(r, t === '' ? undefined : type === 'number' ? Number(t) : t, t || 'Ask me')} />;
    const reset = type === 'demo' ? () => set(r, 'non-disclosure', 'Prefer not to say') : () => set(r, d, d === undefined ? 'Ask me' : d === true ? 'Yes' : d === false ? 'No' : String(d));
    const defWord = type === 'demo' ? 'Prefer not to say' : d === true ? 'Yes' : d === false ? 'No' : d === undefined ? 'Ask me' : String(d);
    return <div key={path} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-[#F1F2F4] px-4 py-3 last:border-b-0">
      <div className="flex min-w-[200px] flex-1 flex-col gap-1.5"><span className="text-[14.5px] font-medium">{label}</span>
        <span className="flex flex-wrap items-center gap-2">{changed ? <><Chip tone="blue">Changed</Chip>
          <button type="button" onClick={reset} className="text-xs font-semibold text-accent hover:underline">Reset to default ({defWord})</button></> : d !== undefined || type === 'demo' ? <Chip>Default</Chip> : null}
          {type === 'pbool' ? <span className="text-xs text-ink-4">Saved on every profile</span> : null}</span></div>
      {control}</div>;
  };

  const cats = [...list.map(([id, title, icon, tone, rows]) => ({ id, title, icon, tone, rows })), { id: 'mine', title: 'Your questions', icon: 'chat', tone: 'pink', rows: [] }];
  const changedN = list.reduce((n, [, , , , rows]) => n + rows.filter(r => { const v = valueOf(r), d = defOf(r); return r[2] === 'demo' ? (v || 'non-disclosure') !== 'non-disclosure' : r[2] !== 'pbool' && !same(v, d) && !(d === undefined && v === undefined); }).length, 0);
  const cur = cats.find(c => c.id === cat) || cats[0];
  const hits = query ? list.flatMap(([, , , , rows]) => rows).filter(([path, label]) => `${label} ${path}`.toLowerCase().includes(query)) : cur.rows;
  const mineHits = query ? mine.filter(a => `${a.question} ${a.answer}`.toLowerCase().includes(query)) : cur.id === 'mine' ? mine : [];

  return <div className="grid gap-5">
    <PageTitle title="Common questions & answers"><Chip tone="blue">{changedN} changed by you</Chip></PageTitle>
    <p className="-mt-3 mb-0 max-w-[720px] text-sm text-ink-3">JobFiller answers these the same way on every application. Each starts with a sensible default; change any of them. “Ask me” leaves the question for you in the dock.</p>
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[230px_minmax(0,1fr)] max-lg:gap-4">
      <nav aria-label="Topics" className="sticky top-4 grid min-w-0 gap-0.5 max-lg:static max-lg:grid-flow-col max-lg:justify-start max-lg:overflow-x-auto max-lg:pb-1 max-lg:[scrollbar-width:none] max-md:-mx-4 max-md:px-4">
        {cats.map(c => <button key={c.id} type="button" aria-pressed={c.id === cur.id && !query} onClick={() => { setCat(c.id); setQ(''); }}
          className={cx('flex h-[46px] items-center gap-2.5 rounded-[13px] px-2.5 text-left text-sm transition', c.id === cur.id && !query ? 'bg-white font-semibold shadow-[0_0_0_1px_#E6E8EC,0_2px_8px_rgba(16,24,40,.05)]' : 'hover:bg-[#F1F2F4]')}>
          <Tile icon={c.icon} tone={c.tone} size={28} /><span className="flex-1 whitespace-nowrap">{c.title}</span><span className="text-xs text-ink-4">{c.id === 'mine' ? mine.length : c.rows.length}</span></button>)}</nav>
      <div className="grid min-w-0 gap-3.5" style={toneVars(query ? 'blue' : cur.tone)}>
        <SearchField value={q} onChange={setQ} placeholder="Search every question, e.g. sponsor, salary, notice" />
        <div className="flex flex-wrap items-center gap-2.5 px-0.5">{query ? <Tile icon="search" tone="blue" size={32} /> : <Tile icon={cur.icon} tone={cur.tone} size={32} />}
          <h2 className="m-0 flex-1 text-[17px] font-semibold">{query ? `${hits.length + mineHits.length} result${hits.length + mineHits.length === 1 ? '' : 's'}` : cur.title}</h2>
          {!query && cur.id === 'rights' ? <span className="flex flex-wrap items-center gap-1.5">{[...new Set([...known, country])].map(n => <button key={n} type="button" aria-pressed={n === country} onClick={() => setCountry(n)}
            className={cx('inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] transition', n === country ? 'bg-white font-semibold shadow-[0_0_0_1.5px_#6B4CD6]' : 'bg-[#F1F2F4] hover:bg-tint-2')}><Flag country={n} width={18} />{n}</button>)}
            <Select variant="pill" label="Add a country" value="" align="right" options={COUNTRIES.filter(n => !known.includes(n) && n !== country).map(n => ({ value: n, label: n, country: n }))} onChange={setCountry} renderValue={() => <span className="inline-flex items-center gap-1.5 text-[13px]"><Icon name="plus" size={12} />Country</span>} /></span> : null}</div>
        {!query && cur.id === 'private' ? <div className="flex items-start gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_0_0_1px_#ECEDF0]"><Tile icon="lock" tone="gray" size={30} />
          <div className="text-[13.5px]"><b className="font-medium">Always “Prefer not to say”</b><p className="m-0 mt-0.5 text-[13px] text-ink-3">{LOCKED.join(', ')}. Never answered for you. Below, an empty answer also means Prefer not to say.</p></div></div> : null}
        {hits.length ? <div className="overflow-visible rounded-2xl bg-white shadow-[0_0_0_1px_#ECEDF0]">{hits.map(row)}</div> : null}
        {mineHits.length || (!query && cur.id === 'mine') ? <div className="overflow-visible rounded-2xl bg-white shadow-[0_0_0_1px_#ECEDF0]">
          {mineHits.map(a => <div key={a.question + a.answer} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-[#F1F2F4] px-4 py-3 last:border-b-0">
            <div className="flex min-w-[200px] flex-1 flex-col gap-1.5"><span className="text-[14.5px] font-medium">{a.question}</span><span><Chip tone="pink">Added by you</Chip></span></div>
            <TextField label="Answer" icon="pen" className="w-[260px] flex-none max-sm:w-[calc(100%-46px)]" value={a.answer} onCommit={v => act.editAnswer({ ...a, owner: 'global' }, v)} />
            <IconButton icon="trash" tone="bad" label={'Remove ' + a.question} onClick={() => act.forget({ ...a, owner: 'global' })} /></div>)}
          {!mineHits.length && !query ? <p className="m-0 p-6 text-center text-sm text-ink-3">Add questions you see often and how you always answer them. Learned answers can also be made common.</p> : null}</div> : null}
        {!query && cur.id === 'mine' ? draft ? <div className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-white p-3 shadow-[0_0_0_1px_#ECEDF0]">
          <TextField label="The question" icon="chat" className="min-w-[min(260px,100%)] flex-1" value={draft.q} onChange={v => setDraft(d => ({ ...d, q: v }))} autoFocus />
          <TextField label="Your answer" icon="pen" className="w-[240px] max-sm:w-full" value={draft.a} onChange={v => setDraft(d => ({ ...d, a: v }))} />
          <Button disabled={!draft.q.trim() || !draft.a.trim()} onClick={async () => { await act.addCommon(draft.q.trim(), draft.a.trim()); setDraft(null); }}>Add</Button><Button variant="tint" onClick={() => setDraft(null)}>Cancel</Button></div>
          : <Button variant="tint" icon="plus" className="justify-self-start" onClick={() => setDraft({ q: '', a: '' })}>Add a question</Button> : null}
        {query && !hits.length && !mineHits.length ? <p className="m-0 p-8 text-center text-sm text-ink-3">No questions match.</p> : null}
      </div></div></div>;
}
