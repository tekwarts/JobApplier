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

export function Dock({ glyph, main, sub, tone, chip, button, sheet, className = '' }) {
  return <div className={`kd ${className}`} aria-hidden={sheet || chip?.props?.onClick ? undefined : 'true'}>
    {sheet ? <div className="kd-sheet">{sheet}</div> : null}
    <div className="kd-bar">{glyph}<span className="kd-text"><b>{main}</b>{sub ? <small className={tone || ''}>{sub}</small> : null}</span>{chip}
      {button ? <span className={`kd-btn${button.off ? ' off' : ''}`}><span className="full">{button.label}</span><span className="short">{button.short || button.label}</span>{button.kbd ? <kbd>⌘↩</kbd> : null}</span> : null}
      <svg className="kd-icon fold" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      <svg className="kd-icon more" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
    </div></div>;
}

// A clock in ticks (default 110 ms) that runs from 0 to `end` while `run` is true and starts over each time it turns on.
// With reduced motion it jumps to the end.
export function useTicks(run, end, ms = 110) {
  const [t, setT] = useState(0);
  useEffect(() => {
    setT(0); if (!run) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) { setT(end); return; }
    const id = setInterval(() => setT(x => { if (x >= end) { clearInterval(id); return x; } return x + 1; }), ms);
    return () => clearInterval(id);
  }, [run, end, ms]);
  return t;
}

// When a field is typed in: start tick, chars shown at tick t, and whether it's still typing.
export function typed(value, start, t, speed) {
  if (t < start) return { text: '', typing: false };
  const n = Math.min(value.length, Math.ceil((t - start + 1) * speed));
  return { text: value.slice(0, n), typing: n < value.length };
}
