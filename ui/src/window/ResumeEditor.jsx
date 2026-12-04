// One résumé: its name, its file, and what's on the paper in four tabs (Contact · Experience · Education · Skills). Contact
// details are shared: editing them here also updates the other résumés that held the same value. Saves as you go, with Undo.
import { useEffect, useState } from 'react';
import { Button, Card, Chip, Grid, Icon, IconButton, List, Row, Segmented, Select, Switch, SwitchField, TextField, Tile, span } from '../components/index.js';
import { COUNTRIES } from '../lib/flags.js';
import { cx } from '../lib/cx.js';
import { PM, fileFor, range, role } from './data.js';
import { Thumb } from './bits.jsx';

const WORK = [['company', 'Company', 'building', 3], ['title', 'Title', 'bag', 3], ['location', 'Location', 'pin', 2], ['startDate', 'Start (YYYY-MM)', 'calendar', 2], ['endDate', 'End (YYYY-MM)', 'calendar', 2]];
const EDU = [['school', 'School', 'cap', 3], ['degree', 'Degree', 'doc', 3], ['fieldOfStudy', 'Field of study', 'code', 2], ['startDate', 'Start (YYYY-MM)', 'calendar', 2], ['endDate', 'End (YYYY-MM)', 'calendar', 2]];
const BLANK = { work: { company: '', title: '', location: '', startDate: '', endDate: '', current: false, description: '' }, education: { school: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '' } };
const TABS = [{ value: 'contact', label: 'Contact', icon: 'user' }, { value: 'work', label: 'Experience', icon: 'bag' }, { value: 'education', label: 'Education', icon: 'cap' }, { value: 'skills', label: 'Skills', icon: 'code' }];
const emailOk = v => !v ? 'Email can’t be empty' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email address' : '';
const sortNewest = list => { const at = (v, end) => { const m = /^(\d{4})(?:-(\d{2}))?/.exec(v || ''); return m ? +m[1] * 12 + ((m[2] ? +m[2] : end ? 12 : 1) - 1) : null; };
  return list.map((e, i) => ({ e, i })).sort((a, b) => (Number(!!b.e.current) - Number(!!a.e.current)) || ((at(b.e.endDate, true) ?? 1e9) - (at(a.e.endDate, true) ?? 1e9)) || ((at(b.e.startDate) ?? 0) - (at(a.e.startDate) ?? 0)) || a.i - b.i).map(x => x.e); };

function Entry({ kind, entry, index, list, open, onOpen, onClose, save, isDraft }) {
  const schema = kind === 'work' ? WORK : EDU, key = kind === 'work' ? 'workHistory' : 'education';
  const [d, setD] = useState({ ...entry, description: entry.description || (Array.isArray(entry.bullets) ? entry.bullets.join('\n') : '') }), [err, setErr] = useState('');
  const title = kind === 'work' ? [entry.title, entry.company].filter(Boolean).join(' · ') : entry.school || entry.degree;
  const sub = kind === 'work' ? [range(entry), entry.location].filter(Boolean).join(' · ') : [[entry.degree, entry.fieldOfStudy].filter(Boolean).join(', '), range(entry)].filter(Boolean).join(' · ');
  const commit = async (next, close) => {
    const e = { ...entry, ...next, ...(next.current ? { endDate: '' } : {}) };
    if (isDraft && !Object.values(next).some(v => v && v !== false)) { if (close) onClose(); return; }
    const all = isDraft ? [e, ...list] : list.map((x, j) => j === index ? e : x);
    try { const checked = globalThis.ApplyKitProfileModel.validateHistory(kind, all); setErr(''); await save({ [key]: close ? sortNewest(checked) : checked }, kind === 'work' ? 'Saved position' : 'Saved education'); if (close) onClose(); }
    catch (x) { const m = x.message.replace(/^(Work|Education) entry \d+: /, ''); setErr(m[0].toUpperCase() + m.slice(1)); }
  };
  const set = (k, v) => { const next = { ...d, [k]: v }; setD(next); return next; };
  const head = <Row icon={kind === 'work' ? 'bag' : 'cap'} tone={kind === 'work' ? 'blue' : 'amber'} title={title || (kind === 'work' ? 'New position' : 'New school')} desc={sub || 'Add dates'} onClick={() => open ? onClose() : onOpen()}>
    {!entry.startDate && title ? <Chip tone="warn">Check dates</Chip> : null}<Icon name="chevron" size={14} className={cx('text-ink-4 transition-transform', open && 'rotate-180')} /></Row>;
  if (!open) return head;
  return <div>{head}<div className="border-b border-[#F1F2F4] bg-[#FAFBFC] px-4 pb-4 pt-2"><Grid cols={6}>
    {schema.filter(([k]) => !(k === 'endDate' && d.current)).map(([k, label, icon, n]) => <TextField key={k} label={label} icon={icon} value={d[k] || ''} style={span(n)} onChange={v => set(k, v)} onCommit={v => commit(set(k, v))} />)}
    {kind === 'work' ? <SwitchField label="I work here now" icon="clock" checked={Boolean(d.current)} style={span(d.current ? 4 : 2)} onChange={v => commit(set('current', v))} /> : null}
    <TextField multiline label={kind === 'work' ? 'What you did, one point per line' : 'Notes (optional)'} icon="pen" value={d.description} style={span(6)} onChange={v => set('description', v)} onCommit={v => commit(set('description', v))} /></Grid>
    {err ? <p role="alert" className="mb-0 mt-3 text-[13px] text-bad">{err}</p> : null}
    <div className="mt-3 flex justify-end gap-2">{!isDraft ? <Button variant="danger" size="sm" icon="trash" onClick={() => { save({ [key]: list.filter((_, j) => j !== index) }, kind === 'work' ? 'Removed position' : 'Removed education'); onClose(); }}>Remove</Button> : null}
      <Button size="sm" onClick={() => commit(d, true)}>Done</Button></div></div></div>;
}

export function ResumeEditor({ S, files, act, toast, go, id, focus }) {
  const p = S.profiles.find(x => x.id === id);
  const [tab, setTab] = useState(() => /^education/.test(focus) ? 'education' : /^work/.test(focus) ? 'work' : 'contact');
  const [open, setOpen] = useState(focus || ''), [adding, setAdding] = useState(''), [confirm, setConfirm] = useState(false);
  useEffect(() => { if (focus) setTimeout(() => document.getElementById('entry-' + focus)?.scrollIntoView({ block: 'center' }), 60); }, [focus]);
  const back = <Button variant="quiet" size="sm" icon="chevronLeft" className="justify-self-start" onClick={() => go('resumes')}>Résumés</Button>;
  if (!p) return <div className="grid gap-4">{back}<p className="text-sm text-ink-3">This résumé no longer exists.</p></div>;
  const save = (patch, msg, opt) => act.saveProfile(p.id, patch, msg, opt), shared = (k, v, l) => save({ [k]: v }, `Changed ${l.toLowerCase()}`, { shared: true });
  const file = fileFor(S, files, p), isDefault = p.id === S.selectedProfile, used = S.applications.filter(a => a.profileId === p.id && a.status !== 'In progress').length;
  const derived = PM().label({ ...p, displayName: '' }), others = S.profiles.filter(x => x.id !== p.id);
  const sameEverywhere = keys => others.length > 0 && others.every(o => keys.every(k => String(o[k] ?? '') === String(p[k] ?? '')));
  const sharedChip = keys => others.length ? <Chip>{sameEverywhere(keys) ? 'Same in all résumés' : 'Differs in other résumés'}</Chip> : null;
  const useFile = async fid => { const sel = { ...(S.resumeSelections || {}) }; delete sel[p.id]; await chrome.storage.local.set({ resumeSelections: sel }); await save({ resumeId: fid }, `Now sending ${files.find(r => r.id === fid)?.name || 'that file'}`); };
  const replace = async f => { if (!f) return; try { const stored = await globalThis.ApplyKitResumeImport.store(f); await useFile(stored.id); } catch (e) { toast(e.message); } };
  const field = (k, label, icon, n = 3, extra = {}) => <TextField key={k} label={label} icon={icon} value={p[k] || ''} style={span(n)} onCommit={v => shared(k, v, label)} {...extra} />;
  const work = Array.isArray(p.workHistory) ? p.workHistory : [], edu = Array.isArray(p.education) ? p.education : [];
  const entries = (kind, list) => <List>
    {adding === kind ? <Entry key="draft" kind={kind} entry={BLANK[kind]} index={-1} list={list} open isDraft onOpen={() => {}} onClose={() => setAdding('')} save={save} /> : null}
    {list.map((e, i) => <div key={i} id={`entry-${kind}-${i}`}><Entry kind={kind} entry={e} index={i} list={list} open={open === `${kind}-${i}`} onOpen={() => setOpen(`${kind}-${i}`)} onClose={() => setOpen('')} save={save} /></div>)}
    {adding !== kind ? <Row icon="plus" tone="blue" title={kind === 'work' ? 'Add a position' : 'Add education'} onClick={() => { setAdding(kind); setOpen(''); }} /> : null}</List>;
  const content = {
    contact: <div className="grid gap-4">
      <Card tone="blue" icon="user" title="Contact" action={sharedChip(['firstName', 'lastName', 'email', 'phone'])}><Grid cols={6}>
        {field('firstName', 'First name', 'user', 3, { validate: v => v ? '' : 'First name can’t be empty' })}{field('lastName', 'Last name', 'user', 3, { validate: v => v ? '' : 'Last name can’t be empty' })}
        {field('preferredName', 'Preferred name (optional)', 'user')}{field('email', 'Email', 'mail', 3, { type: 'email', validate: emailOk })}{field('phone', 'Phone', 'phone', 4, { type: 'tel' })}
        <Select label="Phone type" icon="phone" style={span(2)} value={p.phoneType || ''} options={['Mobile', 'Home', 'Work'].map(v => ({ value: v, label: v }))} onChange={v => shared('phoneType', v, 'Phone type')} /></Grid></Card>
      <Card tone="green" icon="pin" title="Address" action={sharedChip(['address', 'city', 'state', 'postalCode', 'country'])}><Grid cols={6}>
        {field('address', 'Street', 'pin', 4)}{field('address2', 'Apt, suite or unit', 'pin', 2)}{field('city', 'City', 'pin', 2)}{field('state', 'Province / state', 'pin', 2)}{field('postalCode', 'Postal code', 'pin', 2)}
        <Select label="Country" icon="globe" style={span(6)} value={p.country || ''} options={COUNTRIES.map(n => ({ value: n, label: n, country: n }))} onChange={v => shared('country', v, 'Country')} /></Grid></Card>
      <Card tone="violet" icon="link" title="Links" action={sharedChip(['linkedin', 'github', 'portfolio'])}><Grid cols={6}>
        {field('linkedin', 'LinkedIn', 'link', 6, { type: 'url', hint: 'https://' })}{field('github', 'GitHub', 'code', 3, { type: 'url' })}{field('portfolio', 'Website', 'globe', 3, { type: 'url' })}</Grid></Card></div>,
    work: <div className="grid gap-4">
      <Card tone="blue" icon="bag" title="Headline" action={<Chip>Only in this résumé</Chip>}><Grid cols={6}>
        <TextField label="Current title" icon="bag" style={span(3)} value={p.jobTitle || ''} onCommit={v => save({ jobTitle: v }, 'Changed current title')} />
        <TextField label="Current company" icon="building" style={span(3)} value={p.currentCompany || ''} onCommit={v => save({ currentCompany: v }, 'Changed current company')} />
        <TextField label="Years of experience" icon="clock" style={span(2)} type="number" value={p.yearsOfExperience || ''} validate={v => v && !(Number(v) >= 0) ? 'Years should be a number' : ''} onCommit={v => save({ yearsOfExperience: v }, 'Changed years of experience')} />
        <TextField multiline label="Summary employers read first" icon="pen" style={span(6)} value={p.summary || ''} onCommit={v => save({ summary: v }, 'Changed summary')} /></Grid></Card>
      <Card tone="blue" icon="bag" title="Experience" action={<Chip>{work.length} position{work.length === 1 ? '' : 's'}</Chip>}>{entries('work', work)}</Card></div>,
    education: <Card tone="amber" icon="cap" title="Education" action={<Chip>Only in this résumé</Chip>}>{entries('education', edu)}</Card>,
    skills: <Card tone="teal" icon="code" title="Skills" action={<Chip>Only in this résumé</Chip>}>
      <TextField multiline label="Skills, separated by commas" icon="code" value={Array.isArray(p.technicalSkills) ? p.technicalSkills.join(', ') : p.technicalSkills || ''} onCommit={v => save({ technicalSkills: v }, 'Changed skills')} />
      <p className="mb-0 mt-3 text-[13px] text-ink-3">Years of professional use are set in Profile → All facts → Technology experience.</p></Card>,
  };
  return <div className="grid gap-5">{back}
    <div className="flex flex-wrap items-center gap-4">
      <div className="min-w-[280px] flex-1"><TextField label="Name of this résumé, shown everywhere" icon="doc" value={p.displayName || derived} onCommit={v => { const name = v === derived ? '' : v; if (name !== (p.displayName || '')) save({ displayName: name }, name ? `Renamed to ${name}` : `Named ${derived} again`); }} />
        <p className="m-0 mt-1.5 px-1 text-xs text-ink-3">{isDefault ? 'Default for new applications' : 'Not the default'} · sent {used} time{used === 1 ? '' : 's'}</p></div>
      <label className="flex items-center gap-2.5 text-sm font-medium"><Switch checked={isDefault} disabled={isDefault} onChange={() => act.setDefault(p)} label="Default for new applications" />Default</label>
      <Button variant="tint" icon="copy" onClick={async () => { const nid = await act.addProfile({ ...JSON.parse(JSON.stringify(p)), id: crypto.randomUUID(), name: `${p.name || role(p)} copy`, updatedAt: Date.now() }); go('resume/' + encodeURIComponent(nid)); }}>Duplicate</Button>
      <Button variant="danger" icon="trash" onClick={() => setConfirm(true)}>Delete…</Button></div>
    {confirm ? <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-bad-wash px-4 py-3"><span className="flex-1 text-sm"><b>Delete {role(p)}?</b> Its file stays in your library. Applications keep their history.</span>
      <Button variant="tint" size="sm" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="danger" size="sm" onClick={async () => { await act.removeProfile(p.id); go('resumes'); }}>Delete</Button></div> : null}
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_240px]">
      <div className="grid gap-4">
        <Card tone="gray" icon="doc" title="Résumé file"><div className="flex flex-wrap items-center gap-3">
          {file ? <Thumb fileId={file.id} className="h-[62px] w-[48px] flex-none" /> : <Tile icon="doc" tone="gray" size={48} />}
          <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-sm">{file ? file.name : 'No file yet'}</b><span className="text-[13px] text-ink-3">{file ? [file.size ? Math.max(1, Math.round(file.size / 1024)) + ' KB' : '', file.updatedAt ? 'added ' + new Date(file.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''].filter(Boolean).join(' · ') : 'Attach the file employers receive.'}</span></span>
          {file ? <Button variant="tint" size="sm" onClick={() => globalThis.ApplyKitResumeImport.download(file.id).catch(e => toast(e.message))}>Download</Button> : null}
          <label className="inline-flex h-[34px] cursor-pointer items-center gap-2 rounded-[10px] bg-accent px-3 text-[13px] font-semibold text-white hover:bg-accent-2"><Icon name="upload" size={14} strokeWidth={2} />{file ? 'Replace…' : 'Attach…'}
            <input type="file" accept=".pdf,.doc,.docx" className="sr-only" onChange={e => { const f = e.target.files[0]; e.target.value = ''; replace(f); }} /></label></div>
          {files.filter(r => r.id !== file?.id).length ? <Select className="mt-3" label="Or use a file you already added" icon="doc" value="" options={files.filter(r => r.id !== file?.id).map(r => ({ value: r.id, label: r.name, icon: 'doc', tone: 'gray' }))} onChange={useFile} /> : null}</Card>
        <Segmented label="Résumé parts" value={tab} onChange={setTab} options={TABS.map(t => ({ ...t, label: t.label + (t.value === 'work' ? ` ${work.length}` : t.value === 'education' ? ` ${edu.length}` : '') }))} />
        {content[tab]}</div>
      <aside className="sticky top-6 hidden lg:grid gap-2" aria-label="What employers receive"><span className="px-1 text-xs font-semibold uppercase tracking-[.06em] text-ink-4">What employers receive</span>
        <Thumb fileId={file && /\.pdf$/i.test(file.name) ? file.id : ''} person={p} className="aspect-[8.5/11] w-full" /></aside>
    </div></div>;
}
