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
  return <aside aria-label="Application details" className="grid min-w-0 animate-slide grid-cols-[minmax(0,1fr)] gap-4 overflow-hidden rounded-[20px] bg-white p-[18px] shadow-[0_0_0_1px_#ECEDF0,0_10px_30px_rgba(16,24,40,.06)]" style={{ '--ac': '#6B4CD6', '--acs': '#F2EFFF', '--ring': 'rgba(107,76,214,.14)' }}>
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

const STAGES = [['started', 'Started', 'doc', 'gray', ['In progress']], ['applied', 'Applied', 'send', 'blue', ['Submitted']], ['interviewing', 'Interviewing', 'chat', 'violet', ['Interview']], ['offer', 'Offer', 'trophy', 'green', ['Offer']], ['closed', 'Closed', 'x', 'gray', ['Rejected', 'Withdrawn']]];
const COLOR = { started: '#A3A7B0', applied: '#3366F0', interviewing: '#7B5CE0', offer: '#1FA971', closed: '#C3C6CE' };

export function History({ S, act, route }) {
  const all = S.applications.filter(PL().isJob), c = PL().counts(all), goal = Number(S.weeklyGoal) || 10;
  const [filter, setFilter] = useState(() => ({ applied: 'applied', interviewing: 'interviewing', offer: 'offer', started: 'started', closed: 'closed', withdrawn: 'closed' })[route.stage] || '');
  const [q, setQ] = useState(''), [sel, setSel] = useState(route.app || ''), [adding, setAdding] = useState(false), [draft, setDraft] = useState({ company: '', role: '', url: '' });
  useEffect(() => { if (route.app) setSel(route.app); }, [route.app]);
  const query = q.trim().toLowerCase(), match = a => !query || [a.company, a.jobTitle, a.platform, a.location].join(' ').toLowerCase().includes(query);
  const selected = all.find(a => a.id === sel);
  const move = (a, status) => { if (a.status !== status) act.writeApps(apps => PL().move(apps, a.id, status), `Moved ${a.company || 'application'} to ${PL().label(status)}`); };
  const add = async () => {
    const company = draft.company.trim(), jobTitle = draft.role.trim(); let url = draft.url.trim();
    if (!company || !jobTitle) return; if (url) { try { url = new URL(url).href; } catch { url = ''; } }
    const now = new Date().toISOString();
    await act.writeApps(apps => [{ id: crypto.randomUUID(), key: 'manual:' + crypto.randomUUID(), company, jobTitle, url, status: 'Submitted', appliedAt: todayKey(), startedAt: now, updatedAt: now, source: 'manual', notes: '' }, ...apps], `Added ${company}`);
    setAdding(false); setDraft({ company: '', role: '', url: '' });
  };
  const exportCsv = () => {
    const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`, rows = [['Company', 'Role', 'Status', 'Applied', 'Platform', 'Location', 'Link', 'Notes'], ...all.map(a => [a.company, a.jobTitle, a.status, a.appliedAt, a.platform, a.location, a.url, a.notes])];
    const url = URL.createObjectURL(new Blob([rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' })), el = document.createElement('a'); el.href = url; el.download = `applykit-applications-${todayKey()}.csv`; el.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  const close = () => { setSel(''); if (location.hash.startsWith('#application/')) history.replaceState(null, '', '#history'); };
  return <div className="grid gap-4">
    <PageTitle title="Application history" action={<Button icon="plus" onClick={() => setAdding(!adding)}>Add</Button>}>
      <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-3"><b className="text-ink">{c.week}</b>this week, goal
        <Select variant="pill" label="Weekly goal" value={goal} align="right" options={[3, 5, 8, 10, 15, 20, 25, 30].concat([goal]).filter((v, i, x) => x.indexOf(v) === i).sort((x, y) => x - y).map(v => ({ value: v, label: String(v) }))} onChange={v => chrome.storage.local.set({ weeklyGoal: v })} /></span>
      <Button variant="quiet" onClick={exportCsv}>Export CSV</Button><SearchField size="sm" value={q} onChange={setQ} placeholder="Company or role" className="w-[240px] max-sm:w-full max-sm:order-last" /></PageTitle>
    {adding ? <div className="rounded-[20px] bg-white p-4 shadow-card"><Grid cols={6}>
      <TextField label="Company" icon="building" style={span(3)} value={draft.company} onChange={v => setDraft(d => ({ ...d, company: v }))} autoFocus />
      <TextField label="Role" icon="bag" style={span(3)} value={draft.role} onChange={v => setDraft(d => ({ ...d, role: v }))} />
      <TextField label="Link (optional)" icon="link" style={span(6)} value={draft.url} hint="https://" onChange={v => setDraft(d => ({ ...d, url: v }))} /></Grid>
      <div className="mt-3 flex justify-end gap-2"><Button variant="tint" onClick={() => setAdding(false)}>Cancel</Button><Button disabled={!draft.company.trim() || !draft.role.trim()} onClick={add}>Add as applied today</Button></div></div> : null}
    <div role="group" aria-label="Stages" className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5 max-sm:grid-cols-2">
      {STAGES.map(([k, l, icon, tone, sts]) => { const n = all.filter(a => sts.includes(a.status)).length, on = filter === k;
        return <button key={k} type="button" aria-pressed={on} onClick={() => setFilter(on ? '' : k)} className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 text-left transition hover:shadow-[0_0_0_1px_#D9DCE2,0_4px_14px_rgba(16,24,40,.06)]"
          style={{ boxShadow: on ? `0 0 0 2px ${COLOR[k]}` : '0 0 0 1px #ECEDF0' }}><Tile icon={icon} tone={tone} size={36} /><span className="flex min-w-0 flex-col"><b className="text-xl font-bold">{n}</b><span className="truncate text-[12.5px] text-ink-3">{l}</span></span></button>; })}</div>
    {!all.length ? <div className="rounded-2xl bg-white p-8 text-center text-sm text-ink-3 shadow-card">No applications yet. Each application you submit with ApplyKit appears here, with exactly what you sent.</div>
      : <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] items-start gap-3">
        {STAGES.map(([k, l, , , sts]) => { const list = all.filter(a => sts.includes(a.status) && match(a)).sort((a, b) => String(day(b)).localeCompare(String(day(a))));
          return <section key={k} aria-label={l} className={cx('grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2 rounded-[18px] bg-[#F3F4F2] p-2.5 transition-opacity', filter && filter !== k && 'opacity-40')}>
            <div className="flex items-center gap-2 px-1.5 pt-1 text-[13px] font-semibold"><Dot color={COLOR[k]} />{l}<span className="ml-auto text-xs font-medium text-ink-4">{list.length}</span></div>
            {list.slice(0, 100).map(a => { const on = sel === a.id;
              return <button key={a.id} type="button" onClick={() => setSel(on ? '' : a.id)} className={cx('grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-[14px] bg-white p-3 text-left transition hover:-translate-y-px', on ? 'shadow-[0_0_0_2px_#3366F0,0_6px_16px_rgba(51,102,240,.12)]' : 'shadow-[0_0_0_1px_#ECEDF0,0_1px_2px_rgba(16,24,40,.04)] hover:shadow-[0_0_0_1px_#DADDE3,0_6px_16px_rgba(16,24,40,.07)]')}>
                <span className="flex min-w-0 items-center gap-2.5"><Logo name={a.company} size={32} /><span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[13.5px]">{a.jobTitle || a.company || 'Application'}</b><span className="truncate text-xs text-ink-3">{a.company || '—'}</span></span></span>
                <span className="flex flex-wrap gap-x-2.5 gap-y-1 text-[11.5px] text-ink-3">{day(a) ? <span className="inline-flex items-center gap-1"><Icon name="calendar" size={11} />{PL().relative(a.appliedAt || a.startedAt) || prettyDay(day(a))}</span> : null}
                  {a.profileName ? <span className="inline-flex items-center gap-1"><Icon name="user" size={11} />{role({ name: a.profileName })}</span> : null}</span>
                {PL().followUpDue(a) ? <Chip icon="bell" tone="warn" className="justify-self-start">Follow up</Chip> : a.appliedAt === todayKey() ? <Chip tone="good" className="justify-self-start">Added today</Chip> : null}</button>; })}
            {!list.length ? <p className="m-0 px-2 py-4 text-center text-[12.5px] text-ink-4">Nothing here</p> : null}</section>; })}</div>}
    {selected ? <div aria-hidden="true" className="fixed inset-0 z-30 bg-[rgba(20,24,32,.25)] sm:hidden" onClick={close} /> : null}
    {selected ? <div className="fixed bottom-4 right-4 top-4 z-40 w-[380px] max-w-[calc(100vw-32px)] overflow-y-auto overscroll-contain rounded-[22px] bg-white shadow-pop max-sm:inset-2 max-sm:w-auto max-sm:max-w-none"><Drawer key={selected.id} a={selected} act={act} move={move} close={close} /></div> : null}
  </div>;
}
