// Learned questions & answers: questions you answered yourself on applications. New ones wait for Keep or Discard;
// kept ones fill next time, can be edited, forgotten, or made common (used on every application).
import { useState } from 'react';
import { Button, Chip, Icon, IconButton, SearchField, TextField, Tile, toneVars } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { learned, prettyDay } from './data.js';
import { PageTitle } from './bits.jsx';

const Scope = ({ a }) => a.country ? <Chip country={a.country}>{a.country} jobs</Chip> : null;
const Meta = ({ a }) => <span className="flex flex-wrap gap-1.5">
  {a.learnedFrom ? <Chip icon="building">from {a.learnedFrom}</Chip> : null}
  {a.savedAt ? <Chip icon="calendar">{prettyDay(a.savedAt)}</Chip> : null}
  {a.ownerName ? <Chip icon="user">{a.ownerName}</Chip> : null}<Scope a={a} /></span>;

function Pending({ a, act }) {
  const [v, setV] = useState(a.answer);
  return <div className="grid gap-3 rounded-[18px] bg-[#FFFBF6] p-4 shadow-[0_0_0_1px_#F7DFC4]" style={toneVars('orange')}>
    <div className="flex items-start gap-3"><Tile icon="bell" tone="orange" size={30} /><div className="grid min-w-0 flex-1 gap-1.5"><b className="text-[15px] font-semibold leading-snug">{a.question}</b>
      <span className="flex flex-wrap gap-1.5"><Chip tone="warn">New · needs your OK</Chip>{a.learnedFrom ? <Chip icon="building">from {a.learnedFrom}</Chip> : null}<Scope a={a} /></span></div></div>
    <div className="flex flex-wrap items-center gap-2 pl-[42px]"><TextField label="Your answer" icon="pen" className="min-w-[240px] flex-1" value={a.answer} onChange={setV} />
      <Button variant="success" icon="check" onClick={() => act.resolvePending({ ...a, answer: v.trim() || a.answer }, true)}>Keep</Button><Button variant="tint" onClick={() => act.resolvePending(a, false)}>Discard</Button></div></div>;
}
function Kept({ a, act }) {
  const long = String(a.answer || '').length > 80;
  return <div className="grid gap-3 rounded-[18px] bg-white p-4 shadow-[0_0_0_1px_#ECEDF0]" style={toneVars('violet')}>
    <div className="flex items-start gap-3"><Tile icon="spark" tone="violet" size={30} /><div className="grid min-w-0 flex-1 gap-1.5"><b className="text-[15px] font-semibold leading-snug">{a.question}</b><Meta a={a} /></div></div>
    <div className="flex flex-wrap items-center gap-2 pl-[42px]"><TextField label="Answer" icon="pen" multiline={long} className="min-w-[240px] flex-1" value={a.answer} onCommit={v => act.editAnswer(a, v)} />
      <Button variant="quiet" icon="upload" onClick={() => act.makeCommon(a)}>Make it common</Button>
      <IconButton icon="trash" tone="bad" label={'Forget ' + a.question} onClick={() => act.forget(a)} /></div></div>;
}

export function Learned({ S, act }) {
  const pending = S.pendingAnswers, kept = learned(S).filter(a => !a.common), [q, setQ] = useState('');
  const [filter, setFilter] = useState(pending.length ? 'review' : 'kept');
  const query = q.trim().toLowerCase(), match = a => !query || `${a.question} ${a.answer} ${a.learnedFrom || ''}`.toLowerCase().includes(query);
  const showPending = filter !== 'kept' ? pending.filter(match) : [], showKept = filter !== 'review' ? kept.filter(match) : [];
  const chip = (k, label, n) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}
    className={cx('inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] transition', filter === k ? 'bg-white font-semibold text-ink shadow-[0_0_0_1px_#D9E3FB,0_2px_6px_rgba(51,102,240,.1)]' : 'bg-[#F1F2F4] font-medium text-ink-2 hover:text-ink')}>{label}<span className="text-xs opacity-70">{n}</span></button>;
  return <div className="grid max-w-[920px] gap-5">
    <PageTitle title="Learned questions & answers" />
    <p className="-mt-3 mb-0 text-sm text-ink-3">Questions you answered yourself on applications. Keep them and JobFiller fills them next time; make one common to use it everywhere.</p>
    <div className="flex flex-wrap items-center gap-2">{chip('review', 'To review', pending.length)}{chip('kept', 'Kept', kept.length)}{chip('all', 'All', pending.length + kept.length)}
      <span className="flex-1" /><SearchField size="sm" value={q} onChange={setQ} placeholder="Search learned answers" className="w-[280px]" /></div>
    {showPending.map(a => <Pending key={a.id || a.question} a={a} act={act} />)}
    {showKept.slice(0, 300).map((a, i) => <Kept key={a.owner + a.question + (a.country || '') + i} a={a} act={act} />)}
    {!showPending.length && !showKept.length ? <div className="grid justify-items-center gap-2 rounded-[18px] bg-white p-10 text-center shadow-[0_0_0_1px_#ECEDF0]"><Tile icon="spark" tone="violet" size={40} round />
      <p className="m-0 text-sm text-ink-3">{query ? 'No answers match.' : filter === 'review' ? 'Nothing to review. Answers you type on applications appear here after you submit.' : 'Nothing kept yet.'}</p>
      {filter === 'review' && kept.length ? <Button variant="quiet" size="sm" onClick={() => setFilter('kept')}>See {kept.length} kept <Icon name="chevronRight" size={12} /></Button> : null}</div> : null}
  </div>;
}
