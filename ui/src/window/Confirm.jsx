// "Confirm your details": after a résumé import (and any time from the profile page), the user goes through everything
// JobFiller will fill in, one step at a time: contact details, experience and education as read from the CV, then each
// group of common questions with the answer JobFiller would give. Every answer can be changed in place; the last step
// marks the profile confirmed (profile.confirmedAt), so fills come from details the user has checked.
import { useState } from 'react';
import { Button, Chip, Flag, Grid, Icon, MonthField, Select, SwitchField, TextField, Tile, monthLabel, span, toneVars } from '../components/index.js';
import { COUNTRIES } from '../lib/flags.js';
import { cx } from '../lib/cx.js';
import { QuestionRow, answersDraft, topics } from './Common.jsx';
import { useDraft } from './draft.jsx';
import { REQUIRED } from './data.js';
import { role } from './data.js';
import { Dialog } from './bits.jsx';

const emailOk = v => v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email address' : '';
const dates = e => [monthLabel(e.startDate), e.current ? 'Present' : monthLabel(e.endDate)].filter(Boolean).join(' – ');
const countryOpts = cur => [...COUNTRIES, ...(cur && !COUNTRIES.includes(cur) ? [cur] : [])].map(n => ({ value: n, label: n, country: n }));

// Experience and education as read from the CV, fixable right here: tap an entry to open its fields, change what's
// wrong, remove what isn't yours, add what's missing. Changes are staged and written by "Save & next".
const KINDS = {
  workHistory: { title: 'Experience', add: 'Add a job', blank: { title: '', company: '', location: '', startDate: '', endDate: '', current: false },
    head: e => [e.title, e.company].filter(Boolean).join(' · '), sub: e => [dates(e), e.employmentType, e.location].filter(Boolean).join(' · '),
    gap: e => !(e.title && e.company && e.startDate),
    fields: [['title', 'Job title', 'bag', 3], ['company', 'Company', 'building', 3], ['location', 'Location', 'pin', 6]], now: 'I work here now' },
  education: { title: 'Education', add: 'Add a school', blank: { school: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', current: false },
    head: e => e.school, sub: e => [[e.degree || e.degreeLevel, e.fieldOfStudy].filter(Boolean).join(', '), dates(e)].filter(Boolean).join(' · '),
    gap: e => !(e.school && (e.degree || e.degreeLevel)),
    fields: [['school', 'School', 'cap', 6], ['degree', 'Degree', 'cap', 3], ['fieldOfStudy', 'Field of study', 'doc', 3]], now: 'I study here now' },
};
function HistoryEditor({ list: key, items, onChange }) {
  const K = KINDS[key], [open, setOpen] = useState(-1);
  const put = (i, patch) => onChange(items.map((e, j) => j === i ? { ...e, ...patch } : e));
  return <div className="grid gap-1.5"><b className="text-[13px] text-ink-3">{K.title}</b>
    {items.map((e, i) => { const on = open === i;
      return <div key={i} className={cx('rounded-xl bg-white shadow-[0_0_0_1px_#ECEDF0] transition', on && 'shadow-[0_0_0_1.5px_#3366F0]')}>
        <button type="button" aria-expanded={on} onClick={() => setOpen(on ? -1 : i)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[#FAFBFC]">
          <span className="min-w-0 flex-1"><b className="block truncate text-sm">{K.head(e) || 'Untitled'}</b><span className="flex items-center gap-1.5 truncate text-xs text-ink-3">{e.country ? <Flag country={e.country} width={14} /> : null}{K.sub(e) || 'No dates'}</span></span>
          {K.gap(e) ? <Chip tone="warn">Needs details</Chip> : null}
          <span className="flex flex-none items-center gap-1 text-[12.5px] font-semibold text-accent">{on ? 'Done' : 'Edit'}<Icon name={on ? 'chevronUp' : 'pen'} size={13} /></span></button>
        {on ? <div className="grid gap-3 px-3 pb-3 pt-1"><Grid cols={6}>
            {K.fields.map(([f, label, icon, n]) => <TextField key={f} label={label} icon={icon} value={e[f] || ''} style={span(n)} onChange={v => put(i, { [f]: v.trim() })} onCommit={v => put(i, { [f]: v })} />)}
            <MonthField label="Start" value={e.startDate || ''} style={span(3)} onChange={v => put(i, { startDate: v })} />
            <MonthField label="End" value={e.current ? '' : e.endDate || ''} disabled={!!e.current} disabledText="Present" style={span(3)} onChange={v => put(i, { endDate: v })} />
            <SwitchField label={K.now} icon="clock" checked={!!e.current} style={span(6)} onChange={v => put(i, { current: v, ...(v ? { endDate: '' } : {}) })} /></Grid>
          <div className="flex justify-between"><Button variant="tint" size="sm" icon="trash" className="text-bad" onClick={() => { onChange(items.filter((_, j) => j !== i)); setOpen(-1); }}>Remove</Button>
            <Button variant="tint" size="sm" icon="check" onClick={() => setOpen(-1)}>Done</Button></div></div> : null}</div>; })}
    {!items.length ? <p className="m-0 rounded-xl bg-white px-3 py-2.5 text-[13px] text-ink-3 shadow-[0_0_0_1px_#ECEDF0]">None found in your CV.</p> : null}
    <button type="button" onClick={() => { onChange([...items, { ...K.blank }]); setOpen(items.length); }} className="flex items-center gap-2 justify-self-start rounded-lg px-2 py-1.5 text-[13px] font-semibold text-accent hover:bg-accent-wash"><Icon name="plus" size={13} />{K.add}</button></div>;
}

export function ConfirmProfile({ open, p, S, act, onClose, onEdit }) {
  const [at, setAt] = useState(0);
  // Edits on a step wait for its button: "Save & next" writes them, Back and Later leave them unsaved.
  // Entries left completely empty (an "Add" with nothing typed) are dropped on save.
  const details = useDraft(async patch => { for (const k of Object.keys(KINDS)) if (Array.isArray(patch[k])) patch[k] = patch[k].filter(e => KINDS[k].head(e) || e.startDate || e.degree);
    return act.saveProfile(p.id, patch, Object.keys(patch).length === 1 ? 'Saved' : `Saved ${Object.keys(patch).length} details`); });
  const answers = useDraft(answersDraft(act));
  if (!p) return null;
  const country = p.country || 'United States';
  const steps = [
    { id: 'details', title: 'Your details', icon: 'user', tone: 'blue', note: 'Read from your CV. Fix anything that’s wrong; it saves as you go.' },
    { id: 'history', title: 'Experience & education', icon: 'bag', tone: 'amber', note: 'Employers see these dates, titles and schools exactly as listed. Tap any entry to fix it.' },
    ...topics(country).map(([id, title, icon, tone, rows]) => ({ id, title, icon, tone, rows,
      note: id === 'rights' ? `Asked on almost every application. With these, JobFiller answers right-to-work questions for a job in any country.` : id === 'private' ? 'Always “Prefer not to say” unless you write your own answer.' : 'Each one already has an answer. Change any that isn’t right for you.' })),
    { id: 'done', title: 'All set', icon: 'check', tone: 'green' },
  ];
  const step = steps[Math.min(at, steps.length - 1)], last = at >= steps.length - 1;
  const cur = k => details.val(k, p[k] || ''), save = (key, value) => details.stage(key, value, p[key] || '');
  const field = (key, label, icon, n, { validate, ...extra } = {}) => <TextField key={key} {...extra} label={REQUIRED[key] ? `${label} *` : label} icon={icon} value={cur(key)} style={span(n)}
    validate={REQUIRED[key] ? v => !v ? `${REQUIRED[key]} is required` : validate?.(v) || '' : validate} onCommit={v => save(key, v)} onChange={v => save(key, v.trim())} />;
  const savedMissing = Object.keys(REQUIRED).filter(k => !String(p[k] ?? '').trim());
  const missing = Object.keys(REQUIRED).filter(k => !String(cur(k)).trim()), stuck = step.id === 'details' && missing.length > 0;
  const dirty = details.dirty || answers.dirty, busy = details.busy || answers.busy;
  // Passing the Experience & education step confirms the history: years-of-experience questions are then answered from it.
  const next = async () => { await details.save(); await answers.save(); if (step.id === 'history' && !p.historyConfirmed) await act.saveProfile(p.id, { historyConfirmed: true }, 'Experience confirmed'); setAt(at + 1); };
  const listOf = k => { const v = details.val(k, p[k]); return Array.isArray(v) ? v : []; };
  const close = () => { setAt(0); details.discard(); answers.discard(); onClose(); };
  const confirm = async () => { await act.saveProfile(p.id, { confirmedAt: new Date().toISOString(), historyConfirmed: true }, `${role(p)} confirmed`); close(); };

  const body = step.id === 'details' ? <Grid cols={6}>
      {field('firstName', 'First name', 'user', 3)}{field('lastName', 'Last name', 'user', 3)}
      {field('email', 'Email', 'mail', 3, { type: 'email', validate: emailOk })}{field('phone', 'Phone', 'phone', 3, { type: 'tel', hint: 'e.g. +1 416 555 0142' })}
      <Select label="Country you live in" icon="globe" style={span(3)} value={cur('country')} options={countryOpts(cur('country'))} onChange={v => save('country', v)} />
      {field('city', 'City', 'pin', 3)}{field('state', 'Province / state', 'pin', 3)}{field('postalCode', 'Postal code', 'pin', 3)}
      {field('address', 'Street address', 'home', 6)}
      {field('jobTitle', 'Headline · current title', 'spark', 3)}{field('currentCompany', 'Current company', 'building', 3)}
      {field('linkedin', 'LinkedIn', 'link', 6, { type: 'url', hint: 'linkedin.com/in/…' })}{field('github', 'GitHub (optional)', 'code', 3, { type: 'url' })}{field('portfolio', 'Portfolio (optional)', 'globe', 3, { type: 'url' })}
    </Grid>
    : step.id === 'history' ? <div className="grid gap-4">
      {['workHistory', 'education'].map(k => <HistoryEditor key={k} list={k} items={listOf(k)} onChange={v => details.stage(k, v, Array.isArray(p[k]) ? p[k] : [])} />)}</div>
    : step.id === 'done' ? <div className="grid justify-items-center gap-2 py-4 text-center"><Tile icon="check" tone="green" size={52} round />
      <b className="text-[17px]">You’ve checked everything JobFiller fills in</b>
      <p className="m-0 max-w-[420px] text-[13.5px] text-ink-3">JobFiller uses these details and answers on every application with {role(p)}. You can change any of them later on the profile or in Common Q&amp;A.</p></div>
    : <div className="overflow-visible rounded-2xl bg-white shadow-[0_0_0_1px_#ECEDF0]">{step.rows.map(r => <QuestionRow key={r[0]} r={r} S={S} act={act} draft={answers} />)}</div>;

  return <Dialog open={open} onClose={close} title={`Confirm what JobFiller fills in · ${role(p)}`} width={760}>
    <div className="flex flex-wrap gap-1" aria-label={`Step ${at + 1} of ${steps.length}`}>{steps.map((s, i) => <button key={s.id} type="button" aria-label={s.title} title={s.title} onClick={() => { if (!(stuck && i > at)) setAt(i); }}
      className={cx('h-1.5 flex-1 rounded-full transition', i < at ? 'bg-[#8FD3B0]' : i === at ? 'bg-accent' : 'bg-[#E3E5E9]')} />)}</div>
    <div className="flex items-center gap-3" style={toneVars(step.tone)}><Tile icon={step.icon} tone={step.tone} size={36} />
      <div className="min-w-0 flex-1"><div className="text-[11px] font-semibold uppercase tracking-[.07em] text-ink-4">Step {at + 1} of {steps.length}</div><h3 className="m-0 text-[17px] font-semibold">{step.title}</h3></div></div>
    {step.note ? <p className="-mt-1 m-0 text-[13px] text-ink-3">{step.note}</p> : null}
    <div className="max-h-[min(520px,58vh)] overflow-y-auto overscroll-contain px-0.5 py-0.5">{body}</div>
    {last && savedMissing.length ? <p role="status" className="m-0 text-[12.5px] font-medium text-warn">Go back to Your details and fill in: {savedMissing.map(k => REQUIRED[k]).join(', ')}.</p> : null}
    {stuck ? <p role="status" className="m-0 flex items-center gap-1.5 text-[12.5px] font-medium text-warn"><Icon name="help" size={13} />Required before you go on: {missing.map(k => REQUIRED[k]).join(', ')}.</p> : null}
    <div className="flex items-center gap-2">
      {at > 0 ? <Button variant="tint" disabled={busy} onClick={() => setAt(at - 1)}>Back</Button> : <Button variant="tint" onClick={close}>Later</Button>}
      <span className="flex-1" />
      {dirty ? <span role="status" className="text-[12.5px] font-medium text-warn">Unsaved changes</span> : null}
      {last ? <Button icon="check" disabled={savedMissing.length > 0} onClick={confirm}>Confirm {role(p)}</Button> : <Button disabled={busy || stuck} onClick={next}>{busy ? 'Saving…' : dirty ? 'Save & next' : 'Looks right, next'}</Button>}</div>
  </Dialog>;
}
