// The dock's UI: one light object centred at the bottom that changes size with what it needs from you.
//   capsule  minimized: a status dot, a few words, ⌃            (tap to open)
//   pill     JobFiller is working and there is nothing to press (filling, AI writing, submitting)
//   bar      one thing to do, with the main button always at the right edge
//   sheet    a decision (questions, guesses to check, the review before submitting), opened above the bar
// Its outline is the progress of the CURRENT step only (this page's filling, AI writing, questions answered, the review
// read): it starts at the top centre and a full loop is 100%. It never shows how far the whole application is.
// Drawn only from the reusable components.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Avatar, Button, Chip, Icon, IconButton } from '../components/index.js';
import { cx } from '../lib/cx.js';

const TONE = { blue: '#3366F0', amber: '#F08A2B', green: '#1FA971', violet: '#8B5CF6', red: '#C2372E', grey: '#A3A7B0' };
const WIDTH = { mini: 250, pill: 380, bar: 600, sheet: 600, done: 340 };
const SPEEDS = [['0.5', 30], ['0.75', 45], ['1', 60], ['1.5', 90], ['2', 120]];
const READ_AFTER_SCROLL = 3000; // Submit is pressed 3 seconds after the review has scrolled to its end.
const STAR = 'M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z';

// Marks an answer the user's AI wrote, beside its question, wherever answers are reviewed.
function AiMark({ by }) {
  const say = `Written by ${by || 'AI'}. Check it before you submit.`;
  return <span role="img" aria-label={say} title={say} className="inline-flex flex-none items-center gap-0.5 rounded-full bg-[#F1ECFF] px-1.5 py-[1px] align-[1px] text-[12px] font-semibold text-[#6D3FE0]">
    <svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true" fill="currentColor"><path d={STAR} /></svg>AI</span>;
}
const isText = el => el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' && /^(text|email|tel|url|number|search|)$/i.test(el.type || '')) && !el.closest?.('[role="combobox"]') && !el.getAttribute('role');
const editable = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

// ── Small building blocks, all round like the dock itself ──
const Round = props => <IconButton {...props} className={cx('!rounded-full hover:!bg-tint', props.className)} />;
// The main button of a step: a pill that ends in a round slot. Counting down, the slot is a small loop that fills like
// the dock's outline, with the seconds inside; otherwise an arrow. Same width either way.
function StepButton({ label, onClick, until, from, tone = 'blue', disabled, title }) {
  const [, tick] = useState(0), ring = useRef(null);
  const counting = until > Date.now();
  useEffect(() => { if (!counting) return; const id = setInterval(() => tick(x => x + 1), 200); return () => clearInterval(id); }, [counting, until]);
  useLayoutEffect(() => {
    const c = ring.current; if (!c || !counting) return;
    const total = Math.max(1, until - (from || until - 3000)), left = Math.max(0, until - Date.now());
    c.style.transition = 'none'; c.style.strokeDashoffset = String(100 * left / total); c.getBoundingClientRect();
    c.style.transition = `stroke-dashoffset ${left}ms linear`; c.style.strokeDashoffset = '0';
  }, [counting, until, from]);
  return <button type="button" onClick={e => { e.stopPropagation(); onClick?.(); }} disabled={disabled} title={title || label}
    className={cx('step-btn inline-flex h-11 min-w-[96px] max-w-[min(300px,55%)] shrink items-center gap-2.5 rounded-full pl-5 pr-2.5 text-[15px] font-semibold text-white transition active:scale-[.97] disabled:opacity-50',
      tone === 'warm' ? 'warm bg-[#E8771A] hover:bg-[#D86A10]' : 'bg-accent hover:bg-accent-2')}>
    <span className="truncate">{label}</span>
    {counting ? <span className="step-ring relative grid h-6 w-6 flex-none place-items-center" aria-label={`in ${Math.ceil((until - Date.now()) / 1000)} seconds`}>
      <svg viewBox="0 0 24 24" width="24" height="24" className="absolute inset-0"><circle className="rt" cx="12" cy="12" r="10" /><circle ref={ring} className="rp" cx="12" cy="12" r="10" pathLength="100" transform="rotate(-90 12 12)" /></svg>
      <span className="relative text-[12px] font-bold tabular-nums">{Math.max(1, Math.ceil((until - Date.now()) / 1000))}</span></span>
      : <span aria-hidden="true" className="grid h-6 w-6 flex-none place-items-center rounded-full bg-white/15"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 12h7M12.5 8.5 16 12l-3.5 3.5" /></svg></span>}
  </button>;
}
const Soft = ({ children, className, ...rest }) => <Button variant="tint" {...rest} className={cx('!h-11 !rounded-full !bg-[#EEF2FB] !px-5 !text-[15px] !text-accent-deep hover:!bg-[#E2E9FA]', className)}>{children}</Button>;
function Choice({ on, children, n, className, ...rest }) {
  // Long answers ("I consent to … during interviews …") wrap in a full-width block instead of being cut off.
  const long = typeof children === 'string' && children.length > 48;
  return <button type="button" title={typeof children === 'string' ? children : undefined} {...rest} className={cx(className, 'inline-flex min-w-0 max-w-full items-center gap-2 pr-4 text-left text-[15px] transition',
    long ? 'w-full rounded-[20px] py-2 leading-snug' : 'h-10 truncate rounded-full', n ? 'pl-[7px]' : 'pl-4',
    on ? 'bg-accent-wash font-semibold text-accent-deep shadow-[inset_0_0_0_1.5px_#3366F0]' : 'bg-white font-medium shadow-[inset_0_0_0_1px_#DADCE1] hover:bg-[#F5F8FF] hover:shadow-[inset_0_0_0_1px_#3366F0]')}>
    {n ? <kbd className="grid h-[26px] w-[26px] flex-none place-items-center self-start rounded-full bg-tint text-[13px] font-semibold text-ink-2" style={long ? { marginTop: 1 } : undefined}>{n}</kbd> : null}<span className={long ? 'min-w-0' : 'truncate'}>{children}</span></button>;
}
// Long text, clamped to a few lines with "Show more" (only when it really is longer).
function Clamp({ lines = 3, className, children }) {
  const ref = useRef(null), [open, setOpen] = useState(false), [long, setLong] = useState(false);
  useLayoutEffect(() => { const el = ref.current; if (el && !open) setLong(el.scrollHeight > el.clientHeight + 2); }, [children, open]);
  return <div className={className}>
    <div ref={ref} style={open ? undefined : { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden' }}>{children}</div>
    {long || open ? <button type="button" onClick={() => setOpen(!open)} className="mt-0.5 text-[13px] font-semibold text-accent-deep hover:underline">{open ? 'Show less' : 'Show more'}</button> : null}</div>;
}
function StatusDot({ kind, count }) {
  const base = 'grid h-[30px] w-[30px] flex-none place-items-center rounded-full';
  if (kind === 'spin') return <span aria-hidden="true" className="h-[30px] w-[30px] flex-none rounded-full border-[2.5px] border-[color-mix(in_srgb,var(--edge)_18%,#fff)] border-t-[var(--edge)]" style={{ animation: 'spin .8s linear infinite' }} />;
  return <span aria-hidden="true" className={cx(base, 'text-[13px] font-bold')} style={{ background: 'color-mix(in srgb, var(--edge) 13%, #fff)', color: 'var(--edge)' }}>
    {kind === 'check' ? <Icon name="check" size={14} strokeWidth={2.4} />
      : kind === 'ai' ? <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d={STAR} /></svg>
      : kind === 'count' ? count
      : <span className={cx('h-2.5 w-2.5 rounded-full bg-[var(--edge)]', kind === 'pulse' && 'dock-pulse')} />}</span>;
}

// The outline: a faint full track plus the progress, as a path that starts at the top centre and runs clockwise.
function Edge({ p, run }) {
  const [box, setBox] = useState({ w: 0, h: 0, r: 20 }), svg = useRef(null);
  // Measures the card it sits in (its parent): a child's effects run before the parent's ref is attached.
  useLayoutEffect(() => {
    const el = svg.current?.parentElement; if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.offsetWidth, h: el.offsetHeight, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20 }));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const prev = useRef(p), path = useRef(null);
  // A new step starts from empty at once; progress within a step glides.
  useLayoutEffect(() => { const el = path.current; if (el && p < prev.current - .005) { el.style.transition = 'none'; el.getBoundingClientRect(); requestAnimationFrame(() => { el.style.transition = ''; }); } prev.current = p; }, [p]);
  const { w, h } = box, a = Math.max(0, Math.min(box.r, h / 2) - 1), R = w - 1, B = h - 1, c = w / 2;
  const d = !w ? '' : `M${c} 1H${R - a}A${a} ${a} 0 0 1 ${R} ${1 + a}V${B - a}A${a} ${a} 0 0 1 ${R - a} ${B}H${1 + a}A${a} ${a} 0 0 1 1 ${B - a}V${1 + a}A${a} ${a} 0 0 1 ${1 + a} 1H${c}`;
  return <svg ref={svg} className="dock-edge" aria-hidden="true">
    <defs><linearGradient id="dock-ai-grad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8B5CF6" /><stop offset=".5" stopColor="#EC6FCF" /><stop offset="1" stopColor="#3366F0" />
      <animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="2.4s" repeatCount="indefinite" /></linearGradient></defs>
    <rect className="t" x="1" y="1" width={Math.max(0, w - 2)} height={Math.max(0, h - 2)} rx={a} />
    <path ref={path} className={cx('p', run && 'run')} d={d} pathLength="100" style={run ? undefined : { strokeDashoffset: 100 - Math.max(0, Math.min(1, p)) * 100, opacity: p > .002 ? 1 : 0 }} />
  </svg>;
}
// Height glides between sizes: the wrapper follows its content's measured height.
function Morph({ children }) {
  const inner = useRef(null), [h, setH] = useState(null);
  useLayoutEffect(() => { const el = inner.current; if (!el) return; const ro = new ResizeObserver(() => setH(el.offsetHeight)); ro.observe(el); setH(el.offsetHeight); return () => ro.disconnect(); }, []);
  return <div className="dock-morph relative z-[1] overflow-hidden rounded-[inherit]" style={{ height: h ?? 'auto' }}><div ref={inner}>{children}</div></div>;
}

// ── Sheets ──
function OfferSheet({ ctl }) {
  const { store, handlers } = ctl, list = handlers.profiles?.() || [], others = list.filter(p => !p.active);
  const shown = others.slice(0, 3), more = others.length > shown.length;
  const pick = p => { handlers.pickProfile?.(p.id); if (!store.state.ask) handlers.fill?.(); };
  // 1 fills with the profile on the main button; 2, 3, 4 with the chips (when nothing is being typed into).
  const keys = useRef(null); keys.current = { shown, pick, fill: () => handlers.fill?.() };
  useEffect(() => {
    const key = e => { if (e.metaKey || e.ctrlKey || e.altKey || !/^[1-4]$/.test(e.key) || editable(e.composedPath()[0])) return;
      const k = keys.current, n = Number(e.key); if (n === 1) { e.preventDefault(); k.fill(); return; } const p = k.shown[n - 2]; if (p) { e.preventDefault(); k.pick(p); } };
    document.addEventListener('keydown', key, true); return () => document.removeEventListener('keydown', key, true);
  }, []);
  return <>
    <p className="m-0 text-[13px] text-ink-3">Or fill with another profile</p>
    <div className="flex flex-wrap gap-2">{shown.map((p, i) => <Choice key={p.id} n={i + 2} title={p.label} className="max-w-[240px]" onClick={() => pick(p)}>{p.label || p.firstName}</Choice>)}
      {more ? <Choice onClick={() => store.ui$({ picker: true })}>More…</Choice> : null}</div></>;
}
function PickerSheet({ ctl }) {
  const { store, handlers } = ctl, list = handlers.profiles?.() || [], offer = store.state.kind === 'offer';
  return <>
    <div className="flex items-center gap-2.5"><h2 className="m-0 flex-1 text-[18px] font-semibold tracking-[-.01em]">Fill as which profile?</h2><Round icon="x" label="Close" onClick={() => store.ui$({ picker: false })} /></div>
    <div role="radiogroup" aria-label="Profiles" className="grid gap-2">{list.map(p => <button key={p.id} type="button" role="radio" aria-checked={Boolean(p.active)}
      onClick={() => { store.ui$({ picker: false }); if (!p.active || store.state.ask) handlers.pickProfile?.(p.id); if (offer && !store.state.ask) handlers.fill?.(); }}
      className={cx('flex w-full items-center gap-3 rounded-full py-2 pl-2 pr-4 text-left transition', p.active ? 'bg-[#F5F8FF] shadow-[inset_0_0_0_1.5px_#3366F0]' : 'bg-white shadow-[inset_0_0_0_1px_#E6E8EC] hover:shadow-[inset_0_0_0_1px_#CDD2DA]')}>
      <Avatar person={p} size={36} />
      <b className="min-w-0 flex-1 truncate text-[15px] font-semibold">{[p.preferredName || p.firstName, p.label].filter(Boolean).join(' · ') || p.label}</b>
      {p.best ? <Chip tone="good">Best match</Chip> : p.isDefault ? <Chip>Default</Chip> : null}</button>)}</div>
    <p className="m-0 text-[13px] text-ink-3">{offer ? 'Picking one starts filling.' : 'Switching updates the fields that come from your profile. Anything you typed stays.'}</p></>;
}

function QuestionSheet({ ctl, item }) {
  const { store, handlers } = ctl;
  const [text, setText] = useState(''), [ticked, setTicked] = useState([]);
  useEffect(() => { setTicked((item?.choices || []).map((c, i) => c.on ? i : -1).filter(i => i >= 0)); }, [item?.id, item?.choices?.length]); // eslint-disable-line
  useEffect(() => { setText(store.drafts.get(item?.id) ?? item?.value ?? item?.prefill ?? ''); }, [item?.id]); // eslint-disable-line
  const advance = useRef(0), [moving, setMoving] = useState(false);
  useEffect(() => () => clearTimeout(advance.current), [item?.id]);
  useEffect(() => setMoving(false), [item?.id]);
  const live = useRef(''); live.current = item?.id || '';
  const [finding, setFinding] = useState(false), [miss, setMiss] = useState('');
  useEffect(() => { setFinding(false); setMiss(''); }, [item?.id]);
  const [, bump] = useState(0), aiOf = id => store.drafts.get(id + ':ai') || {};
  // Essays: AI drafts one as soon as the question opens (once, unless the user has started typing); results that arrive
  // after the user moved on are kept for when they come back.
  const writeAI = (it, replace) => {
    if (!handlers.draft || aiOf(it.id).busy) return;
    store.drafts.set(it.id + ':ai', { busy: true }); bump(x => x + 1);
    Promise.resolve(handlers.draft(it, replace)).catch(e => ({ error: e?.message })).then(r => {
      const fresh = r?.answer && (replace || !(store.drafts.get(it.id) || '').trim());
      store.drafts.set(it.id + ':ai', r?.answer ? { by: r.by, text: r.answer } : r?.empty ? {} : { error: r?.error || 'AI is busy right now. Press Write with AI to try again.' });
      if (fresh) { store.drafts.set(it.id, r.answer); if (live.current === it.id) setText(r.answer); }
      bump(x => x + 1);
    });
  };
  useEffect(() => { if (item?.essay && handlers.draft && !store.drafts.has(item.id + ':ai') && !(store.drafts.get(item.id) ?? item.value ?? '').trim()) writeAI(item); }, [item?.id]); // eslint-disable-line
  // 1–9 pick a choice when nothing on the page or in the dock is being typed into.
  useEffect(() => {
    if (!item?.choices?.length || item.multi || item.choices.length > 9) return;
    const key = e => { if (e.metaKey || e.ctrlKey || e.altKey || !/^[1-9]$/.test(e.key)) return; const t = e.composedPath()[0]; if (editable(t)) return;
      const c = item.choices[Number(e.key) - 1]; if (!c) return; e.preventDefault(); e.stopPropagation(); choose(Number(e.key) - 1); };
    document.addEventListener('keydown', key, true); return () => document.removeEventListener('keydown', key, true);
  }, [item?.id]); // eslint-disable-line
  if (!item) return null;
  const remember = Boolean(item.remember);
  const saved = () => store.ui$({ saved: remember ? { id: item.id, at: Date.now() } : null });
  const draft = aiOf(item.id), keptAI = draft.text && text.trim() === draft.text.trim() ? draft.by : '';
  const all = [...ctl.allItems()].sort((a, b) => Number(store.done.has(b.id)) - Number(store.done.has(a.id)));
  const use = () => { const v = text.trim(); if (!v) return; handlers.answer?.(item, v, remember, keptAI); saved(); ctl.resolveItem(item); };
  const typed = v => { setText(v); store.drafts.set(item.id, v); };
  const typeIn = async () => {
    const v = text.trim(); if (!v || finding) return;
    setFinding(true); setMiss('');
    const r = await Promise.resolve(handlers.typeIn ? handlers.typeIn(item, v, remember) : handlers.answer?.(item, v, remember)).catch(e => ({ error: e?.message || 'That didn’t work. Try again.' }));
    if (live.current !== item.id) return;
    setFinding(false);
    if (r?.error) { setMiss(r.error); return; }
    saved(); ctl.resolveItem(item);
  };
  // "Check all that apply": each tick applies at once; after a short pause with something ticked, move on by itself.
  const tickAndWait = next => { clearTimeout(advance.current); setMoving(next.length > 0); if (next.length) advance.current = setTimeout(() => { saved(); ctl.resolveItem(item); }, 800); };
  function choose(which) { handlers.choose?.(item, which, remember); saved(); ctl.resolveItem(item); }
  // Answering on the page: fold the dock so the page (and the field) is in view.
  const onPage = () => { handlers.jump?.(item); store.ui$({ qOpen: false, qCur: item.id }); };
  const field = 'h-11 min-w-0 flex-1 rounded-full border border-line bg-white px-4 text-[15px] shadow-field outline-none transition focus:border-accent focus:shadow-ring';
  return <>
    <div className="flex items-center gap-2">
      <div className="flex flex-1 gap-[5px]">{all.map(i => <button key={i.id} type="button" aria-label={(store.done.has(i.id) ? 'Answered: ' : 'Go to: ') + i.question} onClick={() => { if (!store.done.has(i.id)) ctl.go(i.id); }}
        className={cx('h-1.5 w-[22px] rounded-full', store.done.has(i.id) ? 'bg-[#8FD3B0]' : i.id === item.id ? 'bg-accent' : 'bg-[#E3E5E9]')} />)}</div>
      {item.el ? <Round icon="target" label="Show this field on the page" onClick={() => handlers.jump?.(item, true)} /> : null}</div>
    <Clamp lines={4} className="break-words text-[18px] font-semibold leading-snug tracking-[-.01em]">{item.question}{item.ai ? <> <AiMark by={item.ai} /></> : null}</Clamp>
    {item.detail ? <Clamp lines={3} className="-mt-1.5 text-[13px] leading-relaxed text-ink-3">{item.detail}</Clamp> : null}
    {item.provenance ? <p className="-mt-1.5 m-0 text-[13px] leading-relaxed text-ink-3">{item.provenance}</p> : null}
    {item.choices?.length && item.multi ? <>
        <p role="status" className="-mt-1 m-0 text-[13px] text-ink-3">{moving ? 'Moving on… tick more to stay.' : 'Tick all that apply.'}</p>
        <div role="group" aria-label={item.question} className="flex max-h-[220px] flex-wrap gap-2 overflow-auto">{item.choices.map((c, i) => { const on = ticked.includes(i);
          return <Choice key={i} on={on} aria-pressed={on} title={c.label} onClick={() => { const next = on ? ticked.filter(x => x !== i) : [...ticked, i]; setTicked(next); handlers.choose?.(item, next, remember); tickAndWait(next); }}>
            <span className="inline-flex items-center gap-1.5">{on ? <Icon name="check" size={12} strokeWidth={2.4} /> : null}{c.label}</span></Choice>; })}</div></>
      : item.choices?.length > 10 ? <div className="relative">
        <select aria-label={item.question} defaultValue="" onChange={e => { if (e.target.value !== '') choose(Number(e.target.value)); }}
          className="h-11 w-full cursor-pointer appearance-none rounded-full border border-line bg-white pl-4 pr-10 text-[15px] shadow-field outline-none transition focus:border-accent focus:shadow-ring">
          <option value="" disabled>Choose an answer…</option>{item.choices.map((c, i) => <option key={i} value={i}>{c.label}</option>)}</select>
        <Icon name="chevron" size={13} className="pointer-events-none absolute right-4 top-[16px] text-ink-3" /></div>
      : item.choices?.length ? <div role="group" aria-label={item.question} className="flex flex-wrap gap-2">{item.choices.map((c, i) => <Choice key={i} on={c.on} n={item.choices.length <= 9 ? i + 1 : 0} title={c.label}
        onClick={() => choose(i)}>{c.label}</Choice>)}</div>
      : item.inline && isText(item.el) ? <div className="flex gap-2">
        <input value={text} onChange={e => typed(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); use(); } }}
          aria-label={item.question} placeholder={item.placeholder || 'Your answer'} autoFocus className={field} />
        <StepButton label="Use" onClick={use} disabled={!text.trim()} /></div>
      : item.essay ? <>{text.trim() ? null : (item.suggestions || []).map((sg, i) => <button key={i} type="button" title={sg.answer} onClick={() => typed(sg.answer)}
          className="flex w-full flex-col gap-0.5 rounded-2xl bg-[#F5F8FF] px-4 py-2.5 text-left hover:bg-[#EDF2FF]"><small className="text-[13px] font-semibold text-accent">Start from a past answer</small>
          <span className="text-[14px] leading-snug text-[#2A2E36]">{sg.answer.length > 150 ? sg.answer.slice(0, 148) + '…' : sg.answer}</span></button>)}
        <div className="relative">
          <textarea value={draft.busy ? '' : text} onChange={e => typed(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.stopPropagation(); use(); } }}
            aria-label={item.question} aria-busy={draft.busy ? 'true' : undefined} readOnly={draft.busy} maxLength={item.el?.maxLength > 0 ? item.el.maxLength : undefined}
            placeholder={draft.busy ? '' : 'Write your answer here'} rows={4}
            className={cx('block h-[clamp(88px,16vh,200px)] max-h-[min(260px,34vh)] min-h-[88px] w-full resize-y rounded-2xl border border-l-[3px] border-line bg-white px-3.5 py-2.5 text-[15px] leading-relaxed shadow-field outline-none transition-[border-color] duration-500 focus:border-accent',
              (draft.busy || keptAI) && '!border-l-[#8B5CF6]')} />
          {draft.busy ? <span role="status" className="pointer-events-none absolute left-4 top-3 flex items-center gap-2 text-[14px] font-semibold"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="#8B5CF6" style={{ animation: 'ai-pulse 1.4s ease-in-out infinite' }}><path d={STAR} /></svg><span className="ai-text">AI is writing a draft…</span></span> : null}</div>
        {draft.error ? <p role="alert" className="-mt-1 m-0 text-[13px] text-warn">{draft.error}</p>
          : <p className="-mt-1 m-0 flex items-center gap-2 text-[13px] text-ink-3">{keptAI ? <><AiMark by={keptAI} />Draft from your profile, résumé and the job. Edit it to make it yours.</> : null}
            <span className="flex-1" />{handlers.draft ? <Button variant="tint" size="sm" className="!h-8 !rounded-full !bg-[#EEF2FB] !px-3.5 !text-accent-deep" disabled={draft.busy} onClick={() => writeAI(item, true)}>{draft.busy ? 'Writing…' : text.trim() ? 'Rewrite' : 'Write with AI'}</Button> : null}</p>}
        <div className="flex justify-end"><StepButton label="Use this answer" disabled={!text.trim() || draft.busy} onClick={use} /></div></>
      : item.loading ? <p role="status" className="m-0 flex items-center gap-2 text-[14px] text-ink-3"><Icon name="clock" size={13} />Reading the choices…</p>
      : item.el?.type === 'file' ? <div className="flex flex-wrap gap-2"><Choice onClick={onPage}>Attach it on the page</Choice></div>
      : <><div className="flex gap-2">
          <input value={text} onChange={e => { typed(e.target.value); setMiss(''); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); typeIn(); } }} readOnly={finding}
            type={item.secret ? 'password' : 'text'} autoComplete={item.secret ? 'new-password' : 'off'}
            aria-label={item.question} placeholder={item.secret ? 'Create a password for this site' : item.search ? 'Type to search the site’s list' : 'Your answer'} autoFocus className={field} />
          <StepButton label={finding ? 'Finding…' : 'Use'} disabled={!text.trim() || finding} onClick={typeIn} /></div>
        {miss ? <p role="alert" className="-mt-1 m-0 text-[13px] text-warn">{miss}</p>
          : <p className="-mt-1 m-0 text-[13px] text-ink-3">{item.secret ? 'JobFiller fills both password boxes. Save a job-site password in Job-site logins and it’s filled for you next time.' : item.search ? 'JobFiller searches the site’s list with this and picks the match.' : 'JobFiller enters it on the page for you.'}</p>}</>}
  </>;
}
// Everything JobFiller guessed, in one list: tap a row to change it on the page, or one tap for "All look right".
function ChecksSheet({ items, ctl }) {
  const { store, handlers } = ctl;
  return <>
    <h2 className="m-0 text-[18px] font-semibold tracking-[-.01em]">We guessed {items.length === 1 ? 'this' : 'these'} from your profile</h2>
    <div className="overflow-hidden rounded-2xl bg-[#FAFBFC] shadow-[0_0_0_1px_#EEF0F3]">{items.map(it => <button key={it.id} type="button" title={it.provenance || ''}
      onClick={() => { handlers.jump?.(it); store.ui$({ editing: it.id, qOpen: true }); }}
      className="flex w-full items-center gap-3 border-b border-line-2 px-4 py-2.5 text-left last:border-b-0 hover:bg-[#F5F8FF]">
      <span className="min-w-0 flex-1 truncate text-[13px] text-ink-3">{it.question}</span><b className="max-w-[55%] truncate text-[15px] font-semibold">{it.value}</b><Icon name="chevronRight" size={13} className="text-ink-4" /></button>)}</div></>;
}
// "What <company> will receive": every section open. With automatic Submit, the list scrolls itself at the chosen speed
// and Submit is pressed READ_AFTER_SCROLL after it reaches the end. Touching the list pauses the scroll; touching it
// during those last seconds leaves Submit to the user. The outline shows how much of the list has gone by.
function ReviewSheet({ st, ctl, scroller }) {
  const { store, handlers } = ctl, ui = store.ui, m = st.summary || {}, fields = m.fields || [];
  const auto = st.auto === 'submit', phase = ui.rp;
  const pos = useRef(0), raf = useRef(0), timer = useRef(0);
  const progress = () => { const el = scroller.current; if (!el) return; const span = el.scrollHeight - el.clientHeight; ctl.setReadP?.(span > 1 ? el.scrollTop / span : 1); };
  // Start reading once per review (a new page or a new review starts again).
  useEffect(() => { if (auto && !phase) store.ui$({ rp: 'read' }); if (!auto && phase && phase !== 'manual') { clearTimeout(timer.current); store.ui$({ rp: 'manual', rdl: 0 }); } }, [auto, phase, st.since]); // eslint-disable-line
  useEffect(() => {
    cancelAnimationFrame(raf.current);
    const el = scroller.current; if (!el) return;
    if (phase === 'read') {
      pos.current = el.scrollTop; let last = 0, idle = 0;
      const speed = () => (SPEEDS.find(s => s[0] === ui.speed) || SPEEDS[2])[1];
      const step = now => {
        const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
        const span = el.scrollHeight - el.clientHeight;
        if (span <= 1) { idle += dt; if (idle < 1.2) { ctl.setReadP?.(Math.min(1, idle / 1.2)); raf.current = requestAnimationFrame(step); return; } }
        else { pos.current = Math.min(span, pos.current + speed() * dt); el.scrollTop = pos.current; ctl.setReadP?.(pos.current / span); }
        if (span <= 1 || pos.current >= span - 1) { ctl.setReadP?.(1); store.ui$({ rp: 'count', rdl: Date.now() + READ_AFTER_SCROLL }); return; }
        raf.current = requestAnimationFrame(step);
      };
      const t = setTimeout(() => { raf.current = requestAnimationFrame(step); }, 700);
      return () => { clearTimeout(t); cancelAnimationFrame(raf.current); };
    }
    if (phase === 'count') { clearTimeout(timer.current); timer.current = setTimeout(() => { if (store.ui.rp === 'count') (handlers.autoPress || handlers.press)?.(); }, Math.max(0, ui.rdl - Date.now())); return () => clearTimeout(timer.current); }
    progress();
  }, [phase]); // eslint-disable-line
  useEffect(() => { const el = scroller.current; if (!el) return;
    const touch = e => { if (e.composedPath().some(n => n?.dataset?.dockControls)) return;
      if (store.ui.rp === 'read') store.ui$({ rp: 'paused' }); else if (store.ui.rp === 'count') { clearTimeout(timer.current); store.ui$({ rp: 'manual', rdl: 0 }); handlers.stayHere?.(); } };
    const onScroll = () => { if (store.ui.rp !== 'read') progress(); };
    el.addEventListener('pointerdown', touch); el.addEventListener('wheel', touch, { passive: true }); el.addEventListener('scroll', onScroll, { passive: true });
    return () => { el.removeEventListener('pointerdown', touch); el.removeEventListener('wheel', touch); el.removeEventListener('scroll', onScroll); };
  }, []); // eslint-disable-line
  const setSpeed = v => { store.ui$({ speed: v }); try { globalThis.chrome?.storage?.local?.set({ dockReviewSpeed: v }); } catch {} };
  const reading = phase === 'read' || phase === 'paused';
  return <>
    <div data-dock-controls="1" className="sticky top-[-18px] z-[2] -mx-[18px] -mt-[18px] flex flex-wrap items-center gap-2 border-b border-line-2 bg-white px-[18px] pb-3 pt-3.5">
      <h2 className="m-0 min-w-[220px] flex-1 text-[18px] font-semibold leading-snug tracking-[-.01em]">What {m.company || 'the employer'} receives</h2>
      {auto || reading ? <>
        <div role="radiogroup" aria-label="Scrolling speed" className="flex gap-0.5 rounded-full bg-tint p-[3px]">{SPEEDS.map(([k]) => <button key={k} type="button" role="radio" aria-checked={ui.speed === k} onClick={() => setSpeed(k)}
          className={cx('h-[30px] rounded-full px-2.5 text-[13px] tabular-nums transition', ui.speed === k ? 'bg-white font-semibold text-accent-deep shadow-[0_1px_3px_rgba(16,24,40,.12)]' : 'font-medium text-ink-2 hover:text-ink')}>{k}×</button>)}</div>
        <Round icon={phase === 'paused' ? 'play' : 'pause'} label={phase === 'paused' ? 'Keep scrolling' : 'Pause'} className={reading ? '' : 'invisible'} onClick={() => store.ui$({ rp: phase === 'paused' ? 'read' : 'paused' })} />
      </> : <span className="text-[13px] text-ink-3">{fields.length} field{fields.length === 1 ? '' : 's'}</span>}</div>
    {fields.length ? <dl aria-label="Fields and answers" className="m-0">
      {fields.map((f, i) => <div key={i} className={cx('flex gap-3 border-b border-line-2 py-2 text-[14px] last:border-b-0', f.ai && 'border-l-[3px] border-l-[#8B5CF6] pl-2.5')}>
        <dt className="w-[42%] min-w-0 flex-none text-ink-3" title={f.label}><span className="line-clamp-2">{f.label}</span></dt>
        <dd className="m-0 min-w-0 flex-1 font-medium" title={f.value}>{f.ai ? <><AiMark by={f.ai} /> </> : null}<span className="break-words">{f.value}</span></dd></div>)}</dl>
      : <p className="m-0 text-[14px] text-ink-3">Your answers are on this page. Check them there before you submit.</p>}
    {m.warn ? <p className="m-0 text-[13px] font-medium text-warn">{m.warn}</p> : null}
    <p className="m-0 text-[13px] text-ink-3">JobFiller presses {m.company ? `${m.company}’s` : 'the page’s'} own “{st.primary?.label || 'Submit'}” button, nothing else.</p></>;
}
function SuccessSheet({ title, added }) {
  return <div role="status" className="flex flex-col items-center gap-1 px-4 pb-5 pt-6 text-center">
    <div className="fid-badge mb-2 h-[80px] w-[80px] rounded-full"><svg viewBox="0 0 84 84" width="80" height="80" aria-hidden="true"><circle cx="42" cy="42" r="36" fill="#EEFAF4" />
      <circle className="fid-ring" cx="42" cy="42" r="36" fill="none" stroke="#1FA971" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 42 42)" />
      <path className="fid-check" d="M28 43l10 10 19-21" fill="none" stroke="#1FA971" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
    <div className="fade-up-1 text-[18px] font-bold">{added ? 'Added to your application history' : 'Application sent'}</div>
    {title ? <div className="fade-up-2 text-[13px] text-ink-3">{title}</div> : null}</div>;
}
function Menu({ ctl, onClose }) {
  const items = ctl.handlers.menu?.() || [], ref = useRef(null);
  useEffect(() => { ref.current?.querySelector('button')?.focus({ preventScroll: true }); }, []);
  return <div ref={ref} role="menu" onKeyDown={e => { const list = [...ref.current.querySelectorAll('button')], i = list.indexOf(e.target);
      if (e.key === 'Escape') onClose(); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus(); } }}
    className="grid min-w-[240px] max-w-[300px] animate-up gap-px self-end rounded-[20px] bg-white p-1.5 shadow-pop">
    {items.map((it, i) => it === '-' ? <div key={i} className="mx-3 my-1 h-px bg-line-2" /> : it.heading ? <div key={i} className="px-3.5 pb-0.5 pt-1.5 text-[13px] font-semibold text-ink-4">{it.heading}</div>
      : <button key={i} type="button" role={it.checked !== undefined ? 'menuitemradio' : 'menuitem'} aria-checked={it.checked === undefined ? undefined : String(it.checked)} onClick={() => { onClose(); it.run(); }}
        className="flex h-9 w-full items-center gap-2.5 rounded-full px-3.5 text-left text-[15px] hover:bg-[#F2F6FF] focus:bg-[#F2F6FF] focus:outline-none">{it.label}{it.checked ? <Icon name="check" size={14} strokeWidth={2.2} className="ml-auto text-accent" /> : null}</button>)}</div>;
}

export function Dock({ ctl }) {
  const { store, handlers } = ctl;
  useSyncExternalStore(store.subscribe, () => store.v);
  const st = store.state, ui = store.ui, kind = st.kind;
  const [menu, setMenu] = useState(false), [readP, setReadP] = useState(0);
  const card = useRef(null), scroller = useRef(null), pillSince = useRef(0), lastMode = useRef('bar'), [, settle] = useState(0);
  ctl.setReadP = setReadP;
  useEffect(() => { ctl.redraw(); }, [ui.qCur, ui.qOpen]); // eslint-disable-line
  useEffect(() => { if (!pillSince.current || lastMode.current === 'pill') return; const t = setTimeout(() => settle(x => x + 1), 720); return () => clearTimeout(t); });
  useEffect(() => { if (!menu) return; const away = e => { if (!e.composedPath().some(n => n?.dataset?.dockRoot)) setMenu(false); }; document.addEventListener('pointerdown', away, true); return () => document.removeEventListener('pointerdown', away, true); }, [menu]);
  // The review speed is remembered (extension storage, never the employer's site storage).
  useEffect(() => { if (ui.speed) return; store.ui.speed = '1'; try { globalThis.chrome?.storage?.local?.get?.('dockReviewSpeed', r => { const v = r?.dockReviewSpeed; if (SPEEDS.some(s => s[0] === v)) store.ui$({ speed: v }); }); } catch {} }, []); // eslint-disable-line
  // "Saved for next time · Undo" stays for 3 seconds after an answer.
  useEffect(() => { if (!ui.saved) return; const t = setTimeout(() => store.ui$({ saved: null }), 3000); return () => clearTimeout(t); }, [ui.saved]); // eslint-disable-line
  const final = kind === 'ready' && st.primary?.final;
  // Minimizing never lets anything happen unseen: an automatic Continue or Submit stops, the review scroll pauses.
  const fold = v => { setMenu(false);
    if (v) { if (final && ui.rp === 'read') store.ui.rp = 'paused'; else if (kind === 'ready' && st.auto) { store.ui.rp = 'manual'; handlers.stayHere?.(); } }
    store.ui$({ folded: v }); };
  useEffect(() => { const esc = e => { if (e.key !== 'Escape' || ui.hidden || ui.folded) return; if (!e.composedPath().some(n => n?.dataset?.dockRoot)) return;
    if (ui.picker) store.ui$({ picker: false }); else if (ui.editing) store.ui$({ editing: null }); else fold(true); };
    document.addEventListener('keydown', esc, true); return () => document.removeEventListener('keydown', esc, true); });
  if (ui.hidden) return null;

  const list = handlers.profiles?.() || [], active = list.find(p => p.active) || null;
  const who = active ? [active.preferredName || active.firstName, active.label].filter(Boolean).join(' · ') : st.who || 'Your profile';
  const avatar = enabled => <button type="button" disabled={!enabled || list.length < 2} title={`Filling as ${who}`} aria-label={list.length > 1 && enabled ? `Filling as ${who}. Change profile` : `Filling as ${who}`}
    onClick={e => { e.stopPropagation(); store.ui$({ picker: !ui.picker }); }}
    className={cx('grid flex-none place-items-center rounded-full shadow-[0_0_0_2px_#fff,0_0_0_3px_#E4E7EC] transition', enabled && list.length > 1 ? 'hover:shadow-[0_0_0_2px_#fff,0_0_0_3px_#3366F0]' : 'cursor-default', !enabled && 'opacity-55')}>
    <Avatar person={active || { name: who }} size={32} /></button>;
  const company = st.company || st.summary?.company || handlers.job?.().company || '';

  // What the dock shows: its size (mode), colour (tone), status dot, words, progress and buttons.
  let mode = 'bar', tone = 'blue', dot = 'dot', count = 0, main = '', sub = '', p = 0, run = false, ai = false, waiting = false, right = null, sheet = null, sheetHead = false, sheetKey = kind;
  if (kind === 'offer') {
    const label = active?.label || st.version || 'your profile';
    main = 'Ready to fill'; sub = st.best ? 'Best match for this job' : 'Fills this form with your profile';
    right = <StepButton label={`Fill as ${label}`} onClick={() => { store.ui$({ picker: false }); handlers.fill?.(); }} />;
    if (list.length > 1) { mode = 'sheet'; sheet = <OfferSheet ctl={ctl} />; }
  } else if (kind === 'filling') {
    const aiN = /^Answering (\d+) questions? with AI/.exec(st.text || ''), phase = st.text && !/^Filling…?$/.test(st.text) ? st.text : '';
    mode = 'pill';
    if (aiN) { tone = 'violet'; ai = true; run = true; dot = 'ai'; main = `AI writing · ${aiN[1]} answer${aiN[1] === '1' ? '' : 's'}`; }
    else if (st.total) { p = Math.min(1, st.done / st.total); dot = 'pulse'; main = `Filling · ${st.field || 'Reading the form'}`; right = <span className="flex-none text-[15px] font-semibold tabular-nums text-accent-deep">{Math.round(p * 100)}%</span>; }
    else { run = true; dot = 'pulse'; main = phase || 'Reading the form…'; }
  } else if (kind === 'review') {
    const left = ctl.unresolved(), needs = left.filter(i => i.level === 'needs'), checks = left.filter(i => i.level === 'check'), all = ctl.allItems();
    tone = 'amber'; waiting = true; dot = 'count'; count = left.length; p = all.length ? 1 - left.length / all.length : 0;
    const editing = ui.editing && left.find(i => i.id === ui.editing);
    if (editing) { main = 'Change it on the page'; sub = 'The highlighted field'; right = <StepButton label="Done" onClick={() => { store.ui$({ editing: null }); ctl.resolveItem(editing); }} />; dot = 'count'; }
    else if (!ui.qOpen) { main = `${left.length} question${left.length === 1 ? '' : 's'} for you`; sub = 'Your answers go straight onto the page'; right = <StepButton tone="warm" label="Answer" onClick={() => { store.ui$({ qOpen: true }); const it = ctl.curItem(); if (it) handlers.reveal?.(it); }} />; }
    else if (needs.length) {
      let item = ctl.curItem(); if (!item || item.level !== 'needs') item = needs[0];
      mode = 'sheet'; sheetKey = 'q:' + item.id; sheet = <QuestionSheet ctl={ctl} item={item} />;
      main = `${left.length} left`;
      sub = ui.saved ? <>Saved for next time · <button type="button" className="font-semibold text-accent-deep hover:underline" onClick={() => { const id = ui.saved.id; store.done.delete(id); store.ui$({ saved: null }); ctl.go(id); }}>Undo</button></>
        : item.choices?.length && !item.multi && item.choices.length <= 9 ? `Tap an answer or press 1–${item.choices.length}` : item.essay ? 'Write it, then press Use this answer' : 'Answer here or on the page';
      right = left.length > 1 ? <Soft onClick={() => ctl.go(ctl.nextAfter(item.id))}>Skip</Soft> : null;
    } else {
      mode = 'sheet'; sheetKey = 'checks'; sheet = <ChecksSheet items={checks} ctl={ctl} />;
      main = `Check ${checks.length} guess${checks.length === 1 ? '' : 'es'}`; sub = 'Tap one to change it on the page';
      right = <StepButton label="All look right" onClick={() => { for (const it of checks) ctl.resolveItem(it); }} />;
    }
  } else if (kind === 'ready') {
    const pr = st.primary;
    if (pr && pr.final) {
      const reading = ui.rp === 'read' || ui.rp === 'paused', counting = ui.rp === 'count' && st.auto === 'submit';
      mode = 'sheet'; sheetHead = true; sheetKey = 'review'; sheet = <ReviewSheet st={st} ctl={ctl} scroller={scroller} />; p = readP;
      main = reading ? `Check what ${company || 'the employer'} receives` : 'Ready to submit'; dot = reading && ui.rp === 'read' ? 'pulse' : 'check';
      sub = ui.rp === 'paused' ? 'Paused · press ▶ to keep going' : reading ? 'Scrolling through · touch the list to pause' : counting ? 'Sends when the count ends · touch the list to stop' : 'Take your time. Nothing is sent until you press Submit.';
      const label = pr.label && !/^submit$/i.test(pr.label) ? pr.label : `Submit${company ? ' to ' + company : ''}`;
      right = <StepButton label={label} until={counting ? ui.rdl : 0} from={ui.rdl - READ_AFTER_SCROLL} onClick={() => handlers.press?.()} />;
    } else if (pr) {
      p = 1; dot = 'check'; main = 'This page is done';
      const auto = st.auto === 'continue' && st.deadline > Date.now();
      sub = auto ? <>Going to the next page… <button type="button" className="font-semibold text-accent-deep hover:underline" onClick={() => handlers.stayHere?.()}>Stay here</button></> : st.step?.name || 'Everything here is filled';
      right = <StepButton label={pr.label || 'Continue'} until={auto ? st.deadline : 0} from={st.since} onClick={() => handlers.press?.()} />;
    } else { p = 1; dot = 'check'; main = 'All filled'; sub = 'Submit on the page when you’re ready'; right = st.canGo ? <Soft onClick={() => handlers.goSubmit?.()}>Go to Submit</Soft> : null; }
  } else if (kind === 'submitting') { mode = 'pill'; run = true; dot = 'spin'; main = `Submitting${company ? ' to ' + company : ''}…`; }
  else if (['submitted', 'saved', 'learn'].includes(kind)) { mode = 'done'; tone = 'green'; p = 1; sheet = <SuccessSheet added={st.added === true} />; }
  else if (kind === 'trust') { main = `Fill ${st.platform} forms automatically?`; sub = 'You can change this any time'; right = <><Soft onClick={() => handlers.trust?.(false)}>Not now</Soft><StepButton label="Turn on" onClick={() => handlers.trust?.(true)} /></>; }
  else if (kind === 'best-effort') { p = 1; dot = 'dot'; tone = 'amber'; main = 'Filled what we could'; sub = 'This site isn’t a known form. Check every field.'; }
  else if (kind === 'paused') { tone = 'grey'; main = 'Paused on this site'; sub = 'JobFiller won’t fill here'; right = <Soft onClick={() => handlers.resume?.()}>Resume</Soft>; }
  else if (kind === 'notice') { tone = st.tone === 'amber' ? 'amber' : 'blue'; main = st.text; sub = st.sub; if (st.action) right = st.action.quiet ? <Soft onClick={st.action.run}>{st.action.label}</Soft> : <StepButton label={st.action.label} onClick={st.action.run} />; }
  else if (kind === 'error') { tone = 'red'; main = 'Something went wrong'; sub = st.text || ''; if (st.action) right = <Soft onClick={st.action.run}>{st.action.label}</Soft>; }
  if (ui.picker && ['offer', 'review', 'ready', 'best-effort'].includes(kind)) { mode = 'sheet'; sheet = <PickerSheet ctl={ctl} />; sheetKey = 'picker'; sheetHead = false; }

  // Shrink to the pill only when the work lasts: a moment of "Reading the form…" between two pages keeps the bar's
  // size, so the dock never jumps back and forth.
  if (mode === 'pill') { if (!pillSince.current) pillSince.current = Date.now(); if (Date.now() - pillSince.current < 700 && !['pill', 'mini'].includes(lastMode.current)) { mode = 'bar'; sub = ''; } }
  else pillSince.current = 0;
  lastMode.current = mode;
  const narrow = typeof innerWidth === 'number' && innerWidth < 520;
  const showAvatar = ['offer', 'review', 'ready', 'best-effort', 'filling'].includes(kind) && mode !== 'pill' && kind !== 'offer' && !narrow;
  const menuOk = Boolean(handlers.menu) && !['submitting', 'submitted', 'saved', 'learn', 'trust'].includes(kind);
  const say = typeof sub === 'string' && sub ? `${main}. ${sub}` : main;
  const folded = ui.folded && mode !== 'done';
  if (folded) {
    mode = 'mini';
    main = kind === 'review' ? `Question${count === 1 ? '' : 's'} for you` : kind === 'filling' && !run ? `Filling · ${Math.round(p * 100)}%` : kind === 'ready' && final ? 'Ready to submit' : kind === 'ready' ? 'This page is done' : main;
  }
  const root = <div data-dock-root="1" className={cx('fixed left-1/2 flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-col items-center gap-2 font-sans text-ink antialiased transition-[bottom,opacity]', ui.framed ? 'duration-150' : 'duration-500', ui.off && 'pointer-events-none opacity-0')}
    style={{ bottom: `calc(${ui.lift}px + env(safe-area-inset-bottom, 0px))` }}>
    {ui.callout && !folded ? <div role="status" className="flex max-w-[min(480px,calc(100vw-32px))] animate-up items-center gap-2 rounded-full bg-white py-1 pl-4 pr-1.5 text-[14px] shadow-pop">
      <span className="truncate"><b className="font-semibold">{ui.callout.title}</b>{ui.callout.sub ? ' · ' + ui.callout.sub : ''}</span>
      <Button size="sm" className="!rounded-full" onClick={() => { const c = ui.callout; store.ui$({ callout: null }); c.run(); }}>{ui.callout.action || 'Switch'}</Button>
      <Round icon="x" label="Dismiss" size={28} onClick={() => store.ui$({ callout: null })} /></div> : null}
    {menu && !folded ? <Menu ctl={ctl} onClose={() => setMenu(false)} /> : null}
    <div key={ui.enter} ref={card} data-card="1" role={folded ? 'button' : undefined} tabIndex={folded ? 0 : undefined} aria-label={folded ? `JobFiller: ${main}. Open` : undefined}
      onClick={folded ? () => fold(false) : undefined} onKeyDown={folded ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fold(false); } } : undefined}
      className={cx('dock-card relative bg-white shadow-dock outline-none focus-visible:ring-2 focus-visible:ring-accent', mode === 'pill' || mode === 'mini' ? 'rounded-[28px]' : 'rounded-[22px]',
        ui.leaving ? 'animate-leave' : 'animate-cardIn', waiting && 'dock-wait', ai && 'dock-ai', folded && 'dock-mini')}
      style={{ width: `min(${WIDTH[mode]}px, calc(100vw - 24px))`, '--edge': TONE[tone] }}>
      <Edge p={p} run={run} />
      <Morph>
        {sheet && !folded && mode !== 'done' ? <section key={sheetKey} ref={scroller} onKeyDown={e => { if (e.key === 'Escape' && ui.picker) { e.stopPropagation(); store.ui$({ picker: false }); } }}
          className={cx('dock-scroll flex max-h-[min(440px,58vh)] animate-up flex-col gap-3 overflow-auto overscroll-contain px-[18px] pb-4 pt-[18px] [&>*]:flex-none', mode !== 'done' && 'border-b border-line-2', sheetHead && 'has-head')}>{sheet}</section> : null}
        {mode !== 'done' ? <div role="group" aria-label="JobFiller" className={cx('flex items-center gap-2.5', mode === 'mini' ? 'min-h-[48px] py-1.5 pl-2.5 pr-3.5' : mode === 'pill' ? 'min-h-[56px] py-2 pl-3 pr-[18px]' : 'min-h-[66px] py-2.5 pl-3.5 pr-2.5')}>
          <StatusDot kind={dot} count={count} />
          <div className="flex min-w-[64px] flex-1 flex-col leading-[1.3]" aria-live="polite" title={typeof sub === 'string' && sub ? `${main} · ${sub}` : main}>
            <span className={cx('truncate text-[15px] font-semibold', ai && mode !== 'mini' && 'ai-text max-w-full')}>{main}</span>
            {sub && mode !== 'mini' && mode !== 'pill' ? <span className="truncate text-[13px] text-ink-3">{sub}</span> : null}</div>
          {mode === 'mini' ? <Icon name="chevronUp" size={14} strokeWidth={2} className="text-ink-4" />
            : <>{mode !== 'pill' ? <Round icon="chevron" label="Minimize (Esc)" onClick={e => { e.stopPropagation(); fold(true); }} /> : null}
              {menuOk && mode !== 'pill' && !narrow ? <Round icon="more" label="More" aria-haspopup="menu" aria-expanded={menu} onClick={e => { e.stopPropagation(); setMenu(!menu); }} /> : null}
              {showAvatar ? avatar(kind !== 'filling') : null}{right}</>}
        </div> : sheet}
      </Morph>
    </div>
    <span className="sr-only" role="status" aria-live="polite">{say}</span>
  </div>;
  return root;
}
