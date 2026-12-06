// Pieces the window's pages share: the page title, the real first page of a PDF, and a modal sheet.
import { useEffect, useRef } from 'react';
import { IconButton } from '../components/index.js';
import { cx } from '../lib/cx.js';

export function PageTitle({ title, action, children }) {
  return <div className="mb-5 flex flex-wrap items-center gap-3"><h1 className="m-0 min-w-0 flex-1 sm:min-w-max text-[28px] font-bold tracking-[-.02em] max-sm:basis-full max-sm:text-2xl">{title}</h1>{children}{action}</div>;
}
// The first page of a stored PDF, drawn by thumbs.js (pdf.js); a sketched page when there is no file.
export function Thumb({ fileId, person, className = '' }) {
  const ref = useRef(null);
  useEffect(() => { const box = ref.current; if (!box || !fileId || !globalThis.ApplyKitThumbs) return; const el = globalThis.ApplyKitThumbs.img(fileId, '', 'First page'); el.className = 'block h-full w-full [&_img]:h-full [&_img]:w-full [&_img]:object-cover [&_img]:object-top'; box.replaceChildren(el); return () => box.replaceChildren(); }, [fileId]);
  if (fileId) return <span ref={ref} className={cx('block overflow-hidden rounded bg-white shadow-[0_0_0_1px_#E3E5E9,0_6px_16px_rgba(30,40,70,.1)]', className)} />;
  return <span aria-hidden="true" className={cx('flex flex-col gap-1 overflow-hidden rounded bg-white p-3.5 shadow-[0_0_0_1px_#E3E5E9,0_6px_16px_rgba(30,40,70,.1)]', className)}>
    <b className="text-[9px]">{[person?.firstName, person?.lastName].filter(Boolean).join(' ') || 'Your name'}</b><small className="mb-0.5 truncate text-[6.5px] text-ink-4">{person?.jobTitle || ''}</small>
    {[40, 100, 85, 92, 35, 100, 70, 88, 30, 95].map((w, j) => <i key={j} className={cx('block rounded-sm', [0, 4, 8].includes(j) ? 'mt-1.5 h-1 bg-[#C9CED8]' : 'h-[3px] bg-[#E7E9ED]')} style={{ width: w + '%' }} />)}</span>;
}
export function Dialog({ open, onClose, title, children, width = 480 }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={ref} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }} className="m-auto overflow-x-hidden rounded-3xl bg-white p-0 text-ink shadow-pop backdrop:bg-[rgba(20,24,32,.25)]" style={{ width: `min(${width}px, calc(100vw - 32px))` }}>
    {open ? <div className="grid min-w-0 gap-4 p-6 [&>*]:min-w-0"><div className="flex items-center gap-3"><h2 className="m-0 flex-1 text-lg font-semibold">{title}</h2><IconButton icon="x" label="Close" onClick={onClose} /></div>{children}</div> : null}</dialog>;
}
