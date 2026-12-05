// A picture of ApplyKit's dock, drawn to match the real one (ui/src/dock/Dock.jsx): one white card at the bottom of the
// page with a bar (progress ring or check · what's happening · "Filling as" profile chip · one button · fold · more) and,
// above it in the same card, an optional sheet (the profile picker, what the employer will receive…).
import { useEffect, useState } from 'react';

// Sam Rivera, the practice candidate, keeps two profiles: one per kind of job (same as the extension's onboarding).
export const PROFILES = [
  { id: 'ops', label: 'Operations', city: 'Toronto, ON', resume: 'Sam-Rivera-Operations.pdf', title: 'Operations Manager', best: 'Operations' },
  { id: 'sc', label: 'Supply Chain', city: 'Toronto, ON', resume: 'Sam-Rivera-Supply-Chain.pdf', title: 'Supply Chain Lead', best: 'Supply Chain' },
];
export const EMAIL = 'sam.rivera@example.com';

const C = 2 * Math.PI * 12;
export const Ring = ({ p = 0 }) => <svg className="kd-glyph" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="12" fill="none" stroke="#E6ECFB" strokeWidth="3.5" />
  <circle cx="15" cy="15" r="12" fill="none" stroke="#3366F0" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0, Math.min(1, p)))} transform="rotate(-90 15 15)" style={{ transition: 'stroke-dashoffset .25s linear' }} /></svg>;
export const Check = () => <span className="kd-glyph kd-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>;
export const Logo = () => <span className="kd-glyph kd-logo" aria-hidden="true">A</span>;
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
      <i className="kd-radio" /><Avatar size={36} /><span className="kd-pick-t"><b>Sam Rivera · {p.label}</b><small>🇨🇦 {p.city} · {EMAIL}</small></span>{p.id === 'sc' ? <em>Best match</em> : null}</button>)}</div>
    <p className="kd-note">Switching updates the fields that come from your profile. Anything you typed stays.</p></>;
}

// The real dock marks an answer ApplyKit's AI wrote with this pill, in its review sheet (never on the page itself).
export const AiMark = () => <span className="kd-ai" title="Written by AI. Check it before you submit."><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z" /></svg>AI</span>;

// "What <company> will receive": the sheet the real dock shows when the form is ready to submit.
export function Review({ company, rows, profile, button = 'Submit' }) {
  return <><div className="kd-sheet-h kd-rh"><b>What {company} will receive</b>{profile ? <ProfileChip profile={profile} /> : null}</div>
    <dl className="kd-review">{rows.map(([k, v, ai]) => <div key={k}><dt>{ai ? <><AiMark /> </> : null}{k}</dt><dd>{v}</dd></div>)}</dl>
    <p className="kd-note">ApplyKit presses {company}’s own “{button}” button, nothing else.</p></>;
}

export function Dock({ glyph, main, sub, tone, chip, button, sheet, className = '' }) {
  return <div className={`kd ${className}`} aria-hidden={sheet || chip?.props?.onClick ? undefined : 'true'}>
    {sheet ? <div className="kd-sheet">{sheet}</div> : null}
    <div className="kd-bar">{glyph}<span className="kd-text"><b>{main}</b>{sub ? <small className={tone || ''}>{sub}</small> : null}</span>{chip}
      {button ? <span className={`kd-btn${button.off ? ' off' : ''}${button.press ? ' press' : ''}`}><span className="full">{button.label}</span><span className="short">{button.short || button.label}</span>{button.kbd ? <kbd>⌘↩</kbd> : null}{button.cursor ? <i className="kd-cursor" aria-hidden="true" /> : null}{button.yours ? <i className="kd-yours">Your turn</i> : null}</span> : null}
      <svg className="kd-icon fold" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      <svg className="kd-icon more" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
    </div></div>;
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
