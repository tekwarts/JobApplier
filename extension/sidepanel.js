// ApplyKit side panel: filling progress only. Everything you do on an application (profile, Fill, questions, Submit)
// happens in the dock on the page; this panel shows the progress and every field with where its value came from.
// (Earlier design notes below describe the previous panel and are kept for history.)
// ApplyKit Fill panel (side panel). Calm, exact, dense enough to be useful.
//   Bar        — the site's favicon, company, role · platform; search and ⋯ as icons. Steps as a real progress bar.
//   Résumé     — the real first page of the PDF you're sending, its name (the one you chose), its file, and one factual line on fit.
//                "Change…" lists your résumés in your own order (✦ marks the recommended one). On a filled page, switching first
//                shows a before → after table of what changes.
//   Summary    — "18 filled · 2 need you · 1 to check" and the same numbers on the button. Then only what needs you;
//                "All 18 fields" opens a two-column table with the source of each value.
//   Footer     — one 44px button that is always the next step, and "Fill again · keeps your edits".
// The page script tells the panel the moment something changes (applykit:changed); a slow poll is only a fallback.
// Rules live in fill-model.js and profile-match.js; this file draws and dispatches.
const $ = id => document.getElementById(id);
const P = globalThis.ApplyKitPipeline, F = globalThis.ApplyKitFillModel, Match = globalThis.ApplyKitProfileMatch, T = globalThis.ApplyKitThumbs;
const NS = 'http://www.w3.org/2000/svg';
let tab = null, status = null, otherTabs = [], files = [], timer = 0, loaded = false;
let data = { profiles: [], selectedProfile: '', applications: [], applicationPreferences: {}, resumeSelections: {} };
const ui = { change: false, preview: '', pick: '', all: false, why: false, confirm: false, search: false, menu: false };

// ── helpers ──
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
function svg(viewBox, paths, cls) {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', viewBox); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
  for (const d of paths) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); }
  return s;
}
const name = p => Match.label(p);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const defaultProfile = () => data.profiles.find(p => p.id === data.selectedProfile) || data.profiles[0] || null;
const send = (tabId, message) => chrome.tabs.sendMessage(tabId, message).catch(() => null);
const say = text => { $('live').textContent = ''; setTimeout(() => { $('live').textContent = text; }, 30); };
const fileIdOf = p => data.resumeSelections?.[p?.id] ?? p?.resumeId ?? '';
const fileOf = p => files.find(f => f.id === fileIdOf(p)) || null;
// Middle truncation keeps the end of a file name visible: "Backend Engineer-Ed…Canada PR.pdf".
const middle = (s, n = 34) => { s = String(s || ''); return s.length <= n ? s : s.slice(0, Math.ceil(n * .55)) + '…' + s.slice(-Math.floor(n * .45 - 1)); };
const history = () => data.applications.filter(a => a.profileId && a.jobTitle && a.status && !['In progress', 'Withdrawn'].includes(a.status)).map(a => ({ title: a.jobTitle, profileId: a.profileId, kind: 'sent', at: a.appliedAt || a.updatedAt }));
// The site's own icon, or a grey monogram. Never a coloured tile.
function favicon(url, company, cls = '') {
  const box = h('span', { class: 'fav ' + cls, 'aria-hidden': 'true', text: (String(company || '?').trim()[0] || '?').toUpperCase() });
  if (url && /^(https?:|data:image)/.test(url)) { const im = h('img', { src: url, alt: '' }); im.onload = () => { box.textContent = ''; box.append(im); }; }
  return box;
}

// Toast: top of the panel, never over the button. 10 s with Undo, and it waits while you hover it.
let toastTimer;
function toast(text, undo) {
  const t = $('toast');
  t.replaceChildren(h('span', { text }), undo ? h('button', { type: 'button', text: 'Undo', onclick: async () => { t.classList.remove('show'); await undo(); toast('Undone'); } }) : null);
  t.classList.add('show'); say(text);
  const arm = () => { clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), undo ? 10000 : 2500); };
  t.onmouseenter = () => clearTimeout(toastTimer); t.onmouseleave = arm; arm();
}
async function copy(value, label, row) {
  try { await navigator.clipboard.writeText(String(value)); } catch { toast(`Couldn't copy ${label || 'that'}`); return; }
  toast(`Copied ${label || ''}`.trim());
  if (row) { row.classList.add('copied'); const a = row.querySelector('.act'); const before = a?.textContent; if (a) a.textContent = 'Copied'; setTimeout(() => { row.classList.remove('copied'); if (a) a.textContent = before; }, 1400); }
}
async function openLibrary(hash) {
  const base = chrome.runtime.getURL('you.html'), url = base + (hash ? '#' + hash : '');
  const [existing] = await chrome.tabs.query({ url: base + '*' }).catch(() => []);
  if (existing) { await chrome.tabs.update(existing.id, { url, active: true }); await chrome.windows.update(existing.windowId, { focused: true }).catch(() => {}); }
  else await chrome.tabs.create({ url });
}
async function focusTab(tabId, windowId) { await chrome.tabs.update(tabId, { active: true }).catch(() => {}); if (windowId) await chrome.windows.update(windowId, { focused: true }).catch(() => {}); }

// ── render ──
function render() {
  const web = /^https?:/.test(tab?.url || '');
  renderBar(web);
  if (ui.search) { $('home').hidden = true; $('find').hidden = false; $('foot').hidden = true; renderFind(); return; }
  $('home').hidden = false; $('find').hidden = true;
  if (!loaded) { renderSkeleton(); return; }
  if (!web || !status) renderIdle(web); else renderFill();
  renderOthers(); renderFollowUps();
}

// The bar: where you are, in one line, and two icons.
function renderBar(web) {
  const s = status, company = s?.company || (web ? P.host(tab.url) : '');
  const icon = (label, paths, onclick, pressed) => h('button', { type: 'button', class: 'icon', 'aria-label': label, title: label, 'aria-expanded': pressed === undefined ? null : String(pressed), onclick }, svg('0 0 16 16', paths));
  const searchBtn = icon('Search details and answers', ['M7 11.5a4.5 4.5 0 100-9 4.5 4.5 0 000 9z', 'M10.4 10.4l3.2 3.2'], () => { ui.search = true; ui.menu = false; render(); setTimeout(() => $('q').focus(), 0); });
  const moreBtn = icon('More', ['M3.5 8h.01M8 8h.01M12.5 8h.01'], e => { e.stopPropagation(); ui.menu = !ui.menu; render(); }, ui.menu);
  let bar;
  if (ui.search) bar = h('div', { class: 'bar searching' }, $('q-wrap'), h('button', { type: 'button', class: 'link', text: 'Cancel', onclick: closeSearch }));
  else if (s && web) bar = h('div', { class: 'bar' }, favicon(tab.favIconUrl, company), h('div', { class: 'where' }, h('b', { text: company, title: company }),
    h('span', { text: [s.jobTitle, s.platform && s.platform !== 'Standard form' ? s.platform : ''].filter(Boolean).join(' · ') || P.host(tab.url), title: s.jobTitle || '' })), searchBtn, moreBtn);
  else bar = h('div', { class: 'bar' }, h('div', { class: 'where' }, h('b', { text: 'ApplyKit' })), searchBtn, moreBtn);
  const parts = [bar];
  if (!ui.search && s?.step && s.step.total > 1) parts.push(h('div', { class: 'steps' }, h('div', { class: 'track', role: 'progressbar', 'aria-label': 'Application steps', 'aria-valuemin': '1', 'aria-valuemax': String(s.step.total), 'aria-valuenow': String(s.step.index + 1) },
    h('i', { style: `width:${Math.round(100 * (s.step.index + 1) / s.step.total)}%` })), h('span', { text: `Step ${s.step.index + 1} of ${s.step.total}${s.step.name ? ' · ' + s.step.name : ''}` })));
  if (ui.menu && !ui.search) parts.push(menu(s));
  $('top').replaceChildren(...parts);
}
function menu(s) {
  const item = (text, run) => h('button', { type: 'button', role: 'menuitem', text, onclick: () => { ui.menu = false; render(); run(); } });
  const m = h('div', { class: 'menu', role: 'menu' },
    s && s.kind !== 'offer' ? item('Fill again', fillPage) : null,
    s?.resume ? item('Attach résumé again', async () => { const r = await send(tab.id, { type: 'applykit:reattach' }); toast(r?.ok ? 'Attaching the résumé again' : 'No résumé file is selected'); }) : null,
    item('Résumés', () => openLibrary('resumes')), item('History', () => openLibrary('history')), item('Settings', () => openLibrary('settings')));
  setTimeout(() => m.querySelector('button')?.focus(), 0);
  m.addEventListener('keydown', e => {
    const list = [...m.querySelectorAll('button')], i = list.indexOf(document.activeElement);
    if (e.key === 'Escape') { ui.menu = false; render(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus(); }
  });
  return m;
}
document.addEventListener('click', e => { if (ui.menu && !e.target.closest?.('.menu')) { ui.menu = false; render(); } });

function renderSkeleton() {
  $('page').replaceChildren(h('div', { class: 'skeleton', 'aria-hidden': 'true' }, h('i', { class: 'sk-thumb' }), h('i', { class: 'sk-line w60' }), h('i', { class: 'sk-line w40' }), h('i', { class: 'sk-block' })));
  $('foot').hidden = true;
}

// No application here: one sentence, your résumés, and Copy.
function renderIdle(web) {
  const rows = [].map(p => {
    const r = F.readiness(p, Boolean(fileOf(p)));
    return h('button', { type: 'button', class: 'row', onclick: () => openLibrary('resume/' + encodeURIComponent(p.id)) }, T.img(fileOf(p) ? fileIdOf(p) : '', 'xs'),
      h('span', { class: 't' }, h('b', { text: name(p) }), h('span', { text: [p.id === data.selectedProfile ? 'Default' : '', r.missing.length ? 'Missing ' + r.missing.slice(0, 2).join(', ').toLowerCase() + (r.missing.length > 2 ? '…' : '') : 'Complete'].filter(Boolean).join(' · ') })),
      h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }));
  });
  $('page').replaceChildren(
    h('p', { class: 'lead' }, web ? 'This page isn\'t an application form.' : 'No web page is open.', ' ', web && data.profiles.length ? h('button', { type: 'button', class: 'link inline', text: 'Fill it anyway', onclick: fillPage }) : null),
    data.profiles.length ? null
      : h('section', {}, h('p', { class: 'lead', text: 'Add a résumé and ApplyKit fills application forms for you.' }), h('button', { type: 'button', class: 'btn', text: 'Add a résumé', onclick: () => openLibrary('resumes/add') })),
    quickCopy());
  $('foot').hidden = true;
}
function quickCopy() {
  const p = defaultProfile(); if (!p) return null;
  const strip = u => String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const list = [[p.email, 'Email'], [p.phone, 'Phone'], [p.linkedin && strip(p.linkedin), 'LinkedIn', p.linkedin], [p.github && strip(p.github), 'GitHub', p.github], [p.portfolio && strip(p.portfolio), 'Website', p.portfolio]].filter(([v]) => v);
  if (!list.length) return null;
  return h('section', {}, h('h2', { class: 'sh', text: 'Copy' }), h('div', { class: 'group' }, ...list.map(([shown, label, full]) => {
    const row = h('button', { type: 'button', class: 'row kv', 'aria-label': 'Copy ' + label }, h('span', { class: 'k', text: label }), h('span', { class: 'v', text: shown, title: full || shown }), h('span', { class: 'act', text: 'Copy' }));
    row.onclick = () => copy(full || shown, label, row); return row;
  })));
}

// This tab is an application.
function renderFill() {
  const s = status, current = data.profiles.find(p => p.id === s.profile?.id) || defaultProfile();
  const L = F.ledger(s), parts = [];
  if (s.kind === 'offer') parts.push(h('p', { class: 'lead', text: 'Not filled yet. Press Fill in the dock at the bottom of the page and watch each field fill here.' }));
  else if (s.kind === 'paused') parts.push(h('p', { class: 'lead', text: 'Paused on this site. Resume from the dock on the page.' }));
  else parts.push(summary(s, L), progressList(L));
  if (s.kind === 'best-effort') parts.push(h('p', { class: 'note warn', text: 'This page isn\'t a known application form. Check every field before you submit.' }));
  $('page').replaceChildren(...parts.filter(Boolean));
  $('foot').hidden = true;
}

// The résumé you're sending: real page, chosen name, file, one factual line.
function resumeBlock(s, current) {
  const showing = s.kind === 'offer' ? data.profiles.find(p => p.id === ui.pick) || current : current;
  const fit = F.fit(showing, data.profiles, s.jobTitle, history()), file = fileOf(showing);
  const fileName = file?.name || (showing.id === current.id ? s.resume : '') || '';
  return h('section', { 'aria-label': 'Résumé' }, h('h2', { class: 'sh', text: s.kind === 'offer' ? 'Résumé to fill with' : 'Résumé' }),
    h('div', { class: 'group resume' }, h('div', { class: 'rrow' }, T.img(file ? fileIdOf(showing) : '', 'md', `First page of ${fileName}`),
      h('div', { class: 'rt' }, h('b', { class: 'rname', text: name(showing) }), h('span', { class: 'rfile', text: fileName ? middle(fileName) : 'No file attached', title: fileName }),
        fit.summary ? h('span', { class: 'rfit' + (fit.level === 'best' ? ' best' : '') }, fit.level === 'best' ? '✦ ' : '', fit.summary) : null,
        h('span', { class: 'ractions' },
          data.profiles.length > 1 ? h('button', { type: 'button', class: 'link', 'aria-expanded': String(ui.change), text: ui.change ? 'Done' : 'Change…', onclick: () => { ui.change = !ui.change; ui.preview = ''; render(); } }) : null,
          fit.reasons.length ? h('button', { type: 'button', class: 'link', 'aria-expanded': String(ui.why), text: ui.why ? 'Hide reasons' : 'Why', onclick: () => { ui.why = !ui.why; render(); } }) : null))),
      ui.why ? h('ul', { class: 'reasons' }, ...fit.reasons.map(r => h('li', { class: r.ok === true ? 'ok' : r.ok === false ? 'no' : 'meh', text: r.text }))) : null,
      ui.change ? changeList(s, current, showing) : null,
      ui.preview && s.kind !== 'offer' ? switchTable(s, current, data.profiles.find(p => p.id === ui.preview)) : null));
}
// Your résumés in your own order. ✦ marks the recommended one; nothing moves.
function changeList(s, current, showing) {
  const ranked = Match.rank(data.profiles, s.jobTitle || '', history()), top = ranked[0] && (!ranked[1] || ranked[0].score - ranked[1].score >= 1) && ranked[0].score >= 2 ? ranked[0].profile.id : '';
  return h('div', { class: 'choices', role: 'radiogroup', 'aria-label': 'Résumé for this job' }, ...data.profiles.map(p => {
    const on = p.id === showing.id, notes = [p.id === top ? '✦ Recommended' : '', p.id === current.id && s.kind !== 'offer' ? 'Filling now' : '', s.choice?.reason === 'same-job' && p.id === current.id ? 'Used for this job before' : ''].filter(Boolean);
    return h('button', { type: 'button', class: 'row choice' + (on ? ' on' : '') + (ui.preview === p.id ? ' previewing' : ''), role: 'radio', 'aria-checked': String(on), onclick: () => choose(p, current) },
      h('span', { class: 'radio', 'aria-hidden': 'true' }), T.img(fileOf(p) ? fileIdOf(p) : '', 'xs'),
      h('span', { class: 't' }, h('b', { text: name(p) }), h('span', { text: notes.join(' · ') || middle(fileOf(p)?.name || 'No file attached', 30) })));
  }));
}
function choose(p, current) {
  if (status?.kind === 'offer') { ui.pick = p.id === current.id ? '' : p.id; ui.change = false; render(); return; }
  if (p.id === current.id) { ui.preview = ''; ui.change = false; render(); return; }
  ui.preview = p.id; render();
}
// Before anything on the page changes: exactly what changes, before → after.
function switchTable(s, a, b) {
  if (!b) return null;
  const changes = F.impact(s.answers, a, b), typed = (s.answers || []).filter(x => /typed by you/i.test(x.source || '')).length;
  const fa = fileOf(a)?.name || s.resume || 'No file', fb = fileOf(b)?.name || 'No file';
  const rows = [...changes.map(c => [c.label, c.from, c.to]), ...(fa !== fb ? [['Résumé file', fa, fb]] : [])];
  return h('div', { class: 'switch', role: 'group', 'aria-label': `Switch to ${name(b)}?` }, h('b', { text: `Switch to ${name(b)}?` }),
    rows.length ? h('div', { class: 'table' }, ...rows.map(([k, from, to]) => h('div', { class: 'tr' }, h('span', { class: 'k', text: k }), h('span', { class: 'from', text: middle(from, 40), title: from }), h('span', { class: 'arrow', 'aria-label': 'becomes', text: '→' }), h('span', { class: 'to', text: middle(to, 40), title: to }))))
      : h('p', { class: 'note', text: 'Nothing on this page changes.' }),
    typed ? h('p', { class: 'note', text: `Your ${plural(typed, 'typed answer')} ${typed === 1 ? 'stays' : 'stay'}.` }) : null,
    h('div', { class: 'two' }, h('button', { type: 'button', class: 'btn secondary', text: 'Cancel', onclick: () => { ui.preview = ''; render(); } }), h('button', { type: 'button', class: 'btn', text: 'Switch', onclick: () => applySwitch(b) })));
}
async function applySwitch(q, quiet) {
  if (!tab?.id) return false;
  const before = status?.profile?.id;
  const r = await send(tab.id, { type: 'applykit:use-profile', profileId: q.id });
  ui.preview = ''; ui.change = false; ui.pick = '';
  if (!r?.ok) { toast('Reload the page once, then try again'); return false; }
  const prev = data.profiles.find(p => p.id === before);
  if (!quiet) toast(`Switched to ${name(q)}`, prev ? () => send(tab.id, { type: 'applykit:use-profile', profileId: prev.id }) : null);
  setTimeout(refresh, 400); return true;
}

// One line, the same numbers as the button.
function summary(s, L) {
  if (s.kind === 'filling') {
    const t = s.total || 0, d = s.done || 0;
    return h('div', { class: 'sum', role: 'status' }, h('p', {}, h('b', { text: s.phase || 'Filling' }), t ? ` · ${d} of ${t}` : ''), h('div', { class: 'meter' }, h('i', { class: 'f' + (t ? '' : ' indet'), style: `width:${t ? Math.round(100 * d / t) : 30}%` })));
  }
  if (['submitted', 'saved', 'learn'].includes(s.kind)) return h('div', { class: 'sum', role: 'status' }, h('p', {}, h('span', { class: 'sent', 'aria-hidden': 'true', text: '✓' }), h('b', { text: `Submitted to ${s.company || 'the employer'}` }), ' · saved to History'));
  const { filled, needs, check } = L.counts, total = Math.max(1, filled + needs + check);
  return h('div', { class: 'sum', role: 'status' },
    h('p', {}, h('b', { text: `${filled} filled` }), needs ? h('span', { class: 'needs', text: ` · ${needs} need${needs === 1 ? 's' : ''} you` }) : null, check ? ` · ${check} to check` : ''),
    h('div', { class: 'meter', 'aria-hidden': 'true' }, h('i', { class: 'f', style: `width:${100 * filled / total}%` }), h('i', { class: 'c', style: `width:${100 * check / total}%` }), h('i', { class: 'n', style: `width:${100 * needs / total}%` })));
}
// Every field on this step: what's left for you first, then each filled value and where it came from. A row shows the field on the page.
function progressList(L) {
  const icon = kind => h('span', { class: 'pi ' + kind, 'aria-hidden': 'true' }, kind === 'ok' || kind === 'you' ? svg('0 0 16 16', ['M3.5 8.5l3 3L12.5 5']) : null);
  const rows = [
    ...L.needs.map(r => h('button', { type: 'button', class: 'row prow', title: 'Show on the page', onclick: () => r.review ? send(tab.id, { type: 'applykit:focus-review', index: r.index }) : focusItem(r.id) },
      icon('needs'), h('span', { class: 'k', text: r.label }), h('span', { class: 'v needs', text: 'Left for you' }))),
    ...L.check.map(r => h('button', { type: 'button', class: 'row prow', title: r.why || 'Show on the page', onclick: () => focusItem(r.id) },
      icon('check'), h('span', { class: 'k', text: r.label }), h('span', { class: 'v check', text: r.value }))),
    ...L.groups.flatMap(g => g.rows.map(r => h('button', { type: 'button', class: 'row prow', title: r.source, onclick: () => send(tab.id, { type: 'applykit:focus-answer', index: r.index }) },
      icon(r.chip?.kind === 'you' ? 'you' : 'ok'), h('span', { class: 'k', text: r.label }), h('span', { class: 'v2' }, h('span', { class: 'val', text: r.value, title: r.value }), h('small', { text: r.source.replace(/^From /, 'from ') })))))];
  if (!rows.length) return null;
  return h('section', { 'aria-label': 'Every field on this step' }, h('h2', { class: 'sh', text: 'Every field' }), h('div', { class: 'group' }, ...rows));
}
function attention(L) {
  const out = [];
  if (L.needs.length) out.push(h('section', {}, h('h2', { class: 'sh', text: 'Needs you' }), h('div', { class: 'group' },
    ...L.needs.map(r => h('button', { type: 'button', class: 'row', title: 'Show on the page', onclick: () => r.review ? send(tab.id, { type: 'applykit:focus-review', index: r.index }) : focusItem(r.id) },
      h('span', { class: 'dot needs', 'aria-hidden': 'true' }), h('span', { class: 'k', text: r.label }), h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }))))));
  if (L.check.length) out.push(h('section', {}, h('h2', { class: 'sh', text: 'Check' }), h('div', { class: 'group' },
    ...L.check.map(r => h('button', { type: 'button', class: 'row', title: r.why || 'Show on the page', onclick: () => focusItem(r.id) },
      h('span', { class: 'dot', 'aria-hidden': 'true' }), h('span', { class: 'k', text: r.label }), h('span', { class: 'v', text: r.value }), h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }))))));
  return out.length ? h('div', { class: 'stackv' }, ...out) : null;
}
function allFields(s, L) {
  const n = L.groups.reduce((a, g) => a + g.rows.length, 0); if (!n) return null;
  const head = h('button', { type: 'button', class: 'row disclose', 'aria-expanded': String(ui.all), onclick: () => { ui.all = !ui.all; render(); } }, h('span', { class: 'k', text: `All ${plural(n, 'filled field')}` }), h('span', { class: 'chev', 'aria-hidden': 'true', text: ui.all ? '⌄' : '›' }));
  if (!ui.all) return h('div', { class: 'group' }, head);
  const rows = L.groups.flatMap(g => g.rows.map(r => h('div', { class: 'row field' },
    h('button', { type: 'button', class: 'k as-link', text: r.label, title: 'Show on the page', onclick: () => send(tab.id, { type: 'applykit:focus-answer', index: r.index }) }),
    h('span', { class: 'v2' }, h('span', { class: 'val', text: r.value, title: r.value }), h('small', { text: r.source.replace(/^From /, 'from ') })),
    r.chip.kind === 'you' && r.rememberable ? h('button', { type: 'button', class: 'link', text: 'Remember', onclick: () => remember(r) }) : null)));
  return h('div', { class: 'group' }, head, ...rows);
}
async function remember(r) { const res = await send(tab.id, { type: 'applykit:remember-answer', index: r.index }); toast(res?.ok ? `Saved “${r.label}” for next time` : 'Couldn\'t save that answer'); }
function trustRow(s) {
  const trust = s.trust; if (!trust?.key) return null;
  const sw = h('input', { type: 'checkbox', class: 'sw', id: 'sp-auto', role: 'switch' }); sw.checked = Boolean(trust.auto);
  sw.onchange = async () => { try { await ApplyKitClient.request({ type: 'application:fill-trust', key: trust.key, auto: sw.checked }); toast(sw.checked ? 'Fills automatically here' : 'Asks before filling here'); } catch (e) { toast(e.message); sw.checked = !sw.checked; } };
  return h('label', { class: 'group row', for: 'sp-auto' }, h('span', { class: 'k' }, `Fill ${trust.platform && trust.platform !== 'Standard form' ? trust.platform + ' forms' : trust.key} automatically`), sw);
}

// ── footer: one button, always the next step ──
function renderFoot(s, current, L) {
  const foot = $('foot'); foot.hidden = false;
  if (ui.confirm && s.primary?.final) { foot.replaceChildren(confirmSheet(s)); return; }
  const btn = (text, onclick, cls = '') => h('button', { type: 'button', class: 'btn big ' + cls, text, onclick });
  const pick = data.profiles.find(p => p.id === ui.pick);
  const items = L.needs.length + L.check.length;
  let main;
  if (s.kind === 'offer') main = btn(`Fill with ${name(pick || current)}`, async () => { if (pick && !(await applySwitch(pick, true))) return; fillPage(); });
  else if (s.kind === 'paused') main = btn('Resume on this site', resumeSite);
  else if (s.kind === 'filling') main = h('button', { type: 'button', class: 'btn big', disabled: true, text: 'Filling…' });
  else if (['submitted', 'saved', 'learn'].includes(s.kind)) main = btn('Open History', () => openLibrary('history'), 'secondary');
  else if (s.kind === 'review' && items) main = btn(`Review ${plural(items, 'item')}`, () => send(tab.id, { type: 'applykit:open-review' }));
  else if (s.primary?.final) main = btn('Review before you submit', () => { ui.confirm = true; render(); });
  else if (s.primary) main = h('button', { type: 'button', class: 'btn big', onclick: press }, s.primary.label || 'Continue', h('kbd', { text: '⌘↩' }));
  else main = h('p', { class: 'note center', text: 'Every field is filled. Submit on the page when you\'re ready.' });
  const again = ['offer', 'filling', 'submitted', 'saved', 'learn', 'paused'].includes(s.kind) ? null : h('button', { type: 'button', class: 'link small', text: 'Fill again · keeps your edits', onclick: fillPage });
  foot.replaceChildren(...[main, again].filter(Boolean));
}
// What will be sent, then the employer's own button, in the employer's own words. It arms after a moment so a double-click
// on "Review before you submit" can't fall through to submitting.
function confirmSheet(s) {
  const m = s.summary || {}, to = m.company || s.company || 'the employer', words = s.primary?.label || 'Submit';
  const go = h('button', { type: 'button', class: 'btn big', disabled: true, text: words, 'aria-label': `${words} to ${to}`, onclick: () => { ui.confirm = false; go.disabled = true; go.textContent = 'Submitting…'; press(); } });
  setTimeout(() => { go.disabled = false; go.focus(); }, 600);
  const sheet = h('div', { class: 'confirm', role: 'dialog', 'aria-label': `Submit to ${to}?` },
    h('h2', { text: `Submit to ${to}?` }),
    h('div', { class: 'group' }, ...(m.rows || []).map(([k, v]) => h('div', { class: 'row kv' }, h('span', { class: 'k', text: k }), h('span', { class: 'v', text: v, title: v })))),
    m.warn ? h('p', { class: 'note warn', text: m.warn }) : null,
    h('p', { class: 'note', text: `ApplyKit presses “${words}” on the page for you.` }), go,
    h('button', { type: 'button', class: 'link small', text: 'Not yet', onclick: () => { ui.confirm = false; render(); } }));
  sheet.addEventListener('keydown', e => { if (e.key === 'Escape') { ui.confirm = false; render(); } });
  return sheet;
}
async function press() { if (!tab?.id) return; const r = await send(tab.id, { type: 'applykit:press-primary' }); if (!r?.ok) toast('Finish what needs you first'); setTimeout(refresh, 600); }
async function fillPage() { if (!tab?.id) return; const r = await send(tab.id, { type: 'applykit:auto-fill' }); toast(r?.ok ? 'Filling' : 'Reload the page once, then try again'); setTimeout(refresh, 500); }
async function focusItem(id) { const r = await send(tab.id, { type: 'applykit:focus-item', id }); if (!r?.ok) toast('That field is no longer on the page'); }
async function resumeSite() {
  const host = P.host(tab?.url); if (!host) return;
  const { applicationPreferences = {} } = await chrome.storage.local.get('applicationPreferences'), next = JSON.parse(JSON.stringify(applicationPreferences));
  next.automatic = next.automatic || {}; next.automatic.disabledSites = (next.automatic.disabledSites || []).filter(x => x !== host && x !== 'www.' + host);
  await chrome.storage.local.set({ applicationPreferences: next });
  await send(tab.id, { type: 'applykit:auto-refresh' });
  toast('Resumed on ' + host, () => chrome.storage.local.set({ applicationPreferences })); setTimeout(refresh, 500);
}

// ── also open, and follow-ups ──
function renderOthers() {
  const rows = otherTabs.filter(t => t.status?.kind && t.status.kind !== 'offer' || t.status?.filled);
  $('others').hidden = !rows.length;
  $('others-list').replaceChildren(...rows.slice(0, 6).map(t => {
    const s = t.status, needs = (s.items || []).filter(i => i.level === 'needs').length, company = s.company || P.host(t.url);
    const state = ['submitted', 'saved', 'learn'].includes(s.kind) ? 'Submitted' : needs ? `${needs} need${needs === 1 ? 's' : ''} you` : s.kind === 'ready' ? 'Ready' : `${s.filled || 0} filled`;
    return h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => focusTab(t.tabId, t.windowId) }, favicon(t.favIconUrl, company, 'sm'),
      h('span', { class: 't' }, h('b', { text: company }), h('span', { text: s.jobTitle || '' })), h('span', { class: 'state' + (needs ? ' needs' : ''), text: state })));
  }));
}
function renderFollowUps() {
  const due = data.applications.filter(a => P.followUpDue(a)).length;
  $('follow').hidden = !due;
  $('follow').replaceChildren(h('button', { type: 'button', class: 'row', onclick: () => openLibrary('history') }, h('span', { class: 'k', text: `${plural(due, 'follow-up')} due` }), h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' })));
}

// ── search: copy a detail, an answer or a link ──
let results = [], active = -1;
function savedAnswers() { const p = defaultProfile(); return [...(data.applicationPreferences?.answers || []), ...(p?.applicationPreferences?.answers || [])].filter(a => a && a.question && a.answer); }
function closeSearch() { ui.search = false; $('q').value = ''; lastSig = ''; render(); }
function renderFind() {
  const q = $('q').value.trim(), box = $('results');
  $('q').setAttribute('aria-expanded', String(Boolean(q)));
  if (!q) { box.replaceChildren(h('p', { class: 'note center', text: 'Type to find your email, a link, a saved answer or an application. Return copies it.' })); $('q').removeAttribute('aria-activedescendant'); return; }
  results = P.search(P.index({ profile: defaultProfile(), answers: savedAnswers(), apps: data.applications }), q);
  active = results.length ? Math.min(Math.max(active, 0), results.length - 1) : -1;
  if (!results.length) { box.replaceChildren(h('p', { class: 'note center', text: `Nothing matches “${q}”.` })); $('q').removeAttribute('aria-activedescendant'); return; }
  const groups = [...new Set(results.map(r => r.group))];
  box.replaceChildren(...groups.map(g => h('section', { role: 'group', 'aria-label': g }, h('h2', { class: 'sh', 'aria-hidden': 'true', text: g }),
    h('div', { class: 'group' }, ...results.map((r, i) => [r, i]).filter(([r]) => r.group === g).map(([r, i]) =>
      h('div', { class: 'row res', id: 'res-' + i, role: 'option', 'aria-selected': String(i === active), onclick: () => { active = i; chooseResult(i); }, onmousemove: () => { if (active !== i) { active = i; mark(); } } },
        h('span', { class: 't' }, h('b', { text: r.label }), h('span', {}, ...highlight(r.value, q))), h('span', { class: 'act', text: r.open ? 'Open' : 'Copy' })))))));
  mark();
}
function mark() {
  for (const el of document.querySelectorAll('.res')) el.setAttribute('aria-selected', String(el.id === 'res-' + active));
  if (active >= 0) { $('q').setAttribute('aria-activedescendant', 'res-' + active); $('res-' + active)?.scrollIntoView({ block: 'nearest' }); }
}
function highlight(text, q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), s = String(text).slice(0, 220), low = s.toLowerCase(), out = [];
  let i = 0;
  while (i < s.length) {
    let hit = null; for (const w of words) { const at = low.indexOf(w, i); if (at >= 0 && (!hit || at < hit[0])) hit = [at, w.length]; }
    if (!hit) { out.push(s.slice(i)); break; }
    if (hit[0] > i) out.push(s.slice(i, hit[0]));
    out.push(h('mark', { text: s.slice(hit[0], hit[0] + hit[1]) })); i = hit[0] + hit[1];
  }
  return out;
}
function chooseResult(i) {
  const r = results[i]; if (!r) return;
  if (r.open) openLibrary('application/' + encodeURIComponent(r.appId));
  else copy(r.value, r.label, $('res-' + i));
}
$('q').addEventListener('input', () => { active = 0; renderFind(); });
$('q').addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); closeSearch(); return; }
  if (!results.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length; mark(); }
  if (e.key === 'Enter') { e.preventDefault(); chooseResult(active); }
});
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); ui.search = true; render(); setTimeout(() => $('q').focus(), 0); }
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && status?.primary && !status.primary.final && !typing) { e.preventDefault(); press(); }
  if (e.key === 'Escape' && !typing && (ui.change || ui.preview || ui.why)) { ui.change = false; ui.preview = ''; ui.why = false; render(); }
});

// ── data and refresh ──
const KEYS = ['profiles', 'selectedProfile', 'applications', 'applicationPreferences', 'resumeSelections'];
async function load() {
  const got = await chrome.storage.local.get(KEYS);
  data = { profiles: got.profiles || [], selectedProfile: got.selectedProfile || '', applications: got.applications || [], applicationPreferences: got.applicationPreferences || {}, resumeSelections: got.resumeSelections || {} };
  try { files = await ApplyKitClient.request({ type: 'resume:list' }); } catch { files = []; }
}
async function scanTabs() {
  const all = (await chrome.tabs.query({}).catch(() => [])).filter(t => /^https?:/.test(t.url || '') && t.id !== tab?.id).slice(0, 30);
  otherTabs = (await Promise.all(all.map(async t => ({ tabId: t.id, windowId: t.windowId, url: t.url, title: t.title, favIconUrl: t.favIconUrl, status: await send(t.id, { type: 'applykit:auto-status' }) })))).filter(x => x.status && (x.status.kind || x.status.filled));
}
let scanning = 0, lastKey = '', lastSig = '', dataVersion = 0;
async function refresh() {
  [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
  status = tab?.id && /^https?:/.test(tab.url || '') ? await send(tab.id, { type: 'applykit:auto-status' }) : null;
  if (status && !status.kind && !status.filled && !status.profile) status = null;
  const key = (tab?.id || '') + '|' + (status?.url || tab?.url || '');
  if (key !== lastKey) { lastKey = key; Object.assign(ui, { change: false, preview: '', pick: '', all: false, why: false, confirm: false }); }
  if (ui.confirm && !status?.primary?.final) ui.confirm = false;
  if (Date.now() - scanning > 6000) { scanning = Date.now(); await scanTabs(); }
  loaded = true;
  // Redraw only when something changed, and never under an open menu or the search field.
  const sig = JSON.stringify([tab?.id, tab?.url, tab?.favIconUrl, status, otherTabs.map(t => [t.tabId, t.status]), ui, dataVersion]);
  if (sig === lastSig || ui.menu || ui.search) return;
  lastSig = sig; render();
}
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && KEYS.some(k => changes[k])) load().then(() => { dataVersion++; lastSig = ''; render(); }); });
chrome.tabs.onActivated.addListener(() => { scanning = 0; refresh(); });
chrome.tabs.onUpdated.addListener((id, change) => { if (id === tab?.id && (change.status === 'complete' || change.url || change.favIconUrl)) refresh(); });
// The page tells us the moment it changes; the poll is only a fallback.
chrome.runtime.onMessage?.addListener((message, sender) => { if (message?.type === 'applykit:changed' && (!sender.tab || sender.tab.id === tab?.id)) refresh(); });
function poll() { clearInterval(timer); if (!document.hidden) timer = setInterval(refresh, 4000); }
document.addEventListener('visibilitychange', poll);
(async () => { render(); await load(); await refresh(); render(); poll(); })();
