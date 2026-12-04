// The Dock on a job application page. Same interface as the old capsule.js (globalThis.ApplyKitCapsule.create(handlers)),
// so auto-bootstrap.js drives it unchanged. React draws the card inside a closed shadow root with its own Tailwind CSS;
// field highlights are plain DOM in an overlay (never touching the site's own elements). Always centred at the bottom,
// lifted above the site's sticky footers.
import { createRoot } from 'react-dom/client';
import css from '../styles.css?inline';
import { Dock } from './Dock.jsx';

function createStore() {
  const s = { state: { kind: 'hidden' }, ui: { qOpen: true, qCur: '', picker: false, menu: false, callout: null, leaving: false, hidden: true, mini: false, lift: 18, enter: 0 }, done: new Map(), drafts: new Map(), v: 0, listeners: new Set() };
  s.emit = () => { s.v++; for (const l of s.listeners) l(); };
  s.subscribe = l => { s.listeners.add(l); return () => s.listeners.delete(l); };
  s.ui$ = patch => { Object.assign(s.ui, patch); s.emit(); };
  return s;
}

function create(handlers = {}) {
  const host = document.createElement('aside');
  host.dataset.applykitUi = 'true';
  host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;margin:0;padding:0;border:0;background:transparent;overflow:visible;z-index:2147483646;inset:auto;';
  const root = host.attachShadow({ mode: 'closed' });
  try { const sheet = new CSSStyleSheet(); sheet.replaceSync(css); root.adoptedStyleSheets = [sheet]; } catch { const st = document.createElement('style'); st.textContent = css; root.append(st); }
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden';
  const mountEl = document.createElement('div');
  root.append(overlay, mountEl);
  const store = createStore();
  const unresolved = () => (store.state.items || []).filter(i => !store.done.has(i.id));
  const allItems = () => [...(store.state.items || []), ...[...store.done.values()].filter(d => !(store.state.items || []).some(i => i.id === d.id))];
  const curItem = () => { const left = unresolved(); return left.find(i => i.id === store.ui.qCur) || left[0] || null; };
  let leaveTimer = 0;

  function mount() {
    if (host.isConnected) return;
    document.documentElement.append(host);
    try { host.popover = 'manual'; host.showPopover(); } catch {}
  }
  const reactRoot = createRoot(mountEl);
  const api = {
    host,
    get state() { return store.state; },
    get reviewOpen() { return store.state.kind === 'review' && store.ui.qOpen; },
    unresolved, allItems, curItem,
    isResolved: id => store.done.has(id),
    resolve(id) { const item = (store.state.items || []).find(i => i.id === id); if (item && !store.done.has(id)) resolveItem(item); },
    openReview() { if (store.state.kind === 'review') store.ui$({ qOpen: true, picker: false }); },
    closeReview() { if (store.state.kind === 'review') store.ui$({ qOpen: false }); },
    refresh() { store.emit(); },
    pulse() { store.ui$({ enter: store.ui.enter + 1 }); },
    setDetent() {}, // the dock is always centred
    set, suggest, flash, place,
    destroy() { clearInterval(markTimer); clearInterval(placeTimer); clearTimeout(leaveTimer); reactRoot.unmount(); host.remove(); },
  };
  function nextAfter(id) { const all = allItems(), at = all.findIndex(i => i.id === id); for (let k = 1; k <= all.length; k++) { const c = all[(at + k) % all.length]; if (!store.done.has(c.id)) return c.id; } return ''; }
  function go(id) { store.ui.qCur = id; const it = allItems().find(i => i.id === id); if (it?.el) handlers.reveal?.(it); store.emit(); drawMarks(); }
  function resolveItem(item) {
    store.done.set(item.id, item); store.drafts.delete(item.id);
    handlers.resolved?.(item);
    const nx = nextAfter(item.id); store.ui.qCur = nx;
    if (!unresolved().length) { store.emit(); setTimeout(() => { if (!unresolved().length) handlers.allResolved?.(); }, 450); return; }
    const it = allItems().find(i => i.id === nx); if (it) handlers.reveal?.(it);
    marksFor(unresolved()); store.emit();
  }

  let paintedKey = '';
  function set(state) {
    mount();
    const quiet = ['submitted', 'saved', 'learn'];
    const key = ['review', 'filling'].includes(state.kind) ? '' : JSON.stringify(state, (k, v) => typeof v === 'function' || k === 'el' ? undefined : v);
    if (key && key === paintedKey && !store.ui.hidden) { store.state = state; return; }
    if (quiet.includes(store.state.kind) && quiet.includes(state.kind)) { store.state = state; return; }
    paintedKey = key;
    const prevKind = store.state.kind;
    if (prevKind === 'filling' && state.kind === 'filling') state.prev = store.state.total ? store.state.done / store.state.total : 0;
    store.state = state;
    handlers.changed?.(state);
    clearTimeout(leaveTimer); store.ui.leaving = false;
    if (state.kind === 'hidden') { store.ui.hidden = true; marksFor([]); store.emit(); return; }
    if (store.ui.hidden || prevKind === 'hidden') store.ui.enter++;
    store.ui.hidden = false;
    if (state.kind !== 'review') { store.done.clear(); store.drafts.clear(); store.ui.qCur = ''; }
    if (state.kind === 'review') {
      if (prevKind !== 'review') { store.ui.qOpen = true; store.ui.picker = false; }
      if (!unresolved().length) { store.emit(); handlers.allResolved?.(); return; }
      marksFor(unresolved());
      if (prevKind !== 'review') { const it = curItem(); if (it) handlers.reveal?.(it); }
    } else { marksFor([]); if (!['offer', 'ready', 'best-effort'].includes(state.kind)) store.ui.picker = false; }
    if (quiet.includes(state.kind)) {
      // Success: the ring draws, the check pops in, then the dock slides down and disappears.
      leaveTimer = setTimeout(() => { store.ui$({ leaving: true }); leaveTimer = setTimeout(() => store.ui$({ hidden: true, leaving: false }), 700); }, 2900);
    }
    store.emit(); setTimeout(place, 0);
  }
  function suggest(s) { store.ui$({ callout: s || null }); }

  // ── overlay: rings on what needs you, halos as fields fill ──
  let marks = [], markFrame = 0;
  const ringTarget = el => { if (!el?.isConnected) return null; if (el.type === 'radio' || el.type === 'checkbox' || el.getAttribute?.('role') === 'radio') return el.closest('fieldset,[role="radiogroup"],[role="group"],.field,.application-question') || el; if (el.type === 'file' && !(el.offsetWidth || el.offsetHeight)) return el.closest('label,div') || el; return el; };
  const clipRect = el => { let top = 0, bottom = innerHeight; for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (/(auto|scroll|hidden)/.test(s.overflowY)) { const r = n.getBoundingClientRect(); top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom); } } return { top, bottom }; };
  function siteBars() {
    const edge = y => { for (const x of [innerWidth / 2, 40, innerWidth - 40]) for (const node of document.elementsFromPoint(x, y)) {
      if (node === host || host.contains(node)) continue;
      for (let n = node; n && n !== document.body && n !== document.documentElement; n = n.parentElement) { const pos = getComputedStyle(n).position; if (pos === 'fixed' || pos === 'sticky') { const r = n.getBoundingClientRect(); if (r.height < innerHeight * .4) return r; } }
    } return null; };
    const top = edge(2), bottom = edge(innerHeight - 2);
    return { top: top && top.top <= 2 ? top.bottom : 0, bottom: bottom && bottom.bottom >= innerHeight - 2 ? bottom.top : innerHeight };
  }
  function marksFor(items) { marks = items.filter(i => i.el?.isConnected).map(i => ({ el: i.el, level: i.level, id: i.id })); drawMarks(); }
  function drawMarks() {
    cancelAnimationFrame(markFrame);
    markFrame = requestAnimationFrame(() => {
      const nodes = [], bars = siteBars(), cur = store.state.kind === 'review' && store.ui.qOpen ? curItem()?.id : '';
      for (const m of marks) {
        const target = ringTarget(m.el); if (!target) continue;
        const r = target.getBoundingClientRect(); if ((!r.width && !r.height) || r.bottom < 0 || r.top > innerHeight) continue;
        const clip = clipRect(target), top = Math.max(r.top - 3, clip.top, bars.top), bottom = Math.min(r.bottom + 3, clip.bottom, bars.bottom);
        if (bottom - top < 4) continue;
        const focused = m.el === document.activeElement || m.el.contains?.(document.activeElement), blue = focused || m.id === cur;
        const d = document.createElement('div');
        d.style.cssText = `position:absolute;left:${r.left - 3}px;top:${top}px;width:${r.width + 6}px;height:${bottom - top}px;border-radius:9px;border:2px ${m.level === 'check' && !blue ? 'dashed #E0A458' : 'solid ' + (blue ? '#3366F0' : '#F08A2B')};box-shadow:0 0 0 ${blue ? 5 : 4}px ${blue ? 'rgba(51,102,240,.14)' : 'rgba(240,138,43,.18)'}`;
        d.dataset.mark = '1'; nodes.push(d);
      }
      for (const old of overlay.querySelectorAll('[data-mark]')) old.remove();
      overlay.append(...nodes);
    });
  }
  function flash(elements) {
    elements.filter(el => el?.isConnected).map(el => ({ r: ringTarget(el).getBoundingClientRect() })).filter(x => x.r.width && x.r.bottom > 0 && x.r.top < innerHeight)
      .sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left).slice(0, 30).forEach(({ r }, i) => {
        const halo = document.createElement('div');
        halo.style.cssText = `position:absolute;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:8px;transition:box-shadow .3s;box-shadow:0 0 0 0 rgba(18,137,90,0)`;
        overlay.append(halo);
        setTimeout(() => { halo.style.boxShadow = '0 0 0 4px rgba(18,137,90,.22)'; }, i * 60 + 20);
        setTimeout(() => { halo.style.boxShadow = '0 0 0 0 rgba(18,137,90,0)'; }, i * 60 + 400);
        setTimeout(() => halo.remove(), i * 60 + 1000);
      });
  }
  addEventListener('scroll', drawMarks, { capture: true, passive: true });
  addEventListener('resize', () => { drawMarks(); place(); }, { passive: true });
  document.addEventListener('focusin', () => { drawMarks(); miniCheck(); }, true);
  document.addEventListener('focusout', () => setTimeout(() => { drawMarks(); miniCheck(); }, 0), true);
  const markTimer = setInterval(() => { if (marks.length) drawMarks(); }, 600);

  // ── placement: lift above fixed footers; shrink to a dot when the field you're typing in sits under it ──
  function place() {
    if (store.ui.hidden) return;
    let next = 18;
    for (const x of [innerWidth / 2, innerWidth / 2 - 160, innerWidth / 2 + 160, 40, innerWidth - 40]) for (const node of document.elementsFromPoint(Math.max(1, Math.min(innerWidth - 1, x)), innerHeight - 24)) {
      if (node === host || host.contains(node)) continue;
      for (let n = node; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
        const pos = getComputedStyle(n).position;
        if (pos === 'fixed' || pos === 'sticky') { const r = n.getBoundingClientRect(); if (r.top > innerHeight * .5 && r.height < innerHeight * .4) next = Math.max(next, Math.round(innerHeight - r.top + 12)); break; }
      }
    }
    if (next !== store.ui.lift) store.ui$({ lift: next });
  }
  function miniCheck() {
    const el = document.activeElement, card = mountEl.querySelector('[data-card]');
    const under = el && el !== document.body && !host.contains(el) && card && el.getBoundingClientRect?.().bottom > innerHeight - card.offsetHeight - store.ui.lift - 8;
    const mini = Boolean(under) && !['trust', 'submitting', 'submitted', 'saved', 'learn'].includes(store.state.kind);
    if (mini !== store.ui.mini) store.ui$({ mini });
  }
  const placeTimer = setInterval(() => { place(); miniCheck(); }, 1500);
  addEventListener('scroll', () => { clearTimeout(place.t); place.t = setTimeout(() => { place(); miniCheck(); }, 120); }, { passive: true });
  // ⌘↩ (Ctrl+Enter elsewhere) presses the bar's button: Continue on a step, Submit on the last one.
  document.addEventListener('keydown', e => {
    if (!(e.key === 'Enter' && (e.metaKey || e.ctrlKey)) || store.state.kind !== 'ready' || !store.state.primary || store.ui.hidden) return;
    e.preventDefault(); e.stopPropagation(); if (!e.repeat) handlers.press?.();
  }, true);

  const ctl = { store, handlers, go, resolveItem, nextAfter, unresolved, allItems, curItem, redraw: drawMarks, miniOff: () => store.ui$({ mini: false }) };
  reactRoot.render(<Dock ctl={ctl} />);
  return api;
}
globalThis.ApplyKitCapsule = { create };
