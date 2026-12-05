// Edits wait in a draft until the user presses Save (nothing is written while typing or on leaving a field).
// useDraft(apply): val(key, saved) shows the edited value, stage(key, value, saved, change) records an edit (an edit back
// to the saved value is dropped), save() hands { key: value } and the recorded changes to apply(), discard() forgets.
import { useState } from 'react';
import { Button } from '../components/index.js';
import { cx } from '../lib/cx.js';

const same = (a, b) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');

export function useDraft(apply) {
  const [d, setD] = useState({}), [busy, setBusy] = useState(false);
  const keys = Object.keys(d);
  return {
    dirty: keys.length > 0, busy, keys,
    has: k => k in d,
    val: (k, saved) => k in d ? d[k].value : saved,
    stage: (k, value, saved, change) => setD(x => { const n = { ...x }; if (same(value, saved)) delete n[k]; else n[k] = { value, change }; return n; }),
    discard: (only) => setD(x => only ? Object.fromEntries(Object.entries(x).filter(([k]) => !only.includes(k))) : {}),
    // only: save just these keys (one section of a bigger form).
    async save(only) {
      const pick = Object.entries(d).filter(([k]) => !only || only.includes(k)); if (!pick.length) return;
      setBusy(true);
      try { await apply(Object.fromEntries(pick.map(([k, x]) => [k, x.value])), pick.map(([, x]) => x.change).filter(Boolean)); setD(x => Object.fromEntries(Object.entries(x).filter(([k]) => !pick.some(([p]) => p === k)))); }
      finally { setBusy(false); }
    },
  };
}

// The Save bar under a form (or one section of it): Save is the only way changes are written.
// blocked: why Save can't run yet (required fields left empty); Save stays off until it's fixed.
export function SaveBar({ draft, only, label = 'Save changes', className = '', blocked = '' }) {
  const dirty = only ? only.some(k => draft.has(k)) : draft.dirty;
  return <div className={cx('flex flex-wrap items-center justify-end gap-2', className)}>
    <span role="status" className={cx('mr-auto text-[12.5px]', dirty || blocked ? 'font-medium text-warn' : 'text-ink-4')}>{blocked || (dirty ? 'Unsaved changes' : 'All changes saved')}</span>
    {dirty ? <Button variant="tint" size="sm" disabled={draft.busy} onClick={() => draft.discard(only)}>Discard</Button> : null}
    <Button size="sm" icon="check" disabled={!dirty || draft.busy || Boolean(blocked)} onClick={() => draft.save(only)}>{draft.busy ? 'Saving…' : label}</Button></div>;
}
