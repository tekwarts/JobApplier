// ApplyKit 3.0 Companion (side panel). One column ordered by distance from the task:
//   Now       — the active tab's application, mirroring its Capsule (fill, what needs you, hold to submit)
//   Up next   — one ranked list: other tabs that need you, follow-ups, unfinished starts, answers to keep
//   Pipeline  — counts per stage and the weekly goal; tapping opens the Library board
//   Quick copy, and Find (replaces the column while you type).
// Rules (ranking, follow-ups, stages, search) live in pipeline.js; this file only draws and dispatches.
// Spec: docs/3.0-1-product.md (R-UN, R-TR, R-FD) and docs/3.0-2-ux.md §3.
const $ = id => document.getElementById(id);
const P = globalThis.ApplyKitPipeline;
const NS = 'http://www.w3.org/2000/svg';
let tab = null, status = null, otherTabs = [], data = { profiles: [], selectedProfile: '', applications: [], pendingAnswers: [], applicationPreferences: {}, weeklyGoal: 10 }, timer = 0;

// ── small DOM helpers ──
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
const put = (el, ...kids) => { el.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return el; };
const okmark = () => h('span', { class: 'okmark', 'aria-hidden': 'true' }, svg('0 0 10 10', ['M2 5.2l2 2 4-4.4']));
const copyGlyph = () => svg('0 0 12 12', ['M3.5 3.5h7v7h-7z', 'M8 2H3a1 1 0 00-1 1v5']);
const coTile = (name, lg) => h('span', { class: 'co' + (lg ? ' lg' : ''), style: `background:${P.tileColor(name)}`, 'aria-hidden': 'true', text: (String(name || '?').trim()[0] || '?').toUpperCase() });
const role = p => { const name = String(p?.name || 'Résumé').replace(/\.(pdf|docx?)$/i, ''); return name.split(/\s*[-–—|·]\s*/)[0] || name; };
const profile = () => data.profiles.find(p => p.id === data.selectedProfile) || data.profiles[0] || null;
const send = (tabId, message) => chrome.tabs.sendMessage(tabId, message).catch(() => null);
const hostName = url => P.host(url);
const say = text => { $('live').textContent = ''; setTimeout(() => { $('live').textContent = text; }, 30); };

let toastTimer;
function toast(text, undo) {
  const t = $('toast');
  t.replaceChildren(h('span', { text }), undo ? h('button', { type: 'button', text: 'Undo', onclick: async () => { t.classList.remove('show'); await undo(); toast('Undone'); } }) : null);
  t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), undo ? 5000 : 1800);
}
async function copy(value, el, label) {
  try { await navigator.clipboard.writeText(String(value)); }
  catch { toast(`Couldn't copy ${label || 'that'}`); return; }
  say(`Copied ${label || ''}`.trim());
  if (el) { el.classList.add('copied'); const act = el.querySelector('.act'); const before = act?.textContent; if (act) act.textContent = 'Copied'; setTimeout(() => { el.classList.remove('copied'); if (act) act.textContent = before; }, 1200); }
  else toast('Copied');
}
// A ⋯ menu: one at a time, closes on Escape, outside click or after choosing.
let openMenu = null;
function moreMenu(label, items) {
  const wrap = h('div', { class: 'more' }), btn = h('button', { type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': label, text: '⋯' });
  const close = () => { wrap.querySelector('.menu')?.remove(); btn.setAttribute('aria-expanded', 'false'); if (openMenu === close) openMenu = null; };
  btn.onclick = e => {
    e.stopPropagation(); if (btn.getAttribute('aria-expanded') === 'true') return close();
    openMenu?.(); openMenu = close;
    const menu = h('div', { class: 'menu', role: 'menu' }, ...items.filter(Boolean).map(([text, run]) => h('button', { type: 'button', role: 'menuitem', text, onclick: ev => { ev.stopPropagation(); close(); run(); } })));
    menu.addEventListener('keydown', ev => {
      const list = [...menu.querySelectorAll('button')], i = list.indexOf(document.activeElement);
      if (ev.key === 'Escape') { close(); btn.focus(); }
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); list[(i + (ev.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus(); }
    });
    put(wrap, menu); btn.setAttribute('aria-expanded', 'true'); menu.querySelector('button')?.focus();
  };
  put(wrap, btn); return wrap;
}
document.addEventListener('click', () => openMenu?.());

// ── storage writes (every change can be undone) ──
async function writeApps(change, message) {
  const { applications = [] } = await chrome.storage.local.get('applications');
  const next = change(applications);
  await chrome.storage.local.set({ applications: next });
  if (message) toast(message, () => chrome.storage.local.set({ applications }));
}
async function openLibrary(hash) {
  const base = chrome.runtime.getURL('you.html'), url = base + (hash ? '#' + hash : '');
  const [existing] = await chrome.tabs.query({ url: base + '*' }).catch(() => []);
  if (existing) { await chrome.tabs.update(existing.id, { url, active: true }); await chrome.windows.update(existing.windowId, { focused: true }).catch(() => {}); }
  else await chrome.tabs.create({ url });
}
async function focusTab(tabId, windowId) { await chrome.tabs.update(tabId, { active: true }).catch(() => {}); if (windowId) await chrome.windows.update(windowId, { focused: true }).catch(() => {}); }
async function openUrl(url) {
  if (!url) return;
  const all = await chrome.tabs.query({}).catch(() => []), strip = u => String(u || '').replace(/[?#].*$/, '').replace(/\/$/, '');
  const found = all.find(t => strip(t.url).startsWith(strip(url)));
  if (found) return focusTab(found.id, found.windowId);
  await chrome.tabs.create({ url });
}

// ── Now: the active tab's application ──
function renderNow() {
  const box = $('now-body'), web = /^https?:/.test(tab?.url || '');
  if (!web || !status) {
    box.replaceChildren(h('div', { class: 'quietline' }, h('span', { class: 'dot off' }), h('span', { text: web ? 'No application on this page' : 'Open a job application to fill it' }),
      web ? h('button', { type: 'button', class: 'link', text: 'Fill anyway', onclick: fillPage }) : null));
    return;
  }
  const s = status, company = s.company || hostName(tab.url), items = s.items || [], filled = s.filled || 0;
  const card = h('div', { class: 'grp now' });
  put(card, h('div', { class: 'head' }, coTile(company, true),
    h('div', { class: 't' }, h('b', { text: company, title: company }), h('span', { text: [s.jobTitle, s.platform && s.platform !== 'Standard form' ? s.platform : ''].filter(Boolean).join(' · ') || hostName(tab.url) })),
    moreMenu('More actions for this page', [
      s.kind !== 'offer' ? ['Fill again', fillPage] : null,
      s.resume ? ['Attach résumé again', async () => { const r = await send(tab.id, { type: 'applykit:reattach' }); toast(r?.ok ? 'Attaching again…' : 'No résumé file is selected'); }] : null,
      ['Open in Library', () => openLibrary('applications')]
    ])));
  if (s.step && s.step.total > 1) put(card, h('div', { class: 'stepbar', role: 'img', 'aria-label': `Step ${s.step.index + 1} of ${s.step.total}${s.step.name ? ', ' + s.step.name : ''}` },
    h('div', { class: 'bars' }, ...Array.from({ length: s.step.total }, (_, i) => h('i', { class: i < s.step.index ? 'd' : i === s.step.index ? 'n' : '' }))),
    h('span', { text: `Step ${s.step.index + 1} of ${s.step.total}${s.step.name ? ' · ' + s.step.name : ''}` })));

  if (s.kind === 'offer') {
    put(card, h('div', { class: 'state' }, h('span', { class: 'dot' }), h('b', { text: 'Ready to fill' }), h('span', { class: 'muted', text: '· as ' + role(s.profile || profile()) })),
      h('button', { type: 'button', class: 'btn wide', text: 'Fill this page', onclick: fillPage }));
  } else if (s.kind === 'paused') {
    put(card, h('div', { class: 'state' }, h('span', { class: 'dot off' }), h('span', { class: 'muted', text: 'Paused on this site' })),
      h('button', { type: 'button', class: 'btn wide tinted', text: 'Resume', onclick: resumeSite }));
  } else if (s.kind === 'filling') {
    const total = s.total || 0, done = s.done || 0;
    put(card, h('div', { class: 'state' }, h('span', { class: 'spin', 'aria-hidden': 'true' }), h('b', { text: s.phase || 'Filling…' })),
      total ? h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(done) }, h('i', { style: `width:${Math.round(100 * done / total)}%` })) : null);
  } else if (s.kind === 'submitted' || s.kind === 'saved' || s.kind === 'learn') {
    put(card, h('div', { class: 'state' }, okmark(), h('b', { text: `Sent to ${company}` })),
      h('div', { class: 'muted', text: 'Saved to your pipeline as Applied today.' }),
      h('button', { type: 'button', class: 'btn wide quiet', text: 'View in Pipeline', onclick: () => openLibrary('applications') }));
  } else if (items.length) {
    const needs = items.filter(i => i.level === 'needs').length, checks = items.length - needs;
    put(card, h('div', { class: 'state' }, h('span', { class: needs ? 'dot needs' : 'dot check' }),
      h('b', { text: [needs ? `${needs} need${needs === 1 ? 's' : ''} you` : '', checks ? `${checks} to check` : ''].filter(Boolean).join(' · ') }), h('span', { class: 'muted', text: `· ${filled} filled` })));
    put(card, h('div', { class: 'items' }, ...items.slice(0, 5).map(item => h('button', { type: 'button', class: 'item', title: item.label, 'aria-label': `${item.level === 'needs' ? 'Needs you' : 'Check'}: ${item.label}. Show on the page.`, onclick: () => focusItem(item.id) },
      h('span', { class: item.level === 'needs' ? 'dot needs' : 'dot check' }), h('span', { class: 'q', text: item.label }), item.level !== 'needs' && item.value ? h('small', { text: item.value }) : null, h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }))),
      items.length > 5 ? h('button', { type: 'button', class: 'item', onclick: () => send(tab.id, { type: 'applykit:open-review' }) }, h('span', { class: 'q', style: 'color:var(--accent)', text: `Review all ${items.length}` })) : null));
  } else if (s.kind === 'best-effort') {
    put(card, h('div', { class: 'state' }, h('span', { class: 'dot off' }), h('b', { text: 'Filled what it could' }), h('span', { class: 'muted', text: `· ${filled} filled` })),
      h('div', { class: 'muted', text: 'This page isn\'t a known application form. Check it before sending.' }));
  } else {
    put(card, h('div', { class: 'state' }, okmark(), h('b', { text: s.primary?.final ? 'Ready to send' : s.primary ? 'Ready' : 'Looks complete' }), h('span', { class: 'muted', text: `· ${filled} filled` })));
    if (s.primary?.final) put(card, sendSummary(s.summary, company), holdButton(s.primary));
    else if (s.primary) put(card, h('button', { type: 'button', class: 'btn wide', text: s.primary.label, onclick: press }));
    else put(card, h('div', { class: 'muted', text: 'Submit on the page when you\'re ready.' }));
  }
  put(card, settingsRows(s));
  box.replaceChildren(card);
}
// The two settings people change while applying: which résumé, and whether this platform fills by itself.
function settingsRows(s) {
  // The version this page fills with (chosen per job; see profile-match.js), and why. Changing it affects this job only.
  const p = data.profiles.find(x => x.id === s.profile?.id) || profile(); if (!p) return null;
  const rows = h('div', { class: 'settings' });
  const pick = h('select', { id: 'sp-resume', 'aria-label': 'Résumé for this job', onchange: e => choose(data.profiles.find(x => x.id === e.target.value)) },
    ...data.profiles.map(q => { const o = h('option', { value: q.id, text: role(q) + (q.id === data.selectedProfile ? ' (default)' : '') }); o.selected = q.id === p.id; return o; }));
  const why = s.choice?.detail || '', mark = { match: '✦ ', learned: '✦ ', 'same-job': '↺ ', picked: '' }[s.choice?.reason] ?? '';
  put(rows, h('label', { class: 'setting', for: 'sp-resume' }, h('span', { class: 't' }, h('b', { text: 'Résumé' }),
    why ? h('small', { class: s.choice?.reason === 'match' || s.choice?.reason === 'learned' ? 'why best' : 'why', text: mark + why }) : null, s.resume ? h('small', { text: s.resume }) : null), pick));
  const trust = s.trust;
  if (trust?.key) {
    const sw = h('input', { type: 'checkbox', class: 'sw', id: 'sp-auto', role: 'switch' }); sw.checked = Boolean(trust.auto);
    sw.onchange = async () => { try { await ApplyKitClient.request({ type: 'application:fill-trust', key: trust.key, auto: sw.checked }); toast(sw.checked ? 'Fills automatically here' : 'Asks first here'); } catch (e) { toast(e.message); sw.checked = !sw.checked; } };
    put(rows, h('label', { class: 'setting', for: 'sp-auto' }, h('span', { class: 't' }, h('b', { text: 'Fill automatically' }), h('small', { text: trust.platform && trust.platform !== 'Standard form' ? `on ${trust.platform} forms` : `on ${trust.key}` })), sw));
  }
  return rows;
}
function sendSummary(m, company) {
  if (!m) return null;
  return h('div', { class: 'send' }, h('b', { text: `Send to ${m.company || company}?` }),
    ...(m.rows || []).map(([k, v]) => h('div', { class: 'kv' }, h('span', { text: k }), h('em', { text: v, title: v }))), m.warn ? h('p', { class: 'warn', text: m.warn }) : null);
}
// Hold to Submit (R-SUB-2): one second with the pointer, or two presses from the keyboard / VoiceOver. It asks the page
// to press the employer's own button; nothing is sent from the panel itself.
function holdButton(p) {
  const verb = p.verb || 'Submit';
  const b = h('button', { type: 'button', class: 'btn wide hold', 'aria-label': `${verb} this application. Hold for one second, or press twice.` }, h('span', { class: 'fillbar', 'aria-hidden': 'true' }), h('span', { class: 'hl', text: 'Hold to ' + verb }));
  let t = 0, c = 0;
  const label = x => { b.querySelector('.hl').textContent = x; };
  const fire = () => { clearTimeout(t); b.classList.remove('holding', 'confirm'); b.classList.add('sent'); label(verb === 'Submit' ? 'Submitting…' : verb + 'ing…'); press(); };
  b.addEventListener('pointerdown', e => { if (e.button !== 0 || b.classList.contains('sent')) return; e.preventDefault(); b.classList.add('holding'); label('Keep holding…'); t = setTimeout(fire, 1000); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { if (!b.classList.contains('holding')) return; clearTimeout(t); b.classList.remove('holding'); label('Hold to ' + verb); });
  b.addEventListener('click', e => {
    if (e.detail !== 0 || b.classList.contains('sent')) return;
    if (b.classList.contains('confirm')) { clearTimeout(c); fire(); return; }
    b.classList.add('confirm'); label(`Press again to ${verb}`); say(`Press again to ${verb}`);
    c = setTimeout(() => { b.classList.remove('confirm'); label('Hold to ' + verb); }, 4000);
  });
  return b;
}
async function press() { if (!tab?.id) return; const r = await send(tab.id, { type: 'applykit:press-primary' }); if (!r?.ok) toast('Finish what needs you first'); setTimeout(refresh, 700); }
async function fillPage() { if (!tab?.id) return; const r = await send(tab.id, { type: 'applykit:auto-fill' }); toast(r?.ok ? 'Filling…' : 'Reload the page once, then try again'); setTimeout(refresh, 600); }
async function focusItem(id) { const r = await send(tab.id, { type: 'applykit:focus-item', id }); if (!r?.ok) toast('That field is no longer on the page'); }
async function resumeSite() {
  const host = hostName(tab?.url); if (!host) return;
  const { applicationPreferences = {} } = await chrome.storage.local.get('applicationPreferences'), next = JSON.parse(JSON.stringify(applicationPreferences));
  next.automatic = next.automatic || {}; next.automatic.disabledSites = (next.automatic.disabledSites || []).filter(x => x !== host && x !== 'www.' + host);
  await chrome.storage.local.set({ applicationPreferences: next });
  await send(tab.id, { type: 'applykit:auto-refresh' });
  toast('Resumed on ' + host, () => chrome.storage.local.set({ applicationPreferences })); setTimeout(refresh, 600);
}
// This job only: the page switches (refilling what ApplyKit typed, keeping what you typed) and the matcher learns.
async function choose(q) {
  if (!q || !tab?.id || q.id === status?.profile?.id) return;
  const r = await send(tab.id, { type: 'applykit:use-profile', profileId: q.id });
  toast(r?.ok ? `Using ${role(q)} for this job` : 'Reload the page once, then try again');
  setTimeout(refresh, 500);
}

// ── Up next ──
const GLYPH_ANSWERS = ['M3 4.4A1.4 1.4 0 014.4 3h7.2A1.4 1.4 0 0113 4.4v5a1.4 1.4 0 01-1.4 1.4H7.2L4.4 13v-2.2A1.4 1.4 0 013 9.4z', 'M5.8 6.2h4.4M5.8 8h2.8'];
function renderNext() {
  const items = P.upNext({ tabs: otherTabs, apps: data.applications, pending: data.pendingAnswers });
  $('next-h').replaceChildren('Up next', items.length ? h('span', { class: 'n', text: ' · ' + items.length }) : '');
  const list = $('next-list');
  if (!items.length) { list.replaceChildren(h('li', { class: 'calm' }, okmark(), h('span', { text: 'You\'re all caught up.' }))); return; }
  list.replaceChildren(...items.slice(0, 8).map(item => {
    const li = h('li', { class: 'row', 'data-key': item.key });
    const lead = item.kind === 'answers' ? h('span', { class: 'glyph', 'aria-hidden': 'true' }, svg('0 0 16 16', GLYPH_ANSWERS)) : coTile(item.company || item.title);
    const sub = h('span', { class: item.kind === 'follow-up' ? 'due' : '', text: item.subtitle });
    const leave = async run => { li.classList.add('leaving'); await new Promise(r => setTimeout(r, 180)); await run(); };
    let primary, extra = [];
    if (item.kind.startsWith('tab-')) primary = () => focusTab(item.tabId, item.windowId);
    else if (item.kind === 'follow-up') {
      primary = () => leave(() => writeApps(apps => P.markFollowedUp(apps, item.appId), `Followed up with ${item.title}`));
      extra = [['Snooze 3 days', () => leave(() => writeApps(apps => P.snooze(apps, item.appId), `Snoozed ${item.title}`))], item.url ? ['Open posting', () => openUrl(item.url)] : null, ['Open in Library', () => openLibrary('application/' + encodeURIComponent(item.appId))]];
    } else if (item.kind === 'stale') {
      primary = () => item.url ? openUrl(item.url) : openLibrary('application/' + encodeURIComponent(item.appId));
      extra = [['Remind me in 3 days', () => leave(() => writeApps(apps => P.snooze(apps, item.appId), `Snoozed ${item.title}`))], ['Discard', () => leave(() => writeApps(apps => P.discard(apps, item.appId), `Discarded ${item.title}`))]];
    } else if (item.kind === 'answers') primary = () => openLibrary('answers');
    const actionName = { Go: `Go to ${item.title}`, Done: `Done: followed up with ${item.title}`, Finish: `Finish the application to ${item.title}`, Open: `Open ${item.title}`, Review: 'Review answers to keep' }[item.primary] || item.primary;
    put(li, lead, h('span', { class: 't' }, h('b', { text: item.title }), sub),
      h('button', { type: 'button', class: 'btn tinted', text: item.primary, 'aria-label': actionName, onclick: primary }),
      extra.filter(Boolean).length ? moreMenu(`More for ${item.title}`, extra) : null);
    return li;
  }));
}

// ── Pipeline glance ──
function renderPipe() {
  const c = P.counts(data.applications), goal = Math.max(1, Number(data.weeklyGoal) || 10);
  const meter = h('div', { class: 'meter', role: 'group', 'aria-label': 'Applications by stage' }, ...P.STAGES.map(st => {
    const n = c[st.id];
    return h('button', { type: 'button', class: n ? '' : 'zero', 'data-stage': st.id, 'aria-label': `${n} ${st.label}. Open the board.`, onclick: () => openLibrary('applications/' + st.id) }, h('b', { text: String(n) }), h('span', { text: st.label }));
  }));
  const setGoal = n => chrome.storage.local.set({ weeklyGoal: Math.max(1, Math.min(50, n)) });
  const pct = Math.min(100, Math.round(100 * c.week / goal));
  const goalBox = h('div', { class: 'goal' },
    h('div', { class: 'line' }, h('b', { text: `${c.week} of ${goal}` }), h('span', { class: 'muted', text: 'this week' }),
      h('span', { class: 'step' }, h('button', { type: 'button', 'aria-label': 'Lower weekly goal', text: '−', onclick: () => setGoal(goal - 1) }), h('button', { type: 'button', 'aria-label': 'Raise weekly goal', text: '+', onclick: () => setGoal(goal + 1) }))),
    h('div', { class: 'goalbar' + (c.week >= goal ? ' done' : ''), role: 'progressbar', 'aria-label': 'Weekly goal', 'aria-valuemin': '0', 'aria-valuemax': String(goal), 'aria-valuenow': String(c.week) }, h('i', { style: `width:${pct}%` })));
  $('pipe-body').replaceChildren(h('div', { class: 'grp pipe' }, meter, goalBox));
}

// ── Quick copy ──
function renderCopy() {
  const p = profile(); $('copy').hidden = !p; if (!p) return;
  const strip = u => String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const list = [[p.email, p.email, 'email'], [p.phone, p.phone, 'phone'], [p.linkedin, 'LinkedIn', 'LinkedIn URL'], [p.github, 'GitHub', 'GitHub URL'], [p.portfolio, strip(p.portfolio || ''), 'website'],
    [p.summary, 'Bio', 'bio'], [[p.address, p.city, p.state, p.postalCode].filter(Boolean).join(', '), 'Address', 'address']].filter(([v]) => v);
  $('chips').replaceChildren(...list.map(([value, text, name]) => {
    const b = h('button', { type: 'button', class: 'chip', title: String(value).slice(0, 200), 'aria-label': 'Copy ' + name }, h('span', { text }), copyGlyph());
    b.onclick = async () => { await copy(value, null, name); b.classList.add('copied'); setTimeout(() => b.classList.remove('copied'), 1200); };
    return b;
  }));
}

// ── Find (R-FD-1/2) ──
let results = [], active = -1;
function savedAnswers() {
  const p = profile();
  return [...(data.applicationPreferences?.answers || []), ...(p?.applicationPreferences?.answers || [])].filter(a => a && a.question && a.answer);
}
function renderFind() {
  const q = $('q').value.trim(), searching = Boolean(q);
  $('home').hidden = searching; $('find').hidden = !searching; $('q').setAttribute('aria-expanded', String(searching));
  if (!searching) { $('q').removeAttribute('aria-activedescendant'); return; }
  results = P.search(P.index({ profile: profile(), answers: savedAnswers(), apps: data.applications }), q);
  active = results.length ? Math.min(Math.max(active, 0), results.length - 1) : -1;
  const box = $('results');
  if (!results.length) { box.replaceChildren(h('div', { class: 'noresult', text: `Nothing matches “${q}”` })); $('q').removeAttribute('aria-activedescendant'); return; }
  const groups = [...new Set(results.map(r => r.group))];
  box.replaceChildren(...groups.map(g => h('div', { class: 'rg', role: 'group', 'aria-label': g }, h('h2', { class: 'sh', 'aria-hidden': 'true', text: g }),
    h('div', { class: 'grp' }, ...results.map((r, i) => [r, i]).filter(([r]) => r.group === g).map(([r, i]) =>
      h('div', { class: 'res', id: 'res-' + i, role: 'option', 'aria-selected': String(i === active), onclick: () => { active = i; choose_(i); }, onmousemove: () => { if (active !== i) { active = i; mark(); } } },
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
function choose_(i) {
  const r = results[i]; if (!r) return;
  if (r.open) openLibrary('application/' + encodeURIComponent(r.appId));
  else copy(r.value, $('res-' + i), r.label);
}
$('q').addEventListener('input', () => { active = 0; renderFind(); });
$('q').addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('q').value) { e.preventDefault(); $('q').value = ''; renderFind(); } else $('q').blur(); return; }
  if (!results.length || $('find').hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length; mark(); }
  if (e.key === 'Enter') { e.preventDefault(); choose_(active); }
});
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); $('q').focus(); $('q').select(); }
});

// ── data and refresh ──
async function load() {
  const got = await chrome.storage.local.get(['profiles', 'selectedProfile', 'applications', 'pendingAnswers', 'applicationPreferences', 'weeklyGoal']);
  data = { profiles: got.profiles || [], selectedProfile: got.selectedProfile || '', applications: got.applications || [], pendingAnswers: got.pendingAnswers || [], applicationPreferences: got.applicationPreferences || {}, weeklyGoal: got.weeklyGoal || 10 };
}
async function scanTabs() {
  const all = (await chrome.tabs.query({}).catch(() => [])).filter(t => /^https?:/.test(t.url || '') && t.id !== tab?.id).slice(0, 30);
  otherTabs = (await Promise.all(all.map(async t => ({ tabId: t.id, windowId: t.windowId, url: t.url, title: t.title, status: await send(t.id, { type: 'applykit:auto-status' }) })))).filter(x => x.status && (x.status.kind || x.status.filled));
}
let scanning = 0;
async function refresh() {
  [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
  status = tab?.id && /^https?:/.test(tab.url || '') ? await send(tab.id, { type: 'applykit:auto-status' }) : null;
  if (status && !status.kind && !status.filled && !status.profile) status = null;
  // Tabs are scanned at most every 6 s; the active tab every 2 s.
  if (Date.now() - scanning > 6000) { scanning = Date.now(); await scanTabs(); }
  render();
}
function render() {
  if (openMenu) return; // never redraw under an open menu
  renderNow(); renderNext(); renderPipe(); renderCopy();
  if ($('q').value.trim()) renderFind();
}
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && ['profiles', 'selectedProfile', 'applications', 'pendingAnswers', 'applicationPreferences', 'weeklyGoal'].some(k => changes[k])) load().then(render); });
chrome.tabs.onActivated.addListener(() => { scanning = 0; refresh(); });
chrome.tabs.onUpdated.addListener((id, change) => { if (id === tab?.id && (change.status === 'complete' || change.url)) refresh(); });
function poll() { clearInterval(timer); if (!document.hidden) timer = setInterval(refresh, 2000); }
document.addEventListener('visibilitychange', poll);
(async () => {
  $('open-app').append(ApplyKitIcons.tile('settings')); $('open-app').onclick = () => openLibrary('');
  $('pipe-open').onclick = () => openLibrary('applications');
  await load(); await refresh(); poll();
})();
