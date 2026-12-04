// Form fields. Every field is a white box with a hairline, a soft shadow, an icon tile and a label inside that floats up.
// Focus takes the accent of the Card the field sits in. Values commit on blur or Return, so typing never re-renders the page.
import { useEffect, useId, useRef, useState } from 'react';
import { cx } from '../lib/cx.js';
import { Icon, Tile } from './primitives.jsx';

const box = (focus, err) => cx('relative rounded-2xl border bg-white shadow-field transition',
  err ? 'border-[#EE8F88] bg-[#FFFBFA]' : 'border-line hover:border-line-hover hover:shadow-lift',
  focus && (err ? 'shadow-[0_0_0_4px_rgba(229,88,79,.12)]' : 'border-[color:var(--ac,#3366F0)] shadow-ring hover:border-[color:var(--ac,#3366F0)]'));

// A text field that holds its own draft and reports it with onCommit (blur / Return). validate(v) → message or ''.
export function TextField({ label, value = '', onCommit, onChange, icon = 'pen', type = 'text', hint, validate, className = '', style, autoFocus, inputRef, multiline, rows = 3, readOnly, suffix }) {
  const id = useId(), [draft, setDraft] = useState(value ?? ''), [focus, setFocus] = useState(false), [err, setErr] = useState('');
  useEffect(() => { if (!focus) setDraft(value ?? ''); }, [value]); // eslint-disable-line
  const commit = () => { const v = String(draft).trim(), bad = validate?.(v) || ''; setErr(bad); if (!bad && v !== String(value ?? '').trim()) onCommit?.(v); };
  const filled = String(draft).length > 0, Tag = multiline ? 'textarea' : 'input';
  return <div className={cx('relative', err && 'mb-5', className)} style={style}>
    <div className={cx(box(focus, err), multiline ? 'min-h-[118px]' : 'h-[62px]')}>
      <Tile icon={icon} tone={err ? 'red' : 'var'} size={32} className={cx('absolute left-3 top-[14px]', focus && 'scale-[1.07]')} />
      <Tag id={id} ref={inputRef} type={multiline ? undefined : type} rows={multiline ? rows : undefined} value={draft} autoFocus={autoFocus} readOnly={readOnly} aria-invalid={err ? 'true' : undefined}
        onFocus={() => setFocus(true)} onBlur={() => { setFocus(false); commit(); }}
        onChange={e => { setDraft(e.target.value); onChange?.(e.target.value); if (err) setErr(''); }}
        onKeyDown={e => { if (e.key === 'Enter' && !multiline) { e.preventDefault(); e.currentTarget.blur(); } if (e.key === 'Escape') { setDraft(value ?? ''); e.currentTarget.blur(); } }}
        className={cx('w-full resize-none rounded-2xl bg-transparent pl-[58px] pr-4 text-[15px] font-medium text-ink outline-none', multiline ? 'block min-h-[116px] pb-3 pt-8 font-normal leading-relaxed' : 'h-full pt-[22px]', suffix && 'pr-20')} />
      <label htmlFor={id} className={cx('pointer-events-none absolute left-[58px] right-3 truncate transition-all', filled || focus ? 'top-3 text-[11.5px] font-semibold tracking-[.02em]' : 'top-[21px] text-[15px] text-ink-5',
        err ? 'text-bad' : focus ? 'text-[color:var(--ac,#3366F0)]' : (filled || focus) && 'text-[#7A808C]')}>{label}</label>
      {suffix ? <span className="pointer-events-none absolute bottom-[11px] right-4 text-[13px] text-ink-4">{suffix}</span> : null}
      {hint && focus && !filled ? <span className="pointer-events-none absolute bottom-[11px] right-4 text-xs text-ink-5">{hint}</span> : null}
    </div>
    {err ? <p role="alert" className="absolute left-1 top-[calc(100%+4px)] flex items-center gap-1.5 text-xs text-bad"><Icon name="help" size={12} />{err}</p> : null}
  </div>;
}
export const TextArea = props => <TextField multiline {...props} />;
export function SearchField({ value, onChange, placeholder = 'Search', label, size = 'md', className = '', autoFocus, inputRef }) {
  return <label className={cx('flex items-center gap-2.5 rounded-2xl border border-line bg-white px-2.5 shadow-field transition focus-within:border-accent focus-within:shadow-ring hover:border-line-hover', size === 'sm' ? 'h-[42px] rounded-[13px]' : 'h-[52px]', className)}>
    <Tile icon="search" tone="blue" size={size === 'sm' ? 26 : 32} />
    <input ref={inputRef} type="search" value={value} autoFocus={autoFocus} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={label || placeholder}
      className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-5" /></label>;
}
export function Switch({ checked, onChange, label, disabled }) {
  return <button type="button" role="switch" aria-checked={Boolean(checked)} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
    className={cx('relative h-[26px] w-[44px] flex-none rounded-full transition-colors disabled:opacity-50', checked ? 'bg-accent' : 'bg-[#D5D7DD]')}>
    <span className={cx('absolute top-[3px] h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.18)] transition-all', checked ? 'left-[21px]' : 'left-[3px]')} /></button>;
}
export function Segmented({ value, options, onChange, label, size = 'md' }) {
  return <div role="radiogroup" aria-label={label} className="inline-flex gap-0.5 rounded-xl bg-[#F1F2F5] p-[3px]">
    {options.map(o => { const on = o.value === value; return <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.value)}
      className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-[9px] font-medium transition', size === 'sm' ? 'h-[30px] px-3 text-[13px]' : 'h-8 px-3.5 text-[13.5px]', on ? 'bg-white font-semibold text-ink shadow-[0_1px_3px_rgba(30,40,70,.12)]' : 'text-ink-2 hover:text-ink')}>
      {o.icon ? <Icon name={o.icon} size={13} /> : null}{o.label}</button>; })}</div>;
}
// Tap-to-toggle choices in a field box (Work style, Job type).
export function ChipGroup({ label, icon = 'list', options, value = [], onToggle, className = '', style }) {
  return <div role="group" aria-label={label} className={cx('relative min-h-[62px] rounded-2xl border border-line bg-white pb-3 pl-[58px] pr-3 pt-[30px] shadow-field', className)} style={style}>
    <Tile icon={icon} tone="var" size={32} className="absolute left-3 top-[14px]" />
    <span className="absolute left-[58px] top-3 text-[11.5px] font-semibold tracking-[.02em] text-[#7A808C]">{label}</span>
    <div className="flex flex-wrap gap-1.5">{options.map(o => { const on = value.includes(o.value); return <button key={o.value} type="button" aria-pressed={on} onClick={() => onToggle(o.value, !on)}
      className={cx('h-[30px] rounded-full px-3 text-[13px] transition', on ? 'bg-[color:var(--acs,#EAF1FF)] font-semibold text-[color:var(--ac,#3366F0)] shadow-[inset_0_0_0_1.5px_var(--ac,#3366F0)]' : 'bg-white shadow-[inset_0_0_0_1px_#DADCE1] hover:shadow-[inset_0_0_0_1px_#B9BEC8]')}>{o.label}</button>; })}</div></div>;
}
// A field-sized row with a switch: "Negotiable".
export function SwitchField({ label, desc, icon = 'zap', checked, onChange, className = '', style }) {
  return <label className={cx('relative flex min-h-[62px] cursor-pointer items-center gap-3 rounded-2xl border border-line bg-white py-3 pl-[58px] pr-4 shadow-field', className)} style={style}>
    <Tile icon={icon} tone="var" size={32} className="absolute left-3 top-1/2 -translate-y-1/2" />
    <span className="flex flex-1 flex-col"><b className="text-[14.5px] font-medium">{label}</b>{desc ? <span className="text-[12.5px] text-ink-3">{desc}</span> : null}</span>
    <Switch checked={checked} onChange={onChange} label={label} /></label>;
}
export function useDebounced(fn, ms = 300) { const t = useRef(0); return (...a) => { clearTimeout(t.current); t.current = setTimeout(() => fn(...a), ms); }; }
// A field-sized box with a label and a segmented choice (Yes · No · Ask me), for three-way facts.
export function ChoiceField({ label, icon = 'help', value, options, onChange, className = '', style }) {
  return <div className={cx('relative flex min-h-[62px] flex-wrap items-center gap-3 rounded-2xl border border-line bg-white py-2.5 pl-[58px] pr-3 shadow-field', className)} style={style}>
    <Tile icon={icon} tone="var" size={32} className="absolute left-3 top-[14px]" />
    <span className="min-w-[140px] flex-1 text-[14px] font-medium leading-snug">{label}</span>
    <Segmented value={value} options={options} onChange={onChange} label={label} size="sm" /></div>;
}

// A month (or just a year) picked from a small calendar card: never a native date box. Stores YYYY-MM or YYYY.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = v => { const m = /^(\d{4})(?:-(\d{2}))?$/.exec(v || ''); return m ? (m[2] ? `${MONTHS[+m[2] - 1]} ${m[1]}` : m[1]) : ''; };
export function MonthField({ label, value = '', onChange, icon = 'calendar', disabled, disabledText = '', className = '', style }) {
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(value || ''), [year, setYear] = useState(m ? +m[1] : new Date().getFullYear());
  const [open, setOpen] = useState(false), ref = useRef(null);
  useEffect(() => { if (open && m) setYear(+m[1]); }, [open]); // eslint-disable-line
  useEffect(() => {
    if (!open) return;
    const away = e => { if (ref.current && !e.composedPath().includes(ref.current)) setOpen(false); };
    const esc = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', esc); };
  }, [open]);
  const pick = v => { setOpen(false); if (v !== value) onChange(v); };
  const shown = disabled ? disabledText : monthLabel(value);
  return <div ref={ref} className={cx('relative', className)} style={style}>
    <button type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-label={`${label}: ${shown || 'not set'}`} onClick={() => setOpen(!open)}
      className={cx('relative flex h-[62px] w-full items-center rounded-2xl border bg-white pl-[58px] pr-9 text-left shadow-field transition disabled:cursor-default', open ? 'border-[color:var(--ac,#3366F0)] shadow-ring' : 'border-line hover:border-line-hover hover:shadow-lift')}>
      <Tile icon={icon} tone="var" size={32} className="absolute left-3 top-[14px]" />
      <span className={cx('absolute left-[58px] transition-all', shown ? 'top-3 text-[11.5px] font-semibold tracking-[.02em]' : 'top-[21px] text-[15px] text-ink-5', open ? 'text-[color:var(--ac,#3366F0)]' : shown && 'text-[#7A808C]')}>{label}</span>
      {shown ? <span className={cx('mt-[22px] truncate text-[15px] font-medium', disabled && 'text-ink-3')}>{shown}</span> : null}
      {!disabled ? <Icon name="calendar" size={13} className="absolute right-3.5 top-[24px] text-ink-4" /> : null}</button>
    {open ? <div role="dialog" aria-label={label} className="absolute left-0 top-[calc(100%+6px)] z-50 w-[264px] animate-pop rounded-2xl bg-white p-3 shadow-pop">
      <div className="mb-2 flex items-center gap-1">
        <button type="button" aria-label="Previous year" onClick={() => setYear(y => y - 1)} className="grid h-8 w-8 place-items-center rounded-[9px] text-ink-3 hover:bg-tint"><Icon name="chevronLeft" size={14} /></button>
        <button type="button" onClick={() => pick(String(year))} title="Use the year only" className={cx('h-8 flex-1 rounded-[9px] text-[15px] font-semibold hover:bg-tint', value === String(year) && 'bg-[color:var(--acs,#EEF3FF)] text-[color:var(--ac,#3366F0)]')}>{year}</button>
        <button type="button" aria-label="Next year" onClick={() => setYear(y => y + 1)} className="grid h-8 w-8 place-items-center rounded-[9px] text-ink-3 hover:bg-tint"><Icon name="chevronRight" size={14} /></button></div>
      <div className="grid grid-cols-4 gap-1">{MONTHS.map((name, i) => { const v = `${year}-${String(i + 1).padStart(2, '0')}`, on = v === value;
        return <button key={name} type="button" aria-pressed={on} onClick={() => pick(v)} className={cx('h-9 rounded-[9px] text-[13.5px] font-medium transition', on ? 'bg-[color:var(--ac,#3366F0)] text-white' : 'hover:bg-tint')}>{name}</button>; })}</div>
      {value ? <button type="button" onClick={() => pick('')} className="mt-2 h-8 w-full rounded-[9px] text-[13px] font-medium text-ink-3 hover:bg-tint">Clear</button> : null}</div> : null}
  </div>;
}
