// The selector: a field (or a compact pill) that opens a white card of options — each with a flag or an icon tile, a title,
// an optional description and a tick. Searchable past seven options. Keyboard: ↑ ↓ to move, Return to pick, Esc to close.
import { useEffect, useMemo, useRef, useState } from 'react';
import { cx } from '../lib/cx.js';
import { Flag, Icon, Tile } from './primitives.jsx';

export function usePopover() {
  const [open, setOpen] = useState(false), ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = e => { if (ref.current && !e.composedPath().includes(ref.current)) setOpen(false); };
    const root = ref.current?.getRootNode?.() || document;
    root.addEventListener('pointerdown', away, true); if (root !== document) document.addEventListener('pointerdown', away, true);
    return () => { root.removeEventListener('pointerdown', away, true); document.removeEventListener('pointerdown', away, true); };
  }, [open]);
  return { open, setOpen, ref };
}
const visual = (o, small) => o?.country ? <Flag country={o.country} width={small ? 18 : 20} /> : o?.icon ? <Tile icon={o.icon} tone={o.tone || 'gray'} size={small ? 24 : 28} /> : o?.dot ? <span className="h-[7px] w-[7px] flex-none rounded-full" style={{ background: o.dot }} /> : null;

export function OptionList({ options, value, multiple, onPick, label, searchable }) {
  const [q, setQ] = useState(''), [active, setActive] = useState(-1), listRef = useRef(null);
  const shown = useMemo(() => options.filter(o => !q || `${o.label} ${o.desc || ''}`.toLowerCase().includes(q.toLowerCase())), [options, q]);
  const isOn = o => multiple ? (value || []).includes(o.value) : o.value === value;
  useEffect(() => { const i = shown.findIndex(isOn); setActive(i >= 0 ? i : 0); }, [q]); // eslint-disable-line
  useEffect(() => { listRef.current?.querySelectorAll('[role=option]')[active]?.scrollIntoView?.({ block: 'nearest' }); }, [active]);
  const key = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setActive(a => (a + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % Math.max(1, shown.length)); }
    if (e.key === 'Enter' && shown[active]) { e.preventDefault(); onPick(shown[active]); }
  };
  return <div onKeyDown={key}>
    {searchable ?? options.length > 7 ? <label className="mx-0.5 mb-1.5 mt-0.5 flex h-10 items-center gap-2 rounded-[11px] border border-line bg-white px-2.5 focus-within:border-accent">
      <Icon name="search" size={14} className="text-ink-4" /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search" aria-label={'Search ' + label} className="min-w-0 flex-1 bg-transparent text-sm outline-none" /></label> : null}
    <div ref={listRef} role="listbox" aria-label={label} aria-multiselectable={multiple || undefined} tabIndex={-1} autoFocus={!(searchable ?? options.length > 7)} className="grid max-h-[300px] gap-px overflow-auto outline-none">
      {shown.map((o, i) => <button key={o.value} type="button" role="option" aria-selected={isOn(o)} onMouseEnter={() => setActive(i)} onClick={() => onPick(o)}
        className={cx('flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-sm', i === active && 'bg-[#F5F7FB]', isOn(o) && 'bg-[#F2F6FF]')}>
        {multiple ? <span className={cx('grid h-[18px] w-[18px] flex-none place-items-center rounded-[5px]', isOn(o) ? 'bg-accent text-white' : 'bg-white shadow-[inset_0_0_0_1.5px_#C3C6CE]')}>{isOn(o) ? <Icon name="check" size={11} strokeWidth={2.4} /> : null}</span> : null}
        {visual(o)}
        <span className="flex min-w-0 flex-1 flex-col"><span className={cx('truncate', isOn(o) ? 'font-semibold' : 'font-medium')}>{o.label}</span>{o.desc ? <span className="truncate text-xs text-ink-4">{o.desc}</span> : null}</span>
        {!multiple && isOn(o) ? <Icon name="check" size={15} strokeWidth={2.2} className="text-accent" /> : null}
      </button>)}
      {!shown.length ? <p className="px-2.5 py-3 text-[13px] text-ink-3">No match</p> : null}
    </div></div>;
}
export function Popover({ open, children, align = 'left', className = '' }) {
  if (!open) return null;
  return <div className={cx('absolute top-[calc(100%+6px)] z-50 w-max min-w-full max-w-[360px] animate-pop rounded-2xl bg-white p-1.5 shadow-pop', align === 'right' ? 'right-0' : 'left-0', className)}>{children}</div>;
}
// variant: 'field' (floating label, icon tile — for forms) or 'pill' (compact, for rows and toolbars).
export function Select({ label, value, options, onChange, icon = 'list', variant = 'field', placeholder = 'Choose…', className = '', style, align, disabled, renderValue }) {
  const { open, setOpen, ref } = usePopover(), cur = options.find(o => o.value === value);
  const pick = o => { setOpen(false); if (o.value !== value) onChange(o.value); };
  if (variant === 'pill') return <div ref={ref} className={cx('relative', className)} style={style}>
    <button type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${cur?.label || placeholder}`} onClick={() => setOpen(!open)}
      className={cx('inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border bg-white pl-3 pr-2.5 text-sm font-medium shadow-field transition', open ? 'border-accent shadow-ring' : 'border-line hover:border-line-hover')}>
      {renderValue ? renderValue(cur) : <>{visual(cur, true)}{cur?.label || placeholder}</>}<Icon name="chevron" size={12} className={cx('text-ink-3 transition-transform', open && 'rotate-180')} /></button>
    <Popover open={open} align={align || 'right'}><OptionList options={options} value={value} onPick={pick} label={label} /></Popover></div>;
  return <div ref={ref} className={cx('relative', className)} style={style}>
    <button type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${cur?.label || placeholder}`} onClick={() => setOpen(!open)}
      className={cx('group relative flex min-h-[62px] w-full items-center rounded-2xl border bg-white pl-[58px] pr-10 text-left shadow-field transition', open ? 'border-[color:var(--ac,#3366F0)] shadow-ring' : 'border-line hover:border-line-hover hover:shadow-lift')}>
      <Tile icon={cur?.icon || icon} tone={cur?.tone || 'var'} size={32} className="absolute left-3 top-[14px]" />
      <span className={cx('absolute left-[58px] transition-all', cur ? 'top-3 text-[11.5px] font-semibold tracking-[.02em]' : 'top-[21px] text-[15px] text-ink-5', open ? 'text-[color:var(--ac,#3366F0)]' : cur && 'text-[#7A808C]')}>{label}</span>
      {cur ? <span className="mt-[22px] flex min-w-0 items-center gap-2 text-[15px] font-medium"><span className="truncate">{cur.label}</span>{cur.country ? <Flag country={cur.country} width={18} /> : null}</span> : null}
      <Icon name="chevron" size={13} className={cx('absolute right-4 top-[24px] text-ink-3 transition-transform', open && 'rotate-180')} /></button>
    <Popover open={open} align={align}><OptionList options={options} value={value} onPick={pick} label={label} /></Popover></div>;
}
// Several values: chips inside the field; the card has checkboxes and Done.
export function MultiSelect({ label, value = [], options, onChange, icon = 'list', className = '', style }) {
  const { open, setOpen, ref } = usePopover();
  const toggle = o => onChange(value.includes(o.value) ? value.filter(v => v !== o.value) : [...value, o.value]);
  return <div ref={ref} className={cx('relative', className)} style={style}>
    <div role="button" tabIndex={0} aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(!open); } }}
      className={cx('relative min-h-[62px] w-full cursor-pointer rounded-2xl border bg-white pb-2.5 pl-[58px] pr-10 pt-[30px] shadow-field transition', open ? 'border-[color:var(--ac,#3366F0)] shadow-ring' : 'border-line hover:border-line-hover')}>
      <Tile icon={icon} tone="var" size={32} className="absolute left-3 top-[14px]" />
      <span className={cx('absolute left-[58px] top-3 text-[11.5px] font-semibold tracking-[.02em]', open ? 'text-[color:var(--ac,#3366F0)]' : 'text-[#7A808C]')}>{label}</span>
      <div className="flex flex-wrap gap-1.5">{value.length ? value.map(v => { const o = options.find(x => x.value === v) || { value: v, label: v };
        return <span key={v} className="inline-flex h-7 items-center gap-1 rounded-full bg-[color:var(--acs,#EAF1FF)] pl-2.5 pr-1 text-[13px] font-semibold text-[color:var(--ac,#1F4FD1)]">
          {o.country ? <Flag country={o.country} width={14} /> : o.icon ? <Icon name={o.icon} size={12} /> : null}{o.label}
          <button type="button" aria-label={'Remove ' + o.label} onClick={e => { e.stopPropagation(); toggle(o); }} className="grid h-5 w-5 place-items-center rounded-full hover:bg-black/5"><Icon name="x" size={9} strokeWidth={2} /></button></span>; })
        : <span className="text-[15px] text-ink-5">None yet</span>}</div>
      <Icon name="chevron" size={13} className={cx('absolute right-4 top-[24px] text-ink-3 transition-transform', open && 'rotate-180')} /></div>
    <Popover open={open}><OptionList multiple options={options} value={value} onPick={toggle} label={label} />
      <div className="mt-1 flex items-center justify-between border-t border-line-2 px-1.5 pb-0.5 pt-2"><span className="text-xs text-ink-3">{value.length} selected</span>
        <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-[9px] bg-accent px-3.5 text-[13px] font-semibold text-white">Done</button></div></Popover></div>;
}
