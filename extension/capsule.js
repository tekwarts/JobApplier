// The Dock: ApplyKit's only element on an application page. A light card at the bottom of the page that does everything
// for this application: which profile fills it, the fill itself with live progress, the questions only you can answer
// (one at a time, in a sheet that grows right above the bar), the review, and Submit. After a successful submit it shows
// a success animation, says so, then slides down and disappears. Field highlights are drawn in an overlay layer: the site's
// own styles and attributes are never touched. Rendering only; auto-bootstrap.js owns the engine and calls set().
(() => {
  if (globalThis.ApplyKitCapsule) return;
  const CSS = `
:host{all:initial;
  --ac:#3366F0;--ac-2:#2D5BDB;--ac-wash:#EAF1FF;--ac-ring:rgba(51,102,240,.14);
  --fg:#1B1E24;--fg-2:#6B7080;--fg-3:#8A8F9A;--line:#E4E7EC;--line-2:#F0F1F4;--tint:#F2F4F7;--tint-2:#E9ECF1;
  --green:#12895A;--green-2:#1FA971;--green-wash:#E6F6EE;--amber:#A65A0C;--amber-wash:#FFF3E5;--orange:#F08A2B;--warm:#FFE9D4;--warm-fg:#8A3B03;
  --red:#C2372E;--red-wash:#FDEEEC;
  --spring:cubic-bezier(.2,.9,.3,1.15);--ease:cubic-bezier(.2,.8,.2,1);
  font:14px/1.4 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","Helvetica Neue",system-ui,sans-serif;color:var(--fg);-webkit-font-smoothing:antialiased}
*{box-sizing:border-box}
.dock,.overlay,.sr{font:14px/1.4 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","Helvetica Neue",system-ui,sans-serif;color:var(--fg);letter-spacing:normal;text-align:left;-webkit-font-smoothing:antialiased}
button,input,textarea{font:inherit;color:inherit;margin:0}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
:focus-visible{outline:2px solid var(--ac);outline-offset:2px}

/* dock: anchored to the bottom edge (left / centre / right), lifted above the site's sticky footers */
.dock{position:fixed;bottom:calc(var(--lift,18px) + env(safe-area-inset-bottom,0px));left:50%;translate:-50% 0;display:flex;flex-direction:column;align-items:center;gap:8px;
  max-width:calc(100vw - 24px);transition:bottom .45s var(--ease),left .45s var(--ease),translate .45s var(--ease);pointer-events:none}
.dock>*{pointer-events:auto}
.dock[data-detent=left]{left:16px;translate:0 0;align-items:flex-start}
.dock[data-detent=right]{left:calc(100vw - 16px);translate:-100% 0;align-items:flex-end}
.dock.dragging{transition:none}
.dock[hidden]{display:none}

.card{width:min(560px,calc(100vw - 24px));background:#fff;border-radius:20px;overflow:hidden;
  box-shadow:0 18px 50px rgba(30,40,70,.14),0 2px 6px rgba(30,40,70,.06),0 0 0 1px rgba(30,40,70,.07);transition:opacity .5s,width .35s var(--ease)}
.card.enter{animation:cardIn .5s var(--spring) both}
.card.leave{animation:leave .65s cubic-bezier(.55,0,.75,.2) forwards}
.card.faded{opacity:.5}.card.faded:hover,.card.faded:focus-within{opacity:1}
.card.pulse{animation:pulse .6s var(--spring)}
.card.mini{width:48px;border-radius:24px}
.card.mini .sheet,.card.mini .bar>:not(.ico){display:none}
.card.mini .bar{padding:9px;min-height:0;justify-content:center}

/* the bar: icon · what's happening · profile · one button · ⋯ */
.bar[hidden]{display:none}
.bar{display:flex;align-items:center;gap:10px;min-height:62px;padding:10px 10px 10px 14px;cursor:default;user-select:none;touch-action:none}
.ico{flex:none;width:30px;height:30px;border-radius:15px;display:grid;place-items:center}
.ico.logo{border-radius:9px;background:var(--ac-wash);color:var(--ac);font-weight:700;font-size:14px}
.ico.dot{background:#FFF1E2}.ico.dot i{width:10px;height:10px;border-radius:50%;background:var(--orange)}
.ico.check{background:var(--green-wash);color:var(--green)}
.ico.hollow{background:var(--tint)}.ico.hollow i{width:10px;height:10px;border-radius:50%;border:1.5px solid var(--fg-3)}
.ico.red{background:var(--red-wash)}.ico.red i{width:9px;height:9px;border-radius:50%;background:var(--red)}
.ico svg{width:15px;height:15px}
.ring{width:30px;height:30px}
.ring circle{fill:none;stroke-width:3.5}.ring .tr{stroke:#E6ECFB}
.ring .pv{stroke:var(--ac);stroke-linecap:round;transform:rotate(-90deg);transform-origin:50% 50%;transition:stroke-dashoffset .3s linear}
.ring.spin .pv{animation:spin .9s linear infinite}
.txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.main{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sub{font-size:12.5px;color:var(--fg-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sub.warm{color:var(--amber)}.sub.ok{color:var(--green);font-weight:500}
.pchip{flex:none;display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 10px 0 5px;border-radius:21px;border:1px solid var(--line);background:#fff;cursor:pointer;max-width:230px;transition:border-color .2s,box-shadow .2s}
.pchip:hover{border-color:#CDD2DA;box-shadow:0 2px 8px rgba(16,24,40,.06)}
.pchip[disabled]{opacity:.55;cursor:default;box-shadow:none}
.pchip .pt{display:flex;flex-direction:column;align-items:flex-start;line-height:1.15;min-width:0}
.pchip .pt small{font-size:10.5px;color:var(--fg-2)}
.pchip .pt b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px}
.pchip svg.chev{width:11px;height:11px;color:var(--fg-2);flex:none;transition:transform .2s}
.pchip[aria-expanded=true] svg.chev{transform:rotate(180deg)}
.av{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:11.5px;font-weight:700;background:linear-gradient(135deg,#E6EDFF,#F1E9FF);color:#3B57C9}
.av.lg{width:40px;height:40px;font-size:13px}
.btn{flex:none;border:0;height:40px;padding:0 16px;border-radius:11px;cursor:pointer;font-size:14px;font-weight:600;display:inline-flex;align-items:center;gap:7px;background:var(--ac);color:#fff;white-space:nowrap;transition:background .2s,transform .1s}
.btn:hover{background:var(--ac-2)}.btn:active{transform:scale(.97)}
.btn.tint{background:var(--tint);color:var(--fg)}.btn.tint:hover{background:var(--tint-2)}
.btn.warm{background:var(--warm);color:var(--warm-fg)}.btn.warm:hover{background:#FFDDBD}
.btn.redt{background:var(--red-wash);color:var(--red)}
.btn.sm{height:34px;padding:0 12px;font-size:13px;border-radius:10px}
.btn[disabled]{opacity:.5;cursor:default}
.kbd{font-size:11px;font-weight:600;opacity:.8;padding:1px 6px;border-radius:6px;background:rgba(255,255,255,.2)}
.ib{flex:none;width:34px;height:34px;border-radius:10px;border:0;background:transparent;cursor:pointer;color:var(--fg-2);display:grid;place-items:center}
.ib:hover{background:var(--tint)}
.ib svg{width:16px;height:16px}

/* the sheet: grows right above the bar, inside the same card */
.sheet{padding:16px 16px 14px;display:flex;flex-direction:column;gap:12px;border-bottom:1px solid var(--line-2);max-height:min(460px,62vh);overflow:auto;overscroll-behavior:contain;animation:up .24s var(--ease)}
.sheet[hidden]{display:none}
.sh{display:flex;align-items:center;gap:10px}
.sh h2{margin:0;flex:1;font-size:15px;font-weight:600}
.k{font-size:11px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:#C2590A}
.k.check{color:var(--amber)}
.dots{display:flex;gap:4px;margin-left:2px}
.dots button{width:20px;height:6px;border-radius:3px;border:0;padding:0;cursor:pointer;background:#E3E5E9}
.dots button.done{background:#8FD3B0}.dots button.on{background:var(--ac)}
.qt{font-size:16.5px;font-weight:600;line-height:1.35;letter-spacing:-.01em;overflow-wrap:anywhere}
.hint{margin:-4px 0 0;font-size:13px;color:var(--fg-2);line-height:1.5;overflow-wrap:anywhere}
.chips{display:flex;gap:8px;flex-wrap:wrap}
.ch{border:0;height:38px;padding:0 15px;border-radius:19px;cursor:pointer;font-size:13.5px;font-weight:500;background:#fff;box-shadow:inset 0 0 0 1px #DADCE1;transition:all .15s;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ch:hover{box-shadow:inset 0 0 0 1px #B9BEC8}
.ch.on{background:var(--ac-wash);color:#1F4FD1;box-shadow:inset 0 0 0 1.5px var(--ac);font-weight:600}
.val{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:10px 12px;border-radius:12px;background:var(--amber-wash)}
.val span{font-size:13px;color:#6A3A0A}.val b{font-size:16px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fld{display:flex;gap:8px}
.fld input,.fld textarea{flex:1;min-width:0;height:42px;border-radius:12px;border:1px solid var(--line);background:#fff;padding:0 12px;font-size:14px;outline:none;box-shadow:0 1px 2px rgba(16,24,40,.04);transition:border-color .18s,box-shadow .18s}
.fld input:focus,.fld textarea:focus{border-color:var(--ac);box-shadow:0 0 0 4px var(--ac-ring)}
.sugg{border:0;text-align:left;width:100%;background:#F5F8FF;border-radius:12px;padding:10px 12px;cursor:pointer;display:flex;flex-direction:column;gap:3px}
.sugg small{font-size:11.5px;font-weight:600;color:var(--ac)}.sugg span{font-size:12.5px;line-height:1.45;color:#2A2E36}
.sugg:hover{background:#EDF2FF}
.qf{display:flex;align-items:center;gap:8px;padding-top:2px}
.qf .sp{flex:1}
.toggle{display:inline-flex;align-items:center;gap:9px;font-size:13px;color:#4A4F5A;cursor:pointer;position:relative}
.toggle input{position:absolute;opacity:0;width:1px;height:1px;margin:0}
.sw{width:34px;height:20px;border-radius:10px;background:#D5D7DD;position:relative;flex:none;transition:background .2s}
.sw::after{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.2);transition:transform .2s}
.toggle input:checked+.sw{background:var(--ac)}
.toggle input:checked+.sw::after{transform:translateX(14px)}
.toggle input:focus-visible+.sw{outline:2px solid var(--ac);outline-offset:2px}
.rows{border-radius:12px;background:#FAFBFC;box-shadow:0 0 0 1px #EEF0F3;overflow:hidden}
.rows div{display:flex;gap:10px;padding:8px 12px;border-top:1px solid var(--line-2);font-size:13px}
.rows div:first-child{border-top:0}
.rows dt{width:130px;flex:none;color:var(--fg-2);margin:0}.rows dd{margin:0;flex:1;min-width:0;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.note{margin:0;font-size:12px;color:var(--fg-2)}.note.warn{color:var(--amber);font-weight:500}
.pick{width:100%;border:0;text-align:left;display:flex;gap:12px;align-items:center;padding:11px 12px;border-radius:14px;cursor:pointer;background:#fff;box-shadow:inset 0 0 0 1px #E6E8EC;transition:box-shadow .2s,background .2s}
.pick:hover{box-shadow:inset 0 0 0 1px #CDD2DA}
.pick.on{background:#F5F8FF;box-shadow:inset 0 0 0 1.5px var(--ac)}
.pick .rd{width:18px;height:18px;border-radius:9px;flex:none;border:1.5px solid #C3C6CE}
.pick.on .rd{border:5px solid var(--ac)}
.pick .pt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.pick .pt b{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pick .pt span{font-size:12px;color:var(--fg-2);display:flex;align-items:center;gap:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tag{flex:none;font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:10px;background:var(--tint);color:#4A4F5A}
.tag.best{background:var(--green-wash);color:#0E6B45}

/* submitting + success (a ring draws, a check pops in, then the dock slides away) */
.big{display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px 8px 6px;text-align:center}
.big .t1{font-size:17px;font-weight:700}.big .t2{font-size:13px;color:var(--fg-2)}
.scan{animation:spin .9s linear infinite;transform-origin:42px 42px}
.fid{width:84px;height:84px;border-radius:42px;animation:popin .6s var(--spring) both,glow .9s ease-out .55s 1}
.fid-ring{stroke-dasharray:226.2;stroke-dashoffset:226.2;animation:draw .5s ease-out .1s forwards}
.fid-check{stroke-dasharray:46;stroke-dashoffset:46;animation:draw .3s cubic-bezier(.3,.8,.4,1) .55s forwards}
.fid-t{animation:fadeup .35s ease-out .7s both}.fid-t2{animation:fadeup .35s ease-out .85s both}

/* ⋯ menu and suggestion callout sit above the card */
.menu{min-width:230px;max-width:300px;background:#fff;border-radius:14px;padding:6px;display:grid;gap:1px;box-shadow:0 16px 44px rgba(30,40,70,.16),0 0 0 1px rgba(30,40,70,.06);animation:up .2s var(--ease)}
.menu[hidden]{display:none}
.menu button{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;border-radius:9px;height:36px;padding:0 12px;cursor:pointer;font-size:14px;text-align:left}
.menu button:hover,.menu button:focus-visible{background:#F2F6FF;outline:0}
.menu button[aria-checked=true]::after{content:"✓";margin-left:auto;font-weight:600;color:var(--ac)}
.menu .sep{height:1px;background:var(--line-2);margin:4px 8px}
.menu .mh{font-size:11px;font-weight:600;color:var(--fg-3);letter-spacing:.05em;text-transform:uppercase;padding:6px 12px 2px}
.callout{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:4px 6px 4px 14px;border-radius:20px;font-size:13px;max-width:min(480px,calc(100vw - 32px));background:#fff;box-shadow:0 10px 30px rgba(30,40,70,.12),0 0 0 1px rgba(30,40,70,.07);animation:up .3s var(--ease)}
.callout[hidden]{display:none}
.callout span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.callout b{font-weight:600}
.x{flex:none;width:26px;height:26px;border-radius:50%;border:0;background:var(--tint);color:var(--fg-2);cursor:pointer;display:grid;place-items:center}
.x svg{width:10px;height:10px}

/* overlay: highlight rings and fill halos, never on the site's own elements */
.overlay{position:fixed;inset:0;pointer-events:none;overflow:hidden}
.mark{position:absolute;border-radius:9px;border:2px solid var(--orange);box-shadow:0 0 0 4px rgba(240,138,43,.18)}
.mark.guess{border-style:dashed;border-color:#E0A458}
.mark.focus{border-color:var(--ac);box-shadow:0 0 0 4px var(--ac-ring)}
.mark.cur{border-color:var(--ac);border-style:solid;box-shadow:0 0 0 5px var(--ac-ring)}
.halo{position:absolute;border-radius:8px;animation:halo .9s var(--ease) forwards}

@keyframes cardIn{from{transform:translateY(24px) scale(.94);opacity:0}}
@keyframes leave{0%{transform:translateY(0);opacity:1}25%{transform:translateY(-8px);opacity:1}100%{transform:translateY(160%);opacity:0}}
@keyframes up{from{opacity:0;transform:translateY(8px)}}
@keyframes pulse{40%{transform:scale(1.03)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes popin{0%{transform:scale(.55);opacity:0}55%{transform:scale(1.1);opacity:1}75%{transform:scale(.96)}100%{transform:scale(1)}}
@keyframes fadeup{from{opacity:0;transform:translateY(8px)}}
@keyframes glow{0%{box-shadow:0 0 0 0 rgba(31,169,113,.35)}100%{box-shadow:0 0 0 22px rgba(31,169,113,0)}}
@keyframes halo{0%{box-shadow:0 0 0 0 rgba(18,137,90,0)}30%{box-shadow:0 0 0 4px rgba(18,137,90,.2)}100%{box-shadow:0 0 0 0 rgba(18,137,90,0)}}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-delay:0s!important;animation-iteration-count:1!important;transition-duration:.15s!important}
  .fid-ring,.fid-check{stroke-dashoffset:0}
  .halo{animation:none;box-shadow:0 0 0 3px rgba(18,137,90,.2)}
}
`;

  const NS = 'http://www.w3.org/2000/svg';
  function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.style.cssText = v; else if (k === 'value') el.value = v; else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
    return el;
  }
  function icon(paths, cls, w = 2) {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
    for (const d of [].concat(paths)) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', String(w)); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.append(p); }
    return s;
  }
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); return e; };
  const CHECK = 'M5 12.5l4.5 4.5L19 7.5', CHEV = 'M6 9l6 6 6-6';
  function ring(p, spin) {
    const C = 2 * Math.PI * 12, s = svgEl('svg', { viewBox: '0 0 30 30', class: 'ring' + (spin ? ' spin' : ''), 'aria-hidden': 'true' });
    s.append(svgEl('circle', { cx: 15, cy: 15, r: 12, class: 'tr' }), svgEl('circle', { cx: 15, cy: 15, r: 12, class: 'pv', 'stroke-dasharray': C, 'stroke-dashoffset': spin ? C * .72 : C * (1 - Math.max(0, Math.min(1, p))) }));
    return s;
  }
  const ICO = {
    logo: () => h('span', { class: 'ico logo', 'aria-hidden': 'true', text: 'A' }),
    dot: () => h('span', { class: 'ico dot', 'aria-hidden': 'true' }, h('i')),
    check: () => h('span', { class: 'ico check', 'aria-hidden': 'true' }, icon(CHECK, '', 2.6)),
    hollow: () => h('span', { class: 'ico hollow', 'aria-hidden': 'true' }, h('i')),
    red: () => h('span', { class: 'ico red', 'aria-hidden': 'true' }, h('i')),
    ring: (p, spin) => h('span', { class: 'ico', 'aria-hidden': 'true' }, ring(p, spin)),
  };
  const text = (main, sub, subCls = '') => h('div', { class: 'txt' }, h('span', { class: 'main', text: main || '' }), sub ? h('span', { class: 'sub ' + subCls, text: sub }) : null);
  const initials = p => ([p?.preferredName || p?.firstName, p?.lastName].filter(Boolean).map(n => n.trim()[0]).join('') || String(p?.label || p?.name || '?')[0] || '?').toUpperCase().slice(0, 2);
  const isText = el => el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' && /^(text|email|tel|url|number|search|)$/i.test(el.type || '')) && !el.closest?.('[role="combobox"]') && !el.getAttribute('role');

  function create(handlers = {}) {
    const host = document.createElement('aside');
    host.dataset.applykitUi = 'true';
    host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;margin:0;padding:0;border:0;background:transparent;overflow:visible;z-index:2147483646;inset:auto;';
    const root = host.attachShadow({ mode: 'closed' });
    try { const sheetCss = new CSSStyleSheet(); sheetCss.replaceSync(CSS); root.adoptedStyleSheets = [sheetCss]; } catch { root.append(h('style', { text: CSS })); }
    const overlay = h('div', { class: 'overlay', 'aria-hidden': 'true' });
    const live = h('span', { class: 'sr', role: 'status', 'aria-live': 'polite' });
    const dock = h('div', { class: 'dock', hidden: true, 'data-detent': 'center' });
    const callout = h('div', { class: 'callout', role: 'status', hidden: true });
    const menu = h('div', { class: 'menu', role: 'menu', hidden: true });
    const sheet = h('section', { class: 'sheet', hidden: true });
    const bar = h('div', { class: 'bar', role: 'group', 'aria-label': 'ApplyKit' });
    const card = h('div', { class: 'card' }, sheet, bar);
    dock.append(callout, menu, card);
    root.append(overlay, dock, live);
    let current = { kind: 'hidden' }, fadeTimer, leaveTimer, marks = [], markFrame = 0, lastLive = '', lift = 18;
    let qOpen = true, qCur = '', picker = false;
    const doneIds = new Set(), doneItems = new Map(), drafts = new Map();

    function mount() {
      if (host.isConnected) return;
      document.documentElement.append(host);
      // Top layer: above the site's z-index stacks and its own popovers, without a z-index war.
      try { host.popover = 'manual'; host.showPopover(); } catch {}
    }
    function announce(t) { if (t && t !== lastLive) { lastLive = t; live.textContent = t; } }

    // ── ⋯ menu ──
    function moreButton() {
      const b = h('button', { type: 'button', class: 'ib more', 'aria-label': 'More', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, icon(['M5 12h.01', 'M12 12h.01', 'M19 12h.01'], '', 2.6));
      b.addEventListener('click', e => { e.stopPropagation(); toggleMenu(b); });
      return b;
    }
    function toggleMenu(anchor, open = menu.hidden) {
      if (!open) { menu.hidden = true; anchor?.setAttribute('aria-expanded', 'false'); return; }
      const items = handlers.menu?.() || [];
      menu.replaceChildren(...items.map(item => item === '-' ? h('div', { class: 'sep' }) : item.heading ? h('div', { class: 'mh', text: item.heading })
        : h('button', { type: 'button', role: item.checked !== undefined ? 'menuitemradio' : 'menuitem', 'aria-checked': item.checked === undefined ? null : String(item.checked), text: item.label, onclick: () => { toggleMenu(anchor, false); item.run(); } })));
      menu.hidden = false; anchor?.setAttribute('aria-expanded', 'true');
      menu.querySelector('button')?.focus({ preventScroll: true });
    }
    menu.addEventListener('keydown', e => {
      const list = [...menu.querySelectorAll('button')], i = list.indexOf(root.activeElement);
      if (e.key === 'Escape') { toggleMenu(bar.querySelector('.more'), false); bar.querySelector('.more')?.focus(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus(); }
    });
    document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.composedPath().includes(host)) toggleMenu(bar.querySelector('.more'), false); }, true);

    // ── profile chip and picker: which profile fills this application ──
    const profiles = () => handlers.profiles?.() || [];
    function profileChip(enabled) {
      const list = profiles(), p = list.find(x => x.active) || null;
      const who = p ? [p.preferredName || p.firstName, p.label].filter(Boolean).join(' · ') : current.who || current.version || 'Your profile';
      const can = enabled && list.length > 1;
      const b = h('button', { type: 'button', class: 'pchip', disabled: can ? null : true, 'aria-expanded': can ? String(picker) : null, 'aria-label': can ? `Filling as ${who}. Change profile` : `Filling as ${who}` },
        h('span', { class: 'av', 'aria-hidden': 'true', text: initials(p || { name: who }) }),
        h('span', { class: 'pt' }, h('small', { text: 'Filling as' }), h('b', { text: who })),
        can ? icon(CHEV, 'chev', 2.4) : null);
      if (can) b.addEventListener('click', e => { e.stopPropagation(); picker = !picker; render(); });
      // A single profile isn't a choice: the chip only says who is filling (and stays fully legible).
      if (!can && enabled) b.style.opacity = '1';
      return b;
    }
    function pickerSheet() {
      const list = profiles(), after = current.kind !== 'offer';
      return [h('div', { class: 'sh' }, h('h2', { text: 'Fill as which profile?' }), h('button', { type: 'button', class: 'ib', 'aria-label': 'Close', onclick: () => { picker = false; render(); } }, icon('M6 6l12 12M18 6 6 18'))),
        ...list.map(p => {
          const flag = globalThis.ApplyKitFlags?.el(p.country, 16);
          const b = h('button', { type: 'button', class: 'pick' + (p.active ? ' on' : ''), role: 'radio', 'aria-checked': String(Boolean(p.active)) },
            h('span', { class: 'rd', 'aria-hidden': 'true' }), h('span', { class: 'av lg', 'aria-hidden': 'true', text: initials(p) }),
            h('span', { class: 'pt' }, h('b', { text: [[p.preferredName || p.firstName, p.lastName].filter(Boolean).join(' '), p.label].filter(Boolean).join(' · ') || p.label }),
              h('span', {}, flag, [p.city, p.email].filter(Boolean).join(' · ') || ' ')),
            p.best ? h('span', { class: 'tag best', text: 'Best match' }) : p.isDefault ? h('span', { class: 'tag', text: 'Default' }) : null);
          b.addEventListener('click', () => { picker = false; if (!p.active) handlers.pickProfile?.(p.id); render(); });
          return b;
        }),
        after ? h('p', { class: 'note', text: 'Switching updates the fields that come from your profile. Anything you typed stays.' }) : null];
    }

    // ── questions: one at a time, right above the bar ──
    function unresolved() { return (current.items || []).filter(i => !doneIds.has(i.id)); }
    function allItems() { return [...(current.items || []), ...[...doneItems.values()].filter(d => !(current.items || []).some(i => i.id === d.id))]; }
    function curItem() { const left = unresolved(); return left.find(i => i.id === qCur) || left[0] || null; }
    function go(id) { qCur = id; const it = allItems().find(i => i.id === id); if (it?.el) handlers.reveal?.(it); render(); }
    function nextAfter(id) { const left = unresolved(); if (!left.length) return ''; const all = allItems(), at = all.findIndex(i => i.id === id); for (let k = 1; k <= all.length; k++) { const c = all[(at + k) % all.length]; if (!doneIds.has(c.id)) return c.id; } return left[0].id; }
    function resolve(item) {
      doneIds.add(item.id); doneItems.set(item.id, item); drafts.delete(item.id);
      handlers.resolved?.(item);
      const nx = nextAfter(item.id); qCur = nx;
      if (!unresolved().length) { render(); setTimeout(() => { if (!unresolved().length) handlers.allResolved?.(); }, 450); return; }
      const it = allItems().find(i => i.id === nx); if (it) handlers.reveal?.(it);
      render();
    }
    function questionSheet() {
      const item = curItem(); if (!item) return [];
      const all = allItems(), needs = all.filter(i => i.level === 'needs'), qi = needs.indexOf(item);
      const kicker = item.level === 'check' ? h('span', { class: 'k check', text: 'Check our guess' }) : h('span', { class: 'k', text: `Question ${qi + 1} of ${needs.length}` });
      const dots = h('div', { class: 'dots' }, ...all.map(i => h('button', { type: 'button', class: doneIds.has(i.id) ? 'done' : i.id === item.id ? 'on' : '', 'aria-label': (doneIds.has(i.id) ? 'Answered: ' : 'Go to: ') + i.question, onclick: () => { if (!doneIds.has(i.id)) go(i.id); } })));
      const head = h('div', { class: 'sh' }, kicker, dots, h('span', { style: 'flex:1' }),
        item.el ? h('button', { type: 'button', class: 'ib', 'aria-label': 'Find this field on the page', title: 'Find on the page', onclick: () => handlers.jump?.(item, true) }, icon(['M12 21a9 9 0 100-18 9 9 0 000 18z', 'M12 13.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z'], '', 2)) : null,
        h('button', { type: 'button', class: 'ib', 'aria-label': 'Hide questions', onclick: () => { qOpen = false; render(); } }, icon(CHEV, '', 2.4)));
      const out = [head, h('div', { class: 'qt', text: item.question, title: item.question })];
      if (item.provenance && item.level !== 'check') out.push(h('p', { class: 'hint', text: item.provenance }));
      let remember = null;
      const rememberOn = () => Boolean(remember?.checked);
      if (item.level === 'check') {
        out.push(h('p', { class: 'hint', text: item.provenance || 'A best guess from your profile.' }),
          h('div', { class: 'val' }, h('span', { text: 'We filled' }), h('b', { text: item.value || '', title: item.value || '' })),
          h('div', { class: 'chips' }, h('button', { type: 'button', class: 'ch on', text: 'Looks right', onclick: () => resolve(item) }),
            h('button', { type: 'button', class: 'ch', text: 'Change it on the page', onclick: () => handlers.jump?.(item) })));
      } else if (item.choices?.length) {
        out.push(h('div', { class: 'chips', role: 'group', 'aria-label': item.question }, ...item.choices.map((c, i) => h('button', { type: 'button', class: 'ch' + (c.on ? ' on' : ''), title: c.label, text: c.label,
          onclick: () => { handlers.choose?.(item, i, rememberOn()); resolve(item); } }))));
      } else if (item.inline && isText(item.el)) {
        const input = h('input', { type: 'text', 'aria-label': item.question, placeholder: item.placeholder || 'Your answer', value: drafts.get(item.id) ?? item.value ?? '' });
        input.addEventListener('input', () => drafts.set(item.id, input.value));
        const use = () => { const v = input.value.trim(); if (!v) { input.focus(); return; } handlers.answer?.(item, v, rememberOn()); resolve(item); };
        input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); use(); } });
        out.push(h('div', { class: 'fld' }, input, h('button', { type: 'button', class: 'btn sm', text: 'Use', onclick: use })));
      } else if (item.essay) {
        for (const sg of item.suggestions || []) out.push(h('button', { type: 'button', class: 'sugg', title: sg.answer, onclick: () => { handlers.answer?.(item, sg.answer, false); resolve(item); } },
          h('small', { text: 'Start from a past answer' }), h('span', { text: sg.answer.length > 150 ? sg.answer.slice(0, 148) + '…' : sg.answer })));
        out.push(h('div', { class: 'chips' }, h('button', { type: 'button', class: 'ch', text: 'Write it on the page', onclick: () => handlers.jump?.(item) })));
      } else {
        out.push(h('div', { class: 'chips' }, h('button', { type: 'button', class: 'ch', text: item.el?.type === 'file' ? 'Attach it on the page' : 'Answer it on the page', onclick: () => handlers.jump?.(item) })));
      }
      if (item.remember && item.level !== 'check') {
        remember = h('input', { type: 'checkbox' }); remember.checked = drafts.has(item.id + ':remember') ? drafts.get(item.id + ':remember') : item.remember.on !== false;
        remember.addEventListener('change', () => drafts.set(item.id + ':remember', remember.checked));
      }
      const left = unresolved().length;
      out.push(h('div', { class: 'qf' }, remember ? h('label', { class: 'toggle' }, remember, h('span', { class: 'sw' }), item.remember.label) : null, h('span', { class: 'sp' }),
        left > 1 ? h('button', { type: 'button', class: 'btn tint sm', text: 'Skip', onclick: () => go(nextAfter(item.id)) }) : null));
      return out;
    }

    // ── review before submitting, the submit itself, and success ──
    function reviewSheet(st) {
      const m = st.summary || {};
      return [h('div', { class: 'sh' }, h('h2', { text: `What ${m.company || 'the employer'} will receive` })),
        h('dl', { class: 'rows', style: 'margin:0' }, ...(m.rows || []).map(([k, v]) => h('div', {}, h('dt', { text: k }), h('dd', { text: v, title: v })))),
        m.warn ? h('p', { class: 'note warn', text: m.warn }) : null,
        h('p', { class: 'note', text: `ApplyKit presses ${m.company ? m.company + '’s' : 'the page’s'} own “${st.primary?.label || 'Submit'}” button, nothing else.` })];
    }
    function submittingSheet(st) {
      const s = svgEl('svg', { viewBox: '0 0 84 84', width: 84, height: 84, 'aria-hidden': 'true' });
      const g = svgEl('g', { class: 'scan' });
      s.append(svgEl('circle', { cx: 42, cy: 42, r: 36, fill: '#F5F8FF', stroke: '#E6ECFB', 'stroke-width': 5 }), g);
      g.append(svgEl('path', { d: 'M42 6a36 36 0 0 1 36 36', fill: 'none', stroke: '#3366F0', 'stroke-width': 5, 'stroke-linecap': 'round' }));
      return [h('div', { class: 'big' }, s, h('div', { class: 't1', text: `Submitting to ${st.company || 'the employer'}…` }), h('div', { class: 't2', text: 'Pressing the site’s own Submit button' }))];
    }
    function successSheet(st) {
      const s = svgEl('svg', { viewBox: '0 0 84 84', width: 84, height: 84, 'aria-hidden': 'true' });
      s.append(svgEl('circle', { cx: 42, cy: 42, r: 36, fill: '#EEFAF4' }), svgEl('circle', { class: 'fid-ring', cx: 42, cy: 42, r: 36, fill: 'none', stroke: '#1FA971', 'stroke-width': 5, 'stroke-linecap': 'round', transform: 'rotate(-90 42 42)' }),
        svgEl('path', { class: 'fid-check', d: 'M28 43l10 10 19-21', fill: 'none', stroke: '#1FA971', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      return [h('div', { class: 'big', role: 'status' }, h('div', { class: 'fid' }, s), h('div', { class: 't1 fid-t', text: 'Successfully added to application history' }),
        st.jobTitle || st.company ? h('div', { class: 't2 fid-t2', text: [st.jobTitle, st.company].filter(Boolean).join(' · ') }) : null)];
    }

    // ── render: the bar for the current state, and the sheet above it ──
    const stepOf = st => st.step && st.step.total > 1 ? `Step ${st.step.index + 1} of ${st.step.total}${st.step.name ? ' · ' + st.step.name : ''}` : '';
    const btn = (label, run, cls = '') => h('button', { type: 'button', class: 'btn ' + cls, text: label, onclick: e => { e.stopPropagation(); run(); } });
    function render() {
      clearTimeout(fadeTimer);
      const st = current, kind = st.kind, kids = [];
      let say = '', sheetKids = null, menuOk = Boolean(handlers.menu);
      const ji = handlers.job?.() || {}, job = [st.jobTitle || ji.jobTitle, st.company || ji.company].filter(Boolean).join(' · ');
      if (kind === 'offer') {
        kids.push(ICO.logo(), text('Ready to fill', job || 'This application'), profileChip(true));
        const f = btn('Fill', () => { picker = false; handlers.fill?.(); }); f.title = 'Fill this application (⌥⇧F)'; kids.push(f);
        say = `Ready to fill${job ? ' ' + job : ''}. Press Fill or Option Shift F.`;
      } else if (kind === 'filling') {
        const p = st.total ? Math.min(1, st.done / st.total) : 0;
        kids.push(ICO.ring(p, !st.total), text(st.total ? `Filling · ${Math.round(p * 100)}%` : st.text || 'Filling…', st.total ? (st.text && st.text !== 'Filling…' ? st.text : job || 'Watch the page fill') : job), profileChip(false));
        say = st.total && [.25, .5, .75].some(q => p >= q && (st.prev || 0) < q) ? `Filling, ${Math.round(p * 100)} percent` : st.text || 'Filling';
      } else if (kind === 'review') {
        const left = unresolved(), n = left.filter(i => i.level === 'needs').length, c = left.filter(i => i.level === 'check').length;
        const sub = [n ? `${n} question${n === 1 ? '' : 's'}` : '', c ? `${c} to check` : ''].filter(Boolean).join(' · ') + ' left';
        kids.push(ICO.dot(), text(stepOf(st) || 'Almost done', sub, 'warm'), profileChip(true));
        if (!qOpen || picker) kids.push(btn(`Answer ${left.length}`, () => { picker = false; qOpen = true; const it = curItem(); if (it) handlers.reveal?.(it); render(); }, 'warm'));
        if (qOpen && !picker) sheetKids = questionSheet();
        say = `${left.length} ${left.length === 1 ? 'thing needs' : 'things need'} you.`;
      } else if (kind === 'ready') {
        const p = st.primary, step = stepOf(st);
        if (p && p.final) {
          kids.push(ICO.check(), text('Ready to submit', step || job || 'Everything is filled'), btn(p.label && !/^submit$/i.test(p.label) ? p.label : 'Submit application', () => handlers.press?.()));
          if (!picker) sheetKids = reviewSheet(st);
          say = `Ready to submit. Press ${p.label || 'Submit'} to send this application.`;
        } else if (p) {
          kids.push(ICO.check(), text(step ? `Step ${st.step.index + 1} of ${st.step.total} done` : 'This page is done', st.step?.name || job), profileChip(true));
          const b = btn(p.label || 'Continue', () => handlers.press?.()); b.append(h('span', { class: 'kbd', 'aria-hidden': 'true', text: '⌘↩' })); kids.push(b);
          say = `Step complete. ${p.label}.`;
        } else {
          kids.push(ICO.check(), text('All filled', 'Submit on the page when you’re ready'), profileChip(true));
          if (st.canGo) kids.push(btn('Go to Submit', () => handlers.goSubmit?.(), 'tint'));
          say = 'All filled. Submit when ready.';
          fadeTimer = setTimeout(() => card.classList.add('faded'), 4000);
        }
      } else if (kind === 'submitting') {
        kids.push(ICO.ring(0, true), text('Submitting…', 'Don’t close this tab'));
        sheetKids = submittingSheet({ ...st, company: st.company || ji.company }); menuOk = false;
        say = 'Submitting your application.';
      } else if (kind === 'submitted' || kind === 'saved' || kind === 'learn') {
        sheetKids = successSheet({ ...st, jobTitle: st.jobTitle || ji.jobTitle, company: st.company || ji.company }); menuOk = false;
        say = 'Successfully added to application history.';
      } else if (kind === 'trust') {
        kids.push(ICO.logo(), text(`Fill ${st.platform} forms automatically?`, 'You can change this in Settings'), btn('Not now', () => handlers.trust?.(false), 'tint'), btn('Turn on', () => handlers.trust?.(true)));
        say = `Fill ${st.platform} forms automatically from now on?`; menuOk = false;
      } else if (kind === 'best-effort') {
        kids.push(ICO.hollow(), text('Filled what we could', 'This site isn’t a known form. Check every field.'), profileChip(true));
        say = 'Filled what we could. Check every field on this site.';
      } else if (kind === 'paused') {
        kids.push(ICO.hollow(), text('Paused on this site', 'ApplyKit won’t fill here'), btn('Resume', () => handlers.resume?.(), 'tint'));
        say = 'ApplyKit is paused on this site.';
      } else if (kind === 'notice') {
        kids.push(st.tone === 'amber' ? ICO.dot() : ICO.logo(), text(st.text, st.sub));
        if (st.action) kids.push(btn(st.action.label, st.action.run, st.action.quiet ? 'tint' : ''));
        say = [st.text, st.sub].filter(Boolean).join(' ');
      } else if (kind === 'error') {
        kids.push(ICO.red(), text('Something went wrong', st.text || ''));
        if (st.action) kids.push(btn(st.action.label, st.action.run, 'tint'));
        say = st.text;
      }
      if (picker && ['offer', 'review', 'ready', 'best-effort'].includes(kind)) sheetKids = pickerSheet();
      if (menuOk && kind !== 'trust') kids.push(moreButton());
      card.classList.remove('faded');
      bar.hidden = !kids.length; sheet.style.borderBottom = kids.length ? '' : '0';
      bar.replaceChildren(...kids);
      const sig = sheetKids ? kind + ':' + (picker ? 'p' : kind === 'review' ? curItem()?.id || '' : '') : '';
      if (sheetKids) {
        const animate = sheet.dataset.sig !== sig;
        sheet.replaceChildren(...sheetKids.filter(Boolean)); sheet.hidden = false; sheet.dataset.sig = sig;
        if (animate) { sheet.style.animation = 'none'; void sheet.offsetWidth; sheet.style.animation = ''; }
      } else { sheet.hidden = true; sheet.dataset.sig = ''; }
      announce(say);
      miniCheck();
    }

    let paintedKey = '';
    function set(state) {
      mount();
      // Re-checks often report the same state: leave it alone so its fade and focus are not reset.
      const key = ['review', 'filling'].includes(state.kind) ? '' : JSON.stringify(state, (k, v) => typeof v === 'function' || k === 'el' ? undefined : v);
      if (key && key === paintedKey && !dock.hidden) { current = state; return; }
      // Never redraw under the success animation: it finishes, then the dock leaves on its own.
      if (['submitted', 'saved', 'learn'].includes(current.kind) && ['submitted', 'saved', 'learn'].includes(state.kind)) { current = state; return; }
      paintedKey = key;
      const prevKind = current.kind;
      if (current.kind === 'filling' && state.kind === 'filling') state.prev = current.total ? current.done / current.total : 0;
      current = state;
      handlers.changed?.(state);
      clearTimeout(leaveTimer); card.classList.remove('leave');
      if (state.kind === 'hidden') { dock.hidden = true; marksFor([]); return; }
      const wasHidden = dock.hidden;
      dock.hidden = false;
      if (wasHidden || prevKind === 'hidden') { card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter'); }
      if (state.kind !== 'review') { doneIds.clear(); doneItems.clear(); drafts.clear(); qCur = ''; }
      if (state.kind === 'review') {
        if (prevKind !== 'review') { qOpen = true; picker = false; }
        if (!unresolved().length) { handlers.allResolved?.(); return; }
        marksFor(unresolved());
        // Re-rendering while the user types would lose their text: only redraw when the list changed.
        const sig = state.items.map(i => i.id + i.level).join('|');
        if (prevKind === 'review' && sig === sheet.dataset.listSig && root.activeElement?.closest?.('.sheet')) return;
        sheet.dataset.listSig = sig;
        if (prevKind !== 'review') { const it = curItem(); if (it) handlers.reveal?.(it); }
      } else { marksFor([]); if (!['offer', 'ready', 'best-effort'].includes(state.kind)) picker = false; }
      if (['submitted', 'saved', 'learn'].includes(state.kind)) {
        // Success: the ring draws, the check pops, then the dock slides down and disappears.
        leaveTimer = setTimeout(() => { card.classList.add('leave'); leaveTimer = setTimeout(() => { dock.hidden = true; card.classList.remove('leave'); }, 700); }, 2900);
      }
      render();
    }

    // ── overlay rings ──
    function marksFor(items) { marks = items.filter(i => i.el?.isConnected).map(i => ({ el: i.el, level: i.level, id: i.id })); drawMarks(); }
    function drawMarks() {
      cancelAnimationFrame(markFrame);
      markFrame = requestAnimationFrame(() => {
        const nodes = [], bars = siteBars(), cur = current.kind === 'review' && qOpen ? curItem()?.id : '';
        for (const m of marks) {
          const target = ringTarget(m.el); if (!target) continue;
          const r = target.getBoundingClientRect(); if (!r.width && !r.height) continue;
          if (r.bottom < 0 || r.top > innerHeight) continue;
          const clip = clipRect(target);
          const top = Math.max(r.top - 3, clip.top, bars.top), bottom = Math.min(r.bottom + 3, clip.bottom, bars.bottom);
          if (bottom - top < 4) continue;
          const focused = m.el === document.activeElement || m.el.contains?.(document.activeElement);
          nodes.push(h('div', { class: 'mark' + (m.level === 'check' ? ' guess' : '') + (m.id === cur ? ' cur' : '') + (focused ? ' focus' : ''), style: `left:${r.left - 3}px;top:${top}px;width:${r.width + 6}px;height:${bottom - top}px` }));
        }
        for (const old of overlay.querySelectorAll('.mark')) old.remove();
        overlay.append(...nodes);
      });
    }
    // The site's own fixed header and footer bars: rings stop at their edges instead of drawing over them.
    function siteBars() {
      const edge = y => { for (const x of [innerWidth / 2, 40, innerWidth - 40]) for (const node of document.elementsFromPoint(x, y)) {
        if (node === host || host.contains(node)) continue;
        for (let n = node; n && n !== document.body && n !== document.documentElement; n = n.parentElement) { const pos = getComputedStyle(n).position; if (pos === 'fixed' || pos === 'sticky') { const r = n.getBoundingClientRect(); if (r.height < innerHeight * .4) return r; } }
      } return null; };
      const top = edge(2), bottom = edge(innerHeight - 2);
      return { top: top && top.top <= 2 ? top.bottom : 0, bottom: bottom && bottom.bottom >= innerHeight - 2 ? bottom.top : innerHeight };
    }
    // Radios and checkboxes are tiny: ring the group they belong to.
    function ringTarget(el) {
      if (!el?.isConnected) return null;
      if (el.type === 'radio' || el.type === 'checkbox' || el.getAttribute?.('role') === 'radio') return el.closest('fieldset,[role="radiogroup"],[role="group"],.field,.application-question') || el;
      if (el.type === 'file' && !(el.offsetWidth || el.offsetHeight)) return el.closest('label,div') || el;
      return el;
    }
    // Clip to the nearest scrolling ancestor so rings never float over sticky headers.
    function clipRect(el) {
      let top = 0, bottom = innerHeight;
      for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const s = getComputedStyle(n);
        if (/(auto|scroll|hidden)/.test(s.overflowY)) { const r = n.getBoundingClientRect(); top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom); }
      }
      return { top, bottom };
    }
    addEventListener('scroll', drawMarks, { capture: true, passive: true });
    addEventListener('resize', () => { drawMarks(); place(); }, { passive: true });
    document.addEventListener('focusin', () => { drawMarks(); miniCheck(); }, true);
    document.addEventListener('focusout', () => setTimeout(() => { drawMarks(); miniCheck(); }, 0), true);
    const markTimer = setInterval(() => { if (marks.length) drawMarks(); }, 600);

    function flash(elements) {
      const list = elements.filter(el => el?.isConnected).map(el => ({ el, r: ringTarget(el).getBoundingClientRect() })).filter(x => x.r.width && x.r.bottom > 0 && x.r.top < innerHeight)
        .sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left).slice(0, 30);
      list.forEach(({ r }, i) => {
        const halo = h('div', { class: 'halo', style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;animation-delay:${i * 60}ms` });
        overlay.append(halo); setTimeout(() => halo.remove(), 1000 + i * 60);
      });
    }

    // ── suggestion callout ──
    function suggest(s) {
      if (!s) { callout.hidden = true; return; }
      callout.replaceChildren(h('span', {}, h('b', { text: s.title }), s.sub ? ' · ' + s.sub : ''),
        h('button', { type: 'button', class: 'btn sm', text: s.action || 'Switch', onclick: () => { callout.hidden = true; s.run(); } }),
        h('button', { type: 'button', class: 'x', 'aria-label': 'Dismiss', onclick: () => { callout.hidden = true; } }, icon('M6 6l12 12M18 6 6 18')));
      callout.hidden = false;
    }

    // ── placement: lift above fixed footers; shrink to a dot when the focused field sits under it ──
    function place() {
      if (dock.hidden) return;
      let next = 18;
      const xs = [innerWidth / 2, innerWidth / 2 - 160, innerWidth / 2 + 160, 40, innerWidth - 40];
      for (const x of xs) for (const node of document.elementsFromPoint(Math.max(1, Math.min(innerWidth - 1, x)), innerHeight - 24)) {
        if (node === host || host.contains(node)) continue;
        for (let n = node; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
          const pos = getComputedStyle(n).position;
          if (pos === 'fixed' || pos === 'sticky') { const r = n.getBoundingClientRect(); if (r.top > innerHeight * .5 && r.height < innerHeight * .4) next = Math.max(next, Math.round(innerHeight - r.top + 12)); break; }
        }
      }
      if (next !== lift) { lift = next; dock.style.setProperty('--lift', lift + 'px'); }
    }
    function miniCheck() {
      const el = document.activeElement;
      const under = el && el !== document.body && !host.contains(el) && el.getBoundingClientRect?.().bottom > innerHeight - card.offsetHeight - lift - 8;
      card.classList.toggle('mini', Boolean(under) && !['trust', 'submitting', 'submitted', 'saved', 'learn'].includes(current.kind));
    }
    const placeTimer = setInterval(() => { place(); miniCheck(); }, 1500);
    addEventListener('scroll', () => { clearTimeout(place.t); place.t = setTimeout(() => { place(); miniCheck(); }, 120); }, { passive: true });

    // ⌘↩ (Ctrl+Enter elsewhere) presses the bar's button: Continue on a step, Submit on the last one.
    document.addEventListener('keydown', e => {
      if (!(e.key === 'Enter' && (e.metaKey || e.ctrlKey)) || current.kind !== 'ready' || !current.primary || dock.hidden) return;
      e.preventDefault(); e.stopPropagation(); if (!e.repeat) handlers.press?.();
    }, true);
    root.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (picker) { picker = false; render(); } else if (current.kind === 'review' && qOpen) { qOpen = false; render(); }
    });

    // ── drag along the bottom edge: left, centre or right, remembered per site ──
    let drag = null;
    bar.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button,input,label')) return;
      drag = { x: e.clientX, moved: false, left: dock.getBoundingClientRect().left }; bar.setPointerCapture?.(e.pointerId);
    });
    bar.addEventListener('pointermove', e => {
      if (!drag) return; const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 6) return;
      drag.moved = true; dock.classList.add('dragging');
      dock.dataset.detent = 'free'; dock.style.left = Math.max(8, Math.min(innerWidth - 60, drag.left + dx)) + 'px'; dock.style.translate = '0 0';
    });
    const endDrag = e => {
      if (!drag) return; const moved = drag.moved; drag = null; dock.classList.remove('dragging');
      if (!moved) { if (card.classList.contains('mini')) card.classList.remove('mini'); return; }
      const x = e.clientX, detent = x < innerWidth / 3 ? 'left' : x > innerWidth * 2 / 3 ? 'right' : 'center';
      dock.style.left = ''; dock.style.translate = ''; setDetent(detent); handlers.detent?.(detent);
    };
    bar.addEventListener('pointerup', endDrag); bar.addEventListener('pointercancel', endDrag);
    function setDetent(d) { dock.dataset.detent = ['left', 'right'].includes(d) ? d : 'center'; }

    return {
      host, set, suggest, flash, setDetent, place,
      refresh: () => { if (!dock.hidden) render(); },
      get state() { return current; },
      get reviewOpen() { return current.kind === 'review' && qOpen; },
      openReview: () => { if (current.kind === 'review') { qOpen = true; picker = false; render(); } },
      closeReview: () => { if (current.kind === 'review' && qOpen) { qOpen = false; render(); } },
      pulse() { card.classList.remove('pulse'); void card.offsetWidth; card.classList.add('pulse'); },
      resolve(id) { const item = (current.items || []).find(i => i.id === id); if (item && !doneIds.has(id)) resolve(item); },
      isResolved: id => doneIds.has(id),
      unresolved,
      destroy() { clearInterval(markTimer); clearInterval(placeTimer); clearTimeout(leaveTimer); host.remove(); },
    };
  }
  globalThis.ApplyKitCapsule = { create };
})();
