// Application history as an Offer Runway: this week against your goal, the four stages on the way to an offer with
// their counts, a board whose columns gain weight toward Offer, closed applications in a drawer off the runway, and a
// details drawer on the right (status steps, interview round and next date, offer details, timeline, what you sent, notes).
import { useEffect, useState } from 'react';
import { Button, Chip, Icon, IconButton, SearchField, Select, TextField, Tile, span, Grid } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { PL, prettyDay, role, todayKey } from './data.js';
import { Dialog } from './bits.jsx';

const PASTEL = [['#E6F6EE', '#12895A'], ['#EAF1FF', '#3366F0'], ['#FFF2E2', '#B25E0B'], ['#FDEBF3', '#B8326E'], ['#F1EEFF', '#5B3FC4'], ['#E5F6F5', '#0E8A86'], ['#FFF5DD', '#8A5A00']];
export const Logo = ({ name, size = 40 }) => { const [bg, fg] = PASTEL[[...String(name || '?')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % PASTEL.length];
  return <span aria-hidden="true" className="grid flex-none place-items-center rounded-xl font-bold" style={{ width: size, height: size, background: bg, color: fg, fontSize: size * .38 }}>{(String(name || '?').trim()[0] || '?').toUpperCase()}</span>; };
const day = a => a.appliedAt || String(a.startedAt || '').slice(0, 10);
function Drawer({ a, act, move, close }) {
  const order = ['Submitted', 'Interview', 'Offer'], idx = order.indexOf(a.status), ended = ['Rejected', 'Withdrawn'].includes(a.status), snap = a.snapshot;
  const tl = [];
  if (a.status === 'Offer') tl.push(['trophy', 'green', 'Offer', a.updatedAt]);
  if (['Interview', 'Offer'].includes(a.status)) tl.push(['chat', 'violet', 'Interviewing', a.updatedAt]);
  if (ended) tl.push(['x', 'gray', PL().label(a.status), a.updatedAt]);
  if (PL().followUpDue(a)) tl.push(['bell', 'orange', `No reply for ${PL().daysSince([a.appliedAt, a.followedUpAt].filter(Boolean).sort().pop())} days`, '']);
  tl.push(a.appliedAt ? ['send', 'blue', a.source === 'manual' ? 'Added by you' : 'Sent with JobFiller', a.appliedAt] : ['doc', 'gray', 'Started, not sent yet', a.startedAt]);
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
    {a.status === 'Interview' ? <TextField label="Next date and round" icon="calendar" value={a.nextStep || ''} onCommit={v => act.updateApp(a.id, e => { e.nextStep = v.slice(0, 200); }, 'Saved')} /> : null}
    {a.status === 'Offer' ? <TextField label="Offer: pay, equity, deadline" icon="coin" value={a.offer || ''} onCommit={v => act.updateApp(a.id, e => { e.offer = v.slice(0, 300); }, 'Saved')} /> : null}
    <TextField multiline label="Notes: recruiter, next steps…" icon="pen" value={a.notes || ''} onCommit={v => act.updateApp(a.id, e => { e.notes = v.slice(0, 4000); }, 'Notes saved')} />
    <div className="flex flex-wrap gap-2">{a.url ? <a href={a.url} target="_blank" rel="noopener" className="inline-flex h-[34px] items-center gap-1.5 rounded-[10px] bg-tint px-3 text-[13px] font-semibold text-ink no-underline hover:bg-tint-2">Open the posting <Icon name="chevronRight" size={12} /></a> : null}
      <Button variant="danger" size="sm" icon="trash" onClick={() => { act.updateApp(a.id, e => { e._delete = true; }, `Deleted ${a.company || 'application'}`); close(); }}>Delete</Button></div></aside>;
}


// ── The Offer Runway ────────────────────────────────────────────────────────────────────────────────────────────────
// Four stages on the way to an offer (Started → Applied → Interviewing → Offer), each a column that gains weight the
// closer it is to the finish: compact drafts, standard applied cards, interview cards with a round stepper, and offer
// hero cards. Closed and withdrawn applications live in a drawer, off the runway. Cards move with their buttons or by
// dragging; clicking one opens the details drawer (timeline, what you sent, notes).
const RUNWAY = [
  { id: 'started', status: 'In progress', label: 'Started', sub: 'Drafts & saved roles', icon: 'doc', dot: 'bg-slate-400', node: 'bg-slate-50 border-slate-200/80', on: 'ring-2 ring-slate-400 bg-white', wrap: 'bg-slate-200/70 text-slate-600',
    col: 'bg-slate-100/70 border-slate-200/70', next: 'Submitted', nextLabel: 'Mark applied', empty: ['No saved drafts', 'Applications you start but don’t send wait here.'] },
  { id: 'applied', status: 'Submitted', label: 'Applied', sub: 'Submitted · awaiting reply', icon: 'send', dot: 'bg-blue-500', node: 'bg-blue-50/50 border-blue-200/70', on: 'ring-2 ring-blue-500 bg-white', wrap: 'bg-blue-100 text-blue-600',
    col: 'bg-slate-100/80 border-slate-200/80', next: 'Interview', nextLabel: 'Got an interview', empty: ['Nothing sent yet', 'Everything JobFiller submits lands here.'] },
  { id: 'interviewing', status: 'Interview', label: 'Interviewing', sub: 'Active rounds · prep zone', icon: 'chat', dot: 'bg-indigo-600', node: 'bg-indigo-50/70 border-indigo-200', on: 'ring-2 ring-indigo-500 bg-white', wrap: 'bg-indigo-100 text-indigo-600',
    col: 'bg-indigo-50/45 border-indigo-200/90 shadow-sm', next: 'Offer', nextLabel: 'Move to offer', empty: ['Your first interview lands here', 'Rounds and the next date appear on each card.'] },
  { id: 'offer', status: 'Offer', label: 'Offer', sub: 'Finish line · compare & accept', icon: 'trophy', dot: 'bg-emerald-500', node: 'bg-emerald-50/80 border-emerald-300/90 shadow-sm', on: 'ring-2 ring-emerald-500 bg-white', wrap: 'bg-emerald-100 text-emerald-700',
    col: 'bg-gradient-to-b from-emerald-50/70 to-white border-emerald-300/90 shadow-md', next: null, empty: ['Your offer destination', 'Pay, equity and deadlines to compare show up here.'] },
];
const CLOSED = ['Rejected', 'Withdrawn'], ROUNDS = ['Screen', 'Tech', 'Final'];
const stageOf = a => RUNWAY.find(s => s.status === a.status);
const when = a => PL().relative(a.appliedAt || a.startedAt) || prettyDay(day(a)) || '';

// A small burst of confetti from the middle of the screen when an offer comes in (no library; removed after it falls).
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.setAttribute('aria-hidden', 'true'); box.className = 'pointer-events-none fixed inset-0 z-[60] overflow-hidden';
  const colors = ['#10B981', '#3366F0', '#F59E0B', '#7B5CE0', '#EF4444'];
  for (let i = 0; i < 70; i++) {
    const p = document.createElement('i'), x = (Math.random() - .5) * 900, y = -260 - Math.random() * 260;
    p.style.cssText = `position:absolute;left:50%;top:62%;width:8px;height:12px;border-radius:2px;background:${colors[i % colors.length]};opacity:.95`;
    p.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${x * .6}px,${y}px) rotate(${360 * Math.random()}deg)`, offset: .45 }, { transform: `translate(${x}px,${y + 700}px) rotate(${720 * Math.random()}deg)`, opacity: 0 }],
      { duration: 1400 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
    box.append(p);
  }
  document.body.append(box); setTimeout(() => box.remove(), 2400);
}

function Card({ a, st, onOpen, onAdvance, onRound, onDrag, picked }) {
  const name = a.company || 'Application', job = a.jobTitle || name, track = a.profileName ? role({ name: a.profileName }) : (a.platform || '');
  const base = cx('group w-full cursor-grab text-left transition active:cursor-grabbing', picked && 'outline outline-2 outline-blue-500');
  const go = (e, fn) => { e.stopPropagation(); fn(); };
  const props = { draggable: true, onDragStart: e => { e.dataTransfer.setData('text/plain', a.id); e.dataTransfer.effectAllowed = 'move'; onDrag(a.id); }, onClick: onOpen,
    onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }, role: 'button', tabIndex: 0, 'aria-label': `${job} at ${name}` };
  const follow = PL().followUpDue(a) ? <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700"><Icon name="bell" size={11} />Follow up</span> : null;
  if (st.id === 'started') return <div {...props} className={cx(base, 'rounded-xl border border-slate-200/80 bg-white/90 p-3 hover:bg-white hover:shadow-sm')}>
    <div className="flex items-start gap-2.5"><Logo name={name} size={32} /><div className="min-w-0 flex-1"><p className="m-0 line-clamp-2 text-xs font-semibold leading-snug text-slate-900">{job}</p><p className="m-0 mt-0.5 text-[11px] text-slate-500">{name} · {when(a)}</p></div></div>
    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2"><span className="truncate text-[11px] text-slate-400">{track}</span>
      <button type="button" onClick={e => go(e, onAdvance)} className="inline-flex flex-none items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-blue-600 hover:bg-blue-50">{st.nextLabel}<Icon name="chevronRight" size={10} /></button></div></div>;
  if (st.id === 'applied') return <div {...props} className={cx(base, 'rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,40,.05)] hover:shadow-md')}>
    <div className="flex items-start gap-3"><Logo name={name} size={36} /><div className="min-w-0 flex-1"><p className="m-0 text-sm font-semibold leading-snug text-slate-900">{job}</p><p className="m-0 mt-0.5 text-xs font-medium text-slate-600">{name}</p></div></div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500"><span className="flex flex-wrap gap-1.5"><span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-slate-600"><Icon name="clock" size={11} />{when(a)}</span>{follow}</span>
      <button type="button" onClick={e => go(e, onAdvance)} className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-100">{st.nextLabel}<Icon name="chevronRight" size={11} /></button></div></div>;
  if (st.id === 'interviewing') { const r = Math.min(3, Math.max(1, Number(a.round) || 1));
    return <div {...props} className={cx(base, 'animate-up rounded-xl border-2 border-indigo-200 bg-white p-4 shadow-sm hover:shadow-md')}>
      <div className="flex items-start gap-3"><Logo name={name} size={40} /><div className="min-w-0 flex-1"><p className="m-0 text-sm font-bold leading-snug text-slate-900">{job}</p><p className="m-0 mt-0.5 text-xs font-medium text-indigo-700">{name}</p></div></div>
      <div className="mt-3.5 rounded-lg border border-indigo-100 bg-indigo-50/70 p-2.5"><div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-indigo-900"><span>Round {r} of 3</span><span className="text-indigo-600">{Math.round(r / 3 * 100)}% to offer</span></div>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Interview round">{ROUNDS.map((x, i) => <button key={x} type="button" aria-pressed={i + 1 === r} onClick={e => go(e, () => onRound(i + 1))}
          className={cx('rounded px-1.5 py-1 text-[11px] font-semibold transition', i + 1 <= r ? 'bg-indigo-600 text-white' : 'border border-indigo-100 bg-white text-slate-500 hover:border-indigo-300')}>{x}</button>)}</div></div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="inline-flex min-w-0 items-center gap-1 text-xs font-medium text-slate-600"><Icon name="calendar" size={13} className="text-indigo-500" /><span className="truncate">{a.nextStep || 'Add the next date'}</span></span>
        <button type="button" onClick={e => go(e, onAdvance)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700">{st.nextLabel}<Icon name="trophy" size={12} /></button></div></div>; }
  return <div {...props} className={cx(base, 'animate-up rounded-xl border-2 border-emerald-400 bg-white p-4 shadow-md ring-4 ring-emerald-500/10')}>
    <div className="flex items-start gap-3"><span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-emerald-100 text-sm font-bold text-emerald-800">{(name.trim()[0] || '?').toUpperCase()}</span>
      <div className="min-w-0"><span className="mb-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700"><Icon name="trophy" size={10} />Offer received</span>
        <p className="m-0 text-sm font-bold leading-snug text-slate-900">{job}</p><p className="m-0 mt-0.5 text-xs font-semibold text-slate-600">{name}</p></div></div>
    <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/80 p-2.5"><span className="truncate text-xs font-semibold text-emerald-900">{a.offer || 'Add pay, equity and deadline'}</span><span className="flex-none text-[11px] font-medium text-emerald-700">Ready to review</span></div>
    <span className="mt-3 block w-full rounded-lg bg-emerald-100 px-3 py-1.5 text-center text-xs font-semibold text-emerald-800 group-hover:bg-emerald-200">Compare / edit details</span></div>;
}

function AddDialog({ open, onClose, act }) {
  const blank = { company: '', role: '', url: '', status: 'Submitted', next: '' }, [d, setD] = useState(blank);
  const set = k => v => setD(x => ({ ...x, [k]: v }));
  const save = async () => {
    const company = d.company.trim(), jobTitle = d.role.trim(); if (!company || !jobTitle) return;
    let url = d.url.trim(); if (url) { try { url = new URL(url).href; } catch { url = ''; } }
    const now = new Date().toISOString(), sent = d.status !== 'In progress';
    await act.writeApps(apps => [{ id: crypto.randomUUID(), key: 'manual:' + crypto.randomUUID(), company, jobTitle, url, status: d.status, appliedAt: sent ? todayKey() : '', startedAt: now, updatedAt: now, source: 'manual', notes: '',
      ...(d.status === 'Interview' ? { round: 1, nextStep: d.next.trim() } : d.status === 'Offer' ? { offer: d.next.trim() } : {}) }, ...apps], `Added ${company}`);
    setD(blank); onClose();
  };
  return <Dialog open={open} onClose={onClose} title="Add application">
    <Grid cols={6}>
      <TextField label="Role" icon="bag" style={span(6)} value={d.role} onChange={set('role')} autoFocus />
      <TextField label="Company" icon="building" style={span(3)} value={d.company} onChange={set('company')} />
      <div style={span(3)} className="grid content-center"><Select label="Stage" value={d.status} onChange={set('status')} options={[...RUNWAY.map(s => ({ value: s.status, label: s.label })), { value: 'Rejected', label: 'Closed' }]} /></div>
      {d.status === 'Interview' || d.status === 'Offer' ? <TextField label={d.status === 'Offer' ? 'Offer: pay, equity, deadline' : 'Next date and round'} icon={d.status === 'Offer' ? 'coin' : 'calendar'} style={span(6)} value={d.next} onChange={set('next')} /> : null}
      <TextField label="Link (optional)" icon="link" style={span(6)} value={d.url} hint="https://" onChange={set('url')} /></Grid>
    <div className="flex justify-end gap-2"><Button variant="tint" onClick={onClose}>Cancel</Button><Button disabled={!d.company.trim() || !d.role.trim()} onClick={save}>Save</Button></div>
  </Dialog>;
}

export function History({ S, act, route }) {
  const all = S.applications.filter(PL().isJob), c = PL().counts(all), goal = Number(S.weeklyGoal) || 10;
  const [filter, setFilter] = useState(() => ({ applied: 'applied', interviewing: 'interviewing', offer: 'offer', started: 'started' })[route.stage] || '');
  const [q, setQ] = useState(''), [sel, setSel] = useState(route.app || ''), [adding, setAdding] = useState(false), [closedOpen, setClosedOpen] = useState(['closed', 'withdrawn'].includes(route.stage));
  const [dragId, setDragId] = useState(''), [over, setOver] = useState(''), [pulse, setPulse] = useState('');
  useEffect(() => { if (route.app) setSel(route.app); }, [route.app]);
  useEffect(() => { if (!closedOpen) return; const esc = e => { if (e.key === 'Escape') setClosedOpen(false); }; addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, [closedOpen]);
  const query = q.trim().toLowerCase(), match = a => !query || [a.company, a.jobTitle, a.platform, a.location, a.profileName].join(' ').toLowerCase().includes(query);
  const selected = all.find(a => a.id === sel), closed = all.filter(a => CLOSED.includes(a.status));
  const count = id => all.filter(a => stageOf(a)?.id === id).length, n = Object.fromEntries(RUNWAY.map(s => [s.id, count(s.id)]));
  const move = (a, status) => {
    if (!a || a.status === status) return;
    act.writeApps(apps => PL().move(apps, a.id, status).map(x => x.id !== a.id ? x : status === 'Interview' && !x.round ? { ...x, round: 1 } : x), `Moved ${a.company || 'application'} to ${PL().label(status)}`);
    const to = RUNWAY.find(s => s.status === status); if (to) { setPulse(to.id); setTimeout(() => setPulse(''), 700); }
    if (status === 'Offer') confetti();
  };
  const exportCsv = () => {
    const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`, rows = [['Company', 'Role', 'Stage', 'Applied', 'Platform', 'Location', 'Round', 'Next step', 'Offer', 'Link', 'Notes'],
      ...all.map(a => [a.company, a.jobTitle, PL().label(a.status), a.appliedAt, a.platform, a.location, a.status === 'Interview' ? a.round || 1 : '', a.nextStep, a.offer, a.url, a.notes])];
    const url = URL.createObjectURL(new Blob([rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' })), el = document.createElement('a'); el.href = url; el.download = `jobfiller-applications-${todayKey()}.csv`; el.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  const close = () => { setSel(''); if (location.hash.startsWith('#application/')) history.replaceState(null, '', '#history'); };
  const pct = Math.round(c.week / goal * 100), active = Math.max(1, RUNWAY.reduce((t, s) => t + n[s.id], 0));
  const banner = n.offer ? [`🏆 ${n.offer} offer${n.offer > 1 ? 's' : ''} in hand. Review and compare.`, 'bg-emerald-100 text-emerald-700 font-semibold']
    : n.interviewing ? [`🔥 ${n.interviewing} interviewing, one step from an offer`, 'bg-indigo-100 text-indigo-700 font-semibold'] : ['Move a role forward when you hear back', 'bg-slate-100 text-slate-600 font-medium'];
  const subOf = s => s.id === 'applied' && n.interviewing + n.offer ? `${Math.round((n.interviewing + n.offer) / Math.max(1, n.applied + n.interviewing + n.offer) * 100)}% response rate`
    : s.id === 'interviewing' && n.interviewing ? `${n.interviewing} active · approaching offer` : s.id === 'offer' && n.offer ? `🎉 ${n.offer} offer${n.offer > 1 ? 's' : ''}!` : s.sub;
  const drop = (e, s) => { e.preventDefault(); setOver(''); const a = all.find(x => x.id === (e.dataTransfer.getData('text/plain') || dragId)); setDragId(''); move(a, s.status); };

  return <div className="grid gap-5">
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 sm:gap-4">
        <h1 className="m-0 text-[28px] font-bold tracking-[-.02em] max-sm:text-2xl">Application history</h1>
        <span className="hidden rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 sm:inline-flex">Offer runway</span>
        <span className="inline-flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-white px-3 py-1 text-[13px]">
          <b className="font-semibold text-slate-900">{c.week}</b><span className="text-slate-500">this week · goal</span>
          <Select variant="pill" label="Weekly goal" value={goal} align="right" options={[3, 5, 8, 10, 15, 20, 25, 30].concat([goal]).filter((v, i, x) => x.indexOf(v) === i).sort((x, y) => x - y).map(v => ({ value: v, label: String(v) }))} onChange={v => chrome.storage.local.set({ weeklyGoal: v })} />
          <span className="hidden items-center gap-1.5 border-l border-slate-200 pl-2 md:flex"><span className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-200"><span className="block h-full rounded-full bg-blue-600 transition-all duration-300" style={{ width: `${Math.min(100, pct)}%` }} /></span>
            <span className="text-[11px] font-semibold text-blue-600">{pct}%</span></span></span></div>
      <div className="flex flex-wrap items-center justify-end gap-2 max-lg:w-full">
        <SearchField size="sm" value={q} onChange={setQ} placeholder="Company or role" className="w-[220px] max-sm:flex-1" />
        <button type="button" onClick={() => setClosedOpen(true)} className="inline-flex h-[34px] items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-[13px] font-medium text-slate-600 hover:bg-slate-200/80" title="Closed and withdrawn applications">
          <Icon name="x" size={13} />Closed<span className="rounded-md border border-slate-200 bg-white px-1.5 text-xs font-semibold text-slate-700">{closed.length}</span></button>
        <button type="button" onClick={exportCsv} className="inline-flex h-[34px] items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-blue-600 hover:bg-blue-50"><Icon name="download" size={14} /><span className="max-sm:hidden">Export CSV</span></button>
        <Button size="sm" icon="plus" onClick={() => setAdding(true)}>Add</Button></div></div>

    <section aria-label="Runway to offer" className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3.5 flex flex-wrap items-center gap-2"><span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Runway to offer</span><span className={cx('rounded-full px-2.5 py-0.5 text-xs', banner[1])}>{banner[0]}</span></div>
      <div className="relative grid grid-cols-2 gap-3 lg:grid-cols-4">{RUNWAY.map((s, i) => { const on = filter === s.id;
        return <button key={s.id} type="button" aria-pressed={on} onClick={() => setFilter(on ? '' : s.id)}
          className={cx('relative flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all hover:shadow-md', on ? s.on : s.node, pulse === s.id && 'animate-[runway_.65s_ease-out]')}>
          <span className={cx('grid h-10 w-10 flex-none place-items-center rounded-xl', s.wrap)}><Icon name={s.icon} size={18} /></span>
          <span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-2"><b className="text-2xl font-bold tracking-tight text-slate-900">{n[s.id]}</b><span className={cx('text-xs font-semibold', s.id === 'offer' ? 'text-emerald-700' : 'text-slate-500')}>{s.label}</span></span>
            <span className="mt-0.5 block truncate text-[11px] text-slate-500">{subOf(s)}</span></span>
          {i < RUNWAY.length - 1 ? <span aria-hidden="true" className="absolute -right-2.5 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white text-slate-400 lg:grid"><Icon name="chevronRight" size={11} /></span> : null}</button>; })}</div>
      <div className="mt-3.5 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">{[['started', 'bg-slate-400'], ['applied', 'bg-blue-500'], ['interviewing', 'bg-indigo-500'], ['offer', 'bg-emerald-500']].map(([k, cl]) =>
        <span key={k} className={cx('h-full transition-all duration-500', cl)} style={{ width: `${n[k] / active * 100}%` }} />)}</div></section>

    {!all.length ? <div className="rounded-2xl bg-white p-8 text-center text-sm text-ink-3 shadow-card">No applications yet. Each application you submit with JobFiller appears here, with exactly what you sent.</div>
      : <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-4">{RUNWAY.filter(s => !filter || filter === s.id).map(s => {
        const list = all.filter(a => a.status === s.status && match(a)).sort((x, y) => String(day(y)).localeCompare(String(day(x))));
        return <section key={s.id} aria-label={s.label} onDragOver={e => { e.preventDefault(); setOver(s.id); }} onDragLeave={() => setOver(o => o === s.id ? '' : o)} onDrop={e => drop(e, s)}
          className={cx('flex min-h-[340px] min-w-0 flex-col gap-3 rounded-2xl border p-3.5 transition-colors', s.col, over === s.id && '!bg-blue-50/70 ring-2 ring-blue-500')}>
          <div className="flex items-center justify-between px-1"><span className="flex items-center gap-2"><span className={cx('h-2.5 w-2.5 rounded-full', s.dot)} /><h2 className="m-0 text-sm font-semibold text-slate-900">{s.label}</h2></span>
            <span className={cx('rounded-full px-2 py-0.5 text-xs font-semibold', s.id === 'offer' ? 'bg-emerald-100 text-emerald-800' : s.id === 'interviewing' ? 'bg-indigo-100 text-indigo-800' : 'border border-slate-200/70 bg-white/80 text-slate-600')}>{list.length}</span></div>
          <div className="flex max-h-[560px] flex-col gap-2.5 overflow-y-auto pr-0.5 [scrollbar-width:thin]">
            {list.length ? list.slice(0, 150).map(a => <Card key={a.id} a={a} st={s} picked={sel === a.id} onOpen={() => setSel(sel === a.id ? '' : a.id)} onDrag={setDragId}
              onAdvance={() => move(a, s.next)} onRound={r => act.updateApp(a.id, e => { e.round = r; }, `${a.company}: ${ROUNDS[r - 1]} round`)} />)
              : <div className={cx('my-2 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center', s.id === 'offer' ? 'border-emerald-300/80 bg-emerald-50/40' : s.id === 'interviewing' ? 'border-indigo-200 bg-white/60' : 'border-slate-200 bg-white/40')}>
                <span className={cx('grid h-9 w-9 place-items-center rounded-full', s.wrap)}><Icon name={s.icon} size={15} /></span><p className="m-0 text-xs font-semibold text-slate-700">{query ? 'No matches' : s.empty[0]}</p>
                {query ? null : <p className="m-0 max-w-[200px] text-[11px] leading-relaxed text-slate-500">{s.empty[1]}</p>}</div>}</div></section>; })}</div>}

    {closedOpen ? <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30" onClick={e => { if (e.target === e.currentTarget) setClosedOpen(false); }}>
      <aside aria-label="Closed applications" className="flex h-full w-full max-w-md animate-slide flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="m-0 text-base font-semibold text-slate-900">Closed applications</h2><p className="m-0 text-xs text-slate-500">Kept off the runway so Offer stays your finish line.</p></div>
          <IconButton icon="x" label="Close" onClick={() => setClosedOpen(false)} /></div>
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">{closed.length ? closed.map(a => <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <button type="button" onClick={() => { setSel(a.id); setClosedOpen(false); }} className="min-w-0 text-left"><p className="m-0 truncate text-sm font-semibold text-slate-800">{a.jobTitle || a.company}</p><p className="m-0 text-xs text-slate-500">{a.company} · {PL().label(a.status)} · {when(a)}</p></button>
          <button type="button" onClick={() => move(a, a.appliedAt ? 'Submitted' : 'In progress')} className="flex-none rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50">Restore</button></div>)
          : <p className="py-8 text-center text-sm text-slate-500">No closed applications.</p>}</div></aside></div> : null}

    <AddDialog open={adding} onClose={() => setAdding(false)} act={act} />
    {selected ? <div aria-hidden="true" className="fixed inset-0 z-30 bg-[rgba(20,24,32,.25)] sm:hidden" onClick={close} /> : null}
    {selected ? <div className="fixed bottom-4 right-4 top-4 z-40 w-[380px] max-w-[calc(100vw-32px)] overflow-y-auto overscroll-contain rounded-[22px] bg-white shadow-pop max-sm:inset-2 max-sm:w-auto max-sm:max-w-none"><Drawer key={selected.id} a={selected} act={act} move={move} close={close} /></div> : null}
  </div>;
}
