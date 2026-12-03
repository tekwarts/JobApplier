// The Companion (side panel): Today · Applications · You.
// Today mirrors the active tab's Capsule with more room, lists every open application tab, follow-ups and quick copy.
// Applications is the timeline of what you sent. You is the short version of the You page.
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const NOT_A_JOB = /^(?:recaptcha|hcaptcha|warmup page|are you still with us\??|session (?:expired|timeout)|(?:career opportunities: )?(?:create (?:an )?account|sign in|log in|login|register)|enter your information|verify (?:your )?(?:email|identity))$/i;
const STATUSES = [['Submitted', 'Applied', 's-sub'], ['Interview', 'Interview', 's-int'], ['Offer', 'Offer', 's-int'], ['Rejected', 'Closed', 's-rej'], ['Withdrawn', 'Withdrawn', 's-rej'], ['In progress', 'Started', 's-prog']];
const MONO = ['#2d6a4f', '#6e56cf', '#b45309', '#0e7490', '#be185d', '#1d4ed8', '#7c2d12', '#4d7c0f', '#9333ea', '#0f766e'];
let view = 'today', tab = null, status = null, data = { profiles: [], selectedProfile: '', applications: [], pendingAnswers: [], resumeSelections: {} }, resumes = [], detailId = '', timer = 0;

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
function check() {
  const box = h('span', { class: 'check', 'aria-hidden': 'true' }), s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 10 10'); p.setAttribute('d', 'M2 5.2l2 2 4-4.4'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#fff'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
  s.append(p); box.append(s); return box;
}
function copyIcon() {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 12 12'); s.setAttribute('aria-hidden', 'true');
  for (const d of ['M3.5 3.5h7v7h-7z', 'M8 2H3a1 1 0 00-1 1v5']) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); s.append(p); }
  return s;
}
const hash = s => [...String(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const mono = (name, lg) => h('span', { class: 'mono' + (lg ? ' lg' : ''), style: `background:${MONO[hash(name || '?') % MONO.length]}`, 'aria-hidden': 'true', text: (String(name || '?').trim()[0] || '?').toUpperCase() });
const role = p => { const name = String(p?.name || 'Profile').replace(/\.(pdf|docx?)$/i, ''), code = name.match(/\(([^)]{2,24})\)/)?.[1]; if (code) return code; const r = name.split(/\s*[-–—|·:(]\s*/)[0].trim(); return (!r || r.length < 5 || (p?.firstName && r.toLowerCase().includes(String(p.firstName).toLowerCase()))) && p?.jobTitle ? p.jobTitle : r || 'Profile'; };
const fullName = p => [p?.preferredName || p?.firstName, p?.lastName].filter(Boolean).join(' ') || role(p);
const initials = p => ([p?.firstName, p?.lastName].filter(Boolean).map(n => n[0]).join('') || role(p)[0] || '?').toUpperCase();
const profile = () => data.profiles.find(p => p.id === data.selectedProfile) || data.profiles[0] || null;
const isJob = a => a && !NOT_A_JOB.test(String(a.jobTitle || '').trim());
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 1200); }
async function copy(value, label) {
  try { await navigator.clipboard.writeText(String(value)); toast('Copied'); }
  catch { toast(`Couldn't copy ${label}`); }
}
const send = (tabId, message) => chrome.tabs.sendMessage(tabId, message).catch(() => null);
const day = iso => { const d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00' : iso); return isNaN(d) ? '' : d; };
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function weekStart(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
const pill = s => { const [, label, cls] = STATUSES.find(([key]) => key === s) || STATUSES[0]; return h('span', { class: 'stp ' + cls, text: label }); };

// ── views ──
function setView(next) {
  view = next; detailId = '';
  for (const b of document.querySelectorAll('.seg button')) b.setAttribute('aria-selected', String(b.dataset.view === view));
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== 'view-' + view;
  try { sessionStorage.setItem('applykit:view', view); } catch {}
  render();
}
for (const b of document.querySelectorAll('.seg button')) b.onclick = () => setView(b.dataset.view);
document.querySelector('.seg').addEventListener('keydown', e => {
  const list = [...document.querySelectorAll('.seg button')], i = list.findIndex(b => b.dataset.view === view);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = list[(i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length]; setView(n.dataset.view); n.focus(); }
});

// ── Today ──
function pageCard() {
  const box = $('page-card'), web = /^https?:/.test(tab?.url || '');
  if (!web || !status) {
    // Not an application: one quiet line, so the useful parts of Today come first.
    box.replaceChildren(h('div', { class: 'quietline' }, h('span', { class: 'hollow' }), h('span', { text: web ? 'No application on this page' : 'Open a job application to fill it' }),
      web ? h('button', { type: 'button', class: 'linkbtn', text: 'Fill anyway', onclick: fillPage }) : null));
    return;
  }
  const s = status, company = s.company || hostName(tab.url), items = s.items || [];
  const head = h('div', { class: 'head' }, mono(company, true), h('div', { class: 't' }, h('b', { text: company, title: company }), h('span', { text: [s.jobTitle, s.platform && s.platform !== 'Standard form' ? s.platform : ''].filter(Boolean).join(' · ') || hostName(tab.url) })));
  const card = h('div', { class: 'grp pad now' }, head);
  if (s.step && s.step.total > 1) card.append(h('div', { class: 'stepbar', role: 'img', 'aria-label': `Step ${s.step.index + 1} of ${s.step.total}${s.step.name ? ', ' + s.step.name : ''}` },
    h('div', { class: 'bars' }, ...Array.from({ length: s.step.total }, (_, i) => h('i', { class: i < s.step.index ? 'd' : i === s.step.index ? 'n' : '' }))),
    h('span', { text: `Step ${s.step.index + 1} of ${s.step.total}${s.step.name ? ' · ' + s.step.name : ''}` })));
  const filled = s.filled || 0;
  if (s.kind === 'offer') {
    card.append(h('div', { class: 'status-line' }, h('span', { class: 'dot' }), h('b', { text: 'Ready to fill' }), h('span', { class: 'muted', text: '· as ' + role(s.profile) })),
      h('button', { type: 'button', class: 'btn wide', text: 'Fill this page', onclick: fillPage }));
  } else if (s.kind === 'paused') {
    card.append(h('div', { class: 'status-line' }, h('span', { class: 'hollow' }), h('span', { class: 'muted', text: 'Paused on this site' })));
  } else if (s.kind === 'filling') {
    card.append(h('div', { class: 'status-line' }, h('span', { class: 'dot' }), h('b', { text: s.phase || 'Filling…' })));
  } else if (items.length) {
    const needs = items.filter(i => i.level === 'needs').length;
    card.append(h('div', { class: 'status-line' }, h('span', { class: needs ? 'dot amber' : 'ring' }), h('b', { text: `${items.length} ${items.length === 1 ? 'thing needs' : 'things need'} you` }), h('span', { class: 'muted', text: `· ${filled} filled` })));
    for (const item of items.slice(0, 6)) card.append(h('button', { type: 'button', class: 'need', title: item.label, onclick: () => focusItem(item.id) },
      h('span', { class: item.level === 'needs' ? 'dot amber' : 'ring' }), h('b', { text: item.label }), item.level === 'check' && item.value ? h('small', { text: item.value }) : null, h('span', { class: 'chev', text: '›' })));
    if (items.length > 6) card.append(h('button', { type: 'button', class: 'btn quiet wide', text: `Review all ${items.length}`, onclick: () => send(tab.id, { type: 'applykit:open-review' }) }));
  } else {
    card.append(h('div', { class: 'status-line' }, check(), h('b', { text: s.primary ? 'Ready' : 'Looks complete.' }), h('span', { class: 'muted', text: s.primary ? `· ${filled} filled` : `Submit when ready · ${filled} filled` })));
    if (s.primary?.final) card.append(sendSummary(s.summary), holdButton(s.primary));
    else if (s.primary) card.append(h('button', { type: 'button', class: 'btn wide', text: s.primary.label, onclick: press }));
  }
  if (s.resume && !s.summary) card.append(h('div', { class: 'note', text: `Résumé: ${s.resume}` }));
  if (s.kind && s.kind !== 'offer' && s.kind !== 'paused') card.append(h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn quiet', text: 'Fill again', onclick: fillPage })));
  box.replaceChildren(card);
}
// The same Hold to Submit as the Capsule: one second, or two presses from the keyboard. It asks the page to press
// the site's own button; nothing is sent from the panel itself.
function sendSummary(m) {
  if (!m) return null;
  return h('div', { class: 'send' }, h('b', { text: `Send to ${m.company || 'this employer'}?` }), ...m.rows.map(([k, v]) => h('div', { class: 'kv2' }, h('span', { text: k }), h('em', { text: v, title: v }))),
    m.warn ? h('p', { class: 'warn', text: m.warn }) : null);
}
function holdButton(p) {
  const b = h('button', { type: 'button', class: 'btn wide hold', 'aria-label': `${p.verb} this application. Hold for one second, or press twice.` }, h('span', { class: 'fillbar', 'aria-hidden': 'true' }), h('span', { class: 'hl', text: 'Hold to ' + p.verb }));
  let t = 0, c = 0;
  const label = x => { b.querySelector('.hl').textContent = x; };
  const fire = () => { clearTimeout(t); b.classList.remove('holding', 'confirm'); b.classList.add('sent'); label(p.verb === 'Submit' ? 'Submitting…' : p.verb + 'ing…'); press(); };
  b.addEventListener('pointerdown', e => { if (e.button !== 0 || b.classList.contains('sent')) return; e.preventDefault(); b.classList.add('holding'); label('Keep holding…'); t = setTimeout(fire, 1000); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { if (!b.classList.contains('holding')) return; clearTimeout(t); b.classList.remove('holding'); label('Hold to ' + p.verb); });
  b.addEventListener('click', e => { if (e.detail !== 0) return; if (b.classList.contains('confirm')) { clearTimeout(c); fire(); return; } b.classList.add('confirm'); label(`Press again to ${p.verb}`); c = setTimeout(() => { b.classList.remove('confirm'); label('Hold to ' + p.verb); }, 4000); });
  return b;
}
async function press() { if (!tab?.id) return; const r = await send(tab.id, { type: 'applykit:press-primary' }); if (!r?.ok) toast('Finish what needs you first'); setTimeout(refresh, 700); }
function hostName(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } }
async function fillPage() {
  if (!tab?.id) return;
  const r = await send(tab.id, { type: 'applykit:auto-fill' });
  toast(r?.ok ? 'Filling…' : 'Reload the page once, then try again');
  setTimeout(refresh, 600);
}
async function focusItem(id) { const r = await send(tab.id, { type: 'applykit:focus-item', id }); if (!r?.ok) toast('That field is no longer on the page'); }
async function openTabs() {
  const all = (await chrome.tabs.query({})).filter(t => /^https?:/.test(t.url || '') && t.id !== tab?.id);
  const found = (await Promise.all(all.slice(0, 30).map(async t => ({ t, s: await send(t.id, { type: 'applykit:auto-status' }) })))).filter(x => x.s && (x.s.kind || x.s.filled));
  $('tabs-block').hidden = !found.length;
  $('tabs-head').textContent = `Open applications · ${found.length} tab${found.length === 1 ? '' : 's'}`;
  $('tabs-list').replaceChildren(...found.map(({ t, s }) => {
    const company = s.company || hostName(t.url), n = (s.items || []).length;
    const end = s.kind === 'offer' ? h('span', { class: 'stp s-sub', text: 'Not filled' }) : n ? h('span', { class: 'stp s-prog', text: `${n} need${n === 1 ? 's' : ''} you` })
      : s.kind === 'best-effort' ? h('span', { class: 'hollow', title: 'Best effort on this site' }) : check();
    return h('button', { type: 'button', class: 'li', onclick: () => chrome.tabs.update(t.id, { active: true }).then(() => chrome.windows.update(t.windowId, { focused: true })).catch(() => {}) },
      mono(company), h('span', { class: 't' }, h('b', { text: company }), h('span', { text: (s.jobTitle || t.title || '') + (s.kind === 'best-effort' ? ' · Best effort' : '') })), end);
  }));
}
function followUps() {
  const now = Date.now(), list = data.applications.filter(a => isJob(a) && a.status === 'Submitted' && a.appliedAt && (now - day(a.appliedAt)) / 864e5 >= 7)
    .sort((a, b) => String(a.appliedAt).localeCompare(String(b.appliedAt))).slice(0, 3);
  $('follow-block').hidden = !list.length;
  $('follow-list').replaceChildren(...list.map(a => {
    const days = Math.round((now - day(a.appliedAt)) / 864e5);
    return h('button', { type: 'button', class: 'li', onclick: () => { setView('applications'); openDetail(a.id); } }, mono(a.company),
      h('span', { class: 't' }, h('b', { text: a.company || 'Application' }), h('span', { text: `Applied ${days} days ago · no reply yet` })), h('span', { class: 'chev', text: '›' }));
  }));
}
function chips() {
  const p = profile(); $('copy-block').hidden = !p;
  if (!p) return;
  const strip = u => String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const list = [[p.email, p.email, 'email'], [p.phone, p.phone, 'phone'], [p.linkedin, 'LinkedIn URL', 'LinkedIn URL'], [p.github, 'GitHub', 'GitHub URL'], [p.portfolio, strip(p.portfolio || ''), 'website'],
    [p.summary, 'Short bio', 'bio'], [[p.address, p.city, p.state, p.postalCode].filter(Boolean).join(', '), 'Address', 'address']].filter(([v]) => v);
  $('chips').replaceChildren(...list.map(([value, label, name]) => h('button', { type: 'button', class: 'chip', title: String(value).slice(0, 200), 'aria-label': 'Copy ' + name, onclick: () => copy(value, name) }, h('span', { text: label }), copyIcon())));
}

// ── Today: counts you can tap, and the two settings people change most ──
function glance() {
  const apps = data.applications.filter(isJob), goal = Number(data.weeklyGoal) || 10, wk = dateKey(weekStart());
  const week = apps.filter(a => a.appliedAt && a.appliedAt >= wk && !['In progress', 'Withdrawn'].includes(a.status)).length;
  const waiting = apps.filter(a => a.status === 'Submitted').length, talking = apps.filter(a => ['Interview', 'Offer'].includes(a.status)).length;
  const go = f => { appFilter = f; detailId = ''; setView('applications'); };
  const stat = (n, label, f, cls = '') => h('button', { type: 'button', class: 'stat ' + cls, onclick: () => go(f) }, h('b', { text: String(n) }), h('span', { text: label }));
  $('glance').replaceChildren(h('div', { class: 'stats' }, stat(`${week}/${goal}`, 'this week', 'all', week >= goal ? 'done' : ''), stat(waiting, 'waiting', 'waiting'), stat(talking, talking === 1 ? 'interview' : 'interviews', 'talking', talking ? 'done' : '')));
}
function setup() {
  const p = profile(); if (!p) { $('setup').replaceChildren(); return; }
  const pick = h('select', { id: 'sp-resume', 'aria-label': 'Résumé ApplyKit fills with', onchange: e => choose(data.profiles.find(x => x.id === e.target.value)) },
    ...data.profiles.map(q => { const o = h('option', { value: q.id, text: role(q) }); o.selected = q.id === p.id; return o; }));
  const trust = status?.trust, rows = [h('label', { class: 'li', for: 'sp-resume' }, ApplyKitIcons.tile('resumes'), h('span', { class: 't' }, h('b', { text: 'Filling with' })), pick)];
  if (trust?.key) {
    const auto = h('input', { type: 'checkbox', class: 'sw', 'aria-label': 'Fill automatically on this site' }); auto.checked = Boolean(trust.auto);
    auto.onchange = async () => { try { await ApplyKitClient.request({ type: 'application:fill-trust', key: trust.key, auto: auto.checked }); toast(auto.checked ? 'Fills automatically here' : 'Asks first here'); } catch (e) { toast(e.message); auto.checked = !auto.checked; } };
    rows.push(h('label', { class: 'li' }, ApplyKitIcons.tile('auto'), h('span', { class: 't' }, h('b', { text: 'Fill automatically' }), h('span', { text: trust.platform && trust.platform !== 'Standard form' ? `on ${trust.platform} forms` : `on ${trust.key}` })), auto));
  }
  const pending = data.pendingAnswers.length;
  if (pending) rows.push(h('button', { type: 'button', class: 'li', onclick: () => openYou('answers') }, ApplyKitIcons.tile('answers'), h('span', { class: 't' }, h('b', { text: `${pending} answer${pending === 1 ? '' : 's'} to review` }), h('span', { text: 'Keep them so ApplyKit fills them next time' })), h('span', { class: 'badge', text: String(pending) })));
  $('setup').replaceChildren(h('div', { class: 'grp' }, ...rows));
}

// ── Applications: the same filters and status menu as the ApplyKit window ──
let appFilter = 'all';
const TESTS = { all: () => true, started: a => a.status === 'In progress', waiting: a => a.status === 'Submitted', talking: a => ['Interview', 'Offer'].includes(a.status), closed: a => ['Rejected', 'Withdrawn'].includes(a.status) };
async function setStatus(id, s) {
  const { applications = [] } = await chrome.storage.local.get('applications'), e = applications.find(x => x.id === id); if (!e || e.status === s) return;
  e.status = s; if (s !== 'In progress' && !e.appliedAt) e.appliedAt = dateKey(new Date()); e.updatedAt = new Date().toISOString();
  await chrome.storage.local.set({ applications }); toast('Marked ' + (STATUSES.find(([k]) => k === s)?.[1] || s));
}
function statusSelect(a) {
  const sel = h('select', { class: 'stsel', 'aria-label': `Status for ${a.company || 'application'}`, onchange: e => setStatus(a.id, e.target.value) }, ...STATUSES.map(([k, label]) => { const o = h('option', { value: k, text: label }); o.selected = k === a.status; return o; }));
  sel.dataset.tone = (STATUSES.find(([k]) => k === a.status) || STATUSES[0])[2]; return sel;
}
function renderApps() {
  const box = $('apps');
  $('view-applications').querySelector('.lt').hidden = Boolean(detailId);
  if (detailId) return renderDetail(box);
  const apps = data.applications.filter(isJob), list = apps.filter(TESTS[appFilter] || TESTS.all).sort((a, b) => String(b.appliedAt || b.startedAt || '').localeCompare(String(a.appliedAt || a.startedAt || '')));
  const chipsRow = h('div', { class: 'filters', role: 'group', 'aria-label': 'Show' }, ...[['all', 'All'], ['started', 'Started'], ['waiting', 'Waiting'], ['talking', 'Interviews'], ['closed', 'Closed']].map(([id, label]) =>
    h('button', { type: 'button', 'aria-pressed': String(appFilter === id), onclick: () => { appFilter = id; renderApps(); } }, label, h('span', { text: String(apps.filter(TESTS[id]).length) }))));
  const when = a => { const d = day(a.appliedAt || String(a.startedAt || '').slice(0, 10)); return d ? (dateKey(d) === dateKey(new Date()) ? 'Today' : d.toLocaleDateString(undefined, diffDays(d) < 7 ? { weekday: 'short' } : { month: 'short', day: 'numeric' })) : ''; };
  box.replaceChildren(chipsRow, list.length ? h('div', { class: 'grp' }, ...list.slice(0, 80).map(a => h('div', { class: 'li app' }, mono(a.company),
      h('button', { type: 'button', class: 't', onclick: () => openDetail(a.id) }, h('b', { text: a.company || 'Unknown company' }), h('span', { text: [a.jobTitle, when(a)].filter(Boolean).join(' · ') })), statusSelect(a))))
    : h('div', { class: 'grp' }, h('div', { class: 'empty' }, h('b', { text: apps.length ? 'Nothing here' : 'No applications yet' }), h('span', { text: apps.length ? 'Try another filter.' : 'Each application you fill appears here, with exactly what you sent.' }))),
    h('button', { type: 'button', class: 'li grp', onclick: () => openYou('applications') }, ApplyKitIcons.tile('applications'), h('span', { class: 't' }, h('b', { text: 'Open in ApplyKit' }), h('span', { text: 'Notes, export, weekly goal' })), h('span', { class: 'chev', text: '›' })));
}
const diffDays = d => (Date.now() - d) / 864e5;
function openDetail(id) { detailId = id; if (view !== 'applications') setView('applications'); render(); window.scrollTo(0, 0); }
function renderDetail(box) {
  const a = data.applications.find(x => x.id === detailId); if (!a) { detailId = ''; return renderApps(); }
  const flow = [['In progress', 'Started'], ['Submitted', 'Applied'], ['Interview', 'Interview'], ['Offer', 'Offer']], at = flow.findIndex(([k]) => k === a.status), ended = ['Rejected', 'Withdrawn'].includes(a.status);
  const snap = a.snapshot;
  box.replaceChildren(
    h('button', { type: 'button', class: 'back', text: '‹ Applications', onclick: () => { detailId = ''; render(); } }),
    h('div', { class: 'grp pad' }, h('div', { class: 'head' }, mono(a.company, true), h('div', { class: 't' }, h('b', { text: a.company || 'Application' }), h('span', { text: a.jobTitle || '' }))),
      h('div', { class: 'note', text: [a.appliedAt ? 'Applied ' + day(a.appliedAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : 'Not sent yet', a.platform].filter(Boolean).join(' · ') }),
      h('div', { class: 'track' + (ended ? ' ended' : ''), role: 'group', 'aria-label': 'Status' }, ...flow.map(([k, label], i) => h('button', { type: 'button', class: i < at ? 'done' : i === at ? 'now' : '', 'aria-pressed': String(i === at), text: label, onclick: () => setStatus(a.id, k) }))),
      h('div', { class: 'ends' }, ...[['Rejected', 'Closed'], ['Withdrawn', 'Withdrawn']].map(([k, label]) => h('button', { type: 'button', class: 'btn ' + (a.status === k ? '' : 'quiet'), text: label, onclick: () => setStatus(a.id, k) })),
        a.url ? h('a', { href: a.url, target: '_blank', rel: 'noopener', text: 'Posting ↗', style: 'margin-left:auto;align-self:center' }) : null)),
    h('h2', { class: 'wk', text: 'What you sent' }),
    h('div', { class: 'grp' }, h('div', { class: 'kv' }, h('span', { text: 'Résumé' }), h('b', { text: [a.profileName ? role({ name: a.profileName }) : '', snap?.resume || a.resumeName].filter(Boolean).join(' · ') || '—' })),
      ...(snap?.answers?.length ? snap.answers.slice(0, 60).map(x => h('div', { class: 'kv' }, h('span', { text: x.q }), h('b', { text: x.a }))) : [h('div', { class: 'empty' }, h('span', { text: a.appliedAt ? 'Answers are kept for applications sent with ApplyKit 2.1 or later.' : 'Answers are saved when you submit.' }))])));
}

// One You tab: reuse it if it is already open, so the side panel never piles up tabs.
async function openYou(hash) {
  const base = chrome.runtime.getURL('you.html'), url = base + (hash ? '#' + hash : '');
  const [existing] = await chrome.tabs.query({ url: base + '*' }).catch(() => []);
  if (existing) { await chrome.tabs.update(existing.id, { url, active: true }); await chrome.windows.update(existing.windowId, { focused: true }).catch(() => {}); }
  else await chrome.tabs.create({ url });
}
async function choose(q) {
  if (q.id === data.selectedProfile) return;
  await chrome.storage.local.set({ selectedProfile: q.id });
  if (tab?.id && status && status.kind !== 'offer') await send(tab.id, { type: 'applykit:use-profile', profileId: q.id });
  toast('Using ' + role(q));
}

// ── data ──
async function load() {
  const got = await chrome.storage.local.get(['profiles', 'selectedProfile', 'applications', 'pendingAnswers', 'resumeSelections', 'weeklyGoal']);
  data = { profiles: got.profiles || [], selectedProfile: got.selectedProfile || '', applications: got.applications || [], pendingAnswers: got.pendingAnswers || [], resumeSelections: got.resumeSelections || {}, weeklyGoal: got.weeklyGoal };
  try { resumes = await ApplyKitClient.request({ type: 'resume:list' }); } catch { resumes = []; }
}
async function refresh() {
  [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  status = tab?.id && /^https?:/.test(tab.url || '') ? await send(tab.id, { type: 'applykit:auto-status' }) : null;
  if (status && !status.kind && !status.filled && !status.profile) status = null;
  render();
  if (view === 'today') openTabs().catch(() => {});
}
function render() {
  if (view === 'today') { pageCard(); glance(); setup(); followUps(); chips(); }
  else renderApps();
}
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && ['profiles', 'selectedProfile', 'applications', 'pendingAnswers', 'resumeSelections', 'weeklyGoal'].some(k => changes[k])) load().then(render); });
chrome.tabs.onActivated.addListener(refresh);
chrome.tabs.onUpdated.addListener((id, change) => { if (id === tab?.id && (change.status === 'complete' || change.url)) refresh(); });
function poll() { clearInterval(timer); if (!document.hidden) timer = setInterval(refresh, 2000); }
document.addEventListener('visibilitychange', poll);
(async () => {
  $('open-app').append(ApplyKitIcons.tile('settings')); $('open-app').onclick = () => openYou('');
  try { const v = sessionStorage.getItem('applykit:view'); if (v && v !== view && v !== 'you') { view = v; for (const b of document.querySelectorAll('.seg button')) b.setAttribute('aria-selected', String(b.dataset.view === view)); for (const s of document.querySelectorAll('.view')) s.hidden = s.id !== 'view-' + view; } } catch {}
  await load(); await refresh(); poll();
})();
