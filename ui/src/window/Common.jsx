// Common questions & answers: what JobFiller answers the same way on every application. Each starts from a default
// (ApplyKitPolicy.defaults; per-profile Yes/No questions default to No) and can be changed; a changed answer says so and
// resets in one click. Your own questions sit under "Your questions".
import { useMemo, useState } from 'react';
import { Button, Chip, Flag, Icon, IconButton, SearchField, Segmented, Select, TextField, Tile, toneVars } from '../components/index.js';
import { COUNTRIES, CURRENCIES } from '../lib/flags.js';
import { cx } from '../lib/cx.js';
import { POL, pathGet, prefsOf, profileOf } from './data.js';
import { PageTitle } from './bits.jsx';
import { SaveBar, useDraft } from './draft.jsx';

// Only the questions most applications ask. Every one has a default; self-identification is always "Prefer not to say"
// until you write your own answer.
const DEMO = { RACE_ETHNICITY: 'Race / ethnicity', HISPANIC_LATINO: 'Hispanic or Latino', VETERAN_STATUS: 'Veteran status', DISABILITY_STATUS: 'Disability' };
const LOCKED = ['Gender', 'Sexual orientation'];
// [path, question, type, hint]. type: boolean (Yes · No), text, salary, currency, pbool (a Yes/No kept on every profile), demo.
export function topics(country) {
  const c = 'countries.' + country + '.';
  return [
    ['rights', 'Right to work', 'shield', 'violet', [
      [c + 'workAuthorized', `Are you legally authorized to work in ${country}?`, 'boolean'], [c + 'requiresSponsorship', 'Do you need visa sponsorship now?', 'boolean'],
      [c + 'futureSponsorship', 'Will you need sponsorship in the future?', 'boolean'], ['eligibility.legalAge', 'Are you at least 18 years old?', 'boolean'],
      ['eligibility.driversLicense', "Do you have a valid driver's license?", 'boolean'], ['eligibility.criminalConviction', 'Have you been convicted of a crime?', 'boolean']]],
    ['pay', 'Pay', 'coin', 'amber', [
      ['compensation.expectedRange', 'What are your salary expectations?', 'salary', 'e.g. 120,000–140,000'], ['compensation.currency', 'Currency', 'currency'],
      ['compensation.negotiable', 'Is your salary negotiable?', 'boolean']]],
    ['avail', 'Availability', 'calendar', 'green', [
      ['availability.noticePeriod', 'Notice period / when can you start?', 'text', 'e.g. 2 weeks'], ['availability.immediate', 'Can you start immediately?', 'boolean'],
      ['availability.fullTime', 'Are you open to full-time work?', 'boolean'], ['availability.partTime', 'Are you open to part-time work?', 'boolean'],
      ['availability.contract', 'Are you open to contracts?', 'boolean']]],
    ['style', 'Work style', 'home', 'blue', [
      ['employment.remote', 'Are you open to remote work?', 'boolean'], ['employment.hybrid', 'Are you open to hybrid work?', 'boolean'], ['employment.onsite', 'Can you work in the office?', 'boolean'],
      ['employment.willingToRelocate', 'Are you open to relocating?', 'boolean'], ['employment.businessTravel', 'Are you willing to travel for work?', 'boolean']]],
    ['about', 'About you', 'user', 'teal', [
      ['employment.applicationSource', 'How did you hear about us?', 'text', 'e.g. LinkedIn'], ['employment.referredByEmployee', 'Were you referred by an employee?', 'boolean'],
      ['employment.talentPool', 'Consider you for other roles?', 'boolean'],
      ['profile.previouslyEmployed', 'Have you worked for this company before?', 'pbool'], ['profile.previouslyApplied', 'Have you applied here before?', 'pbool'],
      ['employment.relativesAtEmployer', 'Does a relative or partner work here?', 'boolean'], ['employment.conflictOfInterest', 'Do you have a conflict of interest?', 'boolean']]],
    ['checks', 'Checks', 'doc', 'gray', [
      ['availability.backgroundCheck', 'Will you consent to a background check?', 'boolean'], ['availability.drugScreening', 'Will you complete a drug screening?', 'boolean'],
      ['availability.referenceCheck', 'Will you complete reference checks?', 'boolean'], ['employment.nonCompete', 'Do you have a non-compete agreement?', 'text', 'e.g. No']]],
    ['private', 'Diversity · private', 'lock', 'gray', Object.entries(DEMO).map(([k, label]) => ['demographics.' + k, label, 'demo'])],
  ];
}
const YN = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }];
const toYn = v => v === true ? 'yes' : v === false ? 'no' : '';
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
// What JobFiller answers for one question now (the user's answer, or else the default), shared with the confirm sheet.
let defaults = null;
const D = () => defaults || (defaults = POL().defaults());
export const valueOf = (S, [path, , type]) => type === 'pbool' ? /^yes$/i.test((profileOf(S) || {})[path.slice(8)] || '') : pathGet(prefsOf(S), path);
// Right-to-work answers default the same way for every country (as for the United States).
export const defOf = ([path, , type]) => type === 'pbool' ? false : pathGet(D(), path) ?? (path.startsWith('countries.') ? pathGet(D(), 'countries.United States.' + path.split('.').pop()) : undefined);
export const isChanged = (r, v, d) => r[2] === 'demo' ? (v || 'non-disclosure') !== 'non-disclosure' : v != null && !same(v, d);
const setAnswer = (act, [path, label, type], v, word) => type === 'pbool'
  ? act.saveProfiles({ [path.slice(8)]: v === true ? 'Yes' : v === false ? 'No' : '' }, `${label} ${word}`)
  : act.saveShared({ [path]: v }, `Saved: ${word}`);

// Writes the staged answers of a useDraft (keys are question paths): shared answers in one save, per-profile ones in another.
export function answersDraft(act) {
  return async (patch, changes) => {
    const rows = changes.map(c => c.r), shared = {}, mine = {};
    for (const [path, , type] of rows) if (type === 'pbool') mine[path.slice(8)] = patch[path] === true ? 'Yes' : patch[path] === false ? 'No' : ''; else shared[path] = patch[path];
    const n = rows.length, word = n === 1 ? `Saved: ${changes[0].word}` : `Saved ${n} answers`;
    if (Object.keys(shared).length) await act.saveShared(shared, word);
    if (Object.keys(mine).length) await act.saveProfiles(mine, word);
  };
}
// One question with its answer control, its Default / Changed state and a one-click reset. With a draft, a change waits
// for Save; without one it saves at once.
export function QuestionRow({ r, S, act, draft }) {
  const [path, label, type, hint] = r, saved = valueOf(S, r), v = draft ? draft.val(path, saved) : saved, d = defOf(r), changed = isChanged(r, v, d);
  const set = (x, value, word) => draft ? draft.stage(path, value, saved, { r: x, word }) : setAnswer(act, x, value, word);
  const control = type === 'boolean' || type === 'pbool'
    ? <Segmented size="sm" label={label} value={toYn(v ?? d)} options={YN} onChange={x => set(r, x === 'yes', x === 'yes' ? 'Yes' : 'No')} />
    : type === 'currency' ? <Select variant="pill" label={label} value={v || 'USD'} options={CURRENCIES.map(([value, desc, c]) => ({ value, label: value, desc, country: c }))} onChange={x => set(r, x, x)} />
    : type === 'demo' ? <TextField label="Your answer" icon="lock" className="w-[260px] flex-none max-sm:w-full" value={v && v !== 'non-disclosure' ? v : ''} hint="Prefer not to say" onCommit={t => set(r, t || 'non-disclosure', t || 'Prefer not to say')} />
    : <TextField label="Answer" icon="pen" className="w-[260px] flex-none max-sm:w-full" value={v ?? ''} hint={type === 'salary' ? 'Empty: matched to the role' : hint || (d !== undefined ? `Empty: ${d}` : '')}
      onCommit={t => set(r, t === '' ? d : t, t || (type === 'salary' ? 'Matched to the role' : String(d ?? '')))} />;
  const defWord = type === 'demo' ? 'Prefer not to say' : type === 'salary' ? 'Matched to the role' : d === true ? 'Yes' : d === false ? 'No' : String(d ?? '');
  const reset = type === 'demo' ? () => set(r, 'non-disclosure', 'Prefer not to say') : () => set(r, d, defWord);
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-[#F1F2F4] px-4 py-3 last:border-b-0">
    <div className="flex min-w-[200px] flex-1 flex-col gap-1.5"><span className="text-[14.5px] font-medium">{label}</span>
      <span className="flex flex-wrap items-center gap-2">{changed ? <><Chip tone="blue">Changed</Chip>
        <button type="button" onClick={reset} className="text-xs font-semibold text-accent hover:underline">Reset to default ({defWord})</button></> : <Chip>Default</Chip>}
        {type === 'pbool' ? <span className="text-xs text-ink-4">Saved on every profile</span> : null}</span></div>
    {control}</div>;
}

export function Common({ S, act }) {
  const P = prefsOf(S), me = profileOf(S) || {};
  const known = [...new Set([...Object.keys(P.countries || {}), me.country].filter(Boolean))];
  const [country, setCountry] = useState(() => me.country || known[0] || 'United States'), [cat, setCat] = useState('rights'), [q, setQ] = useState('');
  const [draft, setDraft] = useState(null);
  const list = useMemo(() => topics(country), [country]);
  const mine = (S.applicationPreferences?.answers || []).filter(a => a.common);
  const query = q.trim().toLowerCase();
  const edits = useDraft(answersDraft(act));
  const row = r => <QuestionRow key={r[0]} r={r} S={S} act={act} draft={edits} />;

  const cats = [...list.map(([id, title, icon, tone, rows]) => ({ id, title, icon, tone, rows })), { id: 'mine', title: 'Your questions', icon: 'chat', tone: 'pink', rows: [] }];
  const changedN = list.reduce((n, [, , , , rows]) => n + rows.filter(r => isChanged(r, valueOf(S, r), defOf(r))).length, 0);
  const cur = cats.find(c => c.id === cat) || cats[0];
  const hits = query ? list.flatMap(([, , , , rows]) => rows).filter(([path, label]) => `${label} ${path}`.toLowerCase().includes(query)) : cur.rows;
  const mineHits = query ? mine.filter(a => `${a.question} ${a.answer}`.toLowerCase().includes(query)) : cur.id === 'mine' ? mine : [];

  return <div className="grid gap-5">
    <PageTitle title="Common questions & answers"><Chip tone="blue">{changedN} changed by you</Chip></PageTitle>
    <p className="-mt-3 mb-0 max-w-[720px] text-sm text-ink-3">JobFiller answers these the same way on every application. Every question already has a default, so you don’t have to touch anything; change any answer you like. Questions about gender, race, veterans or disability are always “Prefer not to say” unless you write your own answer.</p>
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
          <div className="text-[13.5px]"><b className="font-medium">Always “Prefer not to say”</b><p className="m-0 mt-0.5 text-[13px] text-ink-3">{LOCKED.join(' and ')} are never answered for you. Below, an empty answer means Prefer not to say.</p></div></div> : null}
        {hits.length ? <div className="overflow-visible rounded-2xl bg-white shadow-[0_0_0_1px_#ECEDF0]">{hits.map(row)}<SaveBar draft={edits} className="border-t border-[#F1F2F4] px-4 py-3" /></div> : null}
        {mineHits.length || (!query && cur.id === 'mine') ? <div className="overflow-visible rounded-2xl bg-white shadow-[0_0_0_1px_#ECEDF0]">
          {mineHits.map(a => <div key={a.question + a.answer} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-[#F1F2F4] px-4 py-3 last:border-b-0">
            <div className="flex min-w-[200px] flex-1 flex-col gap-1.5"><span className="text-[14.5px] font-medium">{a.question}</span><span><Chip tone="pink">Added by you</Chip></span></div>
            <TextField label="Answer" icon="pen" className="w-[260px] flex-none max-sm:w-[calc(100%-46px)]" value={a.answer} onCommit={v => act.editAnswer({ ...a, owner: 'global' }, v)} />
            <IconButton icon="trash" tone="bad" label={'Remove ' + a.question} onClick={() => act.forget({ ...a, owner: 'global' })} /></div>)}
          {!mineHits.length && !query ? <p className="m-0 p-6 text-center text-sm text-ink-3">Add questions you see often and how you always answer them.</p> : null}</div> : null}
        {!query && cur.id === 'mine' ? draft ? <div className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-white p-3 shadow-[0_0_0_1px_#ECEDF0]">
          <TextField label="The question" icon="chat" className="min-w-[min(260px,100%)] flex-1" value={draft.q} onChange={v => setDraft(d => ({ ...d, q: v }))} autoFocus />
          <TextField label="Your answer" icon="pen" className="w-[240px] max-sm:w-full" value={draft.a} onChange={v => setDraft(d => ({ ...d, a: v }))} />
          <Button disabled={!draft.q.trim() || !draft.a.trim()} onClick={async () => { await act.addCommon(draft.q.trim(), draft.a.trim()); setDraft(null); }}>Add</Button><Button variant="tint" onClick={() => setDraft(null)}>Cancel</Button></div>
          : <Button variant="tint" icon="plus" className="justify-self-start" onClick={() => setDraft({ q: '', a: '' })}>Add a question</Button> : null}
        {query && !hits.length && !mineHits.length ? <p className="m-0 p-8 text-center text-sm text-ink-3">No questions match.</p> : null}
      </div></div></div>;
}
