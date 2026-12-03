// The Capsule: ApplyKit's only element on an application page. A 44pt pill, bottom-centre, that changes shape for
// each state and has one primary action at a time. It grows into the Review sheet (only what needs a decision) and,
// after submission, into the learning card. Field highlights are drawn in an overlay layer: the site's own styles and
// attributes are never touched. Rendering only; auto-bootstrap.js owns the engine and calls set().
(() => {
  if (globalThis.ApplyKitCapsule) return;
  const CSS = `
:host{all:initial;
  --accent:#0071e3;--accent-fg:#fff;--accent-wash:rgba(0,113,227,.12);
  --fg:#1d1d1f;--fg-2:#6e6e73;--fg-3:#86868b;--hair:rgba(0,0,0,.1);--fill:rgba(118,118,128,.14);--fill-2:rgba(118,118,128,.09);
  --surface:#fff;--green:#1f7a35;--green-dot:#34c759;--green-wash:rgba(52,199,89,.16);--amber:#a14a00;--amber-dot:#ff9f0a;--amber-wash:rgba(255,159,10,.18);
  --gray-dot:#aeaeb2;--red:#d70015;
  --mat:rgba(255,255,255,.74);--mat-border:rgba(0,0,0,.08);--mat-hi:rgba(255,255,255,.6);
  --shadow:0 10px 36px rgba(0,0,0,.14),0 1px 3px rgba(0,0,0,.08);--shadow-sm:0 1px 2px rgba(0,0,0,.06),0 2px 8px rgba(0,0,0,.05);
  --spring:linear(0,.06 3%,.22 7%,.5 13%,.75 20%,.9 27%,.98 35%,1.01 43%,1.012 50%,1.004 62%,1);--ease-out:cubic-bezier(.2,.8,.2,1);
  font:14px/1.35 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Inter,system-ui,sans-serif;color:var(--fg);-webkit-font-smoothing:antialiased}
@media (prefers-color-scheme:dark){:host{
  --accent:#0a84ff;--accent-wash:rgba(10,132,255,.2);--fg:#f5f5f7;--fg-2:#a1a1a6;--fg-3:#8e8e93;--hair:rgba(255,255,255,.14);--fill:rgba(118,118,128,.28);--fill-2:rgba(118,118,128,.18);
  --surface:#2c2c2e;--green:#30d158;--green-dot:#30d158;--green-wash:rgba(48,209,88,.18);--amber:#ffb340;--amber-dot:#ff9f0a;--amber-wash:rgba(255,159,10,.2);--gray-dot:#636366;--red:#ff453a;
  --mat:rgba(44,44,46,.74);--mat-border:rgba(255,255,255,.1);--mat-hi:rgba(255,255,255,.06);
  --shadow:0 10px 36px rgba(0,0,0,.6),0 1px 3px rgba(0,0,0,.5);--shadow-sm:0 1px 2px rgba(0,0,0,.4),0 2px 8px rgba(0,0,0,.3)}}
@media (prefers-contrast:more){:host{--mat:var(--surface)}}
*{box-sizing:border-box}
.dock,.overlay,.sr{font:14px/1.35 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Inter,system-ui,sans-serif;color:var(--fg);letter-spacing:normal;text-align:left;-webkit-font-smoothing:antialiased}
button{font:inherit;color:inherit;margin:0}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.material{background:var(--mat);-webkit-backdrop-filter:saturate(180%) blur(24px);backdrop-filter:saturate(180%) blur(24px);
  box-shadow:var(--shadow),inset 0 0 0 .5px var(--mat-border),inset 0 1px 0 var(--mat-hi)}

/* dock: the capsule's anchor. left/centre/right detents, lifted above the site's sticky footers */
.dock{position:fixed;bottom:calc(var(--lift,16px) + env(safe-area-inset-bottom,0px));left:50%;translate:-50% 0;display:flex;flex-direction:column;align-items:center;gap:8px;
  max-width:calc(100vw - 32px);transition:bottom .45s var(--spring),left .45s var(--spring),translate .45s var(--spring),opacity .25s;pointer-events:none}
.dock>*{pointer-events:auto}
.dock[data-detent=left]{left:16px;translate:0 0;align-items:flex-start}
.dock[data-detent=right]{left:calc(100vw - 16px);translate:-100% 0;align-items:flex-end}
.dock.dragging{transition:none}
.dock[hidden]{display:none}

.capsule{position:relative;display:inline-flex;align-items:center;gap:10px;height:44px;min-width:200px;max-width:min(480px,calc(100vw - 32px));padding:0 8px 0 16px;border-radius:22px;
  white-space:nowrap;font-size:14px;font-weight:500;cursor:default;user-select:none;touch-action:none;transition:opacity .6s,max-width .45s var(--spring),min-width .45s var(--spring),padding .3s}
.capsule[hidden]{display:none}
.capsule.enter{animation:capIn .5s var(--spring) both}
.capsule.solo{padding-right:16px}
.capsule.faded{opacity:.45}.capsule.faded:hover,.capsule.faded:focus-within{opacity:1}
.capsule.pulse{animation:pulse .6s var(--spring)}
.capsule.mini{min-width:44px;max-width:44px;padding:0;justify-content:center}
.capsule.mini>:not(.glyph){display:none}
.lbl{min-width:0;overflow:hidden;text-overflow:ellipsis;transition:opacity .15s}
.lbl b{font-weight:600}.lbl .sub{color:var(--fg-2);font-weight:400}
.glyph{flex:none;display:grid;place-items:center;width:18px;height:18px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--accent)}
.dot.amber{background:var(--amber-dot)}.dot.green{background:var(--green-dot)}.dot.red{background:var(--red)}
.ring{width:10px;height:10px;border-radius:50%;border:2px solid var(--amber-dot)}
.hollow{width:10px;height:10px;border-radius:50%;border:1.5px solid var(--gray-dot)}
.check{width:18px;height:18px;border-radius:50%;background:var(--green-dot);display:grid;place-items:center}
.check svg{width:10px;height:10px}
.check path{stroke-dasharray:14;stroke-dashoffset:0;animation:draw .35s var(--ease-out)}
.prog{width:18px;height:18px}
.prog circle{fill:none;stroke-width:2.5}.prog .tr{stroke:var(--fill)}
.prog .pv{stroke:var(--accent);stroke-linecap:round;transform:rotate(-90deg);transform-origin:50% 50%;transition:stroke-dashoffset .25s linear}
.prog.spin .pv{animation:spin 1s linear infinite;transform-origin:50% 50%}
.kbd{flex:none;font-size:11px;color:var(--fg-3);font-weight:500;border:.5px solid var(--hair);border-radius:5px;padding:1px 5px}
.cbtn{flex:none;border:0;height:30px;padding:0 13px;border-radius:15px;cursor:pointer;background:var(--accent);color:var(--accent-fg);font-size:13px;font-weight:600;
  display:inline-flex;align-items:center;gap:6px;transition:transform .3s var(--spring),filter .15s}
.cbtn:hover{filter:brightness(1.06)}.cbtn:active{transform:scale(.95)}
.cbtn.amber{background:var(--amber-wash);color:var(--amber)}
.cbtn.quiet{background:var(--fill);color:var(--fg)}
.cbtn[disabled]{opacity:.5;cursor:default}
.more{flex:none;width:30px;height:30px;border-radius:50%;border:0;background:transparent;cursor:pointer;color:var(--fg-2);display:grid;place-items:center;opacity:0;margin-left:-4px;transition:opacity .2s,background .15s}
.capsule:hover .more,.capsule:focus-within .more,.more[aria-expanded=true]{opacity:1}
.more:hover{background:var(--fill)}
.more svg{width:16px;height:16px}

/* Offer: the résumé that fits the job best */
.best{flex:none;font-size:11.5px;font-weight:600;color:var(--accent);background:var(--accent-wash);border-radius:9px;padding:2px 8px}

/* Hold to Submit: the button fills over one second; letting go early cancels */
.cbtn.hold{position:relative;overflow:hidden;padding:0 12px 0 14px}
.cbtn.hold .fillbar{position:absolute;inset:0;background:rgba(255,255,255,.32);transform:scaleX(0);transform-origin:left center;pointer-events:none}
.cbtn.hold.holding .fillbar{transform:scaleX(1);transition:transform 1s linear}
.cbtn.hold.confirm{background:var(--amber-dot);color:#1d1d1f}
.cbtn.hold.sent{background:var(--green-dot)}
.cbtn.hold>span{position:relative}
.cbtn .kk{font-size:11px;font-weight:500;opacity:.75}
.summary{width:min(340px,calc(100vw - 32px));border-radius:16px;padding:12px 14px;display:grid;gap:8px;font-size:13px;animation:pop .3s var(--spring) both;transform-origin:50% 100%}
.summary[hidden]{display:none}
.summary b{font-size:14px;font-weight:600}
.summary dl{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px}
.summary dt{color:var(--fg-2)}
.summary dd{margin:0;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.summary .warn{color:var(--amber);font-weight:500}
.summary .hint{color:var(--fg-3);font-size:11.5px}
.sugg{display:grid;gap:6px}
.sugg .cbtn{height:auto;min-height:30px;padding:6px 12px;border-radius:12px;text-align:left;white-space:normal;line-height:1.3;font-weight:500;justify-content:flex-start}
.sugg .cap{font-size:11px;color:var(--fg-3);font-weight:600;letter-spacing:.03em;text-transform:uppercase}

/* ⋯ menu and suggestion callout sit above the capsule */
.menu{min-width:220px;max-width:300px;border-radius:14px;padding:6px;display:grid;gap:1px;animation:pop .35s var(--spring) both;transform-origin:50% 100%}
.menu[hidden]{display:none}
.menu button{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;border-radius:9px;padding:8px 10px;cursor:pointer;font-size:13px;text-align:left}
.menu button:hover,.menu button:focus-visible{background:var(--accent);color:var(--accent-fg);outline:0}
.menu button[aria-checked=true]::after{content:"✓";margin-left:auto;font-weight:600}
.menu .sep{height:.5px;background:var(--hair);margin:4px 8px}
.menu .mh{font-size:11px;font-weight:600;color:var(--fg-3);letter-spacing:.05em;text-transform:uppercase;padding:6px 10px 2px}
.callout{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 6px 0 14px;border-radius:18px;font-size:13px;max-width:min(440px,calc(100vw - 32px));animation:pop .45s var(--spring) both}
.callout[hidden]{display:none}
.callout span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.callout b{font-weight:600}
.callout .cbtn{height:26px;padding:0 11px;font-size:12px}
.x{flex:none;width:24px;height:24px;border-radius:50%;border:0;background:var(--fill);color:var(--fg-2);cursor:pointer;display:grid;place-items:center}
.x svg{width:10px;height:10px}

/* Review sheet and learning card grow out of the capsule */
.sheet{width:min(420px,calc(100vw - 24px));max-height:min(440px,60vh);border-radius:24px;display:flex;flex-direction:column;overflow:hidden;transform-origin:50% 100%;animation:sheetIn .5s var(--spring) both}
.dock[data-detent=left] .sheet{transform-origin:0 100%}.dock[data-detent=right] .sheet{transform-origin:100% 100%}
.sheet[hidden]{display:none}
.sh{display:flex;align-items:center;gap:10px;padding:14px 14px 10px 18px}
.sh h2{flex:1;margin:0;font-size:17px;font-weight:600;letter-spacing:-.01em;font-variant-numeric:tabular-nums;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb{overflow:auto;overscroll-behavior:contain;padding:0 10px 10px;display:grid;grid-template-columns:minmax(0,1fr);gap:8px;align-content:start}
.row{background:var(--surface);border-radius:14px;padding:12px 14px;display:grid;gap:8px;box-shadow:var(--shadow-sm);transition:opacity .3s}
.row.done{opacity:.55}
.row:focus-visible{outline:3px solid var(--accent);outline-offset:1px}
.kind{display:flex;align-items:center;gap:7px;font-size:11px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:var(--amber)}
.row.done .kind{color:var(--green)}
.kind .check{width:13px;height:13px}.kind .check svg{width:8px;height:8px}
.q{font-size:14px;font-weight:600;line-height:1.3;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.src{font-size:12px;color:var(--fg-2);overflow-wrap:anywhere}
.act{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.act input{font:inherit;font-size:14px;border:0;background:var(--fill-2);border-radius:9px;padding:7px 10px;color:var(--fg);flex:1;min-width:120px;height:32px}
.act input:focus{outline:2px solid var(--accent);outline-offset:0}
.val{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;margin-right:4px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.val.small{font-size:14px;font-weight:600}
.toggle{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:var(--fg-2);cursor:pointer;position:relative}
.toggle input{position:absolute;opacity:0;width:1px;height:1px;margin:0}
.sw{width:30px;height:18px;border-radius:9px;background:var(--fill);position:relative;flex:none;transition:background .2s}
.sw::after{content:"";position:absolute;left:2px;top:2px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .3s var(--spring)}
.toggle input:checked+.sw{background:var(--green-dot)}
.toggle input:checked+.sw::after{transform:translateX(12px)}
.toggle input:focus-visible+.sw{outline:3px solid var(--accent);outline-offset:2px}
.sf{padding:10px 18px 14px;font-size:12px;color:var(--fg-3);display:flex;gap:14px;flex-wrap:wrap;border-top:.5px solid var(--hair)}
.sf .end{margin-left:auto}
.lead{font-size:13px;color:var(--fg-2);padding:0 6px 2px;margin:0}
.li{display:flex;align-items:center;gap:10px;background:var(--surface);border-radius:12px;padding:10px 12px;font-size:13px}
.li .t{flex:1;min-width:0}
.li .t b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.li .t span{display:block;color:var(--fg-2);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.foot{display:flex;gap:8px;justify-content:flex-end;padding:4px 2px 2px}

/* overlay: highlight rings and fill halos, never on the site's own elements */
.overlay{position:fixed;inset:0;pointer-events:none;overflow:hidden}
.mark{position:absolute;border-radius:8px;border:2px solid var(--amber-dot);box-shadow:0 0 0 3px var(--amber-wash)}
.mark.guess{border-style:dashed}
.mark.focus{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-wash)}
.halo{position:absolute;border-radius:8px;animation:halo .9s var(--ease-out) forwards}

@keyframes capIn{from{transform:translateY(24px) scale(.9);opacity:0}}
@keyframes sheetIn{from{transform:scale(.6,.12);opacity:.2}}
@keyframes pop{from{transform:translateY(8px) scale(.94);opacity:0}}
@keyframes pulse{40%{transform:scale(1.06)}}
@keyframes spin{to{transform:rotate(270deg)}}
@keyframes draw{from{stroke-dashoffset:14}}
@keyframes halo{0%{box-shadow:0 0 0 0 rgba(52,199,89,0)}30%{box-shadow:0 0 0 4px var(--green-wash)}100%{box-shadow:0 0 0 0 rgba(52,199,89,0)}}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.15s!important}
  .dock{transition:opacity .15s}
  .halo{animation:none;box-shadow:0 0 0 3px var(--green-wash)}
}`;

  const NS = 'http://www.w3.org/2000/svg';
  function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.style.cssText = v; else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
    return el;
  }
  function icon(paths, cls) {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
    for (const d of [].concat(paths)) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.append(p); }
    return s;
  }
  function check() {
    const box = h('span', { class: 'check', 'aria-hidden': 'true' });
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 10 10');
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M2 5.2l2 2 4-4.4'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#fff'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.append(p); box.append(s); return box;
  }
  function progress(p, spin) {
    const C = 2 * Math.PI * 7, s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 18 18'); s.setAttribute('class', 'prog' + (spin ? ' spin' : '')); s.setAttribute('aria-hidden', 'true');
    for (const [cls, dash] of [['tr', null], ['pv', spin ? C * .72 : C * (1 - Math.max(0, Math.min(1, p)))]]) {
      const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', '9'); c.setAttribute('cy', '9'); c.setAttribute('r', '7'); c.setAttribute('class', cls);
      if (dash !== null) { c.setAttribute('stroke-dasharray', String(C)); c.setAttribute('stroke-dashoffset', String(dash)); }
      s.append(c);
    }
    return s;
  }
  const glyphs = {
    accent: () => h('span', { class: 'dot' }), amber: () => h('span', { class: 'dot amber' }), red: () => h('span', { class: 'dot red' }),
    ring: () => h('span', { class: 'ring' }), hollow: () => h('span', { class: 'hollow' }), check,
  };
  const label = (strong, sub) => { const l = h('span', { class: 'lbl' }); if (strong) l.append(h('b', { text: strong })); if (sub) l.append(h('span', { class: 'sub', text: (strong ? ' ' : '') + sub })); return l; };
  const isText = el => el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' && /^(text|email|tel|url|number|search|)$/i.test(el.type || '')) && !el.closest?.('[role="combobox"]') && !el.getAttribute('role');

  function create(handlers = {}) {
    const host = document.createElement('aside');
    host.dataset.applykitUi = 'true';
    host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;margin:0;padding:0;border:0;background:transparent;overflow:visible;z-index:2147483646;inset:auto;';
    const root = host.attachShadow({ mode: 'closed' });
    try { const sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); root.adoptedStyleSheets = [sheet]; } catch { root.append(h('style', { text: CSS })); }
    const overlay = h('div', { class: 'overlay', 'aria-hidden': 'true' });
    const live = h('span', { class: 'sr', role: 'status', 'aria-live': 'polite' });
    const dock = h('div', { class: 'dock', hidden: true, 'data-detent': 'center' });
    const callout = h('div', { class: 'callout material', role: 'status', hidden: true });
    const menu = h('div', { class: 'menu material', role: 'menu', hidden: true });
    const sheet = h('section', { class: 'sheet material', role: 'dialog', 'aria-modal': 'false', hidden: true });
    const summary = h('div', { class: 'summary material', role: 'note', id: 'ak-summary', hidden: true });
    const capsule = h('div', { class: 'capsule material', role: 'group', 'aria-label': 'ApplyKit' });
    dock.append(callout, summary, menu, sheet, capsule);
    root.append(overlay, dock, live);
    let current = { kind: 'hidden' }, sheetOpen = false, fadeTimer, marks = [], markFrame = 0, lastLive = '', lift = 16;
    const doneIds = new Set(), doneItems = new Map(), drafts = new Map();

    function mount() {
      if (host.isConnected) return;
      document.documentElement.append(host);
      // Top layer: above the site's z-index stacks and its own popovers, without a z-index war.
      try { host.popover = 'manual'; host.showPopover(); } catch {}
    }
    function announce(text) { if (text && text !== lastLive) { lastLive = text; live.textContent = text; } }

    // ── ⋯ menu ──
    function moreButton() {
      const b = h('button', { type: 'button', class: 'more', 'aria-label': 'More', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, icon(['M5 12h.01', 'M12 12h.01', 'M19 12h.01']));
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
      if (e.key === 'Escape') { toggleMenu(capsule.querySelector('.more'), false); capsule.querySelector('.more')?.focus(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus(); }
    });
    document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.composedPath().includes(host)) toggleMenu(capsule.querySelector('.more'), false); }, true);

    // ── Hold to Submit ──
    const stepOf = st => st.step && st.step.total > 1 ? `Step ${st.step.index + 1} of ${st.step.total}` : '';
    let holdTimer = 0, confirmTimer = 0;
    function holdButton(p, st) {
      const b = h('button', { type: 'button', class: 'cbtn hold', 'aria-describedby': 'ak-summary', 'aria-label': `${p.verb} application to ${st.summary?.company || 'this employer'}. Hold for one second, or press twice.` },
        h('span', { class: 'fillbar', 'aria-hidden': 'true' }), h('span', { class: 'hl', text: 'Hold to ' + p.verb }), h('span', { class: 'kk', 'aria-hidden': 'true', text: '⌘↩' }));
      const fire = () => { clearTimeout(holdTimer); b.classList.remove('holding', 'confirm'); b.classList.add('sent'); b.querySelector('.hl').textContent = p.verb === 'Submit' ? 'Submitting…' : p.verb + 'ing…'; summary.hidden = true; handlers.press?.(); };
      const start = () => { if (b.classList.contains('sent')) return; b.classList.add('holding'); b.querySelector('.hl').textContent = 'Keep holding…'; showSummary(st); holdTimer = setTimeout(fire, 1000); };
      const stop = () => { if (!b.classList.contains('holding')) return; clearTimeout(holdTimer); b.classList.remove('holding'); b.querySelector('.hl').textContent = 'Hold to ' + p.verb; };
      b.addEventListener('pointerdown', e => { if (e.button === 0) { e.preventDefault(); b.focus({ preventScroll: true }); start(); } });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
      // Keyboard and VoiceOver: no hold gesture, so a second press within four seconds confirms.
      b.addEventListener('click', e => {
        e.stopPropagation(); if (e.detail !== 0) return;
        if (b.classList.contains('confirm')) { clearTimeout(confirmTimer); fire(); return; }
        b.classList.add('confirm'); b.querySelector('.hl').textContent = `Press again to ${p.verb}`; showSummary(st); announce(`Press again to ${p.verb.toLowerCase()} this application.`);
        confirmTimer = setTimeout(() => { b.classList.remove('confirm'); b.querySelector('.hl').textContent = 'Hold to ' + p.verb; }, 4000);
      });
      b.addEventListener('mouseenter', () => showSummary(st)); b.addEventListener('focus', () => showSummary(st));
      b.addEventListener('mouseleave', () => { if (!b.classList.contains('holding')) summary.hidden = true; });
      b.addEventListener('blur', () => { summary.hidden = true; });
      b._start = start; b._stop = stop;
      return b;
    }
    function showSummary(st) {
      const m = st.summary; if (!m) return;
      summary.replaceChildren(h('b', { text: `Send to ${m.company || 'this employer'}?` }),
        h('dl', {}, ...m.rows.flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: v, title: v })])),
        m.warn ? h('div', { class: 'warn', text: m.warn }) : null, h('div', { class: 'hint', text: 'Hold the button for one second. Letting go cancels.' }));
      summary.hidden = false;
    }
    // ⌘↩ (Ctrl+Enter elsewhere): hold to send on the last step, press to continue on the others.
    let keyHold = false;
    document.addEventListener('keydown', e => {
      if (!(e.key === 'Enter' && (e.metaKey || e.ctrlKey)) || current.kind !== 'ready' || !current.primary || dock.hidden) return;
      e.preventDefault(); e.stopPropagation(); if (e.repeat) return;
      if (!current.primary.final) { handlers.press?.(); return; }
      const b = capsule.querySelector('.cbtn.hold'); if (b) { keyHold = true; b._start(); }
    }, true);
    document.addEventListener('keyup', e => { if (keyHold && (e.key === 'Enter' || e.key === 'Meta' || e.key === 'Control')) { keyHold = false; capsule.querySelector('.cbtn.hold')?._stop(); } }, true);

    // ── capsule states ──
    function paint(state) {
      clearTimeout(fadeTimer);
      const kids = [], kind = state.kind;
      let solo = true, text = '';
      const btn = (text, run, cls = '') => { solo = false; return h('button', { type: 'button', class: 'cbtn ' + cls, text, onclick: e => { e.stopPropagation(); run(); } }); };
      if (kind === 'offer') {
        // Just the résumé and one button. The shortcut lives in the tooltip; other résumés live in ⋯.
        kids.push(h('span', { class: 'glyph' }, glyphs.accent()), label(state.version || state.who || 'Your résumé', state.best ? '' : '· ready to fill'));
        if (state.best) kids.push(h('span', { class: 'best', title: (state.why || 'This résumé matches the job title best.') + ' Pick another from ⋯.', text: state.badge || '✦ Best match' }));
        const fillBtn = btn('Fill', () => handlers.fill?.()); fillBtn.title = 'Fill this page (⌥⇧F)'; kids.push(fillBtn);
        text = `Fill with ${state.who || 'your profile'}${state.version ? ', ' + state.version : ''}${state.best ? ', ' + (state.why ? state.why.toLowerCase() : 'the best match for this job') : ''}. Press Option Shift F.`;
      } else if (kind === 'filling') {
        const p = state.total ? state.done / state.total : 0;
        kids.push(h('span', { class: 'glyph' }, progress(p, !state.total)), label(state.text || 'Filling…', state.total ? `${Math.min(state.done, state.total)} of ${state.total}` : ''));
        text = state.total && [.25, .5, .75].some(q => p >= q && (state.prev || 0) < q) ? `Filling, ${Math.round(p * 100)} percent` : state.text || 'Filling';
      } else if (kind === 'review') {
        const n = state.count;
        kids.push(h('span', { class: 'glyph' }, state.items?.some(i => i.level === 'needs' && !doneIds.has(i.id)) ? glyphs.amber() : glyphs.ring()),
          stepOf(state) ? label(stepOf(state), `· ${n} need${n === 1 ? 's' : ''} you`) : label(`${n} ${n === 1 ? 'thing needs' : 'things need'} you`));
        kids.push(btn('Review ›', () => openSheet(true), 'amber'));
        text = `${n} ${n === 1 ? 'thing needs' : 'things need'} you.`;
      } else if (kind === 'ready') {
        const p = state.primary, step = stepOf(state);
        if (p) {
          kids.push(h('span', { class: 'glyph' }, check()), label(step || 'Ready', step ? (state.step.name ? '· ' + state.step.name : '') : state.filled ? `· ${state.filled} filled` : ''));
          kids.push(p.final ? holdButton(p, state) : btn(p.label, () => handlers.press?.(), ''));
          if (!p.final) kids.push(h('span', { class: 'kbd', text: '⌘↩', title: 'Keyboard shortcut' }));
          text = p.final ? `Ready. Hold ${p.verb} for one second, or press Command Return, to send this application.` : `Step complete. ${p.label}.`;
        } else {
          kids.push(h('span', { class: 'glyph' }, check()), label('Looks complete.', 'Submit when ready'));
          if (state.canGo) kids.push(btn('Go to Submit ↓', () => handlers.goSubmit?.(), 'quiet'));
          text = 'Looks complete. Submit when ready.';
          fadeTimer = setTimeout(() => capsule.classList.add('faded'), 3000);
        }
      } else if (kind === 'trust') {
        kids.push(h('span', { class: 'glyph' }, glyphs.accent()), label(`Fill ${state.platform} forms automatically?`));
        kids.push(btn('Not now', () => handlers.trust?.(false), 'quiet'), btn('Turn on', () => handlers.trust?.(true)));
        text = `Fill ${state.platform} forms automatically from now on?`;
      } else if (kind === 'submitted') {
        kids.push(h('span', { class: 'glyph' }, check()), label('Applied to ' + (state.company || 'this job'), '· added to Applications'));
        text = `Applied to ${state.company || 'this job'}.`;
        fadeTimer = setTimeout(() => capsule.classList.add('faded'), 4000);
      } else if (kind === 'saved') {
        kids.push(h('span', { class: 'glyph' }, check()), label(state.text || 'Saved.', state.sub || "You'll see these next time."));
        text = state.text || 'Saved.';
        fadeTimer = setTimeout(() => capsule.classList.add('faded'), 3000);
      } else if (kind === 'best-effort') {
        kids.push(h('span', { class: 'glyph' }, glyphs.hollow()), label(`Filled ${state.filled} field${state.filled === 1 ? '' : 's'}`, '· best effort on this site'));
        text = `Filled ${state.filled} fields. Best effort on this site.`;
      } else if (kind === 'paused') {
        kids.push(h('span', { class: 'glyph' }, glyphs.hollow()), label('', 'Paused on this site'), btn('Resume', () => handlers.resume?.(), 'quiet'));
        text = 'ApplyKit is paused on this site.';
      } else if (kind === 'notice') {
        kids.push(h('span', { class: 'glyph' }, glyphs[state.tone || 'accent']()), label(state.text, state.sub));
        if (state.action) kids.push(btn(state.action.label, state.action.run, state.action.quiet ? 'quiet' : ''));
        text = [state.text, state.sub].filter(Boolean).join(' ');
      } else if (kind === 'error') {
        kids.push(h('span', { class: 'glyph' }, glyphs.red()), label('', state.text || 'Something went wrong.'));
        if (state.action) kids.push(btn(state.action.label, state.action.run, 'quiet'));
        text = state.text;
      }
      if (handlers.menu && kind !== 'trust') { kids.push(moreButton()); solo = false; }
      capsule.classList.remove('faded');
      capsule.classList.toggle('solo', solo);
      capsule.replaceChildren(...kids);
      capsule.title = '';
      const l = capsule.querySelector('.lbl'); if (l) capsule.title = l.textContent.trim();
      announce(text);
      miniCheck();
    }

    let paintedKey = '';
    function set(state) {
      mount();
      // Re-checks often report the same state: leave it alone so its fade and focus are not reset.
      const key = ['review', 'filling', 'learn'].includes(state.kind) ? '' : JSON.stringify(state, (k, v) => typeof v === 'function' || k === 'el' ? undefined : v);
      if (key && key === paintedKey && !dock.hidden) { current = state; return; }
      // Never redraw under a finger: a hold (or a keyboard confirm) in progress keeps its button until it ends.
      if (state.kind === 'ready' && current.kind === 'ready' && capsule.querySelector('.cbtn.hold.holding,.cbtn.hold.confirm,.cbtn.hold.sent')) { current = state; return; }
      paintedKey = key;
      const prevKind = current.kind;
      if (current.kind === 'filling' && state.kind === 'filling') state.prev = current.total ? current.done / current.total : 0;
      current = state;
      handlers.changed?.(state);
      if (state.kind !== 'ready') summary.hidden = true;
      if (state.kind === 'hidden') { dock.hidden = true; marksFor([]); return; }
      const wasHidden = dock.hidden;
      dock.hidden = false;
      if (wasHidden || prevKind === 'hidden') { capsule.classList.remove('enter'); void capsule.offsetWidth; capsule.classList.add('enter'); }
      if (state.kind !== 'review') { if (sheetOpen && state.kind !== 'learn') openSheet(false); doneIds.clear(); doneItems.clear(); drafts.clear(); }
      if (state.kind === 'learn') { renderLearn(state); capsule.hidden = true; marksFor([]); return; }
      if (state.kind === 'review') {
        state.count = state.items.filter(i => !doneIds.has(i.id)).length;
        if (!state.count) { sheetOpen = false; sheet.hidden = true; capsule.hidden = false; handlers.allResolved?.(); return; }
        marksFor(state.items.filter(i => !doneIds.has(i.id)));
        if (sheetOpen) {
          // Re-rendering while the user types in the sheet would lose their text: only redraw when the list changed.
          const sig = list => list.map(i => i.id + i.level).join('|');
          if (sig(state.items) !== sheet.dataset.listSig) renderReview();
          return;
        }
      } else marksFor([]);
      capsule.hidden = false; if (!sheet.hidden) sheet.hidden = true;
      paint(state);
    }

    // ── Review sheet ──
    function unresolved() { return (current.items || []).filter(i => !doneIds.has(i.id)); }
    function openSheet(open) {
      if (open && current.kind !== 'review') return;
      sheetOpen = open; toggleMenu(null, false);
      if (open) { renderReview(true); capsule.hidden = true; sheet.querySelector('input,.row')?.focus({ preventScroll: true }); }
      else { sheet.hidden = true; capsule.hidden = false; if (current.kind === 'review') paint(current); }
    }
    function resolve(item) {
      doneIds.add(item.id); doneItems.set(item.id, item); drafts.delete(item.id);
      handlers.resolved?.(item);
      if (!unresolved().length) {
        renderReview();
        setTimeout(() => { if (!unresolved().length) { sheetOpen = false; sheet.hidden = true; handlers.allResolved?.(); } }, 650);
      } else { renderReview(); marksFor(unresolved()); paint({ ...current, count: unresolved().length }); }
    }
    function renderReview(fresh) {
      // Resolved rows stay, dimmed, at the bottom, even after the page stops listing them.
      const items = [...(current.items || []), ...[...doneItems.values()].filter(d => !(current.items || []).some(i => i.id === d.id))], left = unresolved();
      const active = root.activeElement, activeId = active?.closest?.('.row')?.dataset.id, caret = active?.tagName === 'INPUT' ? active.selectionStart : null;
      const n = left.length;
      const head = h('div', { class: 'sh' }, h('span', { class: 'glyph' }, n ? (left.some(i => i.level === 'needs') ? glyphs.amber() : glyphs.ring()) : check()),
        h('h2', { text: n ? `${n} ${n === 1 ? 'thing needs' : 'things need'} you` : 'All set' }),
        h('button', { type: 'button', class: 'cbtn quiet', text: 'Done', onclick: () => openSheet(false) }));
      const ordered = [...items].sort((a, b) => Number(doneIds.has(a.id)) - Number(doneIds.has(b.id)));
      const rows = ordered.map(item => reviewRow(item));
      const foot = h('div', { class: 'sf' },
        h('span', {}, h('span', { class: 'kbd', text: '⌥↓' }), ' next'), h('span', {}, h('span', { class: 'kbd', text: '↩' }), ' confirm'), h('span', {}, h('span', { class: 'kbd', text: 'esc' }), ' close'),
        current.summary ? h('span', { class: 'end', text: current.summary }) : null);
      const body = h('div', { class: 'sb' }, ...rows);
      const keepScroll = sheet.querySelector('.sb')?.scrollTop || 0;
      sheet.setAttribute('aria-label', 'Review');
      sheet.dataset.listSig = (current.items || []).map(i => i.id + i.level).join('|');
      sheet.replaceChildren(head, body, foot);
      if (!fresh) body.scrollTop = keepScroll;
      if (activeId) { const again = sheet.querySelector(`.row[data-id="${CSS.escape(activeId)}"] ${caret !== null ? 'input[type=text]' : ''}`) || sheet.querySelector(`.row[data-id="${CSS.escape(activeId)}"]`); again?.focus({ preventScroll: true }); if (caret !== null && again?.setSelectionRange) again.setSelectionRange(caret, caret); }
      if (fresh) { sheet.hidden = false; sheet.style.animation = 'none'; void sheet.offsetWidth; sheet.style.animation = ''; }
      sheet.hidden = false;
    }
    function reviewRow(item) {
      const done = doneIds.has(item.id);
      const kindLine = h('div', { class: 'kind' }, done ? check() : item.level === 'needs' ? glyphs.amber() : glyphs.ring(),
        done ? 'Done' : item.level === 'needs' ? 'Needs you' : 'Check · we guessed');
      const row = h('div', { class: 'row' + (done ? ' done' : ''), tabindex: '-1', 'data-id': item.id }, kindLine, h('div', { class: 'q', text: item.question, title: item.question }));
      if (done) return row;
      if (item.level === 'check') {
        if (item.provenance) row.append(h('div', { class: 'src', text: item.provenance }));
        const confirm = h('button', { type: 'button', class: 'cbtn', text: '✓ Correct', onclick: () => resolve(item) });
        row.append(h('div', { class: 'act' }, h('span', { class: 'val' + (String(item.value || '').length > 8 ? ' small' : ''), text: item.value || '', title: item.value || '' }), confirm,
          h('button', { type: 'button', class: 'cbtn quiet', text: 'Edit', onclick: () => jump(item) })));
        row.tabIndex = 0;
        row.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === row) { e.preventDefault(); resolve(item); } });
      } else if (item.inline && isText(item.el)) {
        if (item.provenance) row.append(h('div', { class: 'src', text: item.provenance }));
        const input = h('input', { type: 'text', 'aria-label': item.question, placeholder: item.placeholder || 'Your answer', value: drafts.get(item.id) ?? item.value ?? '' });
        input.addEventListener('input', () => drafts.set(item.id, input.value));
        const use = () => {
          const value = input.value.trim(); if (!value) { input.focus(); return; }
          handlers.answer?.(item, value, Boolean(remember?.checked)); resolve(item);
        };
        input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); use(); } });
        row.append(h('div', { class: 'act' }, input, h('button', { type: 'button', class: 'cbtn', text: 'Use', onclick: use })));
        let remember = null;
        if (item.remember) {
          remember = h('input', { type: 'checkbox' }); remember.checked = drafts.has(item.id + ':remember') ? drafts.get(item.id + ':remember') : item.remember.on !== false;
          remember.addEventListener('change', () => drafts.set(item.id + ':remember', remember.checked));
          row.append(h('label', { class: 'toggle' }, remember, h('span', { class: 'sw' }), item.remember.label));
        }
      } else if (item.essay && item.suggestions?.length) {
        row.append(h('div', { class: 'sugg' }, h('span', { class: 'cap', text: 'From your past answers' }),
          ...item.suggestions.map(sg => h('button', { type: 'button', class: 'cbtn quiet', title: sg.answer, text: sg.answer.length > 110 ? sg.answer.slice(0, 108) + '…' : sg.answer, onclick: () => { handlers.answer?.(item, sg.answer, false); resolve(item); } }))));
        row.append(h('div', { class: 'act' }, h('button', { type: 'button', class: 'cbtn quiet', text: 'Write my own ↓', onclick: () => jump(item) })));
      } else {
        row.append(h('div', { class: 'src', text: item.provenance || (item.essay ? 'Essays are always yours to write.' : 'Answer it on the page.') }));
        row.append(h('div', { class: 'act' }, h('button', { type: 'button', class: 'cbtn quiet', text: 'Jump to field ↓', onclick: () => jump(item) })));
      }
      return row;
    }
    function jump(item) { openSheet(false); handlers.jump?.(item); }
    sheet.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); if (current.kind === 'learn') handlers.learnSkip?.(); else openSheet(false); capsule.querySelector('button')?.focus({ preventScroll: true }); }
    });

    // ── Learning card ──
    function renderLearn(state) {
      const toggles = [];
      const list = h('div', { class: 'sb' }, h('p', { class: 'lead', text: `Save ${state.items.length} new answer${state.items.length === 1 ? '' : 's'} for next time?` }),
        ...state.items.map(item => {
          const box = h('input', { type: 'checkbox', 'aria-label': 'Save ' + item.question }); box.checked = Boolean(item.on); toggles.push([item, box]);
          box.addEventListener('change', relabel);
          return h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: `${item.question} · ${item.answer}`, title: `${item.question}: ${item.answer}` }), h('span', { text: item.scope })),
            h('label', { class: 'toggle' }, box, h('span', { class: 'sw' })));
        }),
        h('div', { class: 'foot' }, h('button', { type: 'button', class: 'cbtn quiet', text: 'Not now', onclick: () => handlers.learnSkip?.() }),
          h('button', { type: 'button', class: 'cbtn', text: 'Save', onclick: () => handlers.learnSave?.(toggles.filter(([, b]) => b.checked).map(([i]) => i), toggles.filter(([, b]) => !b.checked).map(([i]) => i)) })));
      const save = list.querySelector('.foot .cbtn:last-child');
      function relabel() { const n = toggles.filter(([, b]) => b.checked).length; save.textContent = n ? (n === toggles.length ? 'Save' : `Save ${n}`) : 'Done'; }
      relabel();
      sheet.setAttribute('aria-label', 'Save answers');
      sheet.replaceChildren(h('div', { class: 'sh' }, h('span', { class: 'glyph' }, check()), h('h2', { text: 'Applied to ' + (state.company || 'this job') })), list);
      sheet.hidden = false; sheet.style.animation = 'none'; void sheet.offsetWidth; sheet.style.animation = '';
      announce(`Applied to ${state.company || 'this job'}. Save ${state.items.length} new answer${state.items.length === 1 ? '' : 's'} for next time?`);
    }

    // ── suggestion callout ──
    function suggest(s) {
      if (!s) { callout.hidden = true; return; }
      callout.replaceChildren(h('span', {}, h('b', { text: s.title }), s.sub ? ' · ' + s.sub : ''),
        h('button', { type: 'button', class: 'cbtn', text: s.action || 'Switch', onclick: () => { callout.hidden = true; s.run(); } }),
        h('button', { type: 'button', class: 'x', 'aria-label': 'Dismiss', onclick: () => { callout.hidden = true; } }, icon('M6 6l12 12M18 6 6 18')));
      callout.hidden = false;
    }

    // ── overlay rings ──
    function marksFor(items) { marks = items.filter(i => i.el?.isConnected).map(i => ({ el: i.el, level: i.level, id: i.id })); drawMarks(); }
    function drawMarks() {
      cancelAnimationFrame(markFrame);
      markFrame = requestAnimationFrame(() => {
        const nodes = [], bars = siteBars();
        for (const m of marks) {
          const target = ringTarget(m.el); if (!target) continue;
          const r = target.getBoundingClientRect(); if (!r.width && !r.height) continue;
          if (r.bottom < 0 || r.top > innerHeight) continue;
          const clip = clipRect(target);
          const top = Math.max(r.top - 3, clip.top, bars.top), bottom = Math.min(r.bottom + 3, clip.bottom, bars.bottom);
          if (bottom - top < 4) continue;
          const focused = m.el === document.activeElement || m.el.contains?.(document.activeElement);
          nodes.push(h('div', { class: 'mark' + (m.level === 'check' ? ' guess' : '') + (focused ? ' focus' : ''), style: `left:${r.left - 3}px;top:${top}px;width:${r.width + 6}px;height:${bottom - top}px` }));
        }
        for (const old of overlay.querySelectorAll('.mark')) old.remove();
        overlay.append(...nodes);
      });
    }
    // The site's own fixed header and footer bars: rings stop at their edges instead of drawing over them.
    function siteBars() {
      const bar = y => { for (const x of [innerWidth / 2, 40, innerWidth - 40]) for (const node of document.elementsFromPoint(x, y)) {
        if (node === host || host.contains(node)) continue;
        for (let n = node; n && n !== document.body && n !== document.documentElement; n = n.parentElement) { const pos = getComputedStyle(n).position; if (pos === 'fixed' || pos === 'sticky') { const r = n.getBoundingClientRect(); if (r.height < innerHeight * .4) return r; } }
      } return null; };
      const top = bar(2), bottom = bar(innerHeight - 2);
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

    // ── placement: lift above fixed footers; shrink to a glyph when the focused field sits under it ──
    function place() {
      if (dock.hidden) return;
      let next = 16;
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
      const under = el && el !== document.body && !host.contains(el) && el.getBoundingClientRect?.().bottom > innerHeight - 120 - lift + 16;
      capsule.classList.toggle('mini', Boolean(under) && !capsule.hidden && current.kind !== 'trust' && current.kind !== 'learn');
    }
    const placeTimer = setInterval(() => { place(); miniCheck(); }, 1500);
    addEventListener('scroll', () => { clearTimeout(place.t); place.t = setTimeout(() => { place(); miniCheck(); }, 120); }, { passive: true });

    // ── drag along the bottom edge: left, centre or right, remembered per site ──
    let drag = null;
    capsule.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      drag = { x: e.clientX, moved: false, left: dock.getBoundingClientRect().left }; capsule.setPointerCapture?.(e.pointerId);
    });
    capsule.addEventListener('pointermove', e => {
      if (!drag) return; const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 6) return;
      drag.moved = true; dock.classList.add('dragging');
      dock.dataset.detent = 'free'; dock.style.left = Math.max(8, Math.min(innerWidth - 60, drag.left + dx)) + 'px'; dock.style.translate = '0 0';
    });
    const endDrag = e => {
      if (!drag) return; const moved = drag.moved; drag = null; dock.classList.remove('dragging');
      if (!moved) { if (capsule.classList.contains('mini')) capsule.classList.remove('mini'); return; }
      const x = e.clientX, detent = x < innerWidth / 3 ? 'left' : x > innerWidth * 2 / 3 ? 'right' : 'center';
      dock.style.left = ''; dock.style.translate = ''; setDetent(detent); handlers.detent?.(detent);
    };
    capsule.addEventListener('pointerup', endDrag); capsule.addEventListener('pointercancel', endDrag);
    function setDetent(d) { dock.dataset.detent = ['left', 'right'].includes(d) ? d : 'center'; }

    return {
      host, set, suggest, flash, setDetent, place,
      get state() { return current; },
      get reviewOpen() { return sheetOpen; },
      openReview: () => openSheet(true), closeReview: () => openSheet(false),
      pulse() { capsule.classList.remove('pulse'); void capsule.offsetWidth; capsule.classList.add('pulse'); },
      resolve(id) { const item = (current.items || []).find(i => i.id === id); if (item && !doneIds.has(id)) resolve(item); },
      isResolved: id => doneIds.has(id),
      unresolved,
      destroy() { clearInterval(markTimer); clearInterval(placeTimer); host.remove(); },
    };
  }
  globalThis.ApplyKitCapsule = { create };
})();
