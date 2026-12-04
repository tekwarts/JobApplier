// Résumés: a gallery of paper — each résumé's real first page, its name, how often you sent it, what's missing. Tick two to
// compare. "Which résumé fits?" takes a job title, a link or a pasted description and names the one ApplyKit would send.
import { useEffect, useRef, useState } from 'react';
import { Button, Chip, Icon, IconButton, Switch, TextField, Tile, useToast } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { FM, PM, fileFor, profileOf, range, role } from './data.js';
import { Dialog, PageTitle, Thumb } from './bits.jsx';

const SHARED_KEYS = ['firstName', 'lastName', 'preferredName', 'email', 'phone', 'phoneType', 'address', 'address2', 'city', 'state', 'postalCode', 'country', 'linkedin', 'github', 'portfolio', 'photo'];
const sentHistory = S => S.applications.filter(a => a.profileId && a.jobTitle && a.status && !['In progress', 'Withdrawn'].includes(a.status)).map(a => ({ title: a.jobTitle, profileId: a.profileId, kind: 'sent', at: a.appliedAt || a.updatedAt }));
const stats = (S, p) => ({ sent: S.applications.filter(a => a.profileId === p.id && !['In progress', 'Withdrawn'].includes(a.status)).length, talks: S.applications.filter(a => a.profileId === p.id && ['Interview', 'Offer'].includes(a.status)).length });

export function AddResume({ open, onClose, S, act, go }) {
  const [busy, setBusy] = useState(''), [err, setErr] = useState(''), [over, setOver] = useState(false), base = profileOf(S);
  const add = async p => { const id = await act.addProfile(p); onClose(); go('resume/' + encodeURIComponent(id)); };
  const read = async file => {
    if (!file) return; setErr(''); setBusy(`Reading ${file.name}…`);
    try { const { draft } = await globalThis.ApplyKitResumeImport.read(file); await add(draft); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  return <Dialog open={open} onClose={onClose} title="Add a résumé">
    <label onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); read(e.dataTransfer?.files?.[0]); }}
      className={cx('flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-[1.5px] border-dashed px-6 py-9 text-center transition', over ? 'border-accent bg-accent-wash' : 'border-[#D3D6DC] hover:border-line-hover')}>
      <Tile icon="upload" tone="blue" size={48} round /><b className="text-[15px]">{busy || 'Drop a PDF'}</b><span className="text-[13px] text-ink-3">or click to choose. It’s read on this computer.</span>
      <input type="file" accept=".pdf,.doc,.docx" className="sr-only" onChange={e => { const f = e.target.files[0]; e.target.value = ''; read(f); }} /></label>
    {err ? <p role="alert" className="m-0 rounded-xl bg-bad-wash px-3 py-2 text-[13px] text-bad">{err}</p> : null}
    <div className="flex flex-wrap justify-center gap-2">
      {base ? <Button variant="tint" icon="copy" onClick={() => add({ ...JSON.parse(JSON.stringify(base)), id: crypto.randomUUID(), name: `${base.name || role(base)} copy`, updatedAt: Date.now() })}>Copy {role(base)}</Button> : null}
      <Button variant="tint" icon="plus" onClick={() => add({ ...Object.fromEntries(SHARED_KEYS.filter(k => (base || {})[k]).map(k => [k, base[k]])), id: crypto.randomUUID(), name: 'New résumé', workHistory: [], education: [], updatedAt: Date.now() })}>Start blank</Button></div>
  </Dialog>;
}

function FitField({ S, onJob }) {
  const [q, setQ] = useState(''), [state, setState] = useState({ busy: false, job: null }), t = useRef(0);
  const run = async text => {
    const v = text.trim(); if (!v) { setState({ job: null }); onJob(null); return; }
    if (/^https?:\/\/\S+$/.test(v)) {
      setState({ busy: true, job: null });
      try {
        const res = await fetch(v, { credentials: 'omit' }); if (!res.ok) throw new Error(`The site answered ${res.status}.`);
        const doc = new DOMParser().parseFromString(await res.text(), 'text/html'); let title = '';
        for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) { try { const post = [].concat(JSON.parse(s.textContent)).find(x => x && /JobPosting/i.test(x['@type'])); if (post?.title) { title = post.title; break; } } catch {} }
        title ||= doc.querySelector('meta[property="og:title"]')?.content || doc.querySelector('h1')?.textContent || doc.title || '';
        doc.querySelectorAll('script,style,noscript').forEach(n => n.remove());
        const job = { title: title.replace(/\s+/g, ' ').trim().slice(0, 140), text: (doc.body?.textContent || '').replace(/\s+/g, ' ').slice(0, 60000) };
        setState({ job }); onJob(job);
      } catch (e) { const job = { error: `Couldn't read that page (${e.message.replace(/\.$/, '')}). Paste the job description instead.` }; setState({ job }); onJob(null); }
      return;
    }
    const long = v.length > 120 || v.includes('\n'), job = long ? { title: v.split('\n').map(x => x.trim()).find(Boolean)?.slice(0, 140) || '', text: v } : { title: v, text: '' };
    setState({ job }); onJob(job);
  };
  return <div className="grid gap-2"><TextField label="Which résumé fits? A job title, a link, or the description" icon="spark" value={q}
      onChange={v => { setQ(v); clearTimeout(t.current); t.current = setTimeout(() => run(v), 400); }} onCommit={v => { clearTimeout(t.current); run(v); }} />
    {state.busy ? <p className="m-0 px-1 text-[13px] text-ink-3">Reading the posting…</p> : state.job?.error ? <p className="m-0 px-1 text-[13px] text-bad">{state.job.error}</p> : null}</div>;
}

export function Resumes({ S, files, act, go, route }) {
  const [sel, setSel] = useState([]), [job, setJob] = useState(null), [adding, setAdding] = useState(Boolean(route.add));
  useEffect(() => { if (route.add) { setAdding(true); history.replaceState(null, '', '#resumes'); } }, [route.add]);
  const hist = sentHistory(S), win = job ? PM().decide({ profiles: S.profiles, defaultId: S.selectedProfile, title: job.title || '', applications: S.applications }).profile : null;
  const kw = job?.text ? FM().keywords(job.text, S.profiles) : null;
  const toggle = id => setSel(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id].slice(-2));
  return <div className="grid gap-5">
    <PageTitle title="Résumés" action={<Button icon="plus" onClick={() => setAdding(true)}>New résumé</Button>}>
      <Button variant="tint" disabled={sel.length !== 2} title={sel.length === 2 ? '' : 'Tick two résumés to compare'} onClick={() => go(`compare/${encodeURIComponent(sel[0])}/${encodeURIComponent(sel[1])}`)}>Compare</Button></PageTitle>
    {S.profiles.length > 1 ? <FitField S={S} onJob={setJob} /> : null}
    {win ? <p className="m-0 px-1 text-sm">ApplyKit would send <b>{role(win)}</b>{job.title ? ` for “${job.title}”` : ''}.{kw?.asked.length ? <span className="text-ink-3"> The posting asks for {kw.asked.join(', ')}.</span> : null}</p> : null}
    <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))' }}>
      {S.profiles.map((p, i) => { const { sent, talks } = stats(S, p), f = fileFor(S, files, p), r = FM().readiness(p, Boolean(f)), on = sel.includes(p.id), isDef = p.id === S.selectedProfile;
        const fit = job ? FM().fit(p, S.profiles, job.title || '', hist) : null, k = kw?.by[p.id];
        return <div key={p.id} className={cx('group relative flex flex-col gap-2 rounded-[20px] bg-white p-3.5 transition hover:-translate-y-0.5', on ? 'shadow-[0_0_0_2px_#3366F0,0_10px_24px_rgba(51,102,240,.12)]' : win?.id === p.id ? 'shadow-[0_0_0_2px_#1FA971]' : 'shadow-[0_0_0_1px_#ECEDF0] hover:shadow-[0_0_0_1px_#E1E4EA,0_10px_24px_rgba(16,24,40,.08)]')}>
          <a href={`#resume/${encodeURIComponent(p.id)}`} aria-label={`Open ${role(p)}`} className="flex flex-col gap-2 text-inherit no-underline">
            <span className="grid h-[200px] place-items-center rounded-lg bg-[#F7F8FA] shadow-[inset_0_0_0_1px_#EEF0F3]"><Thumb fileId={f?.id} person={p} className="h-[176px] w-[132px]" /></span>
            <span className="flex items-center gap-1.5"><b className="min-w-0 flex-1 truncate text-[14.5px]">{role(p)}</b>{isDef ? <Icon name="star" size={15} className="fill-[#F5B83D] text-[#F5B83D]" /> : null}</span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3"><span className="inline-flex items-center gap-1" title="Times sent"><Icon name="send" size={12} />{sent}</span>
              <span className="inline-flex items-center gap-1" title="Interviews"><Icon name="chat" size={12} />{talks}</span>
              {r.missing.length ? <span className="text-[#B25E0B]" title={r.missing.join(', ')}>Missing {r.missing[0].toLowerCase()}{r.missing.length > 1 ? ` +${r.missing.length - 1}` : ''}</span> : null}</span>
            {win?.id === p.id ? <Chip tone="good">✦ Would be sent</Chip> : fit?.summary ? <small className="text-xs text-ink-3">{fit.summary}</small> : null}
            {k && kw.asked.length ? <span className="flex flex-wrap gap-1">{k.has.map(x => <Chip key={x} tone="good">{x}</Chip>)}{k.lacks.map(x => <Chip key={x}>{x}</Chip>)}</span> : null}</a>
          <button type="button" role="checkbox" aria-checked={on} aria-label={`Select ${role(p)} to compare`} onClick={() => toggle(p.id)}
            className={cx('absolute left-5 top-5 grid h-5 w-5 place-items-center rounded-md transition', on ? 'bg-accent text-white' : 'bg-white shadow-[inset_0_0_0_1.5px_#C3C6CE] opacity-0 group-hover:opacity-100 focus:opacity-100')}>{on ? <Icon name="check" size={12} strokeWidth={2.4} /> : null}</button>
          <div className="absolute right-[18px] top-[18px] flex gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
            <IconButton icon="chevronLeft" label={`Move ${role(p)} earlier`} size={28} disabled={i === 0} className="bg-white shadow-[0_0_0_1px_#E4E7EC]" onClick={() => act.moveProfile(p.id, -1)} />
            <IconButton icon="chevronRight" label={`Move ${role(p)} later`} size={28} disabled={i === S.profiles.length - 1} className="bg-white shadow-[0_0_0_1px_#E4E7EC]" onClick={() => act.moveProfile(p.id, 1)} /></div></div>; })}
      <button type="button" onClick={() => setAdding(true)} className="flex min-h-[270px] flex-col items-center justify-center gap-2 rounded-[20px] border-[1.5px] border-dashed border-[#D3D6DC] text-ink-3 transition hover:border-line-hover hover:bg-white">
        <Tile icon="upload" tone="gray" size={44} round /><b className="text-sm text-ink-2">Add a résumé</b><span className="text-[12.5px]">Drop a PDF. It’s read on this computer.</span></button>
    </div>
    <p className="m-0 px-1 text-xs text-ink-3">Tick two to compare them. ★ marks your default.</p>
    <AddResume open={adding} onClose={() => setAdding(false)} S={S} act={act} go={go} />
  </div>;
}

// Compare two résumés side by side; only the changed words are marked.
function wordDiff(a, b) {
  const A = String(a || '').split(/(\s+)/), B = String(b || '').split(/(\s+)/);
  if (A.length * B.length > 250000) return [{ t: a, op: '-' }, { t: b, op: '+' }];
  const m = A.length, n = B.length, L = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < m && j < n) { if (A[i] === B[j]) { out.push({ t: A[i], op: '=' }); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: A[i++], op: '-' }); else out.push({ t: B[j++], op: '+' }); }
  while (i < m) out.push({ t: A[i++], op: '-' }); while (j < n) out.push({ t: B[j++], op: '+' });
  return out;
}
const Side = ({ parts, keep }) => parts.filter(p => p.op === '=' || p.op === keep).map((p, i) => p.op === '=' || !p.t.trim() ? p.t : <mark key={i} className={cx('rounded px-0.5', keep === '+' ? 'bg-good-wash text-good-deep' : 'bg-bad-wash text-bad line-through')}>{p.t}</mark>);
export function Compare({ S, files, ids: [aId, bId], go }) {
  const [only, setOnly] = useState(true), a = S.profiles.find(p => p.id === aId), b = S.profiles.find(p => p.id === bId);
  const back = <Button variant="quiet" size="sm" icon="chevronLeft" className="justify-self-start" onClick={() => go('resumes')}>Résumés</Button>;
  if (!a || !b) return <div className="grid gap-4">{back}<p className="text-sm text-ink-3">One of these résumés was deleted.</p></div>;
  const rows = [], entry = e => String(e.description || (Array.isArray(e.bullets) ? e.bullets.join(' ') : '')).replace(/\s+/g, ' ').trim();
  const add = (label, x, y, sub) => { x = String(x ?? '').replace(/\s+/g, ' ').trim(); y = String(y ?? '').replace(/\s+/g, ' ').trim(); const same = x === y; if (same && only) return; rows.push({ label, sub, x, y, same, parts: same ? null : wordDiff(x, y) }); };
  add('Headline', a.jobTitle, b.jobTitle); add('Summary', a.summary, b.summary); add('Skills', FM().skills(a).join(', '), FM().skills(b).join(', '));
  for (const [kind, field, key, label] of [['Experience', 'workHistory', e => `${e.company}|${e.title}`.toLowerCase(), e => [e.title, e.company].filter(Boolean).join(' · ')], ['Education', 'education', e => `${e.school}|${e.degree}`.toLowerCase(), e => [e.degree, e.school].filter(Boolean).join(' · ')]]) {
    const A = a[field] || [], B = b[field] || [], mb = new Map(B.map(e => [key(e), e])), seen = new Set();
    for (const e of A) { const o = mb.get(key(e)); seen.add(key(e)); add(label(e), [range(e), entry(e)].filter(Boolean).join('. '), o ? [range(o), entry(o)].filter(Boolean).join('. ') : '', kind); }
    for (const e of B) if (!seen.has(key(e))) add(label(e), '', [range(e), entry(e)].filter(Boolean).join('. '), kind);
  }
  for (const [k, l] of [['email', 'Email'], ['phone', 'Phone'], ['linkedin', 'LinkedIn'], ['city', 'City']]) add(l, a[k], b[k], 'Contact');
  return <div className="grid gap-4">{back}
    <PageTitle title="Compare"><label className="flex items-center gap-2.5 text-sm"><Switch checked={only} onChange={setOnly} label="Show only differences" />Show only differences</label></PageTitle>
    <div className="overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="grid grid-cols-[180px_1fr_1fr] gap-4 border-b border-line-2 px-5 py-3">{[null, a, b].map((p, i) => p ? <a key={i} href={`#resume/${encodeURIComponent(p.id)}`} className="flex items-center gap-3 font-semibold text-ink no-underline">{fileFor(S, files, p) ? <Thumb fileId={fileFor(S, files, p).id} className="h-12 w-9" /> : <Tile icon="doc" tone="gray" size={36} />}{role(p)}</a> : <span key={i} />)}</div>
      {rows.length ? rows.map((r, i) => <div key={i} className="grid grid-cols-[180px_1fr_1fr] gap-4 border-b border-[#F1F2F4] px-5 py-3 text-[13.5px] leading-relaxed last:border-b-0">
        <div className="text-ink-3">{r.sub ? <small className="block text-[11px] uppercase tracking-[.05em] text-ink-4">{r.sub}</small> : null}{r.label}</div>
        <div>{r.same ? r.x || '—' : r.x ? <Side parts={r.parts} keep="-" /> : <span className="text-ink-4">Not in this résumé</span>}</div>
        <div>{r.same ? r.y || '—' : r.y ? <Side parts={r.parts} keep="+" /> : <span className="text-ink-4">Not in this résumé</span>}</div></div>)
        : <p className="m-0 p-6 text-center text-sm text-ink-3">These two résumés hold the same details.</p>}</div></div>;
}
