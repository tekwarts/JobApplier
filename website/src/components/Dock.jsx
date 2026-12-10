// A picture of JobFiller's dock, drawn to match the real one (ui/src/dock/Dock.jsx): one white object at the bottom
// that changes size with what it needs from you —
//   pill   JobFiller is working and there is nothing to press (filling, AI writing, submitting)
//   bar    one thing to do: status dot · words · ⌄ · ⋯ · avatar · the main button at the right edge
//   sheet  a decision (another profile, the review before submitting), opened above the bar
//   done   the success check
// Its outline is the progress of the CURRENT step only, from the top centre clockwise; a full loop is 100%. Tones:
// blue working, amber waiting for you (the outline breathes), violet AI, green sent.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Sam Rivera, the practice candidate, keeps two profiles: one per kind of job (same as the extension's onboarding).
export const PROFILES = [
  { id: 'ops', label: 'Operations', city: 'Chicago, IL', resume: 'Sam-Rivera-Operations.pdf', title: 'Operations Manager' },
  { id: 'sc', label: 'Supply Chain', city: 'Chicago, IL', resume: 'Sam-Rivera-Supply-Chain.pdf', title: 'Supply Chain Lead' },
];
export const EMAIL = 'sam.rivera@example.com';

const TONE = { blue: '#3366F0', amber: '#F08A2B', green: '#1FA971', violet: '#8B5CF6', grey: '#A3A7B0' };
const WIDTH = { pill: 380, bar: 600, sheet: 600, done: 340 };
const STAR = 'M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z';
const ICON = { chevron: ['M4 6l4 4 4-4'], more: ['M3.5 8h.01M8 8h.01M12.5 8h.01'], x: ['M4 4l8 8M12 4l-8 8'], check: ['M3.5 8.5l3 3L12.5 5'],
  pause: ['M5.5 3.5v9', 'M10.5 3.5v9'], play: ['M5.5 3.8v8.4L12 8z'] };
export const Icon = ({ name, size = 16, sw = 1.7 }) => <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
  {ICON[name].map(d => <path key={d} d={d} />)}</svg>;
export const Spark = ({ className = '' }) => <svg className={className} viewBox="0 0 16 16" aria-hidden="true"><path d={STAR} /></svg>;

export const Avatar = ({ size = 32 }) => <span className="dk-av" style={{ width: size, height: size, fontSize: Math.round(size * .36) }} aria-hidden="true">SR</span>;
// Marks an answer JobFiller's AI wrote, beside its question, wherever answers are reviewed.
export const AiMark = () => <span className="dk-ai" title="Written by AI. Check it before you submit."><Spark />AI</span>;
// The round icon buttons of the bar.
const Round = ({ icon, label, onClick }) => onClick
  ? <button type="button" className="dk-round" aria-label={label} title={label} onClick={onClick}><Icon name={icon} /></button>
  : <span className="dk-round" aria-hidden="true"><Icon name={icon} /></span>;

// The status dot at the left of the bar: a tinted circle in the dock's tone.
export function Dot({ kind = 'dot', count }) {
  if (kind === 'spin') return <span className="dk-dot spin" aria-hidden="true" />;
  return <span className="dk-dot" aria-hidden="true">{kind === 'check' ? <Icon name="check" size={14} sw={2.4} /> : kind === 'ai' ? <Spark /> : kind === 'count' ? count
    : <i className={kind === 'pulse' ? 'pulse' : ''} />}</span>;
}

// The main button of a step: a pill that ends in a round slot. Counting down, the slot is a small loop that fills like
// the outline (`left` 0…1 of the count still to go) with the seconds inside; otherwise an arrow.
export function StepButton({ label, onClick, left = null, secs, tone, press, cursor, yours, disabled }) {
  const Tag = onClick ? 'button' : 'span';
  return <Tag type={onClick ? 'button' : undefined} onClick={onClick} disabled={onClick ? disabled : undefined} title={label}
    className={`dk-step${tone === 'warm' ? ' warm' : ''}${press ? ' press' : ''}`}>
    <span className="lbl">{label}</span>
    {left !== null ? <span className="dk-count" aria-label={`in ${secs} seconds`}><svg viewBox="0 0 24 24" width="24" height="24"><circle className="rt" cx="12" cy="12" r="10" />
        <circle className="rp" cx="12" cy="12" r="10" pathLength="100" transform="rotate(-90 12 12)" style={{ strokeDashoffset: 100 * Math.max(0, Math.min(1, left)) }} /></svg><b>{secs}</b></span>
      : <span className="dk-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M8.5 12h7M12.5 8.5 16 12l-3.5 3.5" /></svg></span>}
    {cursor ? <i className="kd-cursor" aria-hidden="true" /> : null}{yours ? <i className="kd-yours">Your turn</i> : null}
  </Tag>;
}
export const Soft = ({ children, onClick }) => onClick ? <button type="button" className="dk-soft" onClick={onClick}>{children}</button> : <span className="dk-soft">{children}</span>;
// An answer chip: round, with its number key when there is one.
export const Choice = ({ n, on, children, onClick }) => { const Tag = onClick ? 'button' : 'span';
  return <Tag type={onClick ? 'button' : undefined} className={`dk-choice${on ? ' on' : ''}${n ? ' n' : ''}`} onClick={onClick}>{n ? <kbd>{n}</kbd> : null}<span>{children}</span></Tag>; };

// The outline: a faint full track plus the progress `p`, as a path from the top centre, clockwise. `run` = a moving dash.
function Edge({ p, run }) {
  const svg = useRef(null), [box, setBox] = useState({ w: 0, h: 0, r: 22 });
  useLayoutEffect(() => {
    const el = svg.current?.parentElement; if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setBox({ w: el.offsetWidth, h: el.offsetHeight, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 22 }));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const { w, h } = box, a = Math.max(0, Math.min(box.r, h / 2) - 1), R = w - 1, B = h - 1, c = w / 2;
  const d = !w ? '' : `M${c} 1H${R - a}A${a} ${a} 0 0 1 ${R} ${1 + a}V${B - a}A${a} ${a} 0 0 1 ${R - a} ${B}H${1 + a}A${a} ${a} 0 0 1 1 ${B - a}V${1 + a}A${a} ${a} 0 0 1 ${1 + a} 1H${c}`;
  return <svg ref={svg} className="dk-edge" aria-hidden="true">
    <defs><linearGradient id="dk-ai-grad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8B5CF6" /><stop offset=".5" stopColor="#EC6FCF" /><stop offset="1" stopColor="#3366F0" />
      <animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="2.4s" repeatCount="indefinite" /></linearGradient></defs>
    <rect className="t" x="1" y="1" width={Math.max(0, w - 2)} height={Math.max(0, h - 2)} rx={a} />
    <path className={`p${run ? ' run' : ''}`} d={d} pathLength="100" style={run ? undefined : { strokeDashoffset: 100 - Math.max(0, Math.min(1, p)) * 100, opacity: p > .002 ? 1 : 0 }} />
  </svg>;
}

// The dock. `right` is the main button (or the percentage while filling); `avatar` shows Sam's avatar (a button when
// `onAvatar` is given: it opens the profile picker).
export function Dock({ mode = 'bar', tone = 'blue', dot = 'dot', count, main, sub, p = 0, run = false, avatar = false, onAvatar, right = null, sheet = null, sheetHead = false, className = '', live = false }) {
  // `live`: the visitor can use this dock (otherwise it is a picture, hidden from screen readers).
  const ai = tone === 'violet', waiting = tone === 'amber';
  return <div className={`dk ${className}`} role={live ? 'region' : undefined} aria-label={live ? 'JobFiller dock' : undefined} aria-hidden={live ? undefined : 'true'}>
    <div className={`dk-card m-${mode}${waiting ? ' wait' : ''}${ai ? ' is-ai' : ''}`} style={{ '--edge': TONE[tone], '--w': WIDTH[mode] + 'px' }}>
      <Edge p={p} run={run} />
      <div className="dk-in">
        {mode === 'done' ? sheet : <>
          {sheet ? <section className={`dk-sheet${sheetHead ? ' head' : ''}`}>{sheet}</section> : null}
          <div className="dk-bar"><Dot kind={dot} count={count} />
            <span className="dk-text"><b className={ai && mode === 'pill' ? 'ai-text' : ''}>{main}</b>{sub && mode !== 'pill' ? <small>{sub}</small> : null}</span>
            {mode !== 'pill' ? <><Round icon="chevron" label="Minimize" /><span className="dk-more"><Round icon="more" label="More" /></span></> : null}
            {avatar ? onAvatar ? <button type="button" className="dk-avb can" title="Filling as Sam" aria-label="Filling as Sam. Change profile" onClick={onAvatar}><Avatar /></button>
              : <span className="dk-avb"><Avatar /></span> : null}
            {right}
          </div></>}
      </div>
    </div>
    <span className="sr-only" aria-live="polite">{[main, typeof sub === 'string' ? sub : ''].filter(Boolean).join('. ')}</span>
  </div>;
}

// ── Sheets ──
// Offer with two profiles: the main button fills with one; a chip fills with the other.
export const OfferSheet = ({ others = [PROFILES[1]], onPick }) => <>
  <p className="dk-note">Or fill with another profile</p>
  <div className="dk-chips">{others.map((p, i) => <Choice key={p.id} n={i + 2} onClick={onPick ? () => onPick(p.id) : undefined}>{p.label}</Choice>)}</div></>;

export function PickerSheet({ value, onPick, onClose, best = 'sc' }) {
  return <>
    <div className="dk-h"><h3>Fill as which profile?</h3>{onClose ? <Round icon="x" label="Close" onClick={onClose} /> : null}</div>
    <div className="dk-picks" role="radiogroup" aria-label="Profiles">{PROFILES.map(p => <button key={p.id} type="button" role="radio" aria-checked={p.id === value} className={p.id === value ? 'on' : ''} onClick={() => onPick(p.id)}>
      <Avatar size={36} /><b>Sam · {p.label}</b>{p.id === best ? <em>Best match</em> : null}</button>)}</div>
    <p className="dk-note">Switching updates the fields that come from your profile. Anything you typed stays.</p></>;
}

// "What <company> receives": every field, AI answers marked. `progress` (0…1) scrolls the list while it is read
// automatically; the speed control and pause show then, as in the real dock.
export function ReviewSheet({ company, rows, button = 'Submit', progress = null, paused = false }) {
  const list = useRef(null);
  useEffect(() => { const el = list.current?.closest('.dk-sheet'); if (el && progress !== null) el.scrollTop = (el.scrollHeight - el.clientHeight) * progress; }, [progress]);
  const reading = progress !== null;
  return <>
    <div className="dk-rh"><h3>What {company} receives</h3>
      {reading ? <><span className="dk-speed" aria-hidden="true">{['0.5', '0.75', '1', '1.5', '2'].map(k => <i key={k} className={k === '1' ? 'on' : ''}>{k}×</i>)}</span>
        <Round icon={paused ? 'play' : 'pause'} label={paused ? 'Keep scrolling' : 'Pause'} /></> : <small>{rows.length} fields</small>}</div>
    <dl ref={list} className="dk-review">{rows.map(([k, v, ai], i) => <div key={k + i} className={ai ? 'is-ai' : ''}><dt>{k}</dt><dd>{ai ? <><AiMark /> </> : null}{v}</dd></div>)}</dl>
    <p className="dk-note">JobFiller presses {company}’s own “{button}” button, nothing else.</p></>;
}

// The success check after Submit.
export const Sent = ({ title }) => <div className="dk-sent" role="status"><span className="dk-badge"><svg viewBox="0 0 84 84" width="80" height="80" aria-hidden="true"><circle cx="42" cy="42" r="36" fill="#EEFAF4" />
  <circle className="kd-ring" cx="42" cy="42" r="36" fill="none" stroke="#1FA971" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 42 42)" />
  <path className="kd-tick" d="M28 43l10 10 19-21" fill="none" stroke="#1FA971" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
  <b>Application sent</b>{title ? <small>{title}</small> : null}</div>;

// Dock states the demos share.
export const offerDock = ({ profile = PROFILES[0], press, cursor, yours, onFill, onPick, sub = 'Best match for this job' } = {}) => ({
  mode: 'sheet', main: 'Ready to fill', sub, sheet: <OfferSheet others={PROFILES.filter(p => p.id !== profile.id)} onPick={onPick} />,
  right: <StepButton label={`Fill as ${profile.label}`} press={press} cursor={cursor} yours={yours} onClick={onFill} /> });
export const fillingDock = ({ p, field }) => ({ mode: 'pill', dot: 'pulse', p, main: field ? `Filling · ${field}` : 'Reading the form…', run: !field,
  right: field ? <span className="dk-pct">{Math.round(p * 100)}%</span> : null });
export const aiDock = (n = 1) => ({ mode: 'pill', tone: 'violet', dot: 'ai', run: true, main: `AI writing · ${n} answer${n === 1 ? '' : 's'}` });

// The last page, hands-free: the review scrolls itself (the outline shows how much has gone by), then Submit counts
// down 3 seconds and is pressed, then the success check. `t` ticks since the page was ready.
export const READ = 34, COUNT = 64; // ticks: reading ends at READ, Submit is pressed at COUNT (≈3 s later)
export function finalDock({ t: raw, company, job, rows, button = 'Submit application', stopped = false }) {
  const t = Math.max(0, raw), label = `Submit to ${company}`;
  if (!stopped && t >= COUNT + 5) return { mode: 'done', tone: 'green', p: 1, sheet: <Sent title={job} /> };
  if (!stopped && t >= COUNT) return { mode: 'pill', dot: 'spin', run: true, main: `Submitting to ${company}…` };
  const read = Math.min(1, t / READ), sheet = <ReviewSheet company={company} rows={rows} button={button} progress={stopped ? null : Math.min(1, Math.max(0, (t - 4) / (READ - 4)))} />;
  const base = { mode: 'sheet', sheetHead: true, avatar: true, sheet, p: stopped ? 1 : read };
  if (stopped) return { ...base, dot: 'check', main: 'Ready to submit', sub: 'Take your time. Nothing is sent until you press Submit.', right: <StepButton label={label} /> };
  if (t < READ) return { ...base, dot: 'pulse', main: `Check what ${company} receives`, sub: 'Scrolling through · touch the list to pause', right: <StepButton label={label} /> };
  const left = (COUNT - t) / (COUNT - READ);
  return { ...base, dot: 'check', main: 'Ready to submit', sub: 'Sends when the count ends · touch the list to stop', right: <StepButton label={label} left={left} secs={Math.max(1, Math.ceil(left * 3))} /> };
}

// A clock in ticks (default 110 ms) that runs from 0 to `end` while `run` is true and starts over each time it turns on.
// With `hold`, it waits that many ticks at the end and plays again, like a looping GIF. With reduced motion it jumps
// to the end and stays.
export function useTicks(run, end, ms = 110, hold = 0) {
  const [t, setT] = useState(0);
  useEffect(() => {
    setT(0); if (!run) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) { setT(end); return; }
    const id = setInterval(() => setT(x => x >= end + hold ? (hold ? 0 : x) : x + 1), ms);
    return () => clearInterval(id);
  }, [run, end, ms, hold]);
  return Math.min(t, end);
}

// A counter that goes up every `ms` while `run` is true: use it as a React key to replay a CSS animation.
export function useLoop(run, ms) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const id = setInterval(() => setN(x => x + 1), ms); return () => clearInterval(id);
  }, [run, ms]);
  return n;
}
