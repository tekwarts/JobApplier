// Profiles: each profile owns its whole story. Three columns: the CV on the left (the real PDF, or a live preview that
// lights up the part you're editing), the editable content in the middle as foldable, colour-coded sections, and a
// minimap-style contents strip that follows your scroll. Every change saves at once, then asks whether to apply it to
// the other profiles (the ones that still had the old value are ticked).
import { useEffect, useRef, useState } from 'react';
import { Avatar, Button, Chip, Flag, Grid, Icon, IconButton, MonthField, Segmented, Select, SwitchField, TextField, Tile, monthLabel, span, toneVars } from '../components/index.js';
import { COUNTRIES } from '../lib/flags.js';
import { TONES } from '../lib/icons.js';
import { cx } from '../lib/cx.js';
import { REQUIRED, fileFor, missingRequired, put, role } from './data.js';
import { Dialog } from './bits.jsx';
import { ConfirmProfile } from './Confirm.jsx';
import { SaveBar, useDraft } from './draft.jsx';
import { GoogleButton, accountsOn, entOf } from './Account.jsx';

// What each section's Save writes.
const needs = list => list.length ? `Required: ${list.map(k => REQUIRED[k]).join(', ')}` : '';
const SECTION_KEYS = { contact: ['firstName', 'lastName', 'preferredName', 'email', 'phone', 'country', 'city', 'address', 'state', 'postalCode'], summary: ['jobTitle', 'currentCompany', 'summary'],
  experience: ['workHistory'], education: ['education'], skills: ['technicalSkills'], languages: ['languages', 'spokenLanguages'], links: ['linkedin', 'github', 'portfolio'] };
// Spoken languages and how well: the levels application forms map to (extension/language-model.js).
const LANG = () => globalThis.ApplyKitLanguages;
const PROFICIENCY = ['Native', 'Fluent', 'Advanced', 'Intermediate', 'Beginner'];
const TONE = { contact: 'blue', summary: 'pink', experience: 'amber', education: 'violet', skills: 'teal', languages: 'orange', links: 'green' };
const EMP = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance', 'Temporary'];
const MODE = ['On-site', 'Hybrid', 'Remote'];
const LEVELS = ['High school', 'Associate', 'Bachelor', 'Master', 'MBA', 'Doctorate', 'Diploma', 'Certificate'];
const SCALES = [['4.0', 'Out of 4.0'], ['4.3', 'Out of 4.3'], ['5.0', 'Out of 5.0'], ['10', 'Out of 10'], ['100', 'Percentage'], ['class', 'UK class (First, 2:1…)']];
const DIAL = { Canada: '1', 'United States': '1', 'United Kingdom': '44', Australia: '61', Germany: '49', India: '91', France: '33', Ireland: '353', Netherlands: '31', Singapore: '65', Japan: '81', Mexico: '52', Spain: '34', 'New Zealand': '64', China: '86' };
const SHARED_KEYS = ['firstName', 'lastName', 'preferredName', 'email', 'phone', 'address', 'address2', 'city', 'state', 'postalCode', 'country', 'linkedin', 'github', 'portfolio', 'photo'];
const MATCH = { workHistory: 'company', education: 'school' };
const KIND = { workHistory: 'work', education: 'education' };
const emailOk = v => v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email address' : '';
const skillsOf = p => (Array.isArray(p?.technicalSkills) ? p.technicalSkills : String(p?.technicalSkills || '').split(/[,;\n]+/)).map(s => String(s).trim()).filter(Boolean);
const levelOf = e => e.degreeLevel || (/doctor|ph\.?d/i.test(e.degree) ? 'Doctorate' : /\bmba\b/i.test(e.degree) ? 'MBA' : /master|\bm\.?sc?\b|meng/i.test(e.degree) ? 'Master' : /bachelor|\bb\.?sc?\b|\bb\.?a\b|beng|bmath|bcom/i.test(e.degree) ? 'Bachelor' : /associate/i.test(e.degree) ? 'Associate' : /diploma/i.test(e.degree) ? 'Diploma' : '');
const opts = (list, cur) => [...list, ...(cur && !list.includes(cur) ? [cur] : [])].map(v => ({ value: v, label: v }));
const countryOpts = cur => [...COUNTRIES, ...(cur && !COUNTRIES.includes(cur) ? [cur] : [])].map(n => ({ value: n, label: n, country: n }));
const dates = e => [monthLabel(e.startDate), e.current ? 'Present' : monthLabel(e.endDate)].filter(Boolean).join(' – ');
const shown = v => typeof v === 'boolean' ? (v ? 'Yes' : 'No') : /^\d{4}(-\d{2})?$/.test(v || '') ? monthLabel(v) : String(v ?? '').trim().slice(0, 60) || '—';
// The phone keeps its +code in the one stored string ("+1 416 555 0142"); the code is picked with a flag.
const splitPhone = (phone, country) => { const m = /^\+(\d{1,3})[\s-]*(.*)$/.exec(String(phone || '').trim()); if (!m) return { code: '', rest: phone || '', country: country || '' };
  const c = DIAL[country] === m[1] ? country : Object.keys(DIAL).find(n => DIAL[n] === m[1]) || ''; return { code: m[1], rest: m[2], country: c }; };

// Languages are matched across profiles by name; a saved edit becomes one op per language added, removed or re-levelled.
const langsOf = o => Array.isArray(o?.languages) && o.languages.length ? o.languages : LANG()?.forProfile(o || {}) || [];
const langKey = l => String(l?.language || '').trim().toLowerCase();
const langLevel = l => l ? JSON.stringify(['overall', 'reading', 'speaking', 'writing', 'listening'].map(k => String(l[k] || ''))) : '';
function langChange(before, after) {
  const find = (list, k) => list.find(l => langKey(l) === k) || null, ops = [];
  for (const k of new Set([...before, ...after].map(langKey).filter(Boolean))) {
    const old = find(before, k), now = find(after, k);
    if (langLevel(old) !== langLevel(now)) ops.push({ key: k, old, now });
  }
  return ops.length ? { type: 'languages', label: 'Languages', ops } : null;
}
const langOpText = ({ old, now }) => !old ? `Added ${LANG()?.summary(now) || now.language}` : !now ? `Removed ${old.language}` : `${now.language}: ${old.overall || '—'} → ${now.overall || '—'}`;
// 'done': already has every change; 'match': still has the old levels; 'own': has its own levels for one of them.
function langState(o, ch) {
  const list = langsOf(o), at = k => list.find(l => langKey(l) === k) || null;
  if (ch.ops.every(op => langLevel(at(op.key)) === langLevel(op.now))) return 'done';
  return ch.ops.every(op => [langLevel(op.old), langLevel(op.now)].includes(langLevel(at(op.key)))) ? 'match' : 'own';
}

// ── The change waiting for "apply to other profiles?" ─────────────────────────────────────────────────────────────────
function target(o, ch) {
  if (ch.type === 'field') return { ok: true, cur: o[ch.key] };
  if (ch.type === 'skill') return { ok: true, cur: skillsOf(o).includes(ch.skill) };
  if (ch.type === 'languages') return { ok: true, cur: langState(o, ch) };
  const i = (o[ch.list] || []).findIndex(e => e[MATCH[ch.list]] && e[MATCH[ch.list]] === ch.match);
  return i < 0 ? { ok: false } : { ok: true, i, cur: o[ch.list][i][ch.field] };
}
function applyTo(o, ch) {
  const t = target(o, ch); if (!t.ok) return;
  if (ch.type === 'field') o[ch.key] = ch.now;
  else if (ch.type === 'skill') { const s = skillsOf(o).filter(x => x !== ch.skill), next = ch.add ? [...s, ch.skill] : s; o.technicalSkills = Array.isArray(o.technicalSkills) ? next : next.join(', '); }
  else if (ch.type === 'languages') {
    let list = langsOf(o).map(l => ({ ...l }));
    for (const op of ch.ops) { const i = list.findIndex(l => langKey(l) === op.key);
      if (!op.now) { if (i >= 0) list.splice(i, 1); } else if (i >= 0) list[i] = { ...op.now }; else list.push({ ...op.now }); }
    list = list.slice(0, 20); o.languages = list; o.spokenLanguages = list.map(l => LANG()?.summary(l) || l.language);
  } else { const e = o[ch.list][t.i]; e[ch.field] = ch.now; if (ch.field === 'current' && ch.now) e.endDate = ''; }
  o.updatedAt = Date.now();
}
const preset = (o, ch) => { const t = target(o, ch); if (!t.ok) return false; if (ch.type === 'skill') return ch.add ? !t.cur : t.cur; if (ch.type === 'languages') return t.cur === 'match'; return String(t.cur ?? '') === String(ch.old ?? ''); };
const noteFor = (t, ch) => !t.ok ? 'no matching entry' : ch.type === 'skill' ? (ch.add ? t.cur : !t.cur) ? 'already done' : ''
  : ch.type === 'languages' ? t.cur === 'done' ? 'already done' : t.cur === 'own' ? 'has its own levels' : '' : String(t.cur ?? '') !== String(ch.old ?? '') ? 'has its own value' : '';

function ApplyBar({ pending, me, others, act, toast, close }) {
  const { change: ch, before } = pending, [sel, setSel] = useState(() => Object.fromEntries(others.map(o => [o.id, preset(o, ch)])));
  const n = others.filter(o => sel[o.id]).length;
  const title = ch.type === 'skill' ? `You ${ch.add ? 'added' : 'removed'} ${ch.skill} ${ch.add ? 'to' : 'from'} ${role(me)}` : `You changed ${ch.label} in ${role(me)}`;
  const detail = ch.type === 'skill' ? 'Skills appear on the résumé and answer screening questions.' : ch.type === 'languages' ? ch.ops.map(langOpText).join(' · ') : `“${shown(ch.old)}” → “${shown(ch.now)}”`;
  const undo = () => put({ profiles: before });
  return <div role="dialog" aria-label="Apply this change to other profiles" className="absolute inset-x-6 bottom-5 z-40 mx-auto grid max-w-[780px] animate-up gap-3 rounded-[18px] bg-white px-4 py-3.5 shadow-pop">
    <div className="flex items-start gap-3"><Tile icon="check" tone="green" size={34} /><div className="min-w-0 flex-1"><b className="block text-sm">{title}</b><span className="block truncate text-[12.5px] text-ink-3">{detail}</span></div>
      <IconButton icon="x" label="Close" size={30} onClick={() => { close(); toast(`Saved in ${role(me)}`, undo); }} /></div>
    <div className="flex flex-wrap items-center gap-2"><span className="text-[12.5px] font-medium text-ink-2">Also apply to</span>
      {others.map(o => { const t = target(o, ch), on = Boolean(sel[o.id]), note = noteFor(t, ch);
        return <button key={o.id} type="button" role="checkbox" aria-checked={on} disabled={!t.ok} onClick={() => setSel(s => ({ ...s, [o.id]: !on }))}
          className={cx('inline-flex h-[34px] items-center gap-2 rounded-full pl-2 pr-3 text-[13px] transition disabled:opacity-50', on ? 'bg-accent-wash font-semibold text-accent-deep shadow-[inset_0_0_0_1.5px_#3366F0]' : 'bg-white shadow-[inset_0_0_0_1px_#DADCE1] hover:shadow-[inset_0_0_0_1px_#B9BEC8]')}>
          <span className={cx('grid h-4 w-4 place-items-center rounded-[5px]', on ? 'bg-accent text-white' : 'shadow-[inset_0_0_0_1.5px_#C3C6CE]')}>{on ? <Icon name="check" size={10} strokeWidth={2.6} /> : null}</span>
          <Avatar person={o} size={20} />{role(o)}{note ? <span className="text-[11.5px] font-normal text-ink-4">{note}</span> : null}</button>; })}</div>
    <div className="flex justify-end gap-2"><Button variant="tint" onClick={() => { close(); toast(`Saved in ${role(me)} only`, undo); }}>Only this profile</Button>
      <Button onClick={async () => { close(); if (!n) { toast(`Saved in ${role(me)}`, undo); return; } const ids = new Set(others.filter(o => sel[o.id]).map(o => o.id));
        await act.writeProfiles(ps => { for (const o of ps) if (ids.has(o.id)) applyTo(o, ch); }); toast(`Updated ${n + 1} profiles`, undo); }}>{n ? `Apply to ${n} more profile${n === 1 ? '' : 's'}` : 'Done'}</Button></div></div>;
}

// ── Left column: the PDF employers receive, or a live preview of this profile's content ───────────────────────────────
function PdfPages({ fileId }) {
  const [pages, setPages] = useState(null);
  useEffect(() => { let alive = true; setPages(null); Promise.resolve(globalThis.ApplyKitThumbs?.pages(fileId)).then(x => alive && setPages(x || [])).catch(() => alive && setPages([])); return () => { alive = false; }; }, [fileId]);
  if (!pages) return <div className="grid gap-3">{[0, 1].map(i => <div key={i} className="aspect-[8.5/11] animate-pulse rounded bg-white/70" />)}</div>;
  if (!pages.length) return <p className="m-0 rounded-xl bg-white p-4 text-[13px] text-ink-3">This file can’t be shown here (only PDFs can). Switch to Preview.</p>;
  return <div className="grid gap-3">{pages.map((src, i) => <img key={i} src={src} alt={`Page ${i + 1}`} className="block w-full rounded-[3px] bg-white shadow-[0_2px_10px_rgba(20,24,32,.12),0_0_0_1px_rgba(20,24,32,.04)]" />)}</div>;
}
function Preview({ p, active }) {
  const work = p.workHistory || [], edu = p.education || [];
  const hl = (key, on) => on ? { background: TONES[TONE[key]][1], boxShadow: `0 0 0 1.5px ${TONES[TONE[key]][0]}66` } : undefined;
  const H = ({ k, children }) => <div className="mb-1 mt-2.5 border-b border-[#E3E5E9] pb-0.5 font-sans text-[7px] font-bold uppercase tracking-[.12em]" style={{ color: TONES[TONE[k]][0] }}>{children}</div>;
  const box = 'rounded-[5px] -mx-[5px] px-[5px] py-[3px] transition-all scroll-mt-4';
  return <div className="rounded-[3px] bg-white px-[26px] pb-[30px] pt-[26px] font-serif text-[8.2px] leading-[1.45] text-[#222] shadow-[0_2px_10px_rgba(20,24,32,.12),0_0_0_1px_rgba(20,24,32,.04)]">
    <div id="pv-contact" className={box} style={hl('contact', active === 'contact')}><div className="font-sans text-[15px] font-bold text-[#111]">{[p.firstName, p.lastName].filter(Boolean).join(' ') || 'Your name'}</div>
      <div className="mb-[3px] mt-px text-[8.6px] italic text-[#3B57C9]">{p.jobTitle}</div><div className="text-[7.4px] text-[#555]">{[p.email, p.phone, [p.city, p.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</div></div>
    {p.summary ? <div id="pv-summary" className={box} style={hl('summary', active === 'summary')}><H k="summary">Summary</H>{p.summary}</div> : null}
    {work.length ? <H k="experience">Experience</H> : null}
    {work.map((e, i) => <div key={i} id={`pv-work-${i}`} className={cx(box, 'mb-1')} style={hl('experience', active === `work-${i}` || active === 'experience')}>
      <div className="flex justify-between gap-1.5"><b className="text-[8.6px]">{[e.title, e.company].filter(Boolean).join(' · ')}</b><span className="whitespace-nowrap text-[7.4px] text-[#666]">{dates(e)}</span></div>
      <div className="text-[7.4px] italic text-[#777]">{e.location}</div>
      <div className="whitespace-pre-line text-[#444]">{e.description || (e.bullets || []).join('\n')}</div></div>)}
    {edu.length ? <H k="education">Education</H> : null}
    {edu.map((e, i) => <div key={i} id={`pv-education-${i}`} className={cx(box, 'mb-1')} style={hl('education', active === `education-${i}` || active === 'education')}>
      <div className="flex justify-between gap-1.5"><b className="text-[8.6px]">{e.school}</b><span className="whitespace-nowrap text-[7.4px] text-[#666]">{dates(e)}</span></div>
      <div className="text-[#444]">{[e.degree || levelOf(e), e.fieldOfStudy].filter(Boolean).join(', ')}{e.minor ? ` · Minor in ${e.minor}` : ''}</div>
      <div className="text-[7.4px] italic text-[#777]">{[e.gpa && `GPA ${e.gpa}${e.gpaScale === '100' ? '%' : e.gpaScale && e.gpaScale !== 'class' ? ' / ' + e.gpaScale : ''}`, [e.location, e.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</div>
      {e.description ? <div className="text-[#444]">{e.description}</div> : null}</div>)}
    {skillsOf(p).length ? <div id="pv-skills" className={box} style={hl('skills', active === 'skills')}><H k="skills">Skills</H>{skillsOf(p).join(' · ')}</div> : null}
    {(p.spokenLanguages || []).length ? <div id="pv-languages" className={box} style={hl('languages', active === 'languages')}><H k="languages">Languages</H>{p.spokenLanguages.join(' · ')}</div> : null}
    {p.linkedin || p.github || p.portfolio ? <div id="pv-links" className={box} style={hl('links', active === 'links')}><H k="links">Links</H><span className="text-[#3B57C9]">{[p.linkedin, p.github, p.portfolio].filter(Boolean).join(' · ')}</span></div> : null}</div>;
}

// ── Middle column pieces ─────────────────────────────────────────────────────────────────────────────────────────────
const Chevron = ({ folded }) => <span className={cx('grid h-[30px] w-[30px] flex-none place-items-center rounded-[9px] text-ink-3 transition group-hover/h:bg-tint', folded && '-rotate-90')}><Icon name="chevron" size={14} strokeWidth={1.9} /></span>;
function Section({ id, title, icon, note, folded, onFold, missing, children }) {
  return <section id={`sec-${id}`} data-sec={id} aria-label={title} className="grid min-w-0 scroll-mt-4 grid-cols-[minmax(0,1fr)] gap-3.5 rounded-[20px] bg-white px-[18px] py-3.5 shadow-card max-sm:px-3.5" style={toneVars(TONE[id])}>
    <h2 className="m-0"><button type="button" aria-expanded={!folded} onClick={onFold} className="group/h flex w-full items-center gap-3 rounded-xl py-0.5 text-left">
      <Tile icon={icon} tone="var" size={34} /><span className="text-[16.5px] font-semibold tracking-[-.01em]">{title}</span>
      <span className="min-w-0 flex-1 truncate text-[12.5px] font-normal text-ink-4 max-sm:invisible">{note}</span>
      {missing ? <Chip tone="warn">Needs details</Chip> : null}<Chevron folded={folded} /></button></h2>
    {folded ? null : children}</section>;
}
function Entry({ kind, e, i, folded, onFold, commit, remove, draft, dirty, onSave, onDiscard }) {
  const work = kind === 'work', id = `${kind}-${i}`;
  const heading = work ? [e.title || 'New position', e.company].filter(Boolean).join(' · ') : e.school || 'New school';
  const sub = work ? [dates(e) || 'Add dates', e.location].filter(Boolean).join(' · ') : [[levelOf(e), e.fieldOfStudy].filter(Boolean).join(', '), dates(e), e.gpa && `GPA ${e.gpa}`].filter(Boolean).join(' · ') || 'Add the degree and dates';
  // Typing counts as a change at once (Save lights up); a new entry only records when a field is left, since it becomes a
  // real entry as soon as it has a title or company.
  const t = (key, label, icon, n, extra = {}) => <TextField key={key} label={label} icon={icon} value={e[key] || ''} style={span(n)} onCommit={v => commit(key, v, label)} onChange={draft ? undefined : v => commit(key, v, label, true)} {...extra} />;
  const sel = (key, label, icon, n, options) => <Select key={key} label={label} icon={icon} value={e[key] || ''} options={options} style={span(n)} onChange={v => commit(key, v, label)} />;
  return <div id={`sec-${id}`} data-sec={draft ? undefined : id} className="scroll-mt-4 rounded-2xl bg-white py-3 pl-[18px] pr-3.5 shadow-[inset_4px_0_0_var(--ac),0_0_0_1px_#ECEEF1]">
    <button type="button" aria-expanded={!folded} onClick={onFold} className="group/h flex w-full items-center gap-2.5 text-left">
      <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] bg-[color:var(--acs)] text-[13px] font-bold text-[color:var(--ac)]">{((work ? e.company : e.school) || '+').trim()[0].toUpperCase()}</span>
      <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-sm">{heading}</b><span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-3">{e.country ? <Flag country={e.country} width={15} /> : null}<span className="truncate">{sub}</span></span></span>
      {draft ? <Chip tone="warn">{work ? 'Add a title or company' : 'Add the school'}</Chip> : null}<Chevron folded={folded} /></button>
    {folded ? null : <div className="mt-3"><Grid cols={6}>
      {work ? <>
        {/* Only what applications ask for: no employment type, work mode or country. */}
        {t('title', 'Job title', 'bag', 3)}{t('company', 'Company', 'building', 3)}
        {t('location', 'City', 'pin', 6)}
        <MonthField label="Start" value={e.startDate || ''} style={span(2)} onChange={v => commit('startDate', v, 'Start date')} />
        <MonthField label="End" value={e.endDate || ''} disabled={e.current} disabledText="Present" style={span(2)} onChange={v => commit('endDate', v, 'End date')} />
        <SwitchField label="I work here now" icon="check" checked={Boolean(e.current)} style={span(2)} onChange={v => commit('current', v, 'Currently working here')} />
        {t('description', 'What you did · one point per line', 'pen', 6, { multiline: true, rows: 4 })}
      </> : <>
        {/* Only what applications ask for: no minor, country, grade scale or honors. */}
        {t('school', 'School', 'cap', 4)}{sel('degreeLevel', 'Degree', 'trophy', 2, opts(LEVELS, levelOf(e)))}
        {t('degree', 'Degree name (optional)', 'doc', 3, { hint: 'e.g. Bachelor of Mathematics' })}{t('fieldOfStudy', 'Major / field of study', 'spark', 3)}
        {t('location', 'City', 'pin', 3)}{t('gpa', 'Grade / GPA (optional)', 'star', 3, { hint: 'e.g. 3.8' })}
        <MonthField label="Start" value={e.startDate || ''} style={span(3)} onChange={v => commit('startDate', v, 'Start date')} />
        <MonthField label="End (or expected)" value={e.endDate || ''} style={span(3)} onChange={v => commit('endDate', v, 'End date')} />
      </>}</Grid>
      {/* Each position and school saves on its own. */}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#F1F2F4] pt-3">
        {onSave ? <span role="status" className={cx('mr-auto text-[12.5px]', dirty ? 'font-medium text-warn' : 'text-ink-4')}>{dirty ? 'Unsaved changes' : 'Saved'}</span> : <span className="mr-auto" />}
        {remove ? <Button variant="danger" size="sm" icon="trash" onClick={remove}>{work ? 'Remove position' : 'Remove school'}</Button> : null}
        {dirty ? <Button variant="tint" size="sm" onClick={onDiscard}>Discard</Button> : null}
        {onSave ? <Button size="sm" icon="check" disabled={!dirty} onClick={onSave}>Save</Button> : null}</div></div>}</div>;
}

// While a CV is read: the card sparkles (JobFiller AI at work), names the file on one line and counts down the
// usual time, about 5 seconds. The bar eases toward the end and waits there if the reading takes longer.
const AI_SECONDS = 5;
const Star = ({ className, style }) => <svg viewBox="0 0 16 16" aria-hidden="true" className={cx('ai-star absolute', className)} style={style}><path d="M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z" /></svg>;
function Reading({ name, ai, who }) {
  const [t, setT] = useState(0);
  useEffect(() => { if (!ai) return; const start = Date.now(), id = setInterval(() => setT((Date.now() - start) / 1000), 100); return () => clearInterval(id); }, [ai]);
  const left = Math.ceil(AI_SECONDS - t), p = ai ? Math.min(.95, 1 - Math.exp(-t / (AI_SECONDS * .55))) : .06;
  const eta = !ai ? 'Opening the file…' : left > 1 ? `About ${left} seconds left` : left === 1 ? 'About 1 second left' : 'Almost done…';
  return <div className="ai-reading" role="status" aria-live="polite">
    <div className="ai-reading-in grid min-w-0 justify-items-center gap-2 px-6 py-8 text-center">
      <Star className="left-[14%] top-[18%] h-3 w-3" style={{ animationDelay: '0s' }} /><Star className="right-[16%] top-[26%] h-4 w-4" style={{ animationDelay: '.5s' }} />
      <Star className="bottom-[22%] left-[22%] h-2.5 w-2.5" style={{ animationDelay: '1s' }} /><Star className="bottom-[30%] right-[24%] h-3 w-3" style={{ animationDelay: '1.4s' }} />
      <span className="ai-orb grid h-12 w-12 place-items-center rounded-full text-white"><Icon name="spark" size={24} /></span>
      <b className="ai-shimmer text-[15px]">{who} is reading your CV</b>
      <span className="block w-full min-w-0 truncate text-[13px] text-ink-3" title={name}>{name}</span>
      <span className="mt-1 block h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-[#EEF1F6]"><i className="ai-bar block h-full rounded-full" style={{ width: `${Math.round(p * 100)}%` }} /></span>
      <span className="tabular text-[12.5px] font-medium text-ink-3">{eta}</span>
    </div></div>;
}

// ── Adding a profile ─────────────────────────────────────────────────────────────────────────────────────────────────
export function AddProfile({ open, onClose, S, act, go, toast }) {
  const [busy, setBusy] = useState(''), [err, setErr] = useState(''), [over, setOver] = useState(false), base = S.profiles.find(p => p.id === S.selectedProfile) || S.profiles[0];
  const ai = S.aiSettings || {};
  // Signed in: JobFiller AI reads the CV (one AI response from the plan). Signed out: the built-in reader.
  const ent = entOf(S), full = !globalThis.ApplyKitPlans?.canAddProfile(ent, S.profiles.length) && Number.isFinite(ent.profiles);
  // Every CV goes the same way: its text is extracted on this computer, then JobFiller AI (ChatGPT) reads that text
  // into the profile. Signed out, the drop zone asks for sign-in first; the built-in reader is only the fallback when
  // the AI can't be reached (and the whole reader in builds without accounts).
  const useAI = Boolean(S.account) && ent.aiResume, who = 'JobFiller AI', gate = accountsOn() && !S.account;
  const [signing, setSigning] = useState(false);
  const signIn = async () => { setSigning(true); setErr(''); try { await globalThis.ApplyKitClient.request({ type: 'account:sign-in' }); } catch (e) { setErr(e.message); } finally { setSigning(false); } };
  // A profile read from a CV opens on "Confirm what JobFiller fills in", so the user checks what was read before any fill.
  const add = async (p, fromCv) => { const id = await act.addProfile(p); onClose(); go('profiles/' + encodeURIComponent(id) + (fromCv ? '/confirm' : '')); };
  // The built-in reader always runs; when JobFiller AI reads it too, the AI's reading wins where it has a value.
  const read = async file => { if (!file) return; setErr(''); setBusy({ name: file.name, ai: false });
    try {
      const { draft, resume } = await globalThis.ApplyKitResumeImport.read(file); let p = draft, note = '';
      if (useAI && resume?.extraction?.text) {
        setBusy({ name: file.name, ai: true });
        try { const { profile } = await globalThis.ApplyKitClient.request({ type: 'account:ai-extract', text: resume.extraction.text, file: resume.name || '' }); const merged = globalThis.ApplyKitAI.merge(draft, profile).profile;
          p = { ...merged, id: draft.id, resumeId: draft.resumeId, name: merged.jobTitle || draft.name, updatedAt: Date.now() }; note = `Read by ${who}. Review it before applying.`; }
        catch (e) { note = `${who} couldn't read it (${e.message.replace(/\.$/, '')}), so the built-in reader was used.`; }
      }
      await add(p, true); if (note) toast?.(note);
    } catch (e) { setErr(e.message); } finally { setBusy(''); } };
  // The free plan keeps up to two profiles (more ones made earlier stay); Premium has no limit.
  if (full) return <Dialog open={open} onClose={onClose} title="More profiles are on Premium">
    <p className="m-0 text-sm text-ink-2">The free plan keeps {ent.profiles} profiles, and you have {S.profiles.length}. Premium has unlimited profiles, one for every kind of job.</p>
    <p className="m-0 text-[13px] text-ink-3">Or make room: delete a profile you don’t use, or change one of yours for the new kind of job.</p>
    <div className="flex justify-end gap-2"><Button variant="tint" onClick={onClose}>Not now</Button><Button icon="zap" onClick={() => { onClose(); go('account'); }}>See plans</Button></div></Dialog>;
  return <Dialog open={open} onClose={onClose} title="New profile">
    {gate ? <div className="grid justify-items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-[#D3D6DC] px-6 py-8 text-center">
      <Tile icon="spark" tone="blue" size={48} round /><b className="text-[15px]">Sign in, then drop your CV</b>
      <span className="max-w-[340px] text-[13px] text-ink-3">JobFiller AI (ChatGPT) reads your CV into a profile: jobs, dates, schools and skills. It’s free, and you check everything before it’s used.</span>
      <GoogleButton onClick={signIn} busy={signing} /></div>
    : busy ? <Reading name={busy.name} ai={busy.ai} who={who} />
    : <label onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); read(e.dataTransfer?.files?.[0]); }}
      className={cx('flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-[1.5px] border-dashed px-6 py-9 text-center transition', over ? 'border-accent bg-accent-wash' : 'border-[#D3D6DC] hover:border-line-hover')}>
      <Tile icon="upload" tone="blue" size={48} round /><b className="text-[15px]">Drop a CV (PDF)</b><span className="text-[13px] text-ink-3">{useAI ? `or click to choose. ${who} reads it.` : 'or click to choose. It’s read on this computer.'}</span>
      <input type="file" accept=".pdf,.doc,.docx" className="sr-only" onChange={e => { const f = e.target.files[0]; e.target.value = ''; read(f); }} /></label>}
    {err ? <p role="alert" className="m-0 rounded-xl bg-bad-wash px-3 py-2 text-[13px] text-bad">{err}</p> : null}
    <div className="flex flex-wrap justify-center gap-2">
      {base ? <Button variant="tint" icon="copy" onClick={() => add({ ...JSON.parse(JSON.stringify(base)), id: crypto.randomUUID(), name: `${base.name || role(base)} copy`, displayName: '', updatedAt: Date.now() })}>Copy {role(base)}</Button> : null}
      <Button variant="tint" icon="plus" onClick={() => add({ ...Object.fromEntries(SHARED_KEYS.filter(k => (base || {})[k]).map(k => [k, base[k]])), id: crypto.randomUUID(), name: 'New profile', workHistory: [], education: [], updatedAt: Date.now() })}>Start blank</Button></div>
  </Dialog>;
}

// ── The page ─────────────────────────────────────────────────────────────────────────────────────────────────────────
export function Profiles({ S, files, act, toast, go, route }) {
  const p = S.profiles.find(x => x.id === route.profile) || S.profiles.find(x => x.id === S.selectedProfile) || S.profiles[0];
  const [fold, setFold] = useState({}), [active, setActive] = useState('contact'), [pending, setPending] = useState(null), [drafts, setDrafts] = useState({});
  const [left, setLeft] = useState('pdf'), [newSkill, setNewSkill] = useState(''), [confirm, setConfirm] = useState(false), [renaming, setRenaming] = useState(false);
  const mid = useRef(null), [checking, setChecking] = useState(false);
  // Edits wait until the section's Save. One change saved alone still offers "apply to other profiles".
  const D = useDraft(async (patch, changes) => {
    // Languages: blank rows are dropped, and the "French (Fluent)" text copy other parts of JobFiller read is kept in step.
    if (patch.languages) { patch.languages = patch.languages.filter(l => String(l.language || '').trim()).map(l => ({ ...l, language: l.language.trim(), fluent: ['Native', 'Fluent'].includes(l.overall) }));
      patch.spokenLanguages = patch.languages.map(l => LANG()?.summary(l) || l.language);
      // Saving languages offers to apply the same additions, removals and levels to the other profiles.
      if (!changes.length) changes = [langChange(langsOf(p), patch.languages)].filter(Boolean); }
    return saveRef.current?.(patch, changes.length === 1 ? changes[0] : null);
  }), saveRef = useRef(null);
  useEffect(() => { if (!D.dirty) return; const stay = e => { e.preventDefault(); e.returnValue = ''; }; addEventListener('beforeunload', stay); return () => removeEventListener('beforeunload', stay); }, [D.dirty]);
  useEffect(() => { if (route.confirm && p) setChecking(true); }, [route.confirm, p?.id]); // eslint-disable-line
  useEffect(() => { setPending(null); setDrafts({}); setConfirm(false); setRenaming(false); setActive('contact'); D.discard(); if (mid.current) mid.current.scrollTop = 0; }, [p?.id]); // eslint-disable-line
  useEffect(() => { document.getElementById('pv-' + active)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [active]);
  if (!p) return <div className="grid h-full place-items-center p-10"><div className="grid max-w-sm justify-items-center gap-3 text-center"><Tile icon="user" tone="blue" size={52} round />
    <h1 className="m-0 text-2xl font-bold">Create your first profile</h1><p className="m-0 text-sm text-ink-3">Drop your CV and JobFiller learns your story in under a minute.</p><Button icon="upload" onClick={() => go('profiles/new')}>New profile</Button></div></div>;

  const file = fileFor(S, files, p), isPdf = file && /\.pdf$/i.test(file.name), mode = isPdf ? left : 'preview';
  // cur: the profile as edited (unsaved edits included); p: as saved.
  const cur = { ...p, ...Object.fromEntries(D.keys.map(k => [k, D.val(k, p[k])])) };
  const work = Array.isArray(cur.workHistory) ? cur.workHistory : [], edu = Array.isArray(cur.education) ? cur.education : [], skills = skillsOf(cur), others = S.profiles.filter(o => o.id !== p.id);
  const sent = S.applications.filter(a => a.profileId === p.id && !['In progress', 'Withdrawn'].includes(a.status)).length, isDefault = p.id === S.selectedProfile;
  const phone = splitPhone(cur.phone, cur.country);

  const save = async (patch, change) => {
    const before = await act.writeProfiles(ps => { const me = ps.find(x => x.id === p.id); if (me) { Object.assign(me, patch); me.updatedAt = Date.now(); } });
    if (!others.length || !change) toast(`${change?.label || 'Change'} saved`, () => put({ profiles: before }));
    else setPending({ change, before, k: Date.now() });
  };
  saveRef.current = save;
  const stage = (key, v, change) => D.stage(key, v, p[key] ?? '', change);
  // Required fields carry "*" and can't be emptied.
  const field = (key, label, icon, n, { validate, ...extra } = {}) => <TextField key={key} {...extra} label={REQUIRED[key] ? `${label} *` : label} icon={icon} value={cur[key] || ''} style={span(n)}
    validate={REQUIRED[key] ? v => !v ? `${REQUIRED[key]} is required` : validate?.(v) || '' : validate} onCommit={v => stage(key, v, { type: 'field', key, label, old: p[key] || '', now: v })}
    onChange={v => { const now = v.trim(); stage(key, now, { type: 'field', key, label, old: p[key] || '', now }); }} />;
  const missing = missingRequired(cur);
  const savedLangs = Array.isArray(p.languages) && p.languages.length ? p.languages : LANG()?.forProfile(p) || [];
  const langs = D.val('languages', savedLangs);
  const setLangs = list => D.stage('languages', list, savedLangs, null);
  const langIssue = langs.map(l => !String(l.language || '').trim() && l.overall ? 'Enter the language name' : String(l.language || '').trim() && !l.overall ? `Choose how well you speak ${l.language.trim()}` : '').find(Boolean) || '';
  const commitEntry = (list, i, key, v, label, typing) => {
    const arr = [...(list === 'workHistory' ? work : edu)], old = arr[i]?.[key], m = MATCH[list], e = { ...arr[i], [key]: v };
    if (key === 'current' && v) e.endDate = '';
    arr[i] = e;
    let checked; try { checked = globalThis.ApplyKitProfileModel.validateHistory(KIND[list], arr); } catch (x) { if (typing) { stage(list, arr, null); return; } toast(x.message.replace(/^(Work|Education) entry \d+: /, '')); return; }
    stage(list, checked, { type: 'entry', list, field: key, label, old: old ?? '', now: v, match: key === m ? old : arr[i][m] });
  };
  const commitDraft = (list, key, v) => {
    const d = { ...(drafts[list] || {}), [key]: v }; if (key === 'current' && v) d.endDate = '';
    const ready = list === 'workHistory' ? d.company || d.title : d.school || d.degree;
    if (!ready) { setDrafts(s => ({ ...s, [list]: d })); return; }
    let checked; try { checked = globalThis.ApplyKitProfileModel.validateHistory(KIND[list], [d, ...(list === 'workHistory' ? work : edu)]); } catch (x) { setDrafts(s => ({ ...s, [list]: d })); toast(x.message.replace(/^(Work|Education) entry \d+: /, '')); return; }
    setDrafts(s => ({ ...s, [list]: null })); stage(list, checked, null);
  };
  // One entry's Save writes that entry alone (the others keep their unsaved edits). When entries were added or removed,
  // the list as a whole is saved.
  const eq = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  // The saved list as edits see it: an edit re-checks the whole list (validateHistory tidies every entry), so entries are
  // compared with the saved ones tidied the same way.
  const savedList = list => { const raw = Array.isArray(p[list]) ? p[list] : []; try { return globalThis.ApplyKitProfileModel.validateHistory(KIND[list], raw); } catch { return raw; } };
  const stagedList = list => list === 'workHistory' ? work : edu;
  const entryDirty = (list, e) => D.has(list) && !savedList(list).some(x => eq(x, e));
  const reshaped = list => D.has(list) && stagedList(list).length !== savedList(list).length;
  const saveEntry = async (list, i) => {
    if (reshaped(list)) return D.save([list]);
    const staged = stagedList(list), next = savedList(list).map((x, j) => j === i ? staged[i] : x);
    await save({ [list]: next }, null);
    D.stage(list, staged, next);
  };
  const discardEntry = (list, i) => { if (reshaped(list)) return D.discard([list]); const saved = savedList(list); D.stage(list, stagedList(list).map((x, j) => j === i ? saved[i] : x), saved); };
  const removeEntry = (list, i) => stage(list, (list === 'workHistory' ? work : edu).filter((_, j) => j !== i), null);
  const setSkills = (next, change) => stage('technicalSkills', Array.isArray(p.technicalSkills) ? next : next.join(', '), change);
  const replaceFile = async f => { if (!f) return; try { const stored = await globalThis.ApplyKitResumeImport.store(f); const sel = { ...(S.resumeSelections || {}) }; delete sel[p.id];
    await chrome.storage.local.set({ resumeSelections: sel }); await act.saveProfile(p.id, { resumeId: stored.id }, `Now sending ${stored.name || f.name}`); setLeft('pdf'); } catch (e) { toast(e.message); } };

  const done = { contact: Boolean(p.email) && !missingRequired(p).length, summary: Boolean(p.jobTitle && p.summary), experience: work.length > 0 && work.every(e => e.title && e.company && e.startDate),
    education: edu.length > 0 && edu.every(e => e.school && (e.degree || e.degreeLevel)), skills: skills.length >= 3, languages: savedLangs.some(l => l.language && l.overall), links: Boolean(p.linkedin) };
  const nDone = Object.values(done).filter(Boolean).length;
  const defs = [
    ['contact', 'Contact', 'user', 'How employers reach you', [[p.firstName, p.lastName].filter(Boolean).join(' '), p.email, p.city].filter(Boolean).join(' · ')],
    ['summary', 'Headline & summary', 'pen', 'The first thing a recruiter reads', p.jobTitle || ''],
    ['experience', 'Experience', 'bag', `${work.length} position${work.length === 1 ? '' : 's'}`, `${work.length} position${work.length === 1 ? '' : 's'} · ${work.map(e => e.company).filter(Boolean).slice(0, 4).join(', ')}`],
    ['education', 'Education', 'cap', `${edu.length} school${edu.length === 1 ? '' : 's'}`, edu.map(e => [levelOf(e), e.school].filter(Boolean).join(' · ')).join(', ')],
    ['skills', 'Skills', 'code', `${skills.length} skill${skills.length === 1 ? '' : 's'}`, skills.slice(0, 8).join(', ')],
    ['languages', 'Languages', 'globe', 'The languages you speak, and how well', langs.filter(l => l.language).map(l => LANG()?.summary(l) || l.language).join(', ')],
    ['links', 'Links', 'link', 'LinkedIn, GitHub, portfolio', [p.linkedin, p.github].filter(Boolean).join(' · ')]];
  const allFolded = defs.every(([k]) => fold[k]);
  const toggle = k => setFold(f => ({ ...f, [k]: !f[k] }));
  const entryHead = (list, e) => list === 'workHistory' ? [e.title, e.company].filter(Boolean).join(' · ') || 'Position' : e.school || 'School';
  const mini = [];
  for (const [k, title] of defs) { mini.push({ id: k, label: title, sub: false, tone: TONE[k], folded: Boolean(fold[k]), done: done[k] });
    if (!fold[k] && (k === 'experience' || k === 'education')) (k === 'experience' ? work : edu).forEach((e, i) => mini.push({ id: `${k === 'experience' ? 'work' : 'education'}-${i}`, label: entryHead(k === 'experience' ? 'workHistory' : 'education', e), sub: true, tone: TONE[k] })); }
  const parentOf = a => /^work-/.test(a) ? 'experience' : /^education-/.test(a) ? 'education' : a;
  const goTo = id => { const run = () => { const m = mid.current, el = document.getElementById('sec-' + id); if (m && el) m.scrollTo({ top: el.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop - 16, behavior: 'smooth' }); setActive(id); };
    if (fold[id]) { setFold(f => ({ ...f, [id]: false })); setTimeout(run, 30); } else run(); };
  const onScroll = e => { const m = e.currentTarget, top = m.getBoundingClientRect().top; let cur = 'contact';
    for (const el of m.querySelectorAll('[data-sec]')) if (el.getBoundingClientRect().top - top <= 90) cur = el.getAttribute('data-sec');
    if (m.scrollTop + m.clientHeight >= m.scrollHeight - 4) cur = 'links'; if (cur !== active) setActive(cur); };
  const entries = (list, label) => { const arr = list === 'workHistory' ? work : edu, kind = KIND[list], draft = drafts[list];
    return <>{draft ? <Entry kind={kind} e={draft} i="new" draft commit={(k, v) => commitDraft(list, k, v)} remove={() => setDrafts(s => ({ ...s, [list]: null }))} onFold={() => {}} /> : null}
      {arr.map((e, i) => <Entry key={i} kind={kind} e={e} i={i} folded={fold[`${kind}-${i}`]} onFold={() => toggle(`${kind}-${i}`)} commit={(k, v, l, typing) => commitEntry(list, i, k, v, l, typing)} remove={() => removeEntry(list, i)}
        dirty={entryDirty(list, e)} onSave={() => saveEntry(list, i)} onDiscard={() => discardEntry(list, i)} />)}
      {!draft ? <button type="button" onClick={() => setDrafts(s => ({ ...s, [list]: list === 'workHistory' ? { country: p.country || '' } : { country: p.country || '' } }))}
        className="flex h-11 items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-dashed border-[color:var(--ac)] text-[13.5px] font-semibold text-[color:var(--ac)] opacity-90 transition hover:bg-[color:var(--acs)] hover:opacity-100"><Icon name="plus" size={14} strokeWidth={2} />{label}</button> : null}</>; };

  return <div className="relative flex h-full min-w-0 flex-col">
    <header className="flex min-h-[68px] flex-none flex-wrap items-center gap-2.5 border-b border-[#EEEFF1] bg-white px-6 py-3 max-md:px-4">
      <Avatar person={p} size={40} />
      <div className="ml-1 min-w-[180px] flex-1">{renaming ? <TextField label="Profile name" icon="pen" value={p.displayName || role(p)} autoFocus className="max-w-[360px]" onCommit={v => { setRenaming(false); save({ displayName: v }, null); }} />
        : <><div className="flex items-center gap-2"><span className="truncate text-[19px] font-bold tracking-[-.01em]">{role(p)}</span>
          <IconButton icon="pen" label="Rename this profile" size={28} onClick={() => setRenaming(true)} />{isDefault ? <span className="inline-flex h-[22px] items-center rounded-full bg-[#FFF5DD] px-2 text-[11.5px] font-semibold text-[#8A5A00]">Default</span> : null}</div>
        <div className="mt-0.5 truncate text-[12.5px] text-ink-3">{[[p.firstName, p.lastName].filter(Boolean).join(' '), nDone === defs.length ? 'complete' : `${nDone} of ${defs.length} sections complete`, `sent ${sent} time${sent === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</div></>}</div>
      <div className="flex flex-wrap items-center gap-2.5 max-sm:w-full">
      <Button variant="tint" icon={allFolded ? 'chevron' : 'chevronUp'} onClick={() => setFold(allFolded ? {} : Object.fromEntries(defs.map(([k]) => [k, true])))}>{allFolded ? 'Expand all' : 'Collapse all'}</Button>
      {!isDefault ? <Button variant="tint" icon="star" onClick={() => act.setDefault(p)}>Make default</Button> : null}
      <label className="inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[11px] bg-tint px-4 text-sm font-semibold hover:bg-tint-2"><Icon name="upload" size={15} strokeWidth={2} />{file ? 'Replace CV' : 'Attach CV'}
        <input type="file" accept=".pdf,.doc,.docx" className="sr-only" onChange={e => { const f = e.target.files[0]; e.target.value = ''; replaceFile(f); }} /></label>
      <IconButton icon="copy" label="Duplicate this profile" onClick={async () => { if (!globalThis.ApplyKitPlans?.canAddProfile(entOf(S), S.profiles.length)) { toast(`The free plan keeps ${entOf(S).profiles} profiles. Premium has no limit.`); go('account'); return; } const nid = await act.addProfile({ ...JSON.parse(JSON.stringify(p)), id: crypto.randomUUID(), name: `${p.name || role(p)} copy`, displayName: '', updatedAt: Date.now() }); go('profiles/' + encodeURIComponent(nid)); }} />
      <IconButton icon="trash" tone="bad" label="Delete this profile" onClick={() => setConfirm(true)} /></div></header>
    {!p.confirmedAt && !confirm ? <div className="flex flex-wrap items-center gap-3 bg-[#FFF7EC] px-6 py-2.5 max-md:px-4"><Tile icon="check" tone="amber" size={28} />
      <span className="min-w-[200px] flex-1 text-sm"><b>Check what JobFiller fills in.</b> <span className="text-ink-2">Confirm your details and the answers to common questions, so every application is right.</span></span>
      <Button size="sm" onClick={() => setChecking(true)}>Review &amp; confirm</Button></div> : null}
    <ConfirmProfile open={checking} p={p} S={S} act={act} onClose={() => { setChecking(false); if (route.confirm) go('profiles/' + encodeURIComponent(p.id)); }} onEdit={k => setTimeout(() => goTo(k), 50)} />
    {confirm ? <div className="flex flex-wrap items-center gap-3 bg-bad-wash px-6 py-2.5"><span className="flex-1 text-sm"><b>Delete {role(p)}?</b> Its CV file stays in your library and applications keep their history.</span>
      <Button variant="tint" size="sm" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="danger" size="sm" onClick={async () => { await act.removeProfile(p.id); go('profiles'); }}>Delete</Button></div> : null}

    <div className="flex min-h-0 flex-1">
      <section aria-label="CV" className="w-[380px] flex-none overflow-y-auto border-r border-[#E6E8EC] bg-[#EEF0F3] px-5 pb-10 pt-4 max-xl:hidden">
        <div className="mb-3 flex items-center gap-2">
          {isPdf ? <Segmented size="sm" label="Show" value={mode} onChange={setLeft} options={[{ value: 'pdf', label: 'Your PDF', icon: 'doc' }, { value: 'preview', label: 'Preview', icon: 'spark' }]} />
            : <span className="text-xs font-semibold text-ink-3">Preview from this profile</span>}
          <span className="flex-1" />{file ? <IconButton icon="download" label="Download the CV" size={30} onClick={() => globalThis.ApplyKitResumeImport.download(file.id).catch(e => toast(e.message))} /> : null}</div>
        {mode === 'pdf' ? <><PdfPages fileId={file.id} /><p className="mb-0 mt-2.5 text-center text-[11.5px] text-ink-4">{file.name} · what employers receive</p></>
          : <><Preview p={cur} active={active} /><p className="mb-0 mt-2.5 text-center text-[11.5px] text-ink-4">{file ? 'Preview of this profile’s content' : 'No CV attached yet. Attach the PDF employers receive.'}</p></>}
      </section>

      <div className="relative min-w-0 flex-1">
        <main ref={mid} onScroll={onScroll} className="absolute inset-0 overflow-y-auto pb-40 pl-6 pr-[66px] pt-[18px] max-md:px-4">
          <div className="mx-auto grid max-w-[820px] grid-cols-[minmax(0,1fr)] gap-3.5">
            {defs.map(([k, title, icon, note, foldedNote]) => <Section key={k} id={k} title={title} icon={icon} note={fold[k] ? foldedNote : note} folded={fold[k]} onFold={() => toggle(k)} missing={!done[k]}>
              {k === 'contact' ? <Grid cols={6}>
                {field('firstName', 'First name', 'user', 2)}{field('lastName', 'Last name', 'user', 2)}{field('preferredName', 'Preferred name', 'user', 2)}
                {field('email', 'Email', 'mail', 6, { type: 'email', validate: emailOk })}
                <Select label="Country code" icon="phone" style={span(2)} value={phone.country} options={Object.keys(DIAL).map(n => ({ value: n, label: `+${DIAL[n]}`, desc: n, country: n }))}
                  onChange={c => { const now = `+${DIAL[c]} ${phone.rest}`.trim(); stage('phone', now, { type: 'field', key: 'phone', label: 'Phone', old: p.phone || '', now }); }} />
                <TextField label="Phone *" icon="phone" type="tel" style={span(4)} value={phone.rest} validate={v => !v ? 'Phone is required' : ''} onCommit={v => { const now = phone.code ? `+${phone.code} ${v}`.trim() : v; stage('phone', now, { type: 'field', key: 'phone', label: 'Phone', old: p.phone || '', now }); }}
                  onChange={v => { const now = phone.code ? `+${phone.code} ${v.trim()}`.trim() : v.trim(); stage('phone', now, { type: 'field', key: 'phone', label: 'Phone', old: p.phone || '', now }); }} />
                <Select label="Country you live in" icon="globe" style={span(3)} value={cur.country || ''} options={countryOpts(cur.country)} onChange={v => stage('country', v, { type: 'field', key: 'country', label: 'Country', old: p.country || '', now: v })} />
                {field('city', 'City', 'pin', 3)}{field('address', 'Street address', 'home', 6)}{field('state', 'Province / state', 'pin', 3)}{field('postalCode', 'Postal code', 'pin', 3)}</Grid>
              : k === 'summary' ? <Grid cols={6}>{field('jobTitle', 'Headline · current title', 'spark', 3)}{field('currentCompany', 'Current company', 'building', 3)}{field('summary', 'Summary', 'pen', 6, { multiline: true, rows: 4 })}</Grid>
              : k === 'experience' ? entries('workHistory', 'Add a position')
              : k === 'education' ? entries('education', 'Add a school')
              : k === 'languages' ? <div className="grid gap-2.5">
                {langs.map((l, i) => <div key={i} className="flex flex-wrap items-center gap-2.5">
                  <TextField label="Language" icon="globe" className="min-w-[200px] flex-1" value={l.language || ''} onCommit={v => setLangs(langs.map((x, j) => j === i ? { ...x, language: v } : x))} onChange={v => setLangs(langs.map((x, j) => j === i ? { ...x, language: v.trim() } : x))} />
                  <Select label="How well" icon="star" className="w-[220px] max-sm:w-[calc(100%-46px)]" value={l.overall || ''} options={PROFICIENCY.map(v => ({ value: v, label: v }))}
                    onChange={v => setLangs(langs.map((x, j) => j === i ? { ...x, overall: v } : x))} />
                  <IconButton icon="trash" tone="bad" label={`Remove ${l.language || 'this language'}`} onClick={() => setLangs(langs.filter((_, j) => j !== i))} /></div>)}
                {!langs.length ? <p className="m-0 text-sm text-ink-4">No languages yet. Many applications ask which languages you speak.</p> : null}
                <button type="button" onClick={() => setLangs([...langs, { language: '', overall: '', fluent: false, reading: '', speaking: '', writing: '', listening: '' }])}
                  className="flex h-11 items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-dashed border-[color:var(--ac)] text-[13.5px] font-semibold text-[color:var(--ac)] opacity-90 transition hover:bg-[color:var(--acs)] hover:opacity-100"><Icon name="plus" size={14} strokeWidth={2} />Add a language</button></div>
              : k === 'skills' ? <>
                <div className="flex flex-wrap gap-2">{skills.map(s => <span key={s} className="inline-flex h-[30px] items-center gap-1 rounded-full bg-[color:var(--acs)] pl-3 pr-1 text-[13px] font-semibold text-[color:var(--ac)]">{s}
                  <button type="button" aria-label={'Remove ' + s} onClick={() => setSkills(skills.filter(x => x !== s), { type: 'skill', skill: s, add: false })} className="grid h-[22px] w-[22px] place-items-center rounded-full hover:bg-black/5"><Icon name="x" size={9} strokeWidth={2} /></button></span>)}
                  {!skills.length ? <span className="text-sm text-ink-4">No skills yet.</span> : null}</div>
                <TextField label="Add a skill, then Return" icon="plus" value={newSkill} className="max-w-[360px]" onChange={setNewSkill}
                  onCommit={v => { const s = v.trim(); setNewSkill(''); if (s && !skills.some(x => x.toLowerCase() === s.toLowerCase())) setSkills([...skills, s], { type: 'skill', skill: s, add: true }); }} /></>
              : <Grid cols={6}>{field('linkedin', 'LinkedIn', 'link', 6, { type: 'url', hint: 'linkedin.com/in/…' })}{field('github', 'GitHub', 'code', 3, { type: 'url' })}{field('portfolio', 'Portfolio or website (optional)', 'globe', 3, { type: 'url' })}</Grid>}
              {(k === 'experience' || k === 'education') && !reshaped(SECTION_KEYS[k][0]) ? null : <SaveBar draft={D} only={SECTION_KEYS[k]} blocked={k === 'contact' ? needs(missing) : k === 'languages' ? langIssue : ''} className="border-t border-[#F1F2F4] pt-3" />}
            </Section>)}
          </div>
        </main>

        <nav aria-label="Contents" className="group absolute right-4 top-5 z-20 max-md:hidden">
          <div aria-hidden="true" className="flex flex-col items-end gap-2 rounded-xl px-2 py-3 transition-opacity group-focus-within:opacity-0 group-hover:opacity-0">
            {mini.map(m => { const on = active === m.id, par = !m.sub && parentOf(active) === m.id && !on;
              return <span key={m.id} className="block h-[3px] rounded-sm transition-all" style={{ width: (m.sub ? 12 : 22) + (on ? 10 : 0), background: on || par ? TONES[m.tone][0] : m.sub ? '#E0E3E8' : '#CDD1D8', opacity: m.folded ? .45 : 1 }} />; })}</div>
          <div className="pointer-events-none absolute right-0 top-0 w-[262px] origin-top-right translate-x-2 scale-[.98] rounded-2xl bg-white p-2.5 opacity-0 shadow-pop transition group-focus-within:pointer-events-auto group-focus-within:translate-x-0 group-focus-within:scale-100 group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:translate-x-0 group-hover:scale-100 group-hover:opacity-100">
            <div className="flex items-center gap-2 px-2 pb-2 pt-1"><span className="flex-1 text-[11px] font-bold uppercase tracking-[.08em] text-ink-4">Contents</span><span className="text-[11.5px] text-ink-3">{nDone} of {defs.length} complete</span></div>
            <div className="mx-2 mb-2 h-1 overflow-hidden rounded-sm bg-[#ECEDEF]"><div className="h-1 rounded-sm bg-good transition-all" style={{ width: `${Math.round(nDone / defs.length * 100)}%` }} /></div>
            {mini.map(m => { const on = active === m.id || (!m.sub && parentOf(active) === m.id), c = TONES[m.tone][0];
              return <button key={m.id} type="button" aria-current={active === m.id ? 'location' : undefined} onClick={() => goTo(m.id)}
                className={cx('flex w-full items-center gap-2.5 rounded-lg px-2 text-left text-[13px] text-ink-2 hover:bg-[#F3F5F8]', m.sub ? 'h-7 pl-[26px] text-[12.5px]' : 'h-8', on && 'bg-[#F6F7F9] font-semibold')} style={on ? { color: c } : undefined}>
                <span className="h-2 w-2 flex-none rounded-full" style={m.sub ? { boxShadow: `inset 0 0 0 1.5px ${c}` } : { background: c }} />
                <span className="min-w-0 flex-1 truncate">{m.label}</span>
                {m.folded ? <span className="text-[11px] font-normal text-ink-5">folded</span> : null}
                {!m.sub && m.done ? <Icon name="check" size={13} strokeWidth={2.2} className="text-good" /> : !m.sub ? <span role="img" aria-label="Needs details" className="h-[7px] w-[7px] flex-none rounded-full bg-warn-dot" /> : null}</button>; })}</div>
        </nav>
        {pending ? <ApplyBar key={pending.k} pending={pending} me={p} others={others} act={act} toast={toast} close={() => setPending(null)} /> : null}
      </div>
    </div>
  </div>;
}
