// The dock's UI: one light card, centred at the bottom. A bar (icon · what's happening · profile · one button · ⋯) and, above
// it in the same card, a sheet for the profile picker, the questions only you can answer (one at a time), the review, the
// submit and the success animation. Drawn only from the reusable components.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Avatar, Button, Chip, Icon, IconButton, Switch, Tile, Kbd } from '../components/index.js';
import { cx } from '../lib/cx.js';
import appIcon from '../../../extension/icons/icon.svg?raw';

// Marks an answer the user's AI wrote, beside its question, wherever answers are reviewed.
function AiMark({ by, size = 14 }) {
  const say = `Written by ${by || 'AI'}. Check it before you submit.`;
  return <span role="img" aria-label={say} title={say} className="inline-flex flex-none items-center gap-0.5 rounded-full bg-[#EEF2FF] px-1.5 py-[1px] align-[1px] text-[12px] font-semibold tracking-[.02em] text-[#4F46E5]">
    <svg viewBox="0 0 16 16" width={size - 3} height={size - 3} aria-hidden="true" fill="currentColor"><path d="M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z" /></svg>AI</span>;
}

const isText = el => el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' && /^(text|email|tel|url|number|search|)$/i.test(el.type || '')) && !el.closest?.('[role="combobox"]') && !el.getAttribute('role');
const stepOf = st => st.step && st.step.total > 1 ? `Step ${st.step.index + 1} of ${st.step.total}${st.step.name ? ' · ' + st.step.name : ''}` : '';

// Progress ring; with a label (the percentage) it is drawn larger with the label in the middle.
function Ring({ p, spin, label }) {
  const C = 2 * Math.PI * 12, size = label ? 42 : 30;
  const svg = <svg viewBox="0 0 30 30" width={size} height={size} aria-hidden="true" className={cx('flex-none', spin && 'spin-slow')} style={spin ? { animation: 'spin .9s linear infinite' } : undefined}>
    <circle cx="15" cy="15" r="12" fill="none" stroke="#E6ECFB" strokeWidth={label ? 2.6 : 3.5} />
    <circle cx="15" cy="15" r="12" fill="none" stroke="#3366F0" strokeWidth={label ? 2.6 : 3.5} strokeLinecap="round" strokeDasharray={C} strokeDashoffset={spin ? C * .72 : C * (1 - Math.max(0, Math.min(1, p)))} transform="rotate(-90 15 15)" style={{ transition: 'stroke-dashoffset .3s linear' }} /></svg>;
  return label ? <span className="relative grid flex-none place-items-center" style={{ width: size, height: size }}>{svg}<span className="absolute text-[12.5px] font-bold tabular-nums text-accent-deep">{label}</span></span> : svg;
}
const Glyph = ({ kind, p, spin }) => kind === 'ring' ? <Ring p={p} spin={spin} />
  : kind === 'logo' ? <Tile tone="blue" size={30}>J</Tile>
  : kind === 'dot' ? <span aria-hidden="true" className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-[#FFF1E2]"><span className="h-2.5 w-2.5 rounded-full bg-warn-dot" /></span>
  : kind === 'check' ? <Tile icon="check" tone="green" size={30} round />
  : kind === 'red' ? <span aria-hidden="true" className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-bad-wash"><span className="h-2 w-2 rounded-full bg-bad" /></span>
  : <span aria-hidden="true" className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-tint"><span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-ink-4" /></span>;

function Text({ main, sub, tone, eyebrow }) {
  // Filling: a small caption ("Now filling") over the field being filled. AI at work: violet caption, and a line under.
  if (eyebrow) return <div className="flex min-w-0 flex-1 flex-col" aria-live="polite">
    <span className={cx('text-[12px] font-semibold uppercase tracking-[.07em]', tone === 'ai' ? 'ai-text w-fit' : 'text-ink-4')}>{eyebrow}</span>
    <span className="truncate text-[17px] font-semibold leading-snug" title={main}>{main}</span>
    {sub ? <span className={cx('truncate text-[14px]', tone === 'ai' ? 'font-medium text-[#7C4DDB]' : 'text-ink-3')}>{sub}</span> : null}</div>;
  return <div className="flex min-w-0 flex-1 flex-col gap-px" aria-live="polite">
    <span className="truncate text-[15.5px] font-semibold">{main}</span>
    {sub ? <span className={cx('truncate text-[14px]', tone === 'warm' ? 'text-warn' : tone === 'ok' ? 'font-medium text-good' : 'text-ink-3')}>{sub}</span> : null}</div>;
}
function ProfileChip({ ctl, enabled }) {
  const { store, handlers } = ctl, list = handlers.profiles?.() || [], p = list.find(x => x.active) || null, st = store.state;
  const who = p ? [p.preferredName || p.firstName, p.label].filter(Boolean).join(' · ') : st.who || st.version || 'Your profile';
  const can = enabled && list.length > 1;
  return <button type="button" disabled={!can} aria-expanded={can ? store.ui.picker : undefined} aria-label={can ? `Filling as ${who}. Change profile` : `Filling as ${who}`}
    onClick={e => { e.stopPropagation(); store.ui$({ picker: !store.ui.picker }); }}
    className={cx('flex h-[42px] max-w-[260px] flex-none items-center gap-2 rounded-full border border-line bg-white pl-1.5 pr-2.5 transition', can ? 'cursor-pointer hover:border-line-hover hover:shadow-lift' : 'cursor-default', !enabled && 'opacity-55')}>
    <Avatar person={p || { name: who }} size={32} />
    <span className="flex min-w-0 flex-col items-start leading-tight"><span className="text-[12px] text-ink-3">Filling as</span><b className="max-w-[180px] truncate text-[14.5px] font-semibold">{who}</b></span>
    {can ? <Icon name="chevron" size={11} className={cx('text-ink-3 transition-transform', store.ui.picker && 'rotate-180')} /> : null}</button>;
}

function PickerSheet({ ctl }) {
  const { store, handlers } = ctl, list = handlers.profiles?.() || [], after = store.state.kind !== 'offer';
  return <>
    <div className="flex items-center gap-2.5"><h2 className="m-0 flex-1 text-[17px] font-semibold">Fill as which profile?</h2><IconButton icon="x" label="Close" onClick={() => store.ui$({ picker: false })} /></div>
    <div role="radiogroup" aria-label="Profiles" className="grid gap-2">{list.map(p => <button key={p.id} type="button" role="radio" aria-checked={Boolean(p.active)}
      onClick={() => { store.ui$({ picker: false }); if (!p.active || store.state.ask) handlers.pickProfile?.(p.id); }}
      className={cx('flex w-full items-center gap-3 rounded-[14px] px-3 py-[11px] text-left transition', p.active ? 'bg-[#F5F8FF] shadow-[inset_0_0_0_1.5px_#3366F0]' : 'bg-white shadow-[inset_0_0_0_1px_#E6E8EC] hover:shadow-[inset_0_0_0_1px_#CDD2DA]')}>
      <span className={cx('h-[18px] w-[18px] flex-none rounded-full', p.active ? 'border-[5px] border-accent' : 'border-[1.5px] border-[#C3C6CE]')} />
      <Avatar person={p} size={40} />
      {/* Name + profile name only: no country, city or email in the dock. */}
      <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[15.5px] font-semibold">{[p.preferredName || p.firstName, p.label].filter(Boolean).join(' · ') || p.label}</b></span>
      {p.best ? <Chip tone="good">Best match</Chip> : p.isDefault ? <Chip>Default</Chip> : null}</button>)}</div>
    {store.state.kind === 'offer' && store.state.ask ? <p className="m-0 text-[14px] text-ink-3">Pick the profile for this application. JobFiller starts filling right away and keeps it for the next pages.</p> : null}
    {after ? <p className="m-0 text-[13px] text-ink-3">Switching updates the fields that come from your profile. Anything you typed stays.</p> : null}</>;
}

function QuestionSheet({ ctl }) {
  const { store, handlers } = ctl, item = ctl.curItem();
  const [text, setText] = useState(''), [remember, setRemember] = useState(true), [ticked, setTicked] = useState([]);
  useEffect(() => { setTicked((item?.choices || []).map((c, i) => c.on ? i : -1).filter(i => i >= 0)); }, [item?.id, item?.choices?.length]); // eslint-disable-line
  useEffect(() => { setText(store.drafts.get(item?.id) ?? item?.value ?? item?.prefill ?? ''); setRemember(store.drafts.has(item?.id + ':r') ? store.drafts.get(item?.id + ':r') : item?.remember?.on !== false); }, [item?.id]); // eslint-disable-line
  const advance = useRef(0), [moving, setMoving] = useState(false);
  useEffect(() => () => clearTimeout(advance.current), [item?.id]);
  useEffect(() => setMoving(false), [item?.id]);
  // Essays are written right here. AI drafts one as soon as the question opens (once per question, unless the user has
  // started typing); the draft stays in the box until the user edits it and presses Use. Results that arrive after the
  // user moved on are kept for when they come back.
  const live = useRef(''); live.current = item?.id || '';
  // Typed answers for every other kind of field (dropdowns are searched): busy while the page looks it up.
  const [finding, setFinding] = useState(false), [miss, setMiss] = useState('');
  useEffect(() => { setFinding(false); setMiss(''); }, [item?.id]);
  const [, bump] = useState(0), aiOf = id => store.drafts.get(id + ':ai') || {};
  const writeAI = (it, replace) => {
    if (!handlers.draft || aiOf(it.id).busy) return;
    store.drafts.set(it.id + ':ai', { busy: true }); bump(x => x + 1);
    Promise.resolve(handlers.draft(it, replace)).catch(e => ({ error: e?.message })).then(r => {
      const fresh = r?.answer && (replace || !(store.drafts.get(it.id) || '').trim());
      store.drafts.set(it.id + ':ai', r?.answer ? { by: r.by, text: r.answer } : { error: r?.error || 'AI could not write an answer just now.' });
      if (fresh) { store.drafts.set(it.id, r.answer); if (live.current === it.id) setText(r.answer); }
      bump(x => x + 1);
    });
  };
  useEffect(() => { if (item?.essay && handlers.draft && !store.drafts.has(item.id + ':ai') && !(store.drafts.get(item.id) ?? item.value ?? '').trim()) writeAI(item); }, [item?.id]); // eslint-disable-line
  if (!item) return null;
  const draft = aiOf(item.id), keptAI = draft.text && text.trim() === draft.text.trim() ? draft.by : '';
  // Answered questions come first, so "Question 2 of 4" counts what's done and the progress pills fill from the left.
  const skipOf = (n) => n > 1 && !(item.multi && ticked.length) ? <Button variant="tint" size="sm" className="!text-[14.5px]" onClick={() => ctl.go(ctl.nextAfter(item.id))}>Skip</Button> : null;
  const all = [...ctl.allItems()].sort((a, b) => Number(store.done.has(b.id)) - Number(store.done.has(a.id))), needs = all.filter(i => i.level === 'needs'), qi = needs.indexOf(item), left = ctl.unresolved().length;
  const skip = skipOf(left);
  const use = () => { const v = text.trim(); if (!v) return; handlers.answer?.(item, v, remember && Boolean(item.remember), keptAI); ctl.resolveItem(item); };
  const typed = v => { setText(v); store.drafts.set(item.id, v); };
  const typeIn = async () => {
    const v = text.trim(); if (!v || finding) return;
    setFinding(true); setMiss('');
    const r = await Promise.resolve(handlers.typeIn ? handlers.typeIn(item, v, remember && Boolean(item.remember)) : handlers.answer?.(item, v, remember && Boolean(item.remember))).catch(e => ({ error: e?.message || 'That didn’t work. Try again.' }));
    if (live.current !== item.id) return;
    setFinding(false);
    if (r?.error) { setMiss(r.error); return; }
    ctl.resolveItem(item);
  };
  // "Check all that apply": each tick applies at once; after a short pause with something ticked, move on by itself
  // (another tick restarts the wait), so the user never has to reach for a button.
  const tickAndWait = next => { clearTimeout(advance.current); setMoving(next.length > 0); if (next.length) advance.current = setTimeout(() => ctl.resolveItem(item), 800); };
  const choose = which => { handlers.choose?.(item, which, remember && Boolean(item.remember)); ctl.resolveItem(item); };
  // Answering on the page: fold the dock so the page (and the field) is in view.
  const onPage = () => { handlers.jump?.(item); store.ui$({ qOpen: false, qCur: item.id }); };
  return <>
    <div className="flex items-center gap-2.5">
      <span className={cx('text-[12.5px] font-semibold uppercase tracking-[.07em]', item.level === 'check' ? 'text-warn' : 'text-[#C2590A]')}>{item.level === 'check' ? 'Check our guess' : `Question ${qi + 1} of ${needs.length}`}</span>
      <div className="ml-0.5 flex gap-1">{all.map(i => <button key={i.id} type="button" aria-label={(store.done.has(i.id) ? 'Answered: ' : 'Go to: ') + i.question} onClick={() => { if (!store.done.has(i.id)) ctl.go(i.id); }}
        className={cx('h-1.5 w-5 rounded-full', store.done.has(i.id) ? 'bg-[#8FD3B0]' : i.id === item.id ? 'bg-accent' : 'bg-[#E3E5E9]')} />)}</div>
      <span className="flex-1" />
      {item.el ? <IconButton icon="target" label="Find this field on the page" onClick={() => handlers.jump?.(item, true)} /> : null}
      <IconButton icon="chevron" label="Hide questions" onClick={() => store.ui$({ qOpen: false })} /></div>
    <div className="break-words text-[18.5px] font-semibold leading-snug tracking-[-.01em]" title={item.question}>{item.question}{item.ai ? <> <AiMark by={item.ai} /></> : null}</div>
    {item.level === 'check' ? <>
      <p className="-mt-1 m-0 text-[14.5px] leading-relaxed text-ink-3">{item.provenance || 'A best guess from your profile.'}</p>
      <div className="flex items-baseline justify-between gap-3 rounded-xl bg-warn-wash px-3 py-2.5"><span className="text-[14.5px] text-[#6A3A0A]">We filled</span><b className="truncate text-[17px] font-bold" title={item.value}>{item.value}</b></div>
      <div className="flex flex-wrap gap-2"><Choice on onClick={() => ctl.resolveItem(item)}>Looks right</Choice><Choice onClick={onPage}>Change it on the page</Choice></div>
    </> : <>
      {item.provenance ? <p className="-mt-1 m-0 text-[14.5px] leading-relaxed text-ink-3">{item.provenance}</p> : null}
      {item.choices?.length && item.multi ? <>
          <p role="status" className="-mt-1 m-0 text-[14px] text-ink-3">{moving ? 'Moving on… tick more to stay.' : 'Tick all that apply.'}</p>
          <div role="group" aria-label={item.question} className="flex max-h-[220px] flex-wrap gap-2 overflow-auto">{item.choices.map((c, i) => { const on = ticked.includes(i);
            return <Choice key={i} on={on} aria-pressed={on} title={c.label} onClick={() => { const next = on ? ticked.filter(x => x !== i) : [...ticked, i]; setTicked(next); handlers.choose?.(item, next, remember && Boolean(item.remember)); tickAndWait(next); }}>
              <span className="inline-flex items-center gap-1.5">{on ? <Icon name="check" size={12} strokeWidth={2.4} /> : null}{c.label}</span></Choice>; })}</div></>
        : item.choices?.length > 10 ? <div className="relative">
          <select aria-label={item.question} defaultValue="" onChange={e => { if (e.target.value !== '') choose(Number(e.target.value)); }}
            className="h-[44px] w-full cursor-pointer appearance-none rounded-xl border border-line bg-white pl-3 pr-9 text-[15.5px] shadow-field outline-none transition focus:border-accent focus:shadow-ring">
            <option value="" disabled>Choose an answer…</option>{item.choices.map((c, i) => <option key={i} value={i}>{c.label}</option>)}</select>
          <Icon name="chevron" size={13} className="pointer-events-none absolute right-3 top-[15px] text-ink-3" /></div>
        : item.choices?.length ? <div role="group" aria-label={item.question} className="flex flex-wrap gap-2">{item.choices.map((c, i) => <Choice key={i} on={c.on} title={c.label}
          onClick={() => choose(i)}>{c.label}</Choice>)}</div>
        : item.inline && isText(item.el) ? <div className="flex gap-2">
          <input value={text} onChange={e => { setText(e.target.value); store.drafts.set(item.id, e.target.value); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); use(); } }}
            aria-label={item.question} placeholder={item.placeholder || 'Your answer'} autoFocus
            className="h-[42px] min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[15.5px] shadow-field outline-none transition focus:border-accent focus:shadow-ring" />
          <Button size="sm" className="h-[44px] !text-[15px]" onClick={use}>Use</Button></div>
        : item.essay ? <>{text.trim() ? null : (item.suggestions || []).map((sg, i) => <button key={i} type="button" title={sg.answer} onClick={() => typed(sg.answer)}
            className="flex w-full flex-col gap-0.5 rounded-xl bg-[#F5F8FF] px-3 py-2.5 text-left hover:bg-[#EDF2FF]"><small className="text-[13px] font-semibold text-accent">Start from a past answer</small>
            <span className="text-[14px] leading-snug text-[#2A2E36]">{sg.answer.length > 150 ? sg.answer.slice(0, 148) + '…' : sg.answer}</span></button>)}
          <div className="relative rounded-xl">
            {draft.busy ? <span aria-hidden="true" className="ai-edge z-[1]" /> : null}
            <textarea value={text} onChange={e => typed(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.stopPropagation(); use(); } }}
              aria-label={item.question} aria-busy={draft.busy ? 'true' : undefined} readOnly={draft.busy} maxLength={item.el?.maxLength > 0 ? item.el.maxLength : undefined}
              placeholder={draft.busy ? '' : 'Write your answer here'} rows={6}
              className={cx('block max-h-[min(260px,34vh)] min-h-[120px] w-full resize-y rounded-xl border border-line bg-white px-3 py-2.5 text-[15px] leading-relaxed shadow-field outline-none transition focus:border-accent focus:shadow-ring', draft.busy && 'text-ink-3')} />
            {draft.busy ? <span role="status" className="pointer-events-none absolute left-3 top-2.5 flex items-center gap-2 text-[14.5px] font-semibold"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="#8B5CF6" style={{ animation: 'ai-pulse 1.4s ease-in-out infinite' }}><path d="M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z" /></svg><span className="ai-text">AI is writing a draft…</span></span> : null}</div>
          {draft.error ? <p role="alert" className="-mt-1 m-0 text-[14px] text-warn">{draft.error}</p>
            : keptAI ? <p className="-mt-1 m-0 flex items-center gap-1.5 text-[14px] text-ink-3"><AiMark by={keptAI} />Draft from your profile, résumé and the job. Edit it to make it yours.</p> : null}
          <div className="flex flex-wrap items-center gap-2">
            {handlers.draft ? <Button variant="tint" size="sm" className="!text-[14.5px]" disabled={draft.busy} onClick={() => writeAI(item, true)}>{draft.busy ? 'Writing…' : text.trim() ? 'Rewrite with AI' : 'Write with AI'}</Button> : null}
            <span className="flex-1" />{skip}
            <Button size="sm" className="!text-[14.5px]" disabled={!text.trim() || draft.busy} onClick={use}>Use this answer</Button></div></>
        : item.loading ? <p role="status" className="m-0 flex items-center gap-2 text-[14.5px] text-ink-3"><Icon name="clock" size={13} />Reading the choices…</p>
        : item.el?.type === 'file' ? <div className="flex flex-wrap gap-2"><Choice onClick={onPage}>Attach it on the page</Choice></div>
        : <><div className="flex gap-2">
            <input value={text} onChange={e => { typed(e.target.value); setMiss(''); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); typeIn(); } }} readOnly={finding}
              type={item.secret ? 'password' : 'text'} autoComplete={item.secret ? 'new-password' : 'off'}
              aria-label={item.question} placeholder={item.secret ? 'Create a password for this site' : item.search ? 'Type to search the site’s list' : 'Your answer'} autoFocus
              className="h-[42px] min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[15.5px] shadow-field outline-none transition focus:border-accent focus:shadow-ring" />
            <Button size="sm" className="h-[44px] !text-[15px]" disabled={!text.trim() || finding} onClick={typeIn}>{finding ? 'Finding…' : 'Use'}</Button></div>
          {miss ? <p role="alert" className="-mt-1 m-0 text-[14px] text-warn">{miss}</p>
            : <p className="-mt-1 m-0 text-[14px] text-ink-3">{item.secret ? 'JobFiller fills both password boxes. Save a job-site password in Job-site logins and it’s filled for you next time.' : item.search ? 'JobFiller searches the site’s list with this and picks the match.' : 'JobFiller enters it on the page for you.'}</p>}</>}
    </>}
    {/* Remember switch and Skip; an essay keeps Skip beside its own buttons, so no row is left with Skip alone. */}
    {item.remember && item.level !== 'check' || (!item.essay && skip) ? <div className="flex items-center gap-2 pt-0.5">
      {item.remember && item.level !== 'check' ? <label className="flex cursor-pointer items-center gap-2.5 text-[14.5px] text-ink-2"><Switch checked={remember} label={item.remember.label} onChange={v => { setRemember(v); store.drafts.set(item.id + ':r', v); }} />{item.remember.label}</label> : null}
      <span className="flex-1" />{item.essay ? null : skip}</div> : null}</>;
}
function Choice({ on, children, ...rest }) {
  return <button type="button" {...rest} className={cx('h-[38px] max-w-full truncate rounded-full px-4 text-[15px] transition', on ? 'bg-accent-wash font-semibold text-accent-deep shadow-[inset_0_0_0_1.5px_#3366F0]' : 'bg-white font-medium shadow-[inset_0_0_0_1px_#DADCE1] hover:shadow-[inset_0_0_0_1px_#B9BEC8]')}>{children}</button>;
}
// "What <company> will receive". Before an automatic Submit the list grows and scrolls through every field by itself
// during the countdown, and Submit is pressed READ_AFTER_SCROLL after the scrolling ends; touching or scrolling it
// stops the countdown, so the user can read at their own pace.
const READ_AFTER_SCROLL = 3000, SCROLL_START = 600;
function ReviewSheet({ st, ctl }) {
  const m = st.summary || {}, fields = m.fields || [], list = useRef(null), counting = st.auto === 'submit' && st.deadline > Date.now();
  useEffect(() => {
    const el = list.current; if (!el || !counting) return;
    el.scrollTop = 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now() + SCROLL_START, span = Math.max(1000, st.deadline - Date.now() - SCROLL_START - READ_AFTER_SCROLL);
    let raf = 0; const step = now => { const t = Math.min(1, Math.max(0, (now - start) / span)); el.scrollTop = (el.scrollHeight - el.clientHeight) * (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2); if (t < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    const stop = () => { cancelAnimationFrame(raf); ctl.handlers.stayHere?.(); };
    el.addEventListener('wheel', stop, { passive: true }); el.addEventListener('pointerdown', stop); el.addEventListener('touchstart', stop, { passive: true });
    return () => { cancelAnimationFrame(raf); el.removeEventListener('wheel', stop); el.removeEventListener('pointerdown', stop); el.removeEventListener('touchstart', stop); };
  }, [counting, st.deadline]); // eslint-disable-line
  return <>
    <div className="flex flex-wrap items-center gap-2.5"><h2 className="m-0 min-w-0 flex-1 text-[17px] font-semibold">What {m.company || 'the employer'} will receive</h2><ProfileChip ctl={ctl} enabled /></div>
    {fields.length ? <dl ref={list} aria-label="Fields and answers" tabIndex={0} className={cx('m-0 overflow-auto overscroll-contain rounded-xl bg-[#FAFBFC] shadow-[0_0_0_1px_#EEF0F3]', counting ? 'max-h-[min(380px,48vh)]' : 'max-h-[min(300px,40vh)]')}>
      {fields.map((f, i) => <div key={i} className="flex gap-3 border-b border-line-2 px-3 py-2 text-[14.5px] last:border-b-0">
        <dt className="w-[45%] min-w-0 flex-none text-ink-3" title={f.label}><span className="line-clamp-2">{f.ai ? <><AiMark by={f.ai} /> </> : null}{f.label}</span></dt>
        <dd className="m-0 min-w-0 flex-1 font-medium" title={f.value}><span className="line-clamp-3 break-words">{f.value}</span></dd></div>)}</dl>
      : <p className="m-0 text-[14.5px] text-ink-3">Your answers are listed on this page. Check them there before you submit.</p>}
    {m.warn ? <p className="m-0 text-[13px] font-medium text-warn">{m.warn}</p> : null}
    <p className="m-0 text-[13px] text-ink-3">{counting ? 'Touch this list, or anywhere on the page, to stop and check it yourself. ' : ''}JobFiller presses {m.company ? `${m.company}’s` : 'the page’s'} own “{st.primary?.label || 'Submit'}” button, nothing else.</p></>;
}
function SubmittingSheet({ company }) {
  return <div className="flex flex-col items-center gap-2.5 px-2 pb-1.5 pt-3.5 text-center">
    <svg viewBox="0 0 84 84" width="84" height="84" aria-hidden="true"><circle cx="42" cy="42" r="36" fill="#F5F8FF" stroke="#E6ECFB" strokeWidth="5" />
      <g style={{ animation: 'spin .9s linear infinite', transformOrigin: '42px 42px' }}><path d="M42 6a36 36 0 0 1 36 36" fill="none" stroke="#3366F0" strokeWidth="5" strokeLinecap="round" /></g></svg>
    <div className="text-[19px] font-bold">Submitting to {company || 'the employer'}…</div><div className="text-[14.5px] text-ink-3">Pressing the site’s own Submit button</div></div>;
}
function SuccessSheet({ title, added }) {
  return <div role="status" className="flex flex-col items-center gap-2.5 px-2 pb-1.5 pt-3.5 text-center">
    <div className="fid-badge h-[84px] w-[84px] rounded-full"><svg viewBox="0 0 84 84" width="84" height="84" aria-hidden="true"><circle cx="42" cy="42" r="36" fill="#EEFAF4" />
      <circle className="fid-ring" cx="42" cy="42" r="36" fill="none" stroke="#1FA971" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 42 42)" />
      <path className="fid-check" d="M28 43l10 10 19-21" fill="none" stroke="#1FA971" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
    <div className="fade-up-1 text-[19px] font-bold">{added ? 'Successfully added to application history' : 'Application sent'}</div>
    {title ? <div className="fade-up-2 text-[14.5px] text-ink-3">{title}</div> : null}</div>;
}
function Menu({ ctl, onClose }) {
  const items = ctl.handlers.menu?.() || [], ref = useRef(null);
  useEffect(() => { ref.current?.querySelector('button')?.focus({ preventScroll: true }); }, []);
  return <div ref={ref} role="menu" onKeyDown={e => { const list = [...ref.current.querySelectorAll('button')], i = list.indexOf(e.target);
      if (e.key === 'Escape') onClose(); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus(); } }}
    className="grid min-w-[230px] max-w-[300px] animate-up gap-px self-end rounded-[14px] bg-white p-1.5 shadow-pop">
    {items.map((it, i) => it === '-' ? <div key={i} className="mx-2 my-1 h-px bg-line-2" /> : it.heading ? <div key={i} className="px-3 pb-0.5 pt-1.5 text-[12.5px] font-semibold uppercase tracking-[.05em] text-ink-4">{it.heading}</div>
      : <button key={i} type="button" role={it.checked !== undefined ? 'menuitemradio' : 'menuitem'} aria-checked={it.checked === undefined ? undefined : String(it.checked)} onClick={() => { onClose(); it.run(); }}
        className="flex h-9 w-full items-center gap-2.5 rounded-[9px] px-3 text-left text-[15.5px] hover:bg-[#F2F6FF] focus:bg-[#F2F6FF] focus:outline-none">{it.label}{it.checked ? <Icon name="check" size={14} strokeWidth={2.2} className="ml-auto text-accent" /> : null}</button>)}</div>;
}

export function Dock({ ctl }) {
  const { store, handlers } = ctl;
  useSyncExternalStore(store.subscribe, () => store.v);
  const st = store.state, ui = store.ui, kind = st.kind;
  const [menu, setMenu] = useState(false), [, tick] = useState(0);
  useEffect(() => { ctl.redraw(); }, [ui.qCur, ui.qOpen]); // eslint-disable-line
  // The automatic Submit countdown redraws a few times a second.
  useEffect(() => { if (st.auto !== 'submit' || !st.deadline) return; const id = setInterval(() => tick(x => x + 1), 250); return () => clearInterval(id); }, [st.auto, st.deadline]);
  useEffect(() => { if (!menu) return; const away = e => { if (!e.composedPath().some(n => n?.dataset?.dockRoot)) setMenu(false); }; document.addEventListener('pointerdown', away, true); return () => document.removeEventListener('pointerdown', away, true); }, [menu]);
  if (ui.hidden) return null;
  // The dock never names the job: it says what JobFiller is doing (progress, the field being filled, what's left).
  const ji = handlers.job?.() || {};
  let aiOn = false, glyph = null, eyebrow = '', main = '', sub = '', subTone = '', chip = null, buttons = [], sheet = null, menuOk = Boolean(handlers.menu), say = '';
  const btn = (label, run, variant = 'primary', extra) => <Button key={label} variant={variant} className="h-11 !text-[15.5px]" onClick={e => { e.stopPropagation(); run(); }}>{label}{extra}</Button>;
  if (kind === 'offer') { glyph = <Glyph kind="logo" />; main = st.ask ? 'Which profile?' : 'Ready to fill'; sub = st.ask ? 'Pick one and filling starts' : 'Fills this form with your profile'; chip = <ProfileChip ctl={ctl} enabled />; buttons = [btn('Fill', () => { store.ui$({ picker: false }); handlers.fill?.(); })]; }
  else if (kind === 'filling') {
    // Left: the progress circle with its percentage. Middle: what is being filled right now.
    const p = st.total ? Math.min(1, st.done / st.total) : 0, phase = st.text && st.text !== 'Filling…' ? st.text : '', ai = /^Answering (\d+) questions? with AI/.exec(phase);
    glyph = ai ? <span aria-hidden="true" className="ai-orb grid h-[42px] w-[42px] flex-none place-items-center rounded-full text-white"><Icon name="spark" size={20} /></span>
      : <Ring p={p} spin={!st.total} label={st.total ? `${Math.round(p * 100)}%` : ''} />;
    eyebrow = ai ? 'JobFiller AI' : phase ? 'In progress' : 'Now filling';
    main = ai ? `Writing ${ai[1]} answer${ai[1] === '1' ? '' : 's'}` : phase || st.field || 'Reading the form…';
    // AI writes on its own: nothing to press, so the dock says so.
    if (ai) { sub = 'No interruptions. AI handles it for you.'; subTone = 'ai'; aiOn = true; }
    chip = <ProfileChip ctl={ctl} />; }
  else if (kind === 'review') {
    const left = ctl.unresolved(), n = left.filter(i => i.level === 'needs').length, c = left.filter(i => i.level === 'check').length;
    glyph = <Glyph kind="dot" />; main = stepOf(st) || 'Almost done'; sub = [n ? `${n} question${n === 1 ? '' : 's'}` : '', c ? `${c} to check` : ''].filter(Boolean).join(' · ') + ' left'; subTone = 'warm'; chip = <ProfileChip ctl={ctl} enabled />;
    if (!ui.qOpen || ui.picker) buttons = [btn(`Answer ${left.length}`, () => { store.ui$({ picker: false, qOpen: true }); const it = ctl.curItem(); if (it) handlers.reveal?.(it); }, 'warm')];
    if (ui.qOpen && !ui.picker) sheet = <QuestionSheet ctl={ctl} />;
  } else if (kind === 'ready') {
    const p = st.primary, step = stepOf(st);
    // Automatic Submit: the review grows and scrolls; the ring counts down; Stop leaves Submit to the user.
    if (p && p.final && st.auto === 'submit') { const left = Math.max(0, st.deadline - Date.now()), total = Math.max(1, st.deadline - (st.since || st.deadline - 8000));
      glyph = <Glyph kind="ring" p={1 - left / total} />; main = left > 400 ? `Submitting in ${Math.ceil(left / 1000)}s` : 'Submitting…'; sub = 'Check what will be sent'; subTone = 'ok';
      buttons = [btn('Stop', () => handlers.stayHere?.(), 'tint'), btn('Submit now', () => handlers.press?.())]; if (!ui.picker) sheet = <ReviewSheet st={st} ctl={ctl} />; }
    else if (p && p.final) { glyph = <Glyph kind="check" />; main = 'Ready to submit'; sub = step || 'Everything is filled'; buttons = [btn(p.label && !/^submit$/i.test(p.label) ? p.label : 'Submit application', () => handlers.press?.())]; if (!ui.picker) sheet = <ReviewSheet st={st} ctl={ctl} />; }
    // Hands-free: JobFiller presses this page's Continue in a moment; "Stay here" keeps the user on this page.
    else if (p && st.auto === 'continue') { glyph = <Glyph kind="ring" spin />; main = step ? `Step ${st.step.index + 1} of ${st.step.total} done` : 'This page is done'; sub = 'Going on to the next step…'; subTone = 'ok'; chip = <ProfileChip ctl={ctl} enabled />; buttons = [btn('Stay here', () => handlers.stayHere?.(), 'tint')]; }
    else if (p) { glyph = <Glyph kind="check" />; main = step ? `Step ${st.step.index + 1} of ${st.step.total} done` : 'This page is done'; sub = st.step?.name || 'Everything here is filled'; chip = <ProfileChip ctl={ctl} enabled />; buttons = [btn(p.label || 'Continue', () => handlers.press?.(), 'primary', <Kbd>⌘↩</Kbd>)]; }
    else { glyph = <Glyph kind="check" />; main = 'All filled'; sub = 'Submit on the page when you’re ready'; chip = <ProfileChip ctl={ctl} enabled />; if (st.canGo) buttons = [btn('Go to Submit', () => handlers.goSubmit?.(), 'tint')]; }
  } else if (kind === 'submitting') { glyph = <Glyph kind="ring" spin />; main = 'Submitting…'; sub = 'Don’t close this tab'; sheet = <SubmittingSheet company={st.company || ji.company} />; menuOk = false; }
  else if (['submitted', 'saved', 'learn'].includes(kind)) { sheet = <SuccessSheet added={st.added === true} />; menuOk = false; }
  else if (kind === 'trust') { glyph = <Glyph kind="logo" />; main = `Fill ${st.platform} forms automatically?`; sub = 'You can change this in Settings'; buttons = [btn('Not now', () => handlers.trust?.(false), 'tint'), btn('Turn on', () => handlers.trust?.(true))]; menuOk = false; }
  else if (kind === 'best-effort') { glyph = <Glyph kind="hollow" />; main = 'Filled what we could'; sub = 'This site isn’t a known form. Check every field.'; chip = <ProfileChip ctl={ctl} enabled />; }
  else if (kind === 'paused') { glyph = <Glyph kind="hollow" />; main = 'Paused on this site'; sub = 'JobFiller won’t fill here'; buttons = [btn('Resume', () => handlers.resume?.(), 'tint')]; }
  else if (kind === 'notice') { glyph = <Glyph kind={st.tone === 'amber' ? 'dot' : 'logo'} />; main = st.text; sub = st.sub; if (st.action) buttons = [btn(st.action.label, st.action.run, st.action.quiet ? 'tint' : 'primary')]; }
  else if (kind === 'error') { glyph = <Glyph kind="red" />; main = 'Something went wrong'; sub = st.text || ''; if (st.action) buttons = [btn(st.action.label, st.action.run, 'tint')]; }
  if (ui.picker && ['offer', 'review', 'ready', 'best-effort'].includes(kind)) sheet = <PickerSheet ctl={ctl} />;
  const hasBar = Boolean(glyph);
  // Fold (only when the user presses Minimize): the dock shrinks to the JobFiller icon at the bottom centre and keeps
  // working; a tap opens it again. Every new page starts with the dock open.
  const fold = v => { setMenu(false); store.ui$({ folded: v }); };
  if (ui.folded && hasBar) {
    const count = kind === 'review' ? ctl.unresolved().length : 0;
    return <div data-dock-root="1" className={cx('fixed left-1/2 -translate-x-1/2 font-sans text-ink antialiased transition-[bottom,opacity] duration-300', ui.off && 'pointer-events-none opacity-0')} style={{ bottom: `calc(${ui.lift}px + env(safe-area-inset-bottom, 0px))` }}>
      <button type="button" onClick={() => fold(false)} aria-label={`Open JobFiller: ${main}${sub ? ', ' + sub : ''}`} title={`${main}${sub ? ' · ' + sub : ''}`}
        className="relative grid h-[52px] w-[52px] animate-cardIn place-items-center rounded-[16px] bg-white shadow-dock transition-transform hover:scale-105">
        <span aria-hidden="true" className="block h-[46px] w-[46px] [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: appIcon }} />
        {count ? <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-warn-dot px-1 text-[12.5px] font-bold text-white">{count}</span> : null}
      </button>
      <span className="sr-only" role="status" aria-live="polite">{say || main}</span></div>;
  }
  const sheetKey = kind + (ui.picker ? ':p' : kind === 'review' ? ':' + (ctl.curItem()?.id || '') : '');
  return <div data-dock-root="1" className={cx('fixed left-1/2 flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-col items-center gap-2 font-sans text-ink antialiased transition-[bottom,opacity]', ui.framed ? 'duration-150' : 'duration-500', ui.off && 'pointer-events-none opacity-0')}
    style={{ bottom: `calc(${ui.lift}px + env(safe-area-inset-bottom, 0px))` }}>
    {ui.callout ? <div role="status" className="flex max-w-[min(480px,calc(100vw-32px))] animate-up items-center gap-2 rounded-full bg-white py-1 pl-3.5 pr-1.5 text-[14.5px] shadow-pop">
      <span className="truncate"><b className="font-semibold">{ui.callout.title}</b>{ui.callout.sub ? ' · ' + ui.callout.sub : ''}</span>
      <Button size="sm" onClick={() => { const c = ui.callout; store.ui$({ callout: null }); c.run(); }}>{ui.callout.action || 'Switch'}</Button>
      <IconButton icon="x" label="Dismiss" size={28} onClick={() => store.ui$({ callout: null })} /></div> : null}
    {menu ? <Menu ctl={ctl} onClose={() => setMenu(false)} /> : null}
    <div key={ui.enter} data-card="1"
      className={cx('relative w-[min(600px,calc(100vw-24px))] overflow-hidden rounded-[20px] bg-white shadow-dock', ui.leaving ? 'animate-leave' : 'animate-cardIn')}>
      {aiOn ? <span aria-hidden="true" className="ai-edge z-10" /> : null}
      {sheet ? <section key={sheetKey} className={cx('flex max-h-[min(460px,62vh)] animate-up flex-col gap-3 overflow-auto overscroll-contain px-4 pb-3.5 pt-4', hasBar && 'border-b border-line-2')}
        onKeyDown={e => { if (e.key === 'Escape') store.ui$(ui.picker ? { picker: false } : { qOpen: false }); }}>{sheet}</section> : null}
      {hasBar ? <div role="group" aria-label="JobFiller" className="flex min-h-[64px] items-center gap-2.5 pb-1 pl-3.5 pr-2.5 pt-2.5">
        {glyph}<Text main={main} sub={sub} tone={subTone} eyebrow={eyebrow} />{chip}{buttons}
          {menuOk ? <IconButton icon="more" label="More" aria-haspopup="menu" aria-expanded={menu} onClick={e => { e.stopPropagation(); setMenu(!menu); }} /> : null}
      </div> : null}
      {/* Minimize: a small handle at the bottom centre of the dock. */}
      {hasBar ? <button type="button" aria-label="Minimize the dock" title="Minimize" onClick={e => { e.stopPropagation(); fold(true); }}
        className="mx-auto mb-1 grid h-[18px] w-12 place-items-center rounded-full text-ink-4 transition hover:bg-tint hover:text-ink-2 focus-visible:bg-tint focus-visible:text-ink-2 focus-visible:outline-none">
        <Icon name="chevron" size={13} strokeWidth={2.2} /></button> : null}
    </div>
    <span className="sr-only" role="status" aria-live="polite">{say || main}</span>
  </div>;
}
