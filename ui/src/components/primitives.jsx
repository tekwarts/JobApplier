// The smallest building blocks. Everything visible in JobFiller is built from these, never from bare HTML controls.
import { ICONS, TONES, toneRing } from '../lib/icons.js';
import { SHAPES, flagCode } from '../lib/flags.js';
import { cx } from '../lib/cx.js';

export function Icon({ name, size = 16, className = '', strokeWidth = 1.7 }) {
  const paths = ICONS[name] || ICONS.help;
  return <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" className={cx('flex-none', className)} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    {paths.map(d => <path key={d} d={d} />)}</svg>;
}
// A coloured square with an icon: the visual anchor of every field, section and option.
export function Tile({ icon, tone = 'blue', size = 32, round = false, className = '', children }) {
  // tone="var" follows the surrounding Card's accent (--ac / --acs).
  const [fg, bg] = tone === 'var' ? ['var(--ac,#3366F0)', 'var(--acs,#EEF3FF)'] : TONES[tone] || TONES.blue;
  return <span aria-hidden="true" className={cx('inline-grid flex-none place-items-center font-bold transition-transform', round ? 'rounded-full' : size >= 40 ? 'rounded-xl' : 'rounded-[10px]', className)}
    style={{ width: size, height: size, background: bg, color: fg, fontSize: Math.round(size * .38) }}>{children ?? <Icon name={icon} size={Math.round(size * .5)} />}</span>;
}
export function Flag({ country, width = 20, className = '' }) {
  const shapes = SHAPES[flagCode(country)]; if (!shapes) return null;
  return <span className={cx('inline-flex flex-none overflow-hidden rounded-[3px] shadow-[0_0_0_1px_rgba(0,0,0,.1)]', className)} style={{ width, height: Math.round(width * 2 / 3) }}>
    <svg viewBox="0 0 30 20" width={width} height={Math.round(width * 2 / 3)} aria-hidden="true">{shapes.map((p, i) => <path key={i} d={p.d} fill={p.fill} stroke={p.stroke} strokeWidth={p.sw} />)}</svg></span>;
}
export const initials = p => ([p?.preferredName || p?.firstName, p?.lastName].filter(Boolean).map(n => String(n).trim()[0]).join('') || String(p?.label || p?.name || '?')[0] || '?').toUpperCase().slice(0, 2);
export function Avatar({ person, size = 32, className = '' }) {
  return <span aria-hidden="true" className={cx('inline-grid flex-none place-items-center rounded-full font-bold text-[#3B57C9]', className)}
    style={{ width: size, height: size, fontSize: Math.round(size * .36), background: person?.photo ? `center/cover url("${person.photo}")` : 'linear-gradient(135deg,#E6EDFF,#F1E9FF)' }}>{person?.photo ? '' : initials(person)}</span>;
}
const BTN = {
  primary: 'bg-accent text-white hover:bg-accent-2', tint: 'bg-tint text-ink hover:bg-tint-2', warm: 'bg-warn-warm text-warn-deep hover:bg-[#FFDDBD]',
  success: 'bg-good-wash text-good-deep hover:bg-[#D6F0E3]', danger: 'bg-bad-wash text-bad hover:bg-[#FAE0DC]', quiet: 'bg-transparent text-accent hover:bg-accent-wash',
  outline: 'bg-white text-ink border border-line shadow-field hover:border-line-hover',
};
export function Button({ variant = 'primary', size = 'md', icon, className = '', children, ...rest }) {
  return <button type="button" {...rest} className={cx('inline-flex flex-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition active:scale-[.97] disabled:cursor-default disabled:opacity-50 disabled:active:scale-100',
    size === 'sm' ? 'h-[34px] rounded-[10px] px-3 text-[13px]' : size === 'lg' ? 'h-12 rounded-xl px-5 text-[15px]' : 'h-10 rounded-[11px] px-4 text-sm', BTN[variant], className)}>
    {icon ? <Icon name={icon} size={15} strokeWidth={2} /> : null}{children}</button>;
}
export function IconButton({ icon, label, className = '', size = 34, tone, ...rest }) {
  return <button type="button" aria-label={label} title={label} {...rest} className={cx('grid flex-none place-items-center rounded-[10px] text-ink-3 transition hover:bg-tint disabled:opacity-40', tone === 'bad' && 'text-bad', className)} style={{ width: size, height: size }}>
    <Icon name={icon} size={16} /></button>;
}
// A small fact next to a title: "Canada jobs", "Nov 20", "from Shopify".
export function Chip({ icon, country, tone, className = '', children, onClick, pressed }) {
  const T = onClick ? 'button' : 'span';
  return <T type={onClick ? 'button' : undefined} onClick={onClick} aria-pressed={onClick && pressed !== undefined ? String(pressed) : undefined}
    className={cx('inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs', pressed ? 'bg-accent-wash text-accent-deep shadow-[inset_0_0_0_1.5px_#3366F0]' : tone === 'good' ? 'bg-good-wash text-good-deep' : tone === 'warn' ? 'bg-[#FFF5EA] text-[#B25E0B]' : tone === 'blue' ? 'bg-accent-wash text-accent-deep' : tone === 'pink' ? 'bg-[#FDEDF4] text-[#B8326E]' : 'bg-tint text-ink-2', onClick && 'cursor-pointer hover:bg-tint-2', className)}>
    {country ? <Flag country={country} width={16} /> : icon ? <Icon name={icon} size={12} /> : null}{children}</T>;
}
export function Kbd({ children, className = '' }) { return <kbd className={cx('rounded-md bg-white/20 px-1.5 text-[11px] font-semibold opacity-80', className)}>{children}</kbd>; }
export function Dot({ color }) { return <span aria-hidden="true" className="h-[7px] w-[7px] flex-none rounded-full" style={{ background: color }} />; }
export { toneRing, TONES };
