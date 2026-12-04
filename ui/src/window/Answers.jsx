// Answers: what ApplyKit learned from you, grouped by what employers ask. Each answer is an editable field with where it
// applies and where it came from. Answers typed on recent applications wait on top: Keep or Discard.
import { useState } from 'react';
import { Button, Chip, Icon, IconButton, SearchField, TextField, Tile } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { learned } from './data.js';
import { PageTitle } from './bits.jsx';

export const CATS = [
  ['rights', 'Right to work', 'shield', 'violet', /authori[sz]|sponsor|visa|citizen|eligib|permit|right to work|legally|clearance|immigration/i],
  ['private', 'Private', 'lock', 'gray', /gender|race|ethnic|veteran|disab|pronoun|sexual|lgbt|hispanic|latin|indigenous|minority|\bage\b|religio/i],
  ['pay', 'Pay', 'coin', 'amber', /salary|compensation|\bpay\b|rate|bonus|equity|wage|expected (?:base|total)/i],
  ['avail', 'Availability', 'calendar', 'green', /notice|start date|when can you start|relocat|availab|office|remote|hybrid|on-?site|travel|shift|commute|full[- ]time|part[- ]time/i],
  ['skills', 'Skills & years', 'code', 'blue', /years|experience (?:with|in)|proficien|familiar|skill|language|certif|degree/i],
  ['essay', 'Essays', 'pen', 'pink', /^(?:why|describe|tell us|what (?:excites|interests|motivates))|cover letter/i],
  ['other', 'Other', 'chat', 'teal', /./]];
const catOf = a => { const c = CATS.find(x => x[4].test(a.question))[0]; return String(a.answer || '').length > 140 && !['rights', 'private'].includes(c) ? 'essay' : c; };
const Scope = ({ a }) => <Chip icon={a.country ? undefined : 'globe'} country={a.country || undefined}>{a.country ? `${a.country} jobs` : 'All jobs'}</Chip>;

export function Answers({ S, act }) {
  const pending = S.pendingAnswers, all = learned(S), [q, setQ] = useState(''), [cat, setCat] = useState('');
  const by = new Map(CATS.map(([k]) => [k, []])); for (const a of all) by.get(catOf(a)).push(a);
  const cur = cat && by.get(cat)?.length ? cat : CATS.find(([k]) => by.get(k).length)?.[0] || 'rights';
  const query = q.trim().toLowerCase(), list = query ? all.filter(a => `${a.question} ${a.answer}`.toLowerCase().includes(query)) : by.get(cur);
  const def = CATS.find(([k]) => k === cur);
  return <div className="grid gap-5"><PageTitle title="Answers" />
    {pending.length ? <section className="grid gap-2.5 rounded-[20px] bg-[#FFF8EF] p-3.5 shadow-[0_0_0_1px_#F7DFC4]">
      <div className="flex items-center gap-2.5 px-1"><Tile icon="bell" tone="orange" size={28} /><b className="text-[15px]">{pending.length} new from your applications</b><span className="text-xs text-ink-3">Keep to fill them next time.</span></div>
      {pending.map(a => <Pending key={a.id || a.question} a={a} act={act} />)}</section> : null}
    <div className="grid items-start gap-6 md:grid-cols-[230px_minmax(0,1fr)]">
      <nav aria-label="Answer topics" className="sticky top-4 grid gap-0.5 max-md:static max-md:grid-flow-col max-md:overflow-x-auto">
        {CATS.map(([k, l, icon, tone]) => <button key={k} type="button" aria-pressed={k === cur && !query} onClick={() => { setCat(k); setQ(''); }}
          className={cx('flex h-[46px] items-center gap-2.5 rounded-[13px] px-2.5 text-left text-sm transition', k === cur && !query ? 'bg-white font-semibold shadow-[0_0_0_1px_#E6E8EC,0_2px_8px_rgba(16,24,40,.05)]' : 'hover:bg-[#F1F2F4]')}>
          <Tile icon={icon} tone={tone} size={28} /><span className="flex-1 whitespace-nowrap">{l}</span><span className="text-xs text-ink-4">{by.get(k).length}</span></button>)}</nav>
      <div className="grid min-w-0 gap-3.5">
        <SearchField value={q} onChange={setQ} placeholder="Search every answer" />
        <div className="flex items-center gap-2.5 px-0.5">{query ? <Tile icon="search" tone="blue" size={32} /> : <Tile icon={def[2]} tone={def[3]} size={32} />}<h2 className="m-0 text-[17px] font-semibold">{query ? `${list.length} result${list.length === 1 ? '' : 's'}` : def[1]}</h2></div>
        <div className="overflow-visible rounded-2xl bg-white shadow-[0_0_0_1px_#ECEDF0]" style={{ '--ac': '#3366F0', '--acs': '#EEF3FF' }}>
          {list.length ? list.slice(0, 200).map((a, i) => <AnswerRow key={a.owner + a.question + (a.country || '') + i} a={a} act={act} long={String(a.answer).length > 80 || catOf(a) === 'essay'} />)
            : <p className="m-0 p-8 text-center text-sm text-ink-3">{query ? 'No answers match.' : 'Nothing here yet. When you answer this kind of question on an application, ApplyKit offers to remember it.'}</p>}</div></div></div></div>;
}
function Pending({ a, act }) {
  const [v, setV] = useState(a.answer);
  return <div className="grid items-center gap-2.5 rounded-[14px] bg-white p-3 shadow-[0_0_0_1px_rgba(30,40,70,.06)] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto]" style={{ '--ac': '#C26A12', '--acs': '#FFF3E5', '--ring': 'rgba(194,106,18,.14)' }}>
    <div className="flex min-w-0 flex-col gap-1"><b className="truncate text-sm" title={a.question}>{a.question}</b>
      <span className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-3">{a.learnedFrom ? <Chip icon="building">from {a.learnedFrom}</Chip> : <span>From a recent application</span>}{a.country ? <Scope a={a} /> : null}</span></div>
    <TextField label="Your answer" icon="pen" value={a.answer} onChange={setV} />
    <div className="flex gap-2"><Button variant="success" icon="check" onClick={() => act.resolvePending({ ...a, answer: v.trim() || a.answer }, true)}>Keep</Button><Button variant="tint" onClick={() => act.resolvePending(a, false)}>Discard</Button></div></div>;
}
function AnswerRow({ a, act, long }) {
  return <div className={cx('grid items-center gap-4 border-b border-[#F1F2F4] px-4 py-3.5 last:border-b-0', long ? 'grid-cols-[minmax(0,1fr)_auto]' : 'grid-cols-[minmax(0,1fr)_minmax(200px,300px)_auto] max-md:grid-cols-[minmax(0,1fr)_auto]')}>
    <div className="grid min-w-0 gap-1.5"><span className="text-[14.5px] font-medium">{a.question}</span>
      <div className="flex flex-wrap gap-1.5"><Scope a={a} />{a.ownerName ? <Chip icon="doc">Only with {a.ownerName}</Chip> : null}{a.learnedFrom ? <Chip icon="building">{a.learnedFrom}</Chip> : null}
        {a.savedAt ? <Chip icon="calendar">{new Date(a.savedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Chip> : null}</div></div>
    {long ? null : <TextField label="Answer" icon="pen" value={a.answer} onCommit={v => act.editAnswer(a, v)} />}
    <IconButton icon="trash" tone="bad" label={'Forget ' + a.question} onClick={() => act.forget(a)} />
    {long ? <TextField multiline className="col-span-2" label="Answer" icon="pen" value={a.answer} onCommit={v => act.editAnswer(a, v)} /> : null}</div>;
}
