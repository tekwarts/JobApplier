// A picture of JobFiller's dock, drawn to match the real one (ui/src/dock/Dock.jsx): one white card at the bottom of the
// page with a bar (progress ring or check · what's happening · "Filling as" profile chip · one button · fold · more) and,
// above it in the same card, an optional sheet (the profile picker, what the employer will receive…).
import { useEffect, useRef, useState } from 'react';

// Sam Rivera, the practice candidate, keeps two profiles: one per kind of job (same as the extension's onboarding).
export const PROFILES = [
  { id: 'ops', label: 'Operations', city: 'Chicago, IL', resume: 'Sam-Rivera-Operations.pdf', title: 'Operations Manager', best: 'Operations' },
  { id: 'sc', label: 'Supply Chain', city: 'Chicago, IL', resume: 'Sam-Rivera-Supply-Chain.pdf', title: 'Supply Chain Lead', best: 'Supply Chain' },
];
export const EMAIL = 'sam.rivera@example.com';

const C = 2 * Math.PI * 12;
export const Ring = ({ p = 0 }) => <svg className="kd-glyph" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="12" fill="none" stroke="#E6ECFB" strokeWidth="3.5" />
  <circle cx="15" cy="15" r="12" fill="none" stroke="#3366F0" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0, Math.min(1, p)))} transform="rotate(-90 15 15)" style={{ transition: 'stroke-dashoffset .25s linear' }} /></svg>;
export const Check = () => <span className="kd-glyph kd-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>;
export const Logo = () => <span className="kd-glyph kd-logo" aria-hidden="true">J</span>;
export const Avatar = ({ size = 32 }) => <span className="kd-av" style={{ width: size, height: size, fontSize: Math.round(size * .36) }} aria-hidden="true">SR</span>;

export function ProfileChip({ profile, onClick, open, pulse }) {
  const who = `Sam · ${profile.label}`;
  const Tag = onClick ? 'button' : 'span';
  return <Tag type={onClick ? 'button' : undefined} className={`kd-chip${onClick ? ' can' : ''}${pulse ? ' pulse' : ''}`} onClick={onClick}
    aria-expanded={onClick ? open : undefined} aria-label={onClick ? `Filling as ${who}. Change profile` : undefined}>
    <Avatar /><span className="kd-who"><small>Filling as</small><b key={profile.id} className="swap">{who}</b></span>
    {onClick ? <svg className={`kd-chev${open ? ' up' : ''}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg> : null}
  </Tag>;
}

export function Picker({ value, onPick }) {
  return <><div className="kd-sheet-h"><b>Fill as which profile?</b></div>
    <div className="kd-picks" role="radiogroup" aria-label="Profiles">{PROFILES.map(p => <button key={p.id} type="button" role="radio" aria-checked={p.id === value} className={p.id === value ? 'on' : ''} onClick={() => onPick(p.id)}>
      <i className="kd-radio" /><Avatar size={36} /><span className="kd-pick-t"><b>Sam Rivera · {p.label}</b><small>🇺🇸 {p.city} · {EMAIL}</small></span>{p.id === 'sc' ? <em>Best match</em> : null}</button>)}</div>
    <p className="kd-note">Switching updates the fields that come from your profile. Anything you typed stays.</p></>;
}

// The real dock marks an answer JobFiller's AI wrote with this pill, in its review sheet (never on the page itself).
export const AiMark = () => <span className="kd-ai" title="Written by AI. Check it before you submit."><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z" /></svg>AI</span>;

// "What <company> will receive": the sheet the real dock shows on the last page. During the automatic Submit
// countdown it is taller and scrolls through every field (`progress` 0…1).
export function Review({ company, rows, profile, button = 'Submit', progress = null }) {
  const list = useRef(null);
  useEffect(() => { const el = list.current; if (el && progress !== null) el.scrollTop = (el.scrollHeight - el.clientHeight) * progress; }, [progress]);
  return <><div className="kd-sheet-h kd-rh"><b>What {company} will receive</b>{profile ? <ProfileChip profile={profile} /> : null}</div>
    <dl ref={list} className={`kd-review${progress !== null ? ' tall' : ''}`}>{rows.map(([k, v, ai], i) => <div key={k + i}><dt>{ai ? <><AiMark /> </> : null}{k}</dt><dd>{v}</dd></div>)}</dl>
    <p className="kd-note">{progress !== null ? 'Touch this list, or anywhere on the page, to stop and check it yourself. ' : ''}JobFiller presses {company}’s own “{button}” button, nothing else.</p></>;
}

// The success check after Submit, as in the real dock.
export const Sent = ({ title }) => <div className="kd-sent" role="status"><svg viewBox="0 0 84 84" width="76" height="76" aria-hidden="true"><circle cx="42" cy="42" r="36" fill="#EEFAF4" />
  <circle className="kd-ring" cx="42" cy="42" r="36" fill="none" stroke="#1FA971" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 42 42)" />
  <path className="kd-tick" d="M28 43l10 10 19-21" fill="none" stroke="#1FA971" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></svg><b>Application sent</b><small>{title} · saved to your history</small></div>;

const Btn = ({ b }) => <span className={`kd-btn${b.tint ? ' tint' : ''}${b.off ? ' off' : ''}${b.press ? ' press' : ''}`}><span className="full">{b.label}</span><span className="short">{b.short || b.label}</span>{b.kbd ? <kbd>⌘↩</kbd> : null}{b.cursor ? <i className="kd-cursor" aria-hidden="true" /> : null}{b.yours ? <i className="kd-yours">Your turn</i> : null}</span>;

export function Dock({ glyph, main, sub, tone, chip, button, buttons, sheet, noBar = false, className = '' }) {
  const list = buttons || (button ? [button] : []);
  return <div className={`kd ${className}`} aria-hidden={sheet || chip?.props?.onClick ? undefined : 'true'}>
    {sheet ? <div className={`kd-sheet${noBar ? ' only' : ''}`}>{sheet}</div> : null}
    {noBar ? null : <div className="kd-bar">{glyph}<span className="kd-text"><b>{main}</b>{sub ? <small className={tone || ''}>{sub}</small> : null}</span>{chip}
      {list.map(b => <Btn key={b.label} b={b} />)}
      <svg className="kd-icon fold" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      <svg className="kd-icon more" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
    </div>}</div>;
}

// The dock's last page, hands-free: the review counts down (ring, "Submitting in 5s", Stop / Submit now) while the
// list scrolls, then the success check. `t` ticks since the page was ready; COUNT ticks to count down.
export const COUNT = 64;
export function finalDock({ t: raw, company, job, rows, profile }) {
  const t = Math.max(0, raw);
  if (t >= COUNT + 4) return { noBar: true, sheet: <Sent title={job} /> };
  if (t >= COUNT) return { glyph: <Ring p={1} />, main: 'Submitting…', sub: 'Pressing the site’s own Submit button' };
  const left = Math.ceil((COUNT - t) * 0.11);
  return { glyph: <Ring p={t / COUNT} />, main: `Submitting in ${left}s`, sub: 'Check what will be sent', tone: 'ok',
    buttons: [{ label: 'Stop', tint: true }, { label: 'Submit now', short: 'Submit' }],
    sheet: <Review company={company} profile={profile} button="Submit application" rows={rows} progress={Math.min(1, Math.max(0, (t - 6) / (COUNT - 16)))} /> };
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
