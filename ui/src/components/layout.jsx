// Surfaces: a Card is a section with a tone (its fields and tiles take that accent); Rows make settings-style lists.
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { TONES, toneRing } from '../lib/icons.js';
import { cx } from '../lib/cx.js';
import { Icon, Tile } from './primitives.jsx';

export const toneVars = tone => { const [fg, bg] = TONES[tone] || TONES.blue; return { '--ac': fg, '--acs': bg, '--ring': toneRing(tone) }; };
export function Card({ tone = 'blue', icon, title, action, children, className = '', pad = true }) {
  return <section className={cx('rounded-[22px] bg-white shadow-card', pad && 'p-[18px] pb-5', className)} style={toneVars(tone)}>
    {title ? <SectionHead icon={icon} tone={tone} title={title} action={action} className="mb-4" /> : null}{children}</section>;
}
export function SectionHead({ icon, tone = 'blue', title, action, className = '', as: H = 'h2' }) {
  return <div className={cx('flex items-center gap-3', className)}>{icon ? <Tile icon={icon} tone={tone} size={32} /> : null}
    <H className="m-0 flex-1 text-[17px] font-semibold tracking-[-.01em]">{title}</H>{action || null}</div>;
}
// The field grid answers to its own width (container query, see styles.css): 6 columns when roomy, halves when narrow,
// one column on a phone. Fields never overflow their cell.
export function Grid({ cols = 6, children, className = '' }) { return <div className="ak-grid-wrap min-w-0"><div className={cx('ak-grid grid items-start gap-3', className)} style={{ gridTemplateColumns: `repeat(${cols},minmax(0,1fr))` }}>{children}</div></div>; }
export const span = n => ({ '--span': n });
// A list of rows inside a white group.
export function List({ children, className = '' }) { return <div className={cx('overflow-visible rounded-2xl bg-white shadow-[0_0_0_1px_#ECEDF0]', className)}>{children}</div>; }
export function Row({ icon, tone, lead, title, desc, children, onClick, className = '', href }) {
  const T = href ? 'a' : onClick ? 'button' : 'div';
  return <T href={href} type={T === 'button' ? 'button' : undefined} onClick={onClick} className={cx('relative flex w-full items-center gap-4 border-b border-[#F1F2F4] px-5 py-3.5 text-left text-inherit last:border-b-0', (onClick || href) && 'cursor-pointer hover:bg-[#FAFBFC]', className)}>
    {lead || (icon ? <Tile icon={icon} tone={tone || 'gray'} size={34} /> : null)}
    <span className="flex min-w-0 flex-1 flex-col"><span className="text-[14.5px] font-medium">{title}</span>{desc ? <span className="mt-0.5 text-[13px] leading-snug text-ink-3">{desc}</span> : null}</span>
    {children}{(onClick || href) && !children ? <Icon name="chevronRight" size={14} className="text-ink-4" /> : null}</T>;
}
export function Empty({ children }) { return <p className="m-0 px-5 py-8 text-center text-sm text-ink-3">{children}</p>; }

// Toasts: one at a time, bottom centre, with Undo when the change can be taken back.
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [t, setT] = useState(null), timer = useRef(0);
  const show = useCallback((text, undo) => { clearTimeout(timer.current); setT({ text, undo, k: Date.now() }); timer.current = setTimeout(() => setT(null), undo ? 5000 : 2200); }, []);
  return <ToastCtx.Provider value={show}>{children}
    {t ? <div key={t.k} role="status" className="fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 animate-up items-center gap-2.5 rounded-xl bg-white px-4 py-2.5 text-[13px] font-medium shadow-pop">
      <Icon name="check" size={14} strokeWidth={2.4} className="text-good" />{t.text}
      {t.undo ? <button type="button" className="ml-1 font-semibold text-accent" onClick={async () => { setT(null); await t.undo(); show('Undone'); }}>Undo</button> : null}</div> : null}
  </ToastCtx.Provider>;
}
export const useToast = () => useContext(ToastCtx);
