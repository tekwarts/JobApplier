// History: this week against your goal, what's waiting, interviews and offers; filters by status; one row per application
// with its status menu; and a details drawer on the right (status steps, timeline, what you sent, notes).
import { useEffect, useState } from 'react';
import { Button, Chip, Dot, Icon, IconButton, SearchField, Select, TextField, Tile, span, Grid } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { PL, prettyDay, role, todayKey } from './data.js';
import { PageTitle } from './bits.jsx';

const PASTEL = [['#E6F6EE', '#12895A'], ['#EAF1FF', '#3366F0'], ['#FFF2E2', '#B25E0B'], ['#FDEBF3', '#B8326E'], ['#F1EEFF', '#5B3FC4'], ['#E5F6F5', '#0E8A86'], ['#FFF5DD', '#8A5A00']];
export const Logo = ({ name, size = 40 }) => { const [bg, fg] = PASTEL[[...String(name || '?')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % PASTEL.length];
  return <span aria-hidden="true" className="grid flex-none place-items-center rounded-xl font-bold" style={{ width: size, height: size, background: bg, color: fg, fontSize: size * .38 }}>{(String(name || '?').trim()[0] || '?').toUpperCase()}</span>; };
const TONE = { 'In progress': '#A3A7B0', Submitted: '#3366F0', Interview: '#7B5CE0', Offer: '#1FA971', Rejected: '#A3A7B0', Withdrawn: '#A3A7B0' };
const PILL = { 'In progress': 'bg-[#F1F2F4] text-ink-2', Submitted: 'bg-[#EDF2FE] text-[#2450CC]', Interview: 'bg-[#F1EEFF] text-[#5B3FC4]', Offer: 'bg-good-wash text-good-deep', Rejected: 'bg-[#F1F2F4] text-ink-2', Withdrawn: 'bg-[#F1F2F4] text-ink-2' };
const FILTERS = [['all', 'All', null], ['started', 'Started', ['In progress']], ['applied', 'Applied', ['Submitted']], ['interviewing', 'Interviewing', ['Interview']], ['offer', 'Offer', ['Offer']], ['closed', 'Closed', ['Rejected', 'Withdrawn']]];
const day = a => a.appliedAt || String(a.startedAt || '').slice(0, 10);

function StatusMenu({ a, move }) {
  return <Select variant="pill" label={`Status for ${a.company || 'application'}`} value={a.status} align="right" onChange={s => move(a, s)}
    options={PL().ALL.map(st => ({ value: st.status, label: st.label, dot: TONE[st.status] }))}
    renderValue={() => <span className={cx('-my-1 -ml-1.5 inline-flex h-[26px] items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold', PILL[a.status])}><Dot color={TONE[a.status]} />{PL().label(a.status)}</span>} />;
}
function Drawer({ a, act, move, close }) {
  const order = ['Submitted', 'Interview', 'Offer'], idx = order.indexOf(a.status), ended = ['Rejected', 'Withdrawn'].includes(a.status), snap = a.snapshot;
  const tl = [];
  if (a.status === 'Offer') tl.push(['trophy', 'green', 'Offer', a.updatedAt]);
  if (['Interview', 'Offer'].includes(a.status)) tl.push(['chat', 'violet', 'Interviewing', a.updatedAt]);
  if (ended) tl.push(['x', 'gray', PL().label(a.status), a.updatedAt]);
  if (PL().followUpDue(a)) tl.push(['bell', 'orange', `No reply for ${PL().daysSince([a.appliedAt, a.followedUpAt].filter(Boolean).sort().pop())} days`, '']);
  tl.push(a.appliedAt ? ['send', 'blue', a.source === 'manual' ? 'Added by you' : 'Sent with ApplyKit', a.appliedAt] : ['doc', 'gray', 'Started, not sent yet', a.startedAt]);
  return <aside aria-label="Application details" className="sticky top-4 grid min-w-0 animate-slide grid-cols-[minmax(0,1fr)] gap-4 overflow-hidden rounded-[20px] bg-white p-[18px] shadow-[0_0_0_1px_#ECEDF0,0_10px_30px_rgba(16,24,40,.06)]" style={{ '--ac': '#6B4CD6', '--acs': '#F2EFFF', '--ring': 'rgba(107,76,214,.14)' }}>
    <div className="flex items-start gap-3"><Logo name={a.company} size={48} /><div className="flex min-w-0 flex-1 flex-col"><b className="text-base leading-snug">{a.jobTitle || 'Application'}</b><span className="text-[13px] text-ink-3">{[a.company, a.location].filter(Boolean).join(' · ')}</span></div>
      <IconButton icon="x" label="Close details" onClick={close} /></div>
    <div className="relative flex pt-1"><span className="absolute left-[16.6%] right-[16.6%] top-[20px] h-0.5 bg-[#ECEDF0]" />
      {[['Applied', 'send'], ['Interview', 'chat'], ['Offer', 'trophy']].map(([l, ic], i) => { const done = i <= idx && !ended, cur = i === idx && !ended;
        return <button key={l} type="button" aria-pressed={cur} onClick={() => move(a, order[i])} className="relative flex flex-1 flex-col items-center gap-1.5">
          <span className={cx('grid h-8 w-8 place-items-center rounded-full transition', cur ? 'bg-accent text-white shadow-[0_0_0_4px_rgba(51,102,240,.15)]' : done ? 'bg-good-wash text-good' : 'bg-tint text-ink-5')}><Icon name={ic} size={15} /></span>
          <span className={cx('text-xs', cur || done ? 'font-semibold text-ink' : 'text-ink-4')}>{l}</span></button>; })}</div>
    <div className="flex justify-center gap-2">{[['Rejected', 'Closed'], ['Withdrawn', 'Withdrawn']].map(([k, l]) => <Chip key={k} pressed={a.status === k} onClick={() => move(a, k)}>{l}</Chip>)}</div>
    {PL().followUpDue(a) ? <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#FFF5EA] px-3 py-2.5 text-[13px] text-[#8A4A08]"><span className="flex-1">A short note to the recruiter often helps.</span>
      <Button variant="tint" size="sm" onClick={() => act.writeApps(apps => PL().snooze(apps, a.id), `Snoozed ${a.company}`)}>Snooze</Button><Button size="sm" onClick={() => act.writeApps(apps => PL().markFollowedUp(apps, a.id), `Followed up with ${a.company}`)}>Followed up</Button></div> : null}
    <div className="grid gap-3">{tl.map(([ic, tone, t, when], i) => <div key={i} className="flex items-start gap-3"><Tile icon={ic} tone={tone} size={28} round /><div><b className="block text-[13.5px]">{t}</b>{when ? <span className="text-[12.5px] text-ink-3">{prettyDay(when)}</span> : null}</div></div>)}</div>
    <div className="grid min-w-0 gap-2"><span className="text-xs font-semibold uppercase tracking-[.06em] text-ink-4">What you sent</span>
      <dl className="m-0 overflow-hidden rounded-[14px] bg-[#FAFBFC] shadow-[0_0_0_1px_#EEF0F3]">
        {[...(a.profileName ? [['Profile', role({ name: a.profileName })]] : []), ...(snap?.answers || []).slice(0, 6).map(x => [x.q, x.a]), ...(!snap?.answers?.length ? [[a.appliedAt ? 'Answers' : 'Not sent yet', a.appliedAt ? 'Not recorded' : '—']] : [])].map(([k, v], i) =>
          <div key={i} className="flex gap-2.5 border-b border-line-2 px-3 py-2 text-[13px] last:border-b-0"><dt className="min-w-0 flex-1 truncate text-ink-3" title={k}>{k}</dt><dd className="m-0 max-w-[55%] truncate text-right font-semibold" title={v}>{v}</dd></div>)}</dl>
      {snap?.answers?.length > 6 ? <span className="text-xs text-ink-3">and {snap.answers.length - 6} more answers</span> : null}</div>
    <TextField multiline label="Notes: recruiter, next steps…" icon="pen" value={a.notes || ''} onCommit={v => act.updateApp(a.id, e => { e.notes = v.slice(0, 4000); }, 'Notes saved')} />
    <div className="flex flex-wrap gap-2">{a.url ? <a href={a.url} target="_blank" rel="noopener" className="inline-flex h-[34px] items-center gap-1.5 rounded-[10px] bg-tint px-3 text-[13px] font-semibold text-ink no-underline hover:bg-tint-2">Open the posting <Icon name="chevronRight" size={12} /></a> : null}
      <Button variant="danger" size="sm" icon="trash" onClick={() => { act.updateApp(a.id, e => { e._delete = true; }, `Deleted ${a.company || 'application'}`); close(); }}>Delete</Button></div></aside>;
}

export function History({ S, act, route }) {
  const all = S.applications.filter(PL().isJob), c = PL().counts(all), goal = Number(S.weeklyGoal) || 10;
  const [filter, setFilter] = useState(() => { const st = { applied: 'applied', interviewing: 'interviewing', offer: 'offer', started: 'started', closed: 'closed', withdrawn: 'closed' }; return st[route.stage] || 'all'; });
  const [q, setQ] = useState(''), [sel, setSel] = useState(route.app || ''), [adding, setAdding] = useState(false), [draft, setDraft] = useState({ company: '', role: '', url: '' });
  useEffect(() => { if (route.app) setSel(route.app); }, [route.app]);
  const fdef = FILTERS.find(([k]) => k === filter), query = q.trim().toLowerCase();
  const shown = all.filter(a => (!fdef[2] || fdef[2].includes(a.status)) && (!query || [a.company, a.jobTitle, a.platform, a.location].join(' ').toLowerCase().includes(query))).sort((a, b) => String(day(b)).localeCompare(String(day(a))));
  const selected = all.find(a => a.id === sel);
  const move = (a, status) => { if (a.status !== status) act.writeApps(apps => PL().move(apps, a.id, status), `Moved ${a.company || 'application'} to ${PL().label(status)}`); };
  const C = 2 * Math.PI * 16, pct = Math.min(1, c.week / goal);
  const stat = (icon, tone, value, label, f) => <button type="button" onClick={() => setFilter(f)} className="flex items-center gap-3.5 rounded-[18px] bg-white px-4 py-3.5 text-left shadow-[0_0_0_1px_#ECEDF0] transition hover:shadow-[0_0_0_1px_#D9DCE2,0_4px_14px_rgba(16,24,40,.06)]">
    <Tile icon={icon} tone={tone} size={40} /><span className="flex flex-col"><b className="text-xl font-bold">{value}</b><span className="text-[12.5px] text-ink-3">{label}</span></span></button>;
  const add = async () => {
    const company = draft.company.trim(), jobTitle = draft.role.trim(); let url = draft.url.trim();
    if (!company || !jobTitle) return; if (url) { try { url = new URL(url).href; } catch { url = ''; } }
    const now = new Date().toISOString();
    await act.writeApps(apps => [{ id: crypto.randomUUID(), key: 'manual:' + crypto.randomUUID(), company, jobTitle, url, status: 'Submitted', appliedAt: todayKey(), startedAt: now, updatedAt: now, source: 'manual', notes: '' }, ...apps], `Added ${company}`);
    setAdding(false); setDraft({ company: '', role: '', url: '' });
  };
  const exportCsv = () => {
    const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`, rows = [['Company', 'Role', 'Status', 'Applied', 'Platform', 'Location', 'Link', 'Notes'], ...shown.map(a => [a.company, a.jobTitle, a.status, a.appliedAt, a.platform, a.location, a.url, a.notes])];
    const url = URL.createObjectURL(new Blob([rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' })), el = document.createElement('a'); el.href = url; el.download = `applykit-applications-${todayKey()}.csv`; el.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  return <div className="grid gap-5">
    <PageTitle title="History" action={<Button icon="plus" onClick={() => setAdding(!adding)}>Add</Button>}><Button variant="quiet" onClick={exportCsv}>Export CSV</Button></PageTitle>
    <div className="grid grid-cols-4 gap-3 max-lg:grid-cols-2">
      <div className="flex items-center gap-3.5 rounded-[18px] bg-white px-4 py-3.5 shadow-[0_0_0_1px_#ECEDF0]">
        <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="none" stroke="#E6ECFB" strokeWidth="5" /><circle cx="20" cy="20" r="16" fill="none" stroke={c.week >= goal ? '#1FA971' : '#3366F0'} strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 20 20)" /></svg>
        <span className="flex flex-col"><span className="flex items-center gap-1.5"><b className="text-xl font-bold">{c.week}</b>
          <Select variant="pill" label="Weekly goal" value={goal} align="left" options={[3, 5, 8, 10, 15, 20, 25, 30].concat([goal]).filter((v, i, x) => x.indexOf(v) === i).sort((x, y) => x - y).map(v => ({ value: v, label: `of ${v}` }))} onChange={v => chrome.storage.local.set({ weeklyGoal: v })}
            renderValue={cur => <span className="text-[12.5px] text-ink-3">{cur?.label}</span>} /></span><span className="text-[12.5px] text-ink-3">this week</span></span></div>
      {stat('wait', 'orange', c.applied || 0, 'Waiting', 'applied')}{stat('chat', 'violet', c.interviewing || 0, 'Interviews', 'interviewing')}{stat('trophy', 'green', c.offer || 0, 'Offers', 'offer')}</div>
    {adding ? <div className="rounded-[20px] bg-white p-4 shadow-card"><Grid cols={6}>
      <TextField label="Company" icon="building" style={span(3)} value={draft.company} onChange={v => setDraft(d => ({ ...d, company: v }))} autoFocus />
      <TextField label="Role" icon="bag" style={span(3)} value={draft.role} onChange={v => setDraft(d => ({ ...d, role: v }))} />
      <TextField label="Link (optional)" icon="link" style={span(6)} value={draft.url} hint="https://" onChange={v => setDraft(d => ({ ...d, url: v }))} /></Grid>
      <div className="mt-3 flex justify-end gap-2"><Button variant="tint" onClick={() => setAdding(false)}>Cancel</Button><Button disabled={!draft.company.trim() || !draft.role.trim()} onClick={add}>Add as applied today</Button></div></div> : null}
    <div className="flex flex-wrap items-center gap-2">
      {FILTERS.map(([k, l, sts]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}
        className={cx('inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] transition', filter === k ? 'bg-white font-semibold text-ink shadow-[0_0_0_1px_#D9E3FB,0_2px_6px_rgba(51,102,240,.1)]' : 'bg-[#F1F2F4] font-medium text-ink-2 hover:text-ink')}>
        {sts ? <Dot color={TONE[sts[0]]} /> : null}{l}<span className="text-xs opacity-70">{sts ? all.filter(a => sts.includes(a.status)).length : all.length}</span></button>)}
      <span className="flex-1" /><SearchField size="sm" value={q} onChange={setQ} placeholder="Company or role" className="w-[240px]" /></div>
    {!all.length ? <div className="rounded-2xl bg-white p-8 text-center text-sm text-ink-3 shadow-card">No applications yet. Each application you submit with ApplyKit appears here, with exactly what you sent.</div>
      : <div className={cx('grid items-start gap-4', selected ? 'grid-cols-[minmax(0,1fr)_360px] max-xl:grid-cols-1' : 'grid-cols-1')}>
        <div className="rounded-[18px] bg-white shadow-[0_0_0_1px_#ECEDF0]">{shown.length ? shown.slice(0, 300).map(a => { const isNew = a.appliedAt === todayKey(), on = sel === a.id;
          return <div key={a.id} role="button" tabIndex={0} onClick={e => { if (!e.target.closest('[aria-haspopup]') && !e.target.closest('[role=listbox]')) setSel(on ? '' : a.id); }}
            onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); setSel(on ? '' : a.id); } }}
            className={cx('relative flex cursor-pointer items-center gap-3.5 border-b border-[#F1F2F4] px-4 py-3 transition last:border-b-0', on ? 'bg-[#F5F8FF]' : 'hover:bg-[#FAFBFC]')}>
            <Logo name={a.company} /><div className="flex min-w-0 flex-1 flex-col gap-1"><div className="flex min-w-0 items-center gap-2"><b className="truncate text-[14.5px]">{a.jobTitle || a.company || 'Application'}</b>{isNew ? <Chip tone="good">New</Chip> : null}</div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-ink-3"><span className="inline-flex items-center gap-1"><Icon name="building" size={12} />{a.company || '—'}</span>
                {day(a) ? <span className="inline-flex items-center gap-1"><Icon name="calendar" size={12} />{PL().relative(a.appliedAt || a.startedAt) || prettyDay(day(a))}</span> : null}
                {a.profileName ? <span className="inline-flex items-center gap-1"><Icon name="doc" size={12} />{role({ name: a.profileName })}</span> : null}</div></div>
            {PL().followUpDue(a) ? <Chip icon="bell" tone="warn">Follow up</Chip> : null}<StatusMenu a={a} move={move} /></div>; }) : <p className="m-0 p-8 text-center text-sm text-ink-3">Nothing here.</p>}</div>
        {selected ? <Drawer key={selected.id} a={selected} act={act} move={move} close={() => { setSel(''); if (location.hash.startsWith('#application/')) history.replaceState(null, '', '#applications'); }} /> : null}</div>}
  </div>;
}
