// You: one page for your story and the facts employers ask about. Every row edits in place and saves as you go; an
// Undo toast follows each change. Shared facts (where you can work, what you're looking for, privacy) are saved once
// for every résumé version. Résumés open as a drill-down in this same tab (resume-editor.js), never another page.
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const COUNTRIES = ['Canada', 'United States', 'United Kingdom', 'Australia', 'Germany', 'India', 'France', 'Ireland', 'Netherlands', 'Singapore', 'Japan', 'Mexico', 'Spain', 'New Zealand', 'China'];
// Every field label carries a small coloured icon tile, so a long form reads at a glance instead of as a wall of text.
const FIELD_ICON = {
  email: ['#0E8A86', '#E5F6F5', ['M2 4h12v8.5H2z', 'M2.5 4.5L8 9l5.5-4.5']], phone: ['#12895A', '#E8F6EF', ['M5 1.8h6a1 1 0 011 1v10.4a1 1 0 01-1 1H5a1 1 0 01-1-1V2.8a1 1 0 011-1z', 'M7 12h2']],
  city: ['#12895A', '#E8F6EF', ['M8 14.5s4.5-4 4.5-7.5a4.5 4.5 0 00-9 0c0 3.5 4.5 7.5 4.5 7.5z', 'M8 8.6a1.6 1.6 0 100-3.2 1.6 1.6 0 000 3.2z']],
  linkedin: ['#3366F0', '#EEF3FF', ['M6.5 9.5l3-3', 'M7 4.5l1.3-1.3a2.5 2.5 0 013.5 3.5L10.5 8', 'M9 11.5l-1.3 1.3a2.5 2.5 0 01-3.5-3.5L5.5 8']],
  salary: ['#C26A12', '#FFF3E5', ['M8 14.5a6.5 6.5 0 100-13 6.5 6.5 0 000 13z', 'M10 6c-.4-.7-1.1-1-2-1-1.1 0-2 .6-2 1.5C6 8.6 10 7.6 10 9.7c0 .9-.9 1.5-2 1.5-.9 0-1.7-.4-2-1', 'M8 4v1M8 11.2v1']],
  style: ['#6B4CD6', '#F2EFFF', ['M2.5 7.5L8 3l5.5 4.5V14h-11z', 'M6.5 14v-4h3v4']], start: ['#12895A', '#E8F6EF', ['M2.5 3.5h11v10h-11z', 'M2.5 6.5h11', 'M5.5 2v3M10.5 2v3']],
  type: ['#3366F0', '#EEF3FF', ['M2 5h12v8.5H2z', 'M5.5 5V3.2h5V5', 'M2 9h12']], private: ['#4A4F5A', '#EFF1F4', ['M3.5 7h9v7h-9z', 'M5.5 7V5a2.5 2.5 0 015 0v2']],
};
function fieldTile(kind) {
  const [fg, bg, paths] = FIELD_ICON[kind] || FIELD_ICON.private, s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true');
  for (const d of paths) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); }
  return h('span', { class: 'ftile', style: `--fc:${fg};--fb:${bg}` }, s);
}
const fk = (kind, label) => h('span', { class: 'fk' }, fieldTile(kind), h('span', { text: label }));
const flagOf = name => globalThis.ApplyKitFlags?.el(name, 22) || h('span', { class: 'ftile', style: '--fc:#3366F0;--fb:#EEF3FF', text: '◎' });
const FIXED_PRIVATE = ['SEX', 'GENDER', 'GENDER_IDENTITY', 'SEXUAL_ORIENTATION', 'LGBTQ_IDENTIFICATION'];
const DEMO_LABEL = { SEX: 'Sex', GENDER: 'Gender', GENDER_IDENTITY: 'Gender identity', SEXUAL_ORIENTATION: 'Sexual orientation', LGBTQ_IDENTIFICATION: 'LGBTQ+', VETERAN_STATUS: 'Veteran status', PROTECTED_VETERAN_STATUS: 'Protected veteran', MILITARY_SERVICE: 'Military service', DISABILITY_STATUS: 'Disability', RACE_ETHNICITY: 'Race / ethnicity', HISPANIC_LATINO: 'Hispanic or Latino', VISIBLE_MINORITY: 'Visible minority', INDIGENOUS_IDENTIFICATION: 'Indigenous identity', PRONOUNS: 'Pronouns', AGE_RANGE: 'Age range' };
let S = { profiles: [], selectedProfile: '', applicationPreferences: undefined, applications: [], pendingAnswers: [], fillTrust: {}, workdayAccount: null, resumeSelections: {} };
let resumes = [], open = '', answersTab = 'review', answerQuery = '';

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v; else if (k === 'value') el.value = v; else if (k === 'checked') el.checked = v; else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
  return el;
}
function check() {
  const box = h('span', { class: 'check', 'aria-hidden': 'true' }), s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 10 10'); p.setAttribute('d', 'M2 5.2l2 2 4-4.4'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#fff'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linecap', 'round');
  s.append(p); box.append(s); return box;
}
// One name per résumé, everywhere: the one you chose, or one read from its file name (profile-match.js).
const role = p => ApplyKitProfileMatch.label(p);
const profile = () => S.profiles.find(p => p.id === S.selectedProfile) || S.profiles[0] || null;
const prefs = () => ApplyKitPolicy.effective(S.applicationPreferences, profile() || {});
// A pane's title carries its sidebar tile, like a System Settings pane; sections inside a pane have plain titles.
const PANE_TITLE = { 'History': 'applications', 'Résumés': 'resumes', 'Answers': 'answers', 'Compare résumés': 'resumes' };
const tile = (name, size) => globalThis.ApplyKitIcons ? ApplyKitIcons.tile(name, size) : null;
const head = (title, action) => PANE_TITLE[title]
  ? h('div', { class: 'sh pane-title' }, h('div', { class: 'ttl' }, tile(PANE_TITLE[title], 'lg'), h('h1', { text: title })), action || null)
  : h('div', { class: 'sh' }, h('div', { class: 'ttl' }, h('h2', { text: title })), action || null);
// One way to add anything: a ⊕ row at the end of its list.
const addRow = (text, onclick, id) => h('button', { type: 'button', class: 'li add', id, onclick }, h('span', { class: 'plus', 'aria-hidden': 'true', text: '+' }), h('span', { class: 't' }, h('b', { text })));
// Inline editors save as you change them (with Undo), so they only need a way to close.
const doneBtn = onclick => h('button', { type: 'button', class: 'btn quiet', text: 'Done', onclick });
const link = (text, onclick) => h('button', { type: 'button', class: 'link', text, onclick });
const yesNo = v => v === true ? 'Yes' : v === false ? 'No' : '';
const monthYear = v => { const m = /^(\d{4})(?:-(\d{2}))?/.exec(v || ''); return m ? (m[2] ? new Date(+m[1], +m[2] - 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : m[1]) : ''; };

// ── toast with Undo ──
let toastTimer;
function toast(text, undo) {
  const t = $('toast'); t.replaceChildren(...[h('span', { text }), undo ? h('button', { type: 'button', text: 'Undo', onclick: async () => { t.classList.remove('show'); await undo(); toast('Undone'); } }) : null].filter(Boolean));
  t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), undo ? 5000 : 1800);
}

// ── saving shared facts: written once for every résumé version ──
// Technology names contain dots ("Node.js"), so their paths are split explicitly.
const parts = path => path.startsWith('technicalExperience.') && path.endsWith('.years') ? ['technicalExperience', path.slice(20, -6), 'years'] : path.split('.');
const pathGet = (o, path) => parts(path).reduce((x, k) => x?.[k], o);
function pathSet(o, path, value) { const ks = parts(path); let c = o; for (const k of ks.slice(0, -1)) c = c[k] = c[k] && typeof c[k] === 'object' ? c[k] : {}; if (value === undefined) delete c[ks.at(-1)]; else c[ks.at(-1)] = value; }
async function saveShared(changes, label) {
  const before = await chrome.storage.local.get(['applicationPreferences', 'profiles']);
  const global = JSON.parse(JSON.stringify(before.applicationPreferences || ApplyKitPolicy.defaults()));
  const profiles = JSON.parse(JSON.stringify(before.profiles || []));
  for (const [path, value] of Object.entries(changes)) {
    pathSet(global, path, value);
    // A résumé version's own copy of a shared fact would hide the new value: the shared fact wins everywhere.
    for (const p of profiles) if (p.applicationPreferences && pathGet(p.applicationPreferences, path) !== undefined) pathSet(p.applicationPreferences, path, undefined);
  }
  global.finalSubmission = 'manual';
  await chrome.storage.local.set({ applicationPreferences: global, profiles });
  toast(label, async () => { await chrome.storage.local.set({ applicationPreferences: before.applicationPreferences ?? ApplyKitPolicy.defaults(), profiles: before.profiles || [] }); });
}

// ── Home: today at a glance. Counts you can tap, what needs you, recent applications, and the résumé in use. ──
const jobs = () => S.applications.filter(a => !NOT_A_JOB.test(String(a.jobTitle || '').trim()));
function renderOverview() {
  const p = profile(), box = $('overview');
  if (!p) { box.replaceChildren(h('div', { class: 'grp pad' }, h('b', { text: 'Start with your résumé.' }), h('span', { class: 'note', text: 'Drop a PDF and ApplyKit learns your story in under a minute.' }), h('div', {}, h('button', { type: 'button', class: 'btn', text: 'Add a résumé', onclick: openAdd })))); return; }
  const all = jobs(), goal = Number(S.weeklyGoal) || 10, week = all.filter(a => a.appliedAt && a.appliedAt >= weekStart() && !['In progress', 'Withdrawn'].includes(a.status)).length;
  const waiting = all.filter(a => a.status === 'Submitted').length, talking = all.filter(a => ['Interview', 'Offer'].includes(a.status)).length, pending = S.pendingAnswers.length;
  const hour = new Date().getHours(), hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const show = filter => { appFilter = filter; go('applications'); };
  const stat = (value, label, sub, onclick, extra, tone = '') => h('button', { type: 'button', class: 'stat ' + tone, onclick }, extra || null, h('b', { text: String(value) }), h('span', { text: label }), sub ? h('small', { text: sub }) : null);
  const recent = [...all].sort((a, b) => String(appDay(b)).localeCompare(String(appDay(a)))).slice(0, 5);
  const pick = h('select', { id: 'home-resume', 'aria-label': 'Résumé ApplyKit fills with', onchange: e => setDefault(S.profiles.find(x => x.id === e.target.value)) },
    ...S.profiles.map(x => { const o = h('option', { value: x.id, text: role(x) }); o.selected = x.id === p.id; return o; }));
  box.replaceChildren(
    h('div', { class: 'hello' }, h('h1', { text: `${hello}, ${p.preferredName || p.firstName || role(p)}` }), h('p', { text: new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) })),
    h('div', { class: 'stats' },
      stat(week, 'applied this week', week >= goal ? `Goal of ${goal} reached` : `${goal - week} to reach ${goal}`, () => show('all'), h('span', { class: 'ring-goal', style: `--p:${Math.min(1, week / goal)}`, 'aria-hidden': 'true' }), week >= goal ? 'done' : ''),
      stat(waiting, 'waiting to hear back', '', () => show('waiting')),
      stat(talking, talking === 1 ? 'interview' : 'interviews', '', () => show('talking'), null, talking ? 'good' : ''),
      stat(pending, pending === 1 ? 'answer to review' : 'answers to review', '', () => go('answers'), null, pending ? 'warn' : '')),
    ...homeCards(),
    h('section', { class: 'sec' }, head('Recent applications', link('All applications', () => show('all'))),
      h('div', { class: 'grp' }, ...(recent.length ? recent.map(appRow) : [h('div', { class: 'empty', text: 'No applications yet. Open any job application and tap Fill.' })]))),
    h('div', { class: 'grp' }, h('label', { class: 'li', for: 'home-resume' }, tile('resumes'), h('span', { class: 't' }, h('b', { text: 'Filling with' }), h('span', { text: 'The résumé ApplyKit attaches and answers from' })), pick)));
}
// Home: what needs you, with the action right on the row, so most visits end here.
function homeCards() {
  const pending = S.pendingAnswers.slice(0, 3), now = Date.now();
  const quiet = S.applications.filter(a => a.status === 'Submitted' && a.appliedAt && (now - new Date(a.appliedAt + 'T12:00:00')) / 864e5 >= 14).sort((a, b) => String(a.appliedAt).localeCompare(String(b.appliedAt))).slice(0, 3);
  const goal = Number(S.weeklyGoal) || 10, week = S.applications.filter(a => a.appliedAt && a.appliedAt >= weekStart() && !['In progress', 'Withdrawn'].includes(a.status)).length;
  const rows = [
    ...pending.map(a => h('div', { class: 'li' }, tile('answers'), h('span', { class: 't' }, h('b', { text: `${a.question} · ${a.answer}`, title: `${a.question}\n${a.answer}` }), h('span', { text: a.learnedFrom ? `You typed this on ${a.learnedFrom}. Keep it for next time?` : 'From a recent application. Keep it for next time?' })),
      h('button', { type: 'button', class: 'btn quiet', text: 'Discard', onclick: () => resolvePending(a, false) }), h('button', { type: 'button', class: 'btn', text: 'Keep', onclick: () => resolvePending(a, true) }))),
    ...quiet.map(a => h('div', { class: 'li' }, tile('follow'), h('a', { class: 't', href: '#application/' + encodeURIComponent(a.id), style: 'color:inherit' }, h('b', { text: `${a.company || 'An application'}: no reply in ${Math.round((now - new Date(a.appliedAt + 'T12:00:00')) / 864e5)} days` }), h('span', { text: 'Heard back? Update it here.' })), statusSelect(a)))];
  const more = S.pendingAnswers.length - pending.length;
  if (!rows.length) return [];
  return [h('section', { class: 'sec' }, head('Needs your attention'), h('div', { class: 'grp' }, ...rows,
      more > 0 ? h('a', { class: 'li', href: '#answers' }, h('span', { class: 't' }, h('b', { text: `${more} more answer${more === 1 ? '' : 's'} to review` })), h('span', { class: 'chev', text: '›' })) : null))];
}

// ── About you: the card at the top of the sidebar. Who you are, then the facts employers ask about. ──
function renderAbout() {
  const p = profile(), box = $('about-head');
  if (!p) { box.replaceChildren(); return; }
  const avatar = h('div', { class: 'avatar', 'aria-hidden': 'true', text: p.photo ? '' : (([p.firstName, p.lastName].filter(Boolean).map(n => n[0]).join('')) || role(p)[0]).toUpperCase() });
  if (p.photo) avatar.style.backgroundImage = `url("${p.photo}")`;
  box.replaceChildren(h('div', { class: 'id' }, avatar, h('div', { class: 't' }, h('h1', { text: [p.preferredName || p.firstName, p.lastName].filter(Boolean).join(' ') || role(p) }),
    h('div', { text: [p.jobTitle, [p.city, p.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ') }),
    h('small', { text: 'Your contact details are the same in every résumé.' }))),
    // Contact is about you, not about a résumé: edit it right here; it updates every résumé.
    h('div', { class: 'grp', 'data-live-edit': '' }, ...[['email', 'Email', 'email'], ['phone', 'Phone', 'tel'], ['city', 'City', 'text'], ['linkedin', 'LinkedIn', 'url']].map(([k, l, type]) => {
      const input = h('input', { id: 'about-' + k, type, value: p[k] || '', placeholder: k === 'linkedin' ? 'https://linkedin.com/in/…' : 'Add', 'aria-label': l });
      input.addEventListener('change', () => { const v = input.value.trim(); if (k === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { input.setAttribute('aria-invalid', 'true'); toast('That email looks incomplete'); return; } input.removeAttribute('aria-invalid'); saveContact(k, v, l, p[k]); });
      return h('label', { class: 'fact', for: 'about-' + k }, fk(k, l), input, h('span'));
    })));
  const facts = $('facts'), keep = facts.querySelector('.bankwrap');
  if (!keep) facts.replaceChildren(head('All facts', null), bankBox());
  else ApplyKitAnswerBank.render(keep, { h, prefs, profile, saveShared, saveProfiles, toast, tile, keepFocus });
}

// Shared contact facts update every résumé that still had the old value (a résumé with its own value keeps it).
async function saveContact(key, value, label, old) {
  const { profiles = [] } = await chrome.storage.local.get('profiles'), before = JSON.parse(JSON.stringify(profiles)); let n = 0;
  for (const p of profiles) if (String(p[key] ?? '') === String(old ?? '') && String(p[key] ?? '') !== value) { p[key] = value; p.updatedAt = Date.now(); n++; }
  if (!n) return;
  await chrome.storage.local.set({ profiles }); toast(`${label} saved${n > 1 ? ` in ${n} résumés` : ''}`, () => chrome.storage.local.set({ profiles: before }));
}

// ── Résumés: a table. Real first pages, your own order, the numbers that matter (sent, interviews, what's missing). ──
const FM = globalThis.ApplyKitFillModel, PM = globalThis.ApplyKitProfileMatch, TH = globalThis.ApplyKitThumbs;
let compareSel = [], sortBy = 'order', sortDir = 1, fitQuery = '', fitJob = null, fitBusy = false;
const fileFor = p => { const id = S.resumeSelections?.[p.id] ?? p.resumeId; return resumes.find(r => r.id === id) || null; };
const sentHistory = () => S.applications.filter(a => a.profileId && a.jobTitle && a.status && !['In progress', 'Withdrawn'].includes(a.status)).map(a => ({ title: a.jobTitle, profileId: a.profileId, kind: 'sent', at: a.appliedAt || a.updatedAt }));
const middleCut = (s, n = 36) => { s = String(s || ''); return s.length <= n ? s : s.slice(0, Math.ceil(n * .55)) + '…' + s.slice(-Math.floor(n * .45 - 1)); };
const stats = p => ({ sent: S.applications.filter(a => a.profileId === p.id && !['In progress', 'Withdrawn'].includes(a.status)).length, talks: S.applications.filter(a => a.profileId === p.id && ['Interview', 'Offer'].includes(a.status)).length });
async function moveProfile(id, d) {
  const before = S.profiles, i = before.findIndex(p => p.id === id), j = i + d; if (i < 0 || j < 0 || j >= before.length) return;
  const next = [...before]; [next[i], next[j]] = [next[j], next[i]];
  await chrome.storage.local.set({ profiles: next }); toast(`Moved ${role(before[i])} ${d < 0 ? 'up' : 'down'}`, () => chrome.storage.local.set({ profiles: before }));
}
function renderResumes() {
  compareSel = compareSel.filter(id => S.profiles.some(p => p.id === id));
  const job = fitJob, ranked = job ? PM.rank(S.profiles, job.title || '', sentHistory()) : [], win = job ? PM.decide({ profiles: S.profiles, defaultId: S.selectedProfile, title: job.title || '', applications: S.applications }).profile : null;
  const kw = job?.text ? FM.keywords(job.text, S.profiles) : null;
  const keyOf = { name: p => role(p).toLowerCase(), sent: p => stats(p).sent, talks: p => stats(p).talks };
  const list = sortBy === 'order' ? [...S.profiles] : [...S.profiles].sort((a, b) => { const x = keyOf[sortBy](a), y = keyOf[sortBy](b); return (x < y ? -1 : x > y ? 1 : 0) * sortDir; });
  const th = (label, key, cls = '') => key ? h('th', { class: cls, 'aria-sort': sortBy === key ? (sortDir > 0 ? 'ascending' : 'descending') : 'none' },
    h('button', { type: 'button', class: 'sort', onclick: () => { if (sortBy === key) { if (sortDir === (key === 'name' ? -1 : 1)) { sortBy = 'order'; sortDir = 1; } else sortDir = -sortDir; } else { sortBy = key; sortDir = key === 'name' ? 1 : -1; } renderResumes(); } }, label, h('span', { class: 'arr', 'aria-hidden': 'true', text: sortBy === key ? (sortDir > 0 ? '↑' : '↓') : '' }))) : h('th', { class: cls }, label);
  const row = (p, i) => {
    const { sent, talks } = stats(p), r = FM.readiness(p, Boolean(fileFor(p))), on = compareSel.includes(p.id), f = fileFor(p);
    const fit = job ? FM.fit(p, S.profiles, job.title || '', sentHistory()) : null, k = kw?.by[p.id];
    const open = e => { if (e.target.closest('input,button,a')) return; go('resume/' + encodeURIComponent(p.id)); };
    return h('tr', { class: (win && p.id === win.id ? 'win' : '') + (on ? ' sel' : ''), onclick: open },
      h('td', { class: 'c-check' }, h('input', { type: 'checkbox', checked: on, 'aria-label': `Select ${role(p)} to compare`, onchange: e => { compareSel = e.target.checked ? [...compareSel, p.id].slice(-2) : compareSel.filter(x => x !== p.id); renderResumes(); } })),
      h('td', { class: 'c-thumb' }, TH.img(f ? f.id : '', 'sm', f ? `First page of ${f.name}` : '')),
      h('td', { class: 'c-name' }, h('a', { href: `#resume/${encodeURIComponent(p.id)}`, text: role(p) }), p.id === S.selectedProfile ? h('span', { class: 'tag', text: 'Default' }) : null,
        win && p.id === win.id ? h('span', { class: 'tag action', text: '✦ Would be sent' }) : null,
        fit?.summary ? h('small', { text: fit.summary }) : null,
        k && kw.asked.length ? h('small', { class: 'kw' }, ...k.has.map(x => h('span', { class: 'has', text: x })), ...k.lacks.map(x => h('span', { class: 'lacks', text: x }))) : null),
      h('td', { class: 'c-file', title: f?.name || '' }, f ? middleCut(f.name) : h('span', { class: 'muted', text: 'No file' })),
      h('td', { class: 'num' }, String(sent)), h('td', { class: 'num' }, String(talks)),
      h('td', { class: 'c-miss' }, r.missing.length ? h('span', { title: r.missing.join(', '), text: r.missing.slice(0, 2).join(', ') + (r.missing.length > 2 ? ` +${r.missing.length - 2}` : '') }) : h('span', { class: 'muted', text: '—' })),
      h('td', { class: 'c-move' }, sortBy === 'order' ? [h('button', { type: 'button', class: 'mv', 'aria-label': `Move ${role(p)} up`, disabled: i === 0, text: '↑', onclick: () => moveProfile(p.id, -1) }), h('button', { type: 'button', class: 'mv', 'aria-label': `Move ${role(p)} down`, disabled: i === list.length - 1, text: '↓', onclick: () => moveProfile(p.id, 1) })] : null));
  };
  const cmp = h('button', { type: 'button', class: 'btn quiet', disabled: compareSel.length !== 2, title: compareSel.length === 2 ? '' : 'Select two résumés to compare', text: 'Compare', onclick: () => go(`compare/${encodeURIComponent(compareSel[0])}/${encodeURIComponent(compareSel[1])}`) });
  const box = $('resumes'), keep = document.activeElement?.id === 'fit-q';
  box.replaceChildren(
    h('div', { class: 'sh pane-title' }, h('div', { class: 'ttl' }, h('h1', { text: 'Résumés' })), h('div', { class: 'rtools' }, cmp, h('button', { type: 'button', class: 'btn', text: 'New résumé', onclick: openAdd }))),
    S.profiles.length > 1 ? fitField(job, win, kw) : null,
    S.profiles.length ? h('div', { class: 'grp tablewrap' }, h('table', { class: 'rtable' },
      h('thead', {}, h('tr', {}, h('th', { class: 'c-check' }, h('span', { class: 'sr', text: 'Select' })), h('th', { class: 'c-thumb' }, h('span', { class: 'sr', text: 'First page' })), th('Name', 'name'), th('File'), th('Sent', 'sent', 'num'), th('Interviews', 'talks', 'num'), th('Missing'), h('th', { class: 'c-move' }, h('span', { class: 'sr', text: 'Order' })))),
      h('tbody', {}, ...list.map(row)))) : h('div', { class: 'grp' }, h('div', { class: 'empty' }, h('p', { text: 'Add your first résumé. ApplyKit reads it and fills applications from it.' }), h('button', { type: 'button', class: 'btn', text: 'Add a résumé', onclick: openAdd }))),
    h('p', { class: 'small', text: sortBy === 'order' ? 'This is your order everywhere ApplyKit lists résumés. ✦ marks the one it recommends for a job.' : 'Sorted by ' + { name: 'name', sent: 'applications sent', talks: 'interviews' }[sortBy] + '. Select the column again to go back to your order.' }));
  if (keep) { const i = $('fit-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
// Which résumé fits? A job title, a link to a posting, or the pasted description.
function fitField(job, win, kw) {
  const input = h('textarea', { id: 'fit-q', rows: '1', placeholder: 'Which résumé fits? Type a job title, paste a link or a job description.', 'aria-label': 'Job title, link or description to test', spellcheck: 'false' });
  input.value = fitQuery;
  const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; };
  let t = 0;
  input.addEventListener('input', () => { fitQuery = input.value; grow(); clearTimeout(t); t = setTimeout(runFit, 350); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); clearTimeout(t); runFit(); } if (e.key === 'Escape') { fitQuery = ''; fitJob = null; renderResumes(); } });
  setTimeout(grow, 0);
  const result = fitBusy ? h('p', { class: 'small', text: 'Reading the posting…' })
    : job?.error ? h('p', { class: 'small err', text: job.error })
    : job && win ? h('p', { class: 'fit-line' }, 'ApplyKit would send ', h('b', { text: role(win) }), job.title ? ` for “${job.title}”` : '', '.',
      kw?.asked.length ? h('span', { class: 'small' }, ` The posting asks for ${kw.asked.join(', ')}.`) : null) : null;
  return h('div', { class: 'fitbox' }, h('label', { class: 'fitfield', for: 'fit-q' }, input), result);
}
async function runFit() {
  const q = fitQuery.trim();
  if (!q) { fitJob = null; renderResumes(); return; }
  if (/^https?:\/\/\S+$/.test(q)) {
    fitBusy = true; renderResumes();
    try {
      const res = await fetch(q, { credentials: 'omit' }); if (!res.ok) throw new Error(`The site answered ${res.status}.`);
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      let title = '';
      for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) { try { const j = [].concat(JSON.parse(s.textContent)); const post = j.find(x => x && /JobPosting/i.test(x['@type'])); if (post?.title) { title = post.title; break; } } catch {} }
      title ||= doc.querySelector('meta[property="og:title"]')?.content || doc.querySelector('h1')?.textContent || doc.title || '';
      doc.querySelectorAll('script,style,noscript').forEach(n => n.remove());
      fitJob = { title: title.replace(/\s+/g, ' ').trim().slice(0, 140), text: (doc.body?.textContent || '').replace(/\s+/g, ' ').slice(0, 60000) };
    } catch (e) { fitJob = { error: `Couldn't read that page (${e.message.replace(/\.$/, '')}). Paste the job description instead.` }; }
    fitBusy = false; renderResumes(); return;
  }
  // A long paste is a description: its first line is usually the title.
  const long = q.length > 120 || q.includes('\n');
  fitJob = long ? { title: q.split('\n').map(x => x.trim()).find(Boolean)?.slice(0, 140) || '', text: q } : { title: q, text: '' };
  renderResumes();
}

// ── Compare two résumés: side by side; only the changed words are marked ──
let onlyDiffs = true;
// Word-level diff (LCS) → [{ t, op: '=' | '+' | '-' }]. Long texts fall back to whole-text replacement.
function wordDiff(a, b) {
  const A = String(a || '').split(/(\s+)/), B = String(b || '').split(/(\s+)/);
  if (A.length * B.length > 250000) return [{ t: a, op: '-' }, { t: b, op: '+' }];
  const m = A.length, n = B.length, L = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < m && j < n) { if (A[i] === B[j]) { out.push({ t: A[i], op: '=' }); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: A[i++], op: '-' }); else out.push({ t: B[j++], op: '+' }); }
  while (i < m) out.push({ t: A[i++], op: '-' }); while (j < n) out.push({ t: B[j++], op: '+' });
  return out;
}
const side = (parts, keep) => parts.filter(p => p.op === '=' || p.op === keep).map(p => p.op === '=' || !p.t.trim() ? p.t : h('mark', { class: keep === '+' ? 'in' : 'out', text: p.t }));
function renderCompare(aId, bId) {
  const box = $('detail'), a = S.profiles.find(p => p.id === aId), b = S.profiles.find(p => p.id === bId);
  const back = h('button', { type: 'button', class: 'back', text: '‹ Résumés', onclick: () => go('resumes') });
  if (!a || !b) { box.replaceChildren(back, h('div', { class: 'grp' }, h('div', { class: 'empty', text: 'One of these résumés was deleted.' }))); return; }
  const pick = (cur, other, sideName) => h('select', { 'aria-label': sideName === 'a' ? 'Left résumé' : 'Right résumé', onchange: e => go(sideName === 'a' ? `compare/${encodeURIComponent(e.target.value)}/${encodeURIComponent(other.id)}` : `compare/${encodeURIComponent(other.id)}/${encodeURIComponent(e.target.value)}`) },
    ...S.profiles.filter(p => p.id !== other.id).map(p => { const o = h('option', { value: p.id, text: role(p) }); o.selected = p.id === cur.id; return o; }));
  const fa = fileFor(a)?.name || '', fb = fileFor(b)?.name || '';
  const workKey = e => `${e.company}|${e.title}`.toLowerCase(), eduKey = e => `${e.school}|${e.degree}`.toLowerCase();
  const entryText = e => String(e.description || (Array.isArray(e.bullets) ? e.bullets.join(' ') : '')).replace(/\s+/g, ' ').trim();
  const range = e => [monthYear(e.startDate), e.current ? 'now' : monthYear(e.endDate)].filter(Boolean).join(' – ');
  const rows = [];
  const add = (label, x, y, sub) => {
    x = String(x ?? '').replace(/\s+/g, ' ').trim(); y = String(y ?? '').replace(/\s+/g, ' ').trim();
    const same = x === y; if (same && onlyDiffs) return;
    const kind = same ? 'same' : !x ? 'add' : !y ? 'del' : 'chg', parts = same ? null : wordDiff(x, y);
    rows.push(h('div', { class: 'cmp-row ' + kind }, h('div', { class: 'lab' }, sub ? h('small', { text: sub }) : null, label),
      h('div', {}, same ? x || '—' : x ? side(parts, '-') : h('span', { class: 'muted', text: 'Not in this résumé' })),
      h('div', {}, same ? y || '—' : y ? side(parts, '+') : h('span', { class: 'muted', text: 'Not in this résumé' }))));
  };
  add('Headline', a.jobTitle, b.jobTitle); add('Summary', a.summary, b.summary);
  const sa = FM.skills(a), sb = FM.skills(b);
  add('Skills', sa.join(', '), sb.join(', '));
  for (const [kind, field, keyFn, label] of [['Experience', 'workHistory', workKey, e => [e.title, e.company].filter(Boolean).join(' · ')], ['Education', 'education', eduKey, e => [e.degree, e.school].filter(Boolean).join(' · ')]]) {
    const A = a[field] || [], B = b[field] || [], mb = new Map(B.map(e => [keyFn(e), e])), seen = new Set();
    for (const e of A) { const o = mb.get(keyFn(e)); seen.add(keyFn(e)); add(label(e), [range(e), entryText(e)].filter(Boolean).join('. '), o ? [range(o), entryText(o)].filter(Boolean).join('. ') : '', kind); }
    for (const e of B) if (!seen.has(keyFn(e))) add(label(e), '', [range(e), entryText(e)].filter(Boolean).join('. '), kind);
  }
    if (fa || fb) add('Résumé file', fa, fb); else if (!onlyDiffs) rows.push(h('div', { class: 'cmp-row same' }, h('div', { class: 'lab', text: 'Résumé file' }), h('div', { class: 'muted', text: 'Neither has a file attached.' }), h('div')));
  for (const [k, l] of [['email', 'Email'], ['phone', 'Phone'], ['linkedin', 'LinkedIn'], ['city', 'City']]) add(l, a[k], b[k], 'Contact');
  const diffs = rows.filter(r => !r.classList.contains('same')).length;
  const toggle = h('label', { class: 'inline' }, h('input', { type: 'checkbox', class: 'sw', checked: onlyDiffs, onchange: e => { onlyDiffs = e.target.checked; renderCompare(aId, bId); } }), 'Show only differences');
  box.replaceChildren(back,
    h('div', { class: 'sh pane-title' }, h('div', { class: 'ttl' }, h('h1', { text: 'Compare' })), toggle),
    h('p', { class: 'small', text: !fa && !fb ? 'Neither résumé has a file attached; this compares what ApplyKit fills from each.' : `${diffs} difference${diffs === 1 ? '' : 's'}.` }),
    h('div', { class: 'grp cmp' },
      h('div', { class: 'cmp-head' }, h('div'), ...[[a, b, 'a'], [b, a, 'b']].map(([x, y, n]) => h('div', { class: 'who' }, TH.img(fileFor(x)?.id || '', 'sm'), h('div', {}, pick(x, y, n), h('a', { class: 'link small', href: `#resume/${encodeURIComponent(x.id)}`, text: 'Open' }))))),
      ...(rows.length ? rows : [h('div', { class: 'empty', text: 'These two résumés hold the same details.' })])));
}
async function setDefault(p) {
  const before = S.selectedProfile; await chrome.storage.local.set({ selectedProfile: p.id });
  toast(`${role(p)} is now the default`, () => chrome.storage.local.set({ selectedProfile: before }));
}

// ── Story ──
function renderStory() {
  const p = profile(); if (!p) { $('story').replaceChildren(); return; }
  const work = (p.workHistory || []).slice(0, 6), edu = (p.education || []).slice(0, 4);
  const tech = Object.entries(prefs().technicalExperience || {}).filter(([, v]) => v && v.years !== null && v.years !== undefined && v.years !== '').sort((a, b) => b[1].years - a[1].years);
  const listed = String(p.technicalSkills || '').split(/[,;\n]+/).map(s => s.trim().replace(/^[^:]{2,30}:\s*/, '')).filter(Boolean).filter(s => !tech.some(([t]) => t.toLowerCase() === s.toLowerCase())).slice(0, 18);
  const edit = `#resume/${encodeURIComponent(p.id)}`;
  const range = e => [monthYear(e.startDate), e.current ? 'now' : monthYear(e.endDate)].filter(Boolean).join(' – ');
  $('story').replaceChildren(head(`Story, from ${role(p)} (your default résumé)`, h('a', { class: 'link', href: edit, text: 'Edit' })),
    h('div', { class: 'grp' }, ...work.map((e, i) => h('a', { class: 'li', href: `${edit}/work-${i}` }, h('span', { class: 't' }, h('b', { text: [e.company, e.title].filter(Boolean).join(' · ') }), h('span', { text: [range(e), e.location].filter(Boolean).join(' · ') })), h('span', { class: 'chev', text: '›' }))),
      !work.length ? h('div', { class: 'li' }, h('span', { class: 't' }, h('span', { text: 'No experience yet.' }))) : null),
    h('div', { class: 'grp' }, ...edu.map((e, i) => h('a', { class: 'li', href: `${edit}/education-${i}` }, h('span', { class: 't' }, h('b', { text: e.school || e.degree }), h('span', { text: [[e.degree, e.fieldOfStudy].filter(Boolean).join(', '), range(e)].filter(Boolean).join(' · ') })), h('span', { class: 'chev', text: '›' }))),
      !edu.length ? h('div', { class: 'li' }, h('span', { class: 't' }, h('span', { text: 'No education yet.' }))) : null),
    (tech.length || listed.length) ? h('div', { class: 'grp' }, h('div', { class: 'skills' }, ...tech.map(([t, v]) => h('span', { class: 'skill' }, t, h('b', { text: `${v.years} yr${Number(v.years) === 1 ? '' : 's'}` }))), ...listed.map(t => h('span', { class: 'skill', text: t }))),
      h('div', { class: 'li' }, h('span', { class: 't' }, h('span', { class: 'wrap', text: 'Years show professional use you confirmed. A skill on your résumé alone never becomes years of experience.' })))) : null);
}

// ── Where you can work ──
function summarizeCountry(c = {}) {
  const parts = [c.immigrationStatus, c.workAuthorized === true ? (c.requiresSponsorship ? '' : 'authorized') : c.workAuthorized === false ? 'not authorized' : '',
    c.requiresSponsorship === true ? 'needs sponsorship' : c.requiresSponsorship === false ? 'no sponsorship needed' : ''].filter(Boolean);
  return parts.join(' · ') || 'Not set';
}
function renderWork() {
  const countries = prefs().countries || {};
  const rows = [];
  for (const [name, c] of Object.entries(countries)) {
    const ok = c.workAuthorized === true && c.requiresSponsorship !== true, isOpen = open === 'country:' + name;
    rows.push(h('button', { type: 'button', class: 'fact', 'aria-expanded': String(isOpen), onclick: () => { open = isOpen ? '' : 'country:' + name; renderWork(); } },
      h('span', { class: 'fk' }, flagOf(name), h('span', { text: name })), h('span', { class: 'fv' }, h('span', { class: 'tag ' + (ok ? 'green' : 'amber'), text: ok ? 'Can work' : c.requiresSponsorship ? 'Needs sponsorship' : 'Not authorized' }), ' ', h('span', { class: 'muted2', text: c.immigrationStatus || '' })), h('span', { class: 'chev', text: isOpen ? '⌄' : '›' })));
    if (open === 'country:' + name) rows.push(countryEditor(name, c));
  }
  rows.push(open === 'country:+' ? countryEditor('', {}) : addRow('Add a country', () => { open = 'country:+'; renderWork(); }));
  $('work').replaceChildren(head('Where you can work'), h('div', { class: 'grp' }, ...rows),
    h('p', { class: 'note', style: 'margin:0 4px', text: 'For any other country, work-authorization questions are left for you. One country\'s answer is never used for another.' }));
}
function countryEditor(name, c) {
  const nameIn = h('select', { 'aria-label': 'Country' }, ...['', ...COUNTRIES].filter(n => !name || n === name).map(n => h('option', { value: n, text: n || 'Choose a country' })));
  if (name) nameIn.value = name;
  const status = h('input', { type: 'text', value: c.immigrationStatus || '', placeholder: 'e.g. Citizen, Permanent Resident, H-1B' });
  const auth = h('input', { type: 'checkbox', class: 'sw', checked: c.workAuthorized === true, 'aria-label': 'Authorized to work' });
  const spons = h('input', { type: 'checkbox', class: 'sw', checked: c.requiresSponsorship === true, 'aria-label': 'Needs sponsorship' });
  // Every change saves at once; picking a country adds it.
  const save = async () => {
    const country = nameIn.value; if (!country) return;
    if (!name) open = 'country:' + country;
    await saveShared({ [`countries.${country}`]: { ...c, immigrationStatus: status.value.trim(), workAuthorized: auth.checked, requiresSponsorship: spons.checked, futureSponsorship: spons.checked } }, name ? `Updated ${country}` : `Added ${country}`);
  };
  for (const el of [nameIn, status, auth, spons]) el.addEventListener('change', save);
  return h('div', { class: 'editor' }, h('div', { class: 'row2' }, h('label', { class: 'field' }, h('span', { text: 'Country' }), nameIn), h('label', { class: 'field' }, h('span', { text: 'Status' }), status)),
    h('div', { class: 'row2' }, h('label', {}, auth, 'Authorized to work'), h('label', {}, spons, 'Needs visa sponsorship'), h('span', { style: 'flex:1' }),
      name ? h('button', { type: 'button', class: 'btn danger', text: 'Remove', onclick: async () => { open = ''; await saveShared({ [`countries.${name}`]: undefined }, `Removed ${name}`); } }) : null,
      doneBtn(() => { open = ''; renderWork(); })));
}

// ── What you're looking for ──
function renderLooking() {
  const P = prefs(), c = P.compensation || {}, e = P.employment || {}, a = P.availability || {};
  const salary = [c.expectedRange || c.annualBaseSalary ? `${c.currency || ''} ${c.expectedRange || c.annualBaseSalary}`.trim() : '', c.minimumSalary ? `minimum ${c.minimumSalary}` : '', c.negotiable ? 'negotiable' : ''].filter(Boolean).join(' · ') || 'Decide each time';
  const style = [['remote', 'Remote'], ['hybrid', 'Hybrid'], ['onsite', 'On-site']].filter(([k]) => e[k]).map(([, l]) => l).join(', ') || 'Not set';
  const rows = [
    ['salary', 'Salary', salary, () => h('div', { class: 'editor' }, salaryEditor(c))],
    ['style', 'Work style', style + (e.willingToRelocate ? ' · open to relocating' : ''), () => styleEditor(e)],
    ['start', 'Start', a.immediate ? 'Immediately' : a.noticePeriod || 'Not set', () => startEditor(a)],
    ['type', 'Job type', [['fullTime', 'Full-time'], ['contract', 'Contract'], ['partTime', 'Part-time']].filter(([k]) => a[k]).map(([, l]) => l).join(', ') || 'Not set', () => typeEditor(a)],
  ];
  $('looking').replaceChildren(head("What you're looking for"), h('div', { class: 'grp' }, ...rows.flatMap(([key, k, v, editor]) => [
    h('button', { type: 'button', class: 'fact', 'aria-expanded': String(open === key), onclick: () => { open = open === key ? '' : key; renderLooking(); } }, fk(key, k), h('span', { class: 'fv', text: v }), h('span', { class: 'chev', text: open === key ? '⌄' : '›' })),
    open === key ? editor() : null])));
}
function salaryEditor(c) {
  const cur = h('select', { 'aria-label': 'Currency' }, ...['CAD', 'USD', 'GBP', 'EUR', 'AUD', 'INR'].map(x => h('option', { value: x, text: x }))); cur.value = c.currency || 'CAD';
  const range = h('input', { type: 'text', value: c.expectedRange || '', placeholder: 'e.g. 180,000–210,000' });
  const min = h('input', { type: 'text', value: c.minimumSalary || '', placeholder: 'Optional' });
  const neg = h('input', { type: 'checkbox', class: 'sw', checked: c.negotiable !== false, 'aria-label': 'Negotiable' });
  const save = () => saveShared({ 'compensation.currency': cur.value, 'compensation.expectedRange': range.value.trim() || undefined, 'compensation.minimumSalary': min.value.trim() || undefined, 'compensation.negotiable': neg.checked }, 'Salary saved');
  for (const el of [cur, range, min, neg]) el.addEventListener('change', save);
  const frag = document.createDocumentFragment();
  frag.append(h('div', { class: 'row2' }, h('label', { class: 'field', style: 'flex:0 0 90px;min-width:90px' }, h('span', { text: 'Currency' }), cur), h('label', { class: 'field' }, h('span', { text: 'Expected' }), range), h('label', { class: 'field' }, h('span', { text: 'Minimum' }), min)),
    h('div', { class: 'row2' }, h('label', {}, neg, 'Negotiable'), h('span', { class: 'small', style: 'flex:1', text: 'Left blank, salary questions wait for you in Review.' }), doneBtn(() => { open = ''; renderLooking(); })));
  return frag;
}
function styleEditor(e) {
  const pick = { ...e };
  const chips = [['remote', 'Remote'], ['hybrid', 'Hybrid'], ['onsite', 'On-site'], ['willingToRelocate', 'Open to relocating']].map(([k, l]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(Boolean(pick[k])), text: l, onclick: async ev => { pick[k] = !pick[k]; ev.target.setAttribute('aria-pressed', String(pick[k])); await saveShared({ ['employment.' + k]: pick[k] }, `${l}: ${pick[k] ? 'yes' : 'no'}`); } }));
  return h('div', { class: 'editor' }, h('div', { class: 'chips' }, ...chips));
}
function startEditor(a) {
  const notice = h('input', { type: 'text', value: a.noticePeriod || '', placeholder: 'e.g. 2 weeks' });
  const now = h('input', { type: 'checkbox', class: 'sw', checked: a.immediate === true, 'aria-label': 'Can start immediately' });
  for (const el of [notice, now]) el.addEventListener('change', () => saveShared({ 'availability.noticePeriod': notice.value.trim() || undefined, 'availability.immediate': now.checked }, 'Start saved'));
  return h('div', { class: 'editor' }, h('div', { class: 'row2' }, h('label', { class: 'field' }, h('span', { text: 'Notice period' }), notice), h('label', {}, now, 'Immediately')),
    h('div', { class: 'row2', style: 'justify-content:flex-end' }, doneBtn(() => { open = ''; renderLooking(); })));
}
function typeEditor(a) {
  const pick = { ...a };
  return h('div', { class: 'editor' }, h('div', { class: 'chips' }, ...[['fullTime', 'Full-time'], ['contract', 'Contract'], ['partTime', 'Part-time']].map(([k, l]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(Boolean(pick[k])), text: l, onclick: async ev => { pick[k] = !pick[k]; ev.target.setAttribute('aria-pressed', String(pick[k])); await saveShared({ ['availability.' + k]: pick[k] }, `${l}: ${pick[k] ? 'yes' : 'no'}`); } }))));
}

// ── Private by default ──
function renderPrivate() {
  const d = prefs().demographics || {};
  const custom = Object.entries(d).filter(([k, v]) => !FIXED_PRIVATE.includes(k) && v && v !== 'non-disclosure');
  const editing = open === 'private', lockedNames = FIXED_PRIVATE.map(k => DEMO_LABEL[k]).filter(Boolean);
  // Questions ApplyKit never answers for you are one row, not five locked boxes. Only the rest can be changed.
  const rows = editing ? Object.keys(DEMO_LABEL).filter(k => !FIXED_PRIVATE.includes(k)).map(k => {
    const value = d[k] && d[k] !== 'non-disclosure' ? d[k] : '';
    const input = h('input', { type: 'text', value, placeholder: 'Prefer not to say', 'aria-label': DEMO_LABEL[k] });
    input.addEventListener('change', () => saveShared({ ['demographics.' + k]: input.value.trim() || 'non-disclosure' }, `${DEMO_LABEL[k]}: ${input.value.trim() || 'Prefer not to say'}`));
    return h('div', { class: 'fact' }, fk('private', DEMO_LABEL[k]), input, h('span'));
  }) : [];
  $('private').replaceChildren(head('Private by default'),
    h('div', { class: 'grp' }, h('div', { class: 'li' }, tile('lock'), h('span', { class: 't' }, h('b', { text: 'Always "Prefer not to say"' }), h('span', { class: 'wrap', text: `${lockedNames.join(', ')}. Never answered for you, and learned answers can't change this.` }))),
      ...rows,
      h('button', { type: 'button', class: 'li', 'aria-expanded': String(editing), onclick: () => { open = editing ? '' : 'private'; renderPrivate(); } }, tile('private'),
        h('span', { class: 't' }, h('b', { text: editing ? 'Done' : 'Veteran, disability, race and other questions' }), h('span', { text: custom.length ? 'You answer: ' + custom.map(([k, v]) => `${DEMO_LABEL[k] || k} (${v})`).join(', ') : 'Prefer not to say, unless you choose an answer' })),
        h('span', { class: 'chev', text: editing ? '⌄' : '›' }))));
}

// ── Answers: to review (waiting from recent applications) and learned ──
function learned() {
  const out = [];
  for (const a of S.applicationPreferences?.answers || []) out.push({ ...a, owner: 'global' });
  for (const p of S.profiles) for (const a of p.applicationPreferences?.answers || []) out.push({ ...a, owner: p.id, ownerName: role(p) });
  return out.sort((a, b) => String(b.savedAt || '').localeCompare(String(a.savedAt || '')));
}
function scopeText(a) { return [a.country ? `${a.country} jobs only` : 'All countries', a.ownerName ? `only with ${a.ownerName}` : 'every résumé'].join(' · '); }
// An answer is edited where it is shown: the question is the label, the answer is the field.
async function editAnswer(a, value) {
  const v = String(value || '').trim(); if (!v || v === a.answer) return;
  const before = await chrome.storage.local.get(['applicationPreferences', 'profiles']);
  const same = r => r.question === a.question && (r.country || '') === (a.country || '') && r.answer === a.answer;
  const fix = list => (list || []).map(r => same(r) ? { ...r, answer: v, savedAt: new Date().toISOString() } : r);
  if (a.owner === 'global') { const g = JSON.parse(JSON.stringify(before.applicationPreferences || {})); g.answers = fix(g.answers); await chrome.storage.local.set({ applicationPreferences: g }); }
  else { const profiles = JSON.parse(JSON.stringify(before.profiles || [])); const p = profiles.find(x => x.id === a.owner); if (p?.applicationPreferences) p.applicationPreferences.answers = fix(p.applicationPreferences.answers); await chrome.storage.local.set({ profiles }); }
  toast('Answer updated', () => chrome.storage.local.set({ applicationPreferences: before.applicationPreferences, profiles: before.profiles }));
}
const answerRow = (a, i, actions) => h('div', { class: 'ans' }, h('label', { class: 'q', for: 'ans-' + i, text: a.question }),
  h('input', { id: 'ans-' + i, type: 'text', class: 'a', value: a.answer, 'aria-label': a.question, onchange: e => actions.edit?.(e.target.value) }),
  h('div', { class: 'meta' }, h('span', { text: actions.meta }), ...actions.buttons));
function renderAnswers() {
  const pending = S.pendingAnswers, all = learned(), q = answerQuery.toLowerCase();
  const match = a => !q || `${a.question} ${a.answer}`.toLowerCase().includes(q);
  $('nav-pending').hidden = !pending.length; $('nav-pending').textContent = pending.length;
  if (!pending.length && answersTab === 'review') answersTab = 'learned';
  if (answersTab === 'facts') answersTab = 'learned';
  const seg = answersSeg(pending, all);
  const search = h('input', { type: 'search', placeholder: 'Search answers', value: answerQuery, 'aria-label': 'Search answers', style: 'max-width:240px' });
  search.addEventListener('input', () => { answerQuery = search.value; const pos = search.selectionStart; renderAnswers(); const s = $('answers').querySelector('input[type=search]'); s.focus(); s.setSelectionRange(pos, pos); });
  let body;
  if (answersTab === 'review') {
    const list = pending.filter(match);
    body = h('div', { class: 'grp' }, ...list.map((a, i) => answerRow(a, 'p' + i, { meta: [a.learnedFrom ? `You typed this on ${a.learnedFrom}` : 'From a recent application', a.country ? `${a.country} jobs` : ''].filter(Boolean).join(' · '),
        edit: v => { a.answer = v; }, buttons: [h('button', { type: 'button', class: 'btn quiet', text: 'Discard', onclick: () => resolvePending(a, false) }), h('button', { type: 'button', class: 'btn', text: 'Keep', onclick: () => { const inp = $('ans-p' + i); resolvePending({ ...a, answer: inp?.value.trim() || a.answer }, true); } })] })),
      !list.length ? h('div', { class: 'empty', text: 'Nothing waiting. Answers you type on applications are offered here when you skip saving them.' }) : null);
  } else {
    const list = all.filter(match).slice(0, 200);
    body = h('div', { class: 'grp' }, ...list.map((a, i) => answerRow(a, 'l' + i, { meta: [scopeText(a), a.learnedFrom ? `from ${a.learnedFrom}` : '', a.savedAt ? new Date(a.savedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''].filter(Boolean).join(' · '),
        edit: v => editAnswer(a, v), buttons: [h('button', { type: 'button', class: 'btn danger', text: 'Forget', 'aria-label': 'Forget ' + a.question, onclick: () => forget(a) })] })),
      !list.length ? h('div', { class: 'empty', text: q ? 'No answers match.' : 'No learned answers yet. After you submit an application, ApplyKit offers to remember what you typed.' }) : null);
  }
  $('answers').replaceChildren(head('Answers'), h('div', { class: 'row2', style: 'justify-content:space-between' }, seg, search), body);
}
function answersSeg(pending, all) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': 'Answers' }, ...[['review', `To review · ${pending.length}`], ['learned', `Learned · ${all.length}`]].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(answersTab === k), text: l, onclick: () => { answersTab = k; renderAnswers(); } })));
}
// All facts: the full answer bank, in place (answer-bank.js).
function bankBox() {
  const box = h('div', { class: 'bankwrap' });
  ApplyKitAnswerBank.render(box, { h, prefs, profile, saveShared, saveProfiles, toast, tile, keepFocus });
  return box;
}
// Personal Yes/No facts (worked there before, relatives…) are the same person in every résumé: set on all of them.
async function saveProfiles(patch, label) {
  const { profiles = [] } = await chrome.storage.local.get('profiles'), before = JSON.parse(JSON.stringify(profiles));
  for (const p of profiles) { for (const [k, v] of Object.entries(patch)) { if (v === '') delete p[k]; else p[k] = v; } p.updatedAt = Date.now(); }
  await chrome.storage.local.set({ profiles }); toast(label, () => chrome.storage.local.set({ profiles: before }));
}
async function resolvePending(a, keep) {
  const { pendingAnswers = [], profiles = [] } = await chrome.storage.local.get(['pendingAnswers', 'profiles']);
  const beforeProfiles = JSON.parse(JSON.stringify(profiles));
  const next = pendingAnswers.filter(p => p.id !== a.id);
  if (keep) {
    const target = profiles.find(p => p.id === a.profileId) || profiles.find(p => p.id === S.selectedProfile);
    if (target) {
      const ap = target.applicationPreferences ||= {};
      ap.answers = [...(ap.answers || []).filter(r => !(r.question === a.question && (r.country || '') === (a.country || ''))), { question: a.question, answer: a.answer, ...(a.country ? { country: a.country } : {}), learnedFrom: a.learnedFrom || '', savedAt: new Date().toISOString() }].slice(-100);
    }
    await chrome.storage.local.set({ pendingAnswers: next, profiles });
  } else await chrome.storage.local.set({ pendingAnswers: next });
  toast(keep ? 'Saved. ApplyKit fills it next time.' : 'Discarded', () => chrome.storage.local.set(keep ? { pendingAnswers, profiles: beforeProfiles } : { pendingAnswers }));
}
async function forget(a) {
  const before = await chrome.storage.local.get(['applicationPreferences', 'profiles']);
  const same = r => r.question === a.question && (r.country || '') === (a.country || '') && r.answer === a.answer;
  if (a.owner === 'global') { const g = JSON.parse(JSON.stringify(before.applicationPreferences || {})); g.answers = (g.answers || []).filter(r => !same(r)); await chrome.storage.local.set({ applicationPreferences: g }); }
  else { const profiles = JSON.parse(JSON.stringify(before.profiles || [])); const p = profiles.find(x => x.id === a.owner); if (p?.applicationPreferences) p.applicationPreferences.answers = (p.applicationPreferences.answers || []).filter(r => !same(r)); await chrome.storage.local.set({ profiles }); }
  toast('Forgot that answer', () => chrome.storage.local.set({ applicationPreferences: before.applicationPreferences, profiles: before.profiles }));
}

// ── Sites & accounts ──
function renderSites() {
  const P = prefs(), auto = P.automatic || {};
  const mode = auto.enabled === false ? 'never' : auto.mode === 'always' ? 'always' : 'ask';
  const setMode = m => saveShared(m === 'always' ? { 'automatic.enabled': true, 'automatic.mode': 'always' } : m === 'never' ? { 'automatic.enabled': false, 'automatic.mode': 'ask' } : { 'automatic.enabled': true, 'automatic.mode': 'ask' },
    m === 'always' ? 'Fills automatically on every site' : m === 'never' ? 'Always asks before filling' : 'Asks first on new sites');
  const trusted = Object.entries(S.fillTrust || {}).filter(([, t]) => t.auto || t.accepts).sort((a, b) => (b[1].accepts || 0) - (a[1].accepts || 0));
  const paused = auto.disabledSites || [];
  const consent = h('input', { type: 'checkbox', class: 'sw', checked: auto.autoConsent !== false, 'aria-label': 'Tick consent boxes for me' });
  consent.onchange = () => saveShared({ 'automatic.autoConsent': consent.checked }, consent.checked ? 'Consent boxes are ticked for you' : 'Consent boxes stay with you');
  const acct = S.workdayAccount || {};
  $('sites').replaceChildren(...[head('Filling'),
    h('div', { class: 'grp' }, h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: 'Fill automatically on' }), h('span', { class: 'wrap', text: mode === 'ask' ? 'New sites ask first. After three fills on a platform, ApplyKit offers to fill it automatically.' : mode === 'always' ? 'Every application fills as soon as it opens.' : 'Every application waits for you to tap Fill.' })),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Filling' }, ...[['ask', 'Trusted sites'], ['always', 'Every site'], ['never', 'Only when I tap']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(mode === k), text: l, onclick: () => setMode(k) })))),
      ...trusted.filter(([key]) => !key.includes('.')).map(([key, t]) => { const sw = h('input', { type: 'checkbox', class: 'sw', checked: Boolean(t.auto), 'aria-label': `Fill ${key} automatically` }); sw.onchange = async () => { await ApplyKitClient.request({ type: 'application:fill-trust', key, auto: sw.checked }); toast(sw.checked ? `${key} fills automatically` : `${key} asks first`); };
        return h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: key }), h('span', { text: `Filled ${t.accepts || 0} time${t.accepts === 1 ? '' : 's'}` })), sw); }),
      h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: 'Tick consent boxes for me' }), h('span', { class: 'wrap', text: '"I have read and agree" boxes. Signatures and Submit always stay with you.' })), consent)),
    otherSites(trusted.filter(([key]) => key.includes('.'))),
    head('Sites'),
    h('div', { class: 'grp' }, h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: 'Turned off on these sites' }), h('span', { class: 'wrap', text: paused.length ? 'ApplyKit does nothing on these sites until you resume.' : 'None. Pause a site from the capsule\'s ⋯ menu, or add one here.' }))),
      ...paused.map(site => h('div', { class: 'li' }, h('span', { class: 'hollow' }), h('span', { class: 't' }, h('b', { text: site }), h('span', { text: 'Paused' })),
        h('button', { type: 'button', class: 'btn quiet', text: 'Resume', onclick: () => saveShared({ 'automatic.disabledSites': paused.filter(s => s !== site) }, `Resumed on ${site}`) }))),
      addingSite ? h('div', { class: 'li' }, h('input', { type: 'text', id: 'pause-add', placeholder: 'example.myworkdayjobs.com, then Return', 'aria-label': 'Site to turn off', spellcheck: 'false',
        onkeydown: e => { if (e.key === 'Enter') { addingSite = false; addPaused(e.target.value, paused); } if (e.key === 'Escape') { addingSite = false; renderSites(); } } }), doneBtn(() => { addingSite = false; renderSites(); }))
        : addRow('Turn off a site', () => { addingSite = true; renderSites(); setTimeout(() => $('pause-add')?.focus(), 0); })),
    accessCard(),
    head('Job-site account'),
    accountCard(acct)].filter(Boolean));
}
// Company sites ApplyKit has filled on (not a known job platform). Folded away; ones that were never job sites can be removed.
let showOthers = false;
function otherSites(list) {
  if (!list.length) return null;
  const rows = showOthers ? list.map(([key, t]) => {
    const sw = h('input', { type: 'checkbox', class: 'sw', checked: Boolean(t.auto), 'aria-label': `Fill ${key} automatically`, onchange: async () => { await ApplyKitClient.request({ type: 'application:fill-trust', key, auto: sw.checked }); toast(sw.checked ? `${key} fills automatically` : `${key} asks first`); } });
    return h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: key }), h('span', { text: `Filled ${t.accepts || 0} time${t.accepts === 1 ? '' : 's'}` })),
      h('button', { type: 'button', class: 'btn danger', text: 'Remove', 'aria-label': `Remove ${key}`, onclick: async () => { const { fillTrust = {} } = await chrome.storage.local.get('fillTrust'), before = { ...fillTrust }; delete fillTrust[key]; await chrome.storage.local.set({ fillTrust }); toast(`Removed ${key}`, () => chrome.storage.local.set({ fillTrust: before })); } }), sw);
  }) : [];
  return h('div', { class: 'grp' }, h('button', { type: 'button', class: 'li', 'aria-expanded': String(showOthers), onclick: () => { showOthers = !showOthers; renderSites(); } },
    h('span', { class: 't' }, h('b', { text: `Other sites · ${list.length}` }), h('span', { text: 'Company career sites. Remove any that were never job applications.' })), h('span', { class: 'chev', text: showOthers ? '⌄' : '›' })), ...rows);
}
let addingSite = false;
function addPaused(raw, paused) {
  let host = String(raw || '').trim().toLowerCase(); try { if (/^https?:/.test(host)) host = new URL(host).hostname; } catch {}
  host = host.replace(/^www\./, '').replace(/\/.*$/, '');
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) { toast('Enter a website address, e.g. example.myworkdayjobs.com'); return; }
  if (paused.includes(host)) { toast(`${host} is already off`); return; }
  saveShared({ 'automatic.disabledSites': [...paused, host] }, `Turned off on ${host}`);
}
// Which sites ApplyKit may open. Checked live; the button asks Chrome in place.
let access = null;
function accessCard() {
  if (access === null && chrome.permissions?.getAll) { access = 'checking'; chrome.permissions.getAll().then(({ origins = [] }) => { access = origins.includes('https://*/*') || origins.includes('<all_urls>') ? 'all' : origins.some(o => /myworkday/.test(o)) ? 'some' : 'none'; renderSites(); }).catch(() => { access = 'none'; }); }
  const text = access === 'all' ? 'ApplyKit can open every job application site.' : access === 'some' ? 'Only some sites are allowed. Allow all so new employers work right away.' : access === 'none' ? 'Not allowed yet. ApplyKit can\'t fill anything until you allow job sites.' : 'Checking…';
  return h('div', { class: 'grp' }, h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: 'Site access' }), h('span', { class: 'wrap', text })),
    access === 'all' ? check() : h('button', { type: 'button', class: 'btn', text: 'Allow job sites', onclick: async () => {
      try { const ok = await chrome.permissions.request({ origins: ['https://*/*', 'http://*/*'] }); access = null; toast(ok ? 'Job sites allowed' : 'Access was not granted'); renderSites(); } catch (e) { toast(e.message); } } })));
}
function accountCard(acct) {
  const email = h('input', { type: 'email', value: acct.email || '', placeholder: 'Same as your profile', autocomplete: 'username', 'aria-label': 'Job-site email' });
  const pass = h('input', { type: 'password', value: '', placeholder: acct.password ? '•••••••• saved' : 'Password', autocomplete: 'new-password', 'aria-label': 'Job-site password' });
  const signin = h('input', { type: 'checkbox', class: 'sw', checked: acct.enabled !== false, 'aria-label': 'Sign in for me' });
  const create = h('input', { type: 'checkbox', class: 'sw', checked: acct.autoCreate !== false, 'aria-label': 'Create the account when a site has none' });
  // Saves as you type it in (on leaving the field), like everything else; Remove has Undo.
  const persist = async (msg) => {
    const cur = (await chrome.storage.local.get('workdayAccount')).workdayAccount || {};
    const e = email.value.trim(); if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { toast('Enter a valid email, or leave it blank'); return; }
    const password = pass.value || cur.password || '';
    await chrome.storage.local.set({ workdayAccount: { ...cur, email: e, password, enabled: signin.checked, autoCreate: create.checked, updatedAt: Date.now() } }); pass.value = ''; toast(msg);
  };
  email.onchange = () => persist('Email saved'); pass.onchange = () => pass.value && persist('Password saved');
  pass.onkeydown = ev => { if (ev.key === 'Enter') pass.blur(); };
  signin.onchange = () => persist(signin.checked ? 'Signs in for you' : 'You sign in yourself'); create.onchange = () => persist(create.checked ? 'Creates accounts when needed' : 'You create accounts yourself');
  return h('div', { class: 'grp' }, h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: 'Workday & SuccessFactors login' }), h('span', { class: 'wrap', text: 'Each company\'s career site has its own login. ApplyKit signs in once per site and never retries a wrong password.' })), h('span', { class: 'tag' + (acct.password ? ' green' : ''), text: acct.password ? 'Saved' : 'Not set' })),
    h('div', { class: 'editor' }, h('div', { class: 'row2' }, h('label', { class: 'field' }, h('span', { text: 'Email' }), email), h('label', { class: 'field' }, h('span', { text: 'Password' }), pass)),
      h('div', { class: 'row2' }, h('label', {}, signin, 'Sign in for me'), h('label', {}, create, 'Create the account when needed'), h('span', { style: 'flex:1' }),
        acct.password ? h('button', { type: 'button', class: 'btn danger', text: 'Remove', onclick: async () => { const before = acct; await chrome.storage.local.set({ workdayAccount: null }); toast('Login removed', () => chrome.storage.local.set({ workdayAccount: before })); } }) : null,
        null),
      h('p', { class: 'small', style: 'margin:0', text: 'Kept only in this browser and not encrypted. It is sent only to Workday and SuccessFactors pages, never with your profile.' })));
}

// ── Data ──
function renderData() {
  const KEEP = ['profiles', 'applications', 'applicationPreferences', 'weeklyGoal', 'selectedProfile', 'fillTrust', 'pendingAnswers'];
  $('data').replaceChildren(head('Your data'), h('div', { class: 'grp' },
    h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: 'Export everything' }), h('span', { class: 'wrap', text: 'Profiles, answers, settings and applications as one file. Passwords, API keys and résumé files are left out.' })),
      h('button', { type: 'button', class: 'btn quiet', text: 'Export', onclick: async () => {
        const state = await chrome.storage.local.get(KEEP), d = new Date();
        const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'ApplyKit', version: chrome.runtime.getManifest?.().version || '', exportedAt: d.toISOString(), ...state }, null, 2)], { type: 'application/json' }));
        h('a', { href: url, download: `applykit-${d.toISOString().slice(0, 10)}.json` }).click(); setTimeout(() => URL.revokeObjectURL(url), 10000); toast('Exported');
      } })),
    h('label', { class: 'li', for: 'restore-file' }, h('span', { class: 't' }, h('b', { text: 'Restore from an export' }), h('span', { class: 'wrap', text: 'Replaces your résumés, answers, settings and applications with the file\'s contents. You can undo right after.' })),
      h('span', { class: 'btn quiet', text: 'Choose file…' }), h('input', { type: 'file', id: 'restore-file', class: 'sr', accept: 'application/json,.json', onchange: e => restore(e.target.files[0], KEEP) })),
    confirmClear === 'history' ? h('div', { class: 'li danger-row' }, h('span', { class: 't' }, h('b', { text: `Remove all ${S.applications.length} applications?` }), h('span', { text: 'Résumés and answers stay. You can undo right after.' })),
      h('button', { type: 'button', class: 'btn quiet', text: 'Cancel', onclick: () => { confirmClear = ''; renderData(); } }),
      h('button', { type: 'button', class: 'btn destructive', text: 'Remove', onclick: async () => { const before = S.applications; confirmClear = ''; await chrome.storage.local.set({ applications: [] }); toast('Application history cleared', () => chrome.storage.local.set({ applications: before })); } }))
      : h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: 'Clear application history' }), h('span', { text: 'Removes every entry from Applications. Résumés and answers stay.' })), h('button', { type: 'button', class: 'btn danger', text: 'Clear…', disabled: !S.applications.length, onclick: () => { confirmClear = 'history'; renderData(); } })),
    h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: 'Stored only on this device' }), h('span', { class: 'wrap', text: 'Nothing is synced. Nothing is sent until you hold Submit.' })), check())),
    h('div', { class: 'grp' }, h('label', { class: 'li' }, h('span', { class: 't' }, h('b', { text: 'Show answer details' }), h('span', { text: 'For troubleshooting: logs how each answer was chosen to the page console.' })),
      h('input', { type: 'checkbox', class: 'sw', checked: prefs().automatic?.debug === true, 'aria-label': 'Show answer details', onchange: e => saveShared({ 'automatic.debug': e.target.checked }, e.target.checked ? 'Answer details on' : 'Answer details off') }))),
    h('div', { class: 'sh' }, h('div', { class: 'ttl' }, h('h2', { text: 'Keyboard' }))),
    h('div', { class: 'grp' }, ...[['Open ApplyKit', '⌥⇧A'], ['Fill this page', '⌥⇧F'], ['Next thing that needs you', '⌥↓'], ['Continue, or hold to Submit', '⌘↩']].map(([t, k]) => h('div', { class: 'li' }, h('span', { class: 't' }, h('b', { text: t })), h('kbd', { class: 'tag', text: k }))),
      h('button', { type: 'button', class: 'li', onclick: () => chrome.tabs?.create({ url: 'chrome://extensions/shortcuts' }) }, h('span', { class: 't' }, h('b', { text: 'Change shortcuts' }), h('span', { text: 'Chrome keeps these in its own settings' })), h('span', { class: 'chev', text: '↗' }))));
}
let confirmClear = '';
async function restore(file, KEEP) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data?.app !== 'ApplyKit' || !Array.isArray(data.profiles)) throw new Error('This is not an ApplyKit export.');
    const before = await chrome.storage.local.get(KEEP), next = Object.fromEntries(KEEP.filter(k => k in data).map(k => [k, data[k]]));
    await chrome.storage.local.set(next); toast(`Restored ${data.profiles.length} résumé${data.profiles.length === 1 ? '' : 's'} and ${(data.applications || []).length} applications`, () => chrome.storage.local.set(before));
  } catch (e) { toast(e.message.startsWith('This') ? e.message : 'That file could not be read as an ApplyKit export.'); }
}

// ── Applications: a list in You, with each application opening in place (#application/<id>) ──
const APP_STATUSES = [['Submitted', 'Applied', 's-sub'], ['Interview', 'Interviewing', 's-int'], ['Offer', 'Offer', 's-int'], ['Rejected', 'Closed', 's-rej'], ['Withdrawn', 'Withdrawn', 's-rej'], ['In progress', 'Started', 's-prog']];
const NOT_A_JOB = /^(?:recaptcha|hcaptcha|warmup page|are you still with us\??|session (?:expired|timeout)|(?:career opportunities: )?(?:create (?:an )?account|sign in|log in|login|register)|enter your information|verify (?:your )?(?:email|identity))$/i;
let appQuery = '', appFilter = 'all';
const MONO = ['#2d6a4f', '#6e56cf', '#b45309', '#0e7490', '#be185d', '#1d4ed8', '#7c2d12', '#4d7c0f', '#9333ea', '#0f766e'];
const monogram = (name, big) => h('span', { class: 'mono' + (big ? ' xl' : ''), 'aria-hidden': 'true', style: `background:${MONO[[...String(name || '?')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % MONO.length]}`, text: (String(name || '?').trim()[0] || '?').toUpperCase() });
// Status reads as a progression (Started → Applied → Interview → Offer); Closed and Withdrawn end it.
function statusTrack(a, set) {
  const flow = [['In progress', 'Started'], ['Submitted', 'Applied'], ['Interview', 'Interviewing'], ['Offer', 'Offer']], at = flow.findIndex(([k]) => k === a.status), ended = ['Rejected', 'Withdrawn'].includes(a.status);
  return h('div', { class: 'track-wrap' }, h('div', { class: 'track' + (ended ? ' ended' : ''), role: 'group', 'aria-label': 'Status' }, ...flow.map(([k, label], i) => h('button', { type: 'button', class: i < at ? 'done' : i === at ? 'now' : '', 'aria-pressed': String(i === at), text: label, onclick: () => set(k) }))),
    h('div', { class: 'ends' }, ...[['Rejected', 'Closed'], ['Withdrawn', 'Withdrawn']].map(([k, label]) => h('button', { type: 'button', class: 'btn ' + (a.status === k ? '' : 'quiet'), 'aria-pressed': String(a.status === k), text: label, onclick: () => set(k) }))));
}
const appPill = s => { const [, label, cls] = APP_STATUSES.find(([k]) => k === s) || APP_STATUSES[0]; return h('span', { class: 'stp ' + cls, text: label }); };
const appDay = a => a.appliedAt || String(a.startedAt || '').slice(0, 10);
const prettyDay = d => { if (!d) return ''; const x = new Date(d + 'T12:00:00'); return isNaN(x) ? '' : x.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: x.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const weekStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function updateApp(id, change, message) {
  const { applications = [] } = await chrome.storage.local.get('applications'), before = JSON.parse(JSON.stringify(applications)), e = applications.find(x => x.id === id); if (!e) return;
  change(e, applications); e.updatedAt = new Date().toISOString();
  await chrome.storage.local.set({ applications: applications.filter(x => !x._delete) }); if (message) toast(message, () => chrome.storage.local.set({ applications: before }));
}
const setStatus = (id, s) => updateApp(id, e => { e.status = s; if (s !== 'In progress' && !e.appliedAt) e.appliedAt = todayKey(); }, 'Marked ' + (APP_STATUSES.find(([k]) => k === s)?.[1] || s));
// A status menu on every row: changing a status never needs a second page.
function statusSelect(a) {
  const sel = h('select', { class: 'stsel', 'aria-label': `Status for ${a.company || 'application'}`, onclick: e => e.stopPropagation(), onchange: e => setStatus(a.id, e.target.value) },
    ...APP_STATUSES.map(([k, label]) => { const o = h('option', { value: k, text: label }); o.selected = k === a.status; return o; }));
  sel.dataset.tone = (APP_STATUSES.find(([k]) => k === a.status) || APP_STATUSES[0])[2];
  return sel;
}
// ── Applications: the 3.0 pipeline board (docs/3.0-2-ux.md §4). Board | List, filter, Add, Export. ──
// Cards move by drag, by ⌥← / ⌥→, or by their ⋯ menu; every move has Undo. Rules live in pipeline.js.
let addingApp = false, appView = (() => { try { return localStorage.getItem('applykit:history-view') || 'list'; } catch { return 'list'; } })(), focusStage = '', dragId = '', focusCard = '';
const PL = globalThis.ApplyKitPipeline;
async function writeApps(change, message) {
  const { applications = [] } = await chrome.storage.local.get('applications'), next = change(applications);
  await chrome.storage.local.set({ applications: next }); if (message) toast(message, () => chrome.storage.local.set({ applications }));
}
function moveApp(id, status) {
  const a = S.applications.find(x => x.id === id); if (!a || a.status === status) return;
  focusCard = id;
  writeApps(apps => PL.move(apps, id, status), `Moved ${a.company || 'application'} to ${PL.label(status)}`);
  const live = document.getElementById('apps-live'); if (live) live.textContent = `Moved ${a.company || 'application'} to ${PL.label(status)}`;
}
let cardMenuClose = null;
document.addEventListener('click', () => cardMenuClose?.());
function cardMenu(a) {
  const wrap = h('div', { class: 'cmore' }), btn = h('button', { type: 'button', class: 'cmore-b', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': `Actions for ${a.company || 'application'}`, text: '⋯' });
  const close = () => { wrap.querySelector('.cmenu')?.remove(); btn.setAttribute('aria-expanded', 'false'); if (cardMenuClose === close) cardMenuClose = null; };
  btn.onclick = e => {
    e.stopPropagation(); e.preventDefault(); if (btn.getAttribute('aria-expanded') === 'true') return close();
    cardMenuClose?.(); cardMenuClose = close;
    const due = PL.followUpDue(a), item = (text, run, on) => h('button', { type: 'button', role: 'menuitem', class: on ? 'on' : '', text: (on ? '✓ ' : '') + text, onclick: ev => { ev.stopPropagation(); close(); run(); } });
    const menu = h('div', { class: 'cmenu', role: 'menu' }, ...PL.ALL.map(st => item(st.label, () => moveApp(a.id, st.status), st.status === a.status)),
      due ? h('hr') : null, due ? item('Followed up', () => writeApps(apps => PL.markFollowedUp(apps, a.id), `Followed up with ${a.company}`)) : null,
      due ? item('Snooze 3 days', () => writeApps(apps => PL.snooze(apps, a.id), `Snoozed ${a.company}`)) : null);
    menu.addEventListener('keydown', ev => { const list = [...menu.querySelectorAll('button')], i = list.indexOf(document.activeElement);
      if (ev.key === 'Escape') { close(); btn.focus(); } if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); list[(i + (ev.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus(); } });
    // Fixed to the viewport so the column's scroll area never clips it.
    const r = btn.getBoundingClientRect(); menu.style.position = 'fixed'; menu.style.top = Math.min(r.bottom + 4, innerHeight - 300) + 'px'; menu.style.left = Math.max(8, r.right - 170) + 'px'; menu.style.right = 'auto';
    wrap.append(menu); btn.setAttribute('aria-expanded', 'true'); menu.querySelector('button')?.focus({ preventScroll: true });
  };
  wrap.append(btn); return wrap;
}
addEventListener('scroll', () => cardMenuClose?.(), true);
function boardCard(a) {
  const due = PL.followUpDue(a), stale = PL.staleStart(a), when = PL.relative(a.appliedAt || a.startedAt);
  const card = h('a', { class: 'card', role: 'listitem', href: '#application/' + encodeURIComponent(a.id), draggable: 'true', 'data-id': a.id, id: 'card-' + a.id,
    'aria-label': `${a.company || 'Application'}, ${a.jobTitle || ''}, ${PL.label(a.status)}${due ? ', follow-up due' : ''}. Option arrow keys move it.` },
    h('div', { class: 'ctop' }, monogram(a.company), h('b', { text: a.company || 'Application' }), cardMenu(a)),
    a.jobTitle ? h('span', { class: 'role', text: a.jobTitle }) : null,
    h('div', { class: 'cfoot' }, h('small', { text: [when, a.platform && a.platform !== 'Standard form' ? a.platform : ''].filter(Boolean).join(' · ') }),
      due ? h('span', { class: 'badge due', text: 'Follow up' }) : stale ? h('span', { class: 'badge', text: 'Not sent' }) : null));
  card.addEventListener('dragstart', e => { dragId = a.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', a.id); requestAnimationFrame(() => card.classList.add('dragging')); });
  card.addEventListener('dragend', () => { dragId = ''; card.classList.remove('dragging'); for (const c of document.querySelectorAll('.col.over')) c.classList.remove('over'); });
  card.addEventListener('keydown', e => {
    if (!e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault(); const next = PL.step(a.status, e.key === 'ArrowRight' ? 1 : -1); if (next) moveApp(a.id, next);
  });
  return card;
}
function boardColumn(st, list) {
  const col = h('section', { class: 'col' + (focusStage === st.id ? ' focus' : ''), 'data-stage': st.id, 'aria-labelledby': 'col-' + st.id },
    h('h3', { id: 'col-' + st.id }, h('span', { text: st.label }), h('em', { text: String(list.length) })),
    h('div', { class: 'cards', role: 'list', 'aria-label': st.label }, ...(list.length ? list.map(boardCard) : [h('div', { class: 'drop-here', text: 'Drop here' })])));
  col.addEventListener('dragover', e => { if (!dragId) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; col.classList.add('over'); });
  col.addEventListener('dragleave', e => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
  col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('over'); const id = e.dataTransfer.getData('text/plain') || dragId; if (id) moveApp(id, st.status); });
  return col;
}
function renderApplications() {
  const all = S.applications.filter(PL.isJob);
  const q = appQuery.trim().toLowerCase(), match = a => !q || [a.company, a.jobTitle, a.platform, a.location].join(' ').toLowerCase().includes(q);
  const order = (a, b) => String(appDay(b)).localeCompare(String(appDay(a)));
  const shown = all.filter(match).sort(order), c = PL.counts(all);
  const goal = Number(S.weeklyGoal) || 10;
  const setGoal = n => chrome.storage.local.set({ weeklyGoal: Math.max(1, Math.min(50, n)) });
  const search = h('input', { type: 'search', id: 'apps-q', placeholder: 'Filter company or role', value: appQuery, 'aria-label': 'Filter applications', oninput: e => { appQuery = e.target.value; keepFocus(renderApplications); } });
  const viewSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'View' }, ...[['board', 'Board'], ['list', 'List']].map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(appView === id), text: label,
    onclick: () => { appView = id; try { localStorage.setItem('applykit:history-view', id); } catch {} renderApplications(); } })));
  const add = addingApp ? h('form', { class: 'grp editor', onsubmit: async e => {
      e.preventDefault(); const f = new FormData(e.target), company = String(f.get('company') || '').trim(), jobTitle = String(f.get('role') || '').trim(); let url = String(f.get('url') || '').trim();
      if (!company || !jobTitle) { toast('Add the company and the role'); return; }
      if (url) { try { const u = new URL(url); if (!/^https?:$/.test(u.protocol)) throw 0; url = u.href; } catch { toast('The link should start with https://'); return; } }
      const now = new Date().toISOString();
      addingApp = false; await writeApps(apps => [{ id: crypto.randomUUID(), key: 'manual:' + crypto.randomUUID(), company, jobTitle, url, status: 'Submitted', appliedAt: todayKey(), startedAt: now, updatedAt: now, source: 'manual', notes: '' }, ...apps], `Added ${company}`);
    } }, h('div', { class: 'row2' }, h('label', { class: 'field' }, h('span', { text: 'Company' }), h('input', { name: 'company', id: 'add-company', autocomplete: 'off' })), h('label', { class: 'field' }, h('span', { text: 'Role' }), h('input', { name: 'role', autocomplete: 'off' }))),
    h('label', { class: 'field' }, h('span', { text: 'Link (optional)' }), h('input', { name: 'url', type: 'url', placeholder: 'https://', autocomplete: 'off' })),
    h('div', { class: 'row2', style: 'justify-content:flex-end' }, h('button', { type: 'button', class: 'btn quiet', text: 'Cancel', onclick: () => { addingApp = false; renderApplications(); } }), h('button', { type: 'submit', class: 'btn', text: 'Add as applied today' }))) : null;
  const pct = Math.min(100, Math.round(100 * c.week / goal));
  const summary = h('div', { class: 'pipe-sum' },
    h('div', { class: 'gl' }, h('b', { text: `${c.week} of ${goal} this week` }),
      h('label', { class: 'goal' }, h('span', { class: 'sr', text: 'Weekly goal' }), h('select', { 'aria-label': 'Weekly goal', onchange: e => setGoal(Number(e.target.value)) }, ...[3, 5, 8, 10, 15, 20, 25, 30].concat([goal]).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b).map(v => { const o = h('option', { value: String(v), text: `Goal ${v}` }); o.selected = v === goal; return o; }))),
      c.followUps ? h('span', { class: 'badge due', text: `${c.followUps} follow-up${c.followUps === 1 ? '' : 's'} due` }) : null),
    h('div', { class: 'goalbar' + (c.week >= goal ? ' done' : ''), role: 'progressbar', 'aria-label': 'Weekly goal', 'aria-valuemin': '0', 'aria-valuemax': String(goal), 'aria-valuenow': String(c.week) }, h('i', { style: `width:${pct}%` })));
  const tools = h('div', { class: 'apps-tools' }, search, viewSeg, h('button', { type: 'button', class: 'btn', text: '+ Add', onclick: () => { addingApp = true; renderApplications(); setTimeout(() => $('add-company')?.focus(), 0); } }));
  let body;
  if (!all.length) body = h('div', { class: 'grp' }, h('div', { class: 'empty', text: 'No applications yet. Each application you fill appears here, with exactly what you sent.' }));
  else if (appView === 'list') body = h('div', { class: 'grp' }, ...(shown.length ? shown.slice(0, 200).map(appRow) : [h('div', { class: 'empty', text: 'Nothing matches.' })]));
  else {
    const ended = shown.filter(a => !PL.isOpen(a));
    body = h('div', { class: 'boardwrap' },
      h('div', { class: 'board' }, ...PL.STAGES.map(st => boardColumn(st, shown.filter(a => a.status === st.status)))),
      ended.length ? h('details', { class: 'ended', open: focusStage === 'closed' || focusStage === 'withdrawn' ? true : undefined }, h('summary', {}, `Closed & withdrawn · ${ended.length}`),
        h('div', { class: 'grp' }, ...ended.map(appRow))) : null);
  }
  $('applications').replaceChildren(...[head('History', link('Export CSV', () => exportCsv(shown))), summary, add, tools, body, h('div', { id: 'apps-live', class: 'sr', 'aria-live': 'polite' })].filter(Boolean));
  if (focusCard) { const el = document.getElementById('card-' + focusCard); if (el && document.activeElement === document.body) el.focus({ preventScroll: true }); if (el) { el.classList.add('moved'); setTimeout(() => el.classList.remove('moved'), 700); } focusCard = el ? '' : focusCard; }
  if (focusStage) { const col = document.querySelector(`.col[data-stage="${focusStage}"]`); col?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); setTimeout(() => { focusStage = ''; col?.classList.remove('focus'); }, 1600); }
}
const appRow = a => h('div', { class: 'li' }, monogram(a.company), h('a', { class: 't', href: '#application/' + encodeURIComponent(a.id), style: 'color:inherit' }, h('b', { text: a.company || 'Application' }), h('span', { text: [a.jobTitle, prettyDay(appDay(a)), a.platform].filter(Boolean).join(' · ') })),
  PL.followUpDue(a) ? h('span', { class: 'badge due', text: 'Follow up' }) : null, statusSelect(a), h('a', { class: 'chev', href: '#application/' + encodeURIComponent(a.id), 'aria-label': 'Open ' + (a.company || 'application'), text: '›' }));
function exportCsv(list) {
  const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Company', 'Role', 'Status', 'Applied', 'Platform', 'Location', 'Link', 'Notes'], ...list.map(a => [a.company, a.jobTitle, a.status, a.appliedAt, a.platform, a.location, a.url, a.notes])];
  const url = URL.createObjectURL(new Blob([rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  h('a', { href: url, download: `applykit-applications-${todayKey()}.csv` }).click(); setTimeout(() => URL.revokeObjectURL(url), 10000); toast(`Exported ${list.length} applications`);
}
let confirmDelete = '';
function renderAppDetail(id) {
  const a = S.applications.find(x => x.id === id), box = $('detail');
  if (!a) { box.replaceChildren(h('button', { type: 'button', class: 'back', text: '‹ History', onclick: () => go('applications') }), h('div', { class: 'grp' }, h('div', { class: 'empty', text: 'This application was deleted.' }))); return; }
  const set = s => a.status === s ? null : setStatus(id, s);
  const notesBox = h('textarea', { id: 'app-notes', rows: '3', placeholder: 'Recruiter name, interview dates, anything to remember', value: a.notes || '', 'aria-label': 'Notes' });
  notesBox.addEventListener('change', () => updateApp(id, e => { e.notes = notesBox.value.slice(0, 4000); }, 'Notes saved'));
  const snap = a.snapshot;
  box.replaceChildren(h('button', { type: 'button', class: 'back', text: '‹ History', onclick: () => go('applications') }),
    h('div', { class: 'id' }, monogram(a.company, true), h('div', { class: 't' }, h('h1', { text: a.company || 'Application' }), h('div', { text: a.jobTitle || '' }),
      h('small', { text: [appDay(a) ? (a.appliedAt ? 'Applied ' : 'Started ') + prettyDay(appDay(a)) : '', a.platform, a.location].filter(Boolean).join(' · ') })),
      a.url ? h('a', { class: 'btn quiet', href: a.url, target: '_blank', rel: 'noopener', text: 'Open posting ↗' }) : null),
    h('section', { class: 'sec' }, head('Status'), statusTrack(a, set),
      PL.followUpDue(a) ? h('div', { class: 'grp' }, h('div', { class: 'li' }, h('span', { class: 'badge due', text: 'Follow up' }),
        h('span', { class: 't' }, h('b', { text: `No reply for ${PL.daysSince([a.appliedAt, a.followedUpAt].filter(Boolean).sort().pop())} days` }), h('span', { text: 'A short note to the recruiter often helps.' })),
        h('button', { type: 'button', class: 'btn quiet', text: 'Snooze 3 days', onclick: () => writeApps(apps => PL.snooze(apps, id), `Snoozed ${a.company}`) }),
        h('button', { type: 'button', class: 'btn', text: 'Followed up', onclick: () => writeApps(apps => PL.markFollowedUp(apps, id), `Followed up with ${a.company}`) }))) : null),
    h('section', { class: 'sec' }, head('Notes'), h('div', { class: 'grp pad' }, notesBox)),
    h('section', { class: 'sec' }, head('What you sent'), h('div', { class: 'grp' },
      h('div', { class: 'kvrow' }, h('span', { text: 'Résumé' }), h('b', { text: [a.profileName ? role({ name: a.profileName }) : '', snap?.resume || a.resumeName].filter(Boolean).join(' · ') || '—' })),
      ...(snap?.answers?.length ? snap.answers.slice(0, 80).map(x => h('div', { class: 'kvrow' }, h('span', { text: x.q }), h('b', { text: x.a })))
        : [h('div', { class: 'empty', text: a.appliedAt ? 'Answers are kept for applications sent with ApplyKit 2.1 or later.' : 'Not sent yet. Answers are saved when you submit.' })]))),
    h('div', { class: 'grp' }, confirmDelete === id ? h('div', { class: 'li danger-row' }, h('span', { class: 't' }, h('b', { text: 'Delete this application?' })), h('button', { type: 'button', class: 'btn quiet', text: 'Cancel', onclick: () => { confirmDelete = ''; renderAppDetail(id); } }),
      h('button', { type: 'button', class: 'btn destructive', text: 'Delete', onclick: async () => { confirmDelete = ''; await updateApp(id, e => { e._delete = true; }, `Deleted ${a.company || 'application'}`); go('applications'); } }))
      : h('button', { type: 'button', class: 'li', onclick: () => { confirmDelete = id; renderAppDetail(id); } }, h('span', { class: 't' }, h('b', { text: 'Delete application', style: 'color:var(--red)' })))));
  document.title = `${a.company || 'Application'} · You`;
}

// ── sidebar: icon tiles, your card, and search ──
function renderSidebar() {
  const p = profile();
  $('me-name').textContent = p ? [p.preferredName || p.firstName, p.lastName].filter(Boolean).join(' ') || role(p) : 'Set up ApplyKit';
  $('me-sub').textContent = p ? 'Profile' : 'Add a résumé';
  const all = jobs().length; $('nav-waiting').hidden = !all; $('nav-waiting').textContent = all;
  $('nav-resumes').textContent = S.profiles.length || '';
  if (!$('settings-tile').firstChild) $('settings-tile').append(tile('settings', 'lg'));
}
function sideSearch() {
  const q = $('side-q').value.trim().toLowerCase(), rows = [...document.querySelectorAll('.side a[data-sec]')];
  let any = false;
  for (const a of rows) { const hit = !q || (a.textContent + ' ' + (a.dataset.keys || '')).toLowerCase().includes(q); a.classList.toggle('dim', !hit); if (hit) any = true; }
  $('side-none').hidden = any;
  return rows.find(a => !a.classList.contains('dim'));
}
$('side-q').addEventListener('input', sideSearch);
$('side-q').addEventListener('keydown', e => {
  if (e.key === 'Enter') { const hit = sideSearch(); if (hit && $('side-q').value.trim()) { e.preventDefault(); go(hit.dataset.sec); } }
  if (e.key === 'Escape') { $('side-q').value = ''; sideSearch(); }
});

// ── page ──
// ── same-tab routing: #resume/<id>[/work-2] opens a résumé's detail in place; any other hash is a section ──
const notes = new Map();
function route() { const m = /^#(resume|application|compare)\/([^/]+)(?:\/(.+))?$/.exec(location.hash); return m ? { kind: m[1], id: decodeURIComponent(m[2]), focus: m[3] ? decodeURIComponent(m[3]) : '' } : null; }
function go(hash) { if (location.hash.slice(1) === hash) render(); else location.hash = hash; }
function renderDetail(r) {
  ApplyKitResumeEditor.render($('detail'), { id: r.id, focus: r.focus, S, resumes, h, toast, check, role, notes, go, rerender: () => keepFocus(() => renderDetail({ id: r.id })) });
}
// Saving re-renders from storage: keep the field you were in focused, with its caret.
function keepFocus(fn) {
  const a = document.activeElement, id = a?.id, start = a?.selectionStart, end = a?.selectionEnd, y = window.scrollY;
  fn();
  if (id && document.getElementById(id) && document.getElementById(id) !== a) { const n = document.getElementById(id); n.focus({ preventScroll: true }); try { if (start != null) n.setSelectionRange(start, end); } catch {} }
  window.scrollTo(0, y);
}
let lastRoute = '', lastPane = '', lastTarget = '';
// Old section links (#work, #private, #sites…) open the pane that now holds them and scroll to that section.
const PANE_OF = { home: 'resumes', overview: 'resumes', history: 'applications', applications: 'applications', resumes: 'resumes', story: 'about', about: 'about', work: 'about', looking: 'about', private: 'about', facts: 'about', answers: 'answers', settings: 'settings', sites: 'settings', data: 'settings' };
const paneOf = () => PANE_OF[location.hash.slice(1).split('/')[0]] || 'resumes';
// Never redraw under the user's cursor: while typing in an inline editor, saves land in storage and the redraw waits
// until focus leaves that editor (so nothing typed in the next field is lost).
let deferred = false;
const typingInEditor = () => { const a = document.activeElement; return Boolean(a && a !== document.body && a.closest?.('.editor,[data-live-edit]')); };
document.addEventListener('focusout', () => setTimeout(() => { if (deferred && !typingInEditor()) { deferred = false; render(); } }, 0));
function render(force) {
  if (!force && typingInEditor() && lastRoute === (route() ? route().kind + '/' + route().id : '')) { deferred = true; return; }
  const r = route(), key = r ? r.kind + '/' + r.id : '';
  renderSidebar();
  $('detail').hidden = !r;
  for (const pane of document.querySelectorAll('#main > .pane')) pane.hidden = Boolean(r);
  if (r) {
    const sec = r.kind === 'application' ? 'applications' : 'resumes';
    if (r.kind === 'compare') { renderCompare(r.id, r.focus); for (const a of document.querySelectorAll('.side a[data-sec]')) { a.classList.toggle('on', a.dataset.sec === 'resumes'); a.toggleAttribute('aria-current', a.dataset.sec === 'resumes'); } if (key !== lastRoute) window.scrollTo(0, 0); lastRoute = key; document.title = 'Compare · ApplyKit'; return; }
    if (r.kind === 'application') { keepFocus(() => renderAppDetail(r.id)); if (key !== lastRoute) { window.scrollTo(0, 0); $('detail').querySelector('.back')?.focus({ preventScroll: true }); } for (const a of document.querySelectorAll('.side a[data-sec]')) { a.classList.toggle('on', a.dataset.sec === sec); a.toggleAttribute('aria-current', a.dataset.sec === sec); } lastRoute = key; return; }
    if (key !== lastRoute) ApplyKitResumeEditor.reset();
    keepFocus(() => renderDetail(r));
    if (key !== lastRoute) { window.scrollTo(0, 0); if (r.focus) setTimeout(() => document.getElementById('row-' + r.focus)?.scrollIntoView({ block: 'center' }), 50); else $('detail').querySelector('.back')?.focus({ preventScroll: true }); }
    for (const a of document.querySelectorAll('.side a[data-sec]')) { a.classList.toggle('on', a.dataset.sec === 'resumes'); a.toggleAttribute('aria-current', a.dataset.sec === 'resumes'); }
    document.title = `${role(S.profiles.find(p => p.id === r.id))} · You`;
  } else {
    document.title = 'ApplyKit';
    // One section at a time, like System Settings: the sidebar swaps the content; nothing navigates away.
    const pane = paneOf(), target = location.hash.slice(1);
    for (const el of document.querySelectorAll('#main > .pane')) el.hidden = el.dataset.pane !== pane;
    for (const a of document.querySelectorAll('.side a[data-sec]')) { a.classList.toggle('on', a.dataset.sec === pane); a.toggleAttribute('aria-current', a.dataset.sec === pane); }
    keepFocus(() => { renderOverview(); renderAbout(); renderResumes(); renderStory(); renderWork(); renderLooking(); renderPrivate(); renderAnswers(); renderApplications(); renderSites(); renderData(); });
    if (pane !== lastPane || target !== lastTarget) { const sub = target && target !== pane && PANE_OF[target] === pane ? $(target) : null; if (sub) sub.scrollIntoView({ block: 'start' }); else if (pane !== lastPane) window.scrollTo(0, 0); lastPane = pane; lastTarget = target; }

  }
  lastRoute = key;
}
// #applications/<stage> (from the Companion's pipeline meter) opens the board on that column.
function addFromHash() { if (location.hash === '#resumes/add') { history.replaceState(null, '', '#resumes'); setTimeout(openAdd, 50); } }
function stageFromHash() { const m = /^#applications\/([a-z]+)$/.exec(location.hash); if (m) { focusStage = m[1]; if (appView !== 'board' && PL.STAGES.some(s => s.id === m[1])) appView = 'board'; } }
addEventListener('hashchange', () => { stageFromHash(); addFromHash(); render(true); });

// ── Add a résumé: an in-page sheet. Read a file, copy the default, or start blank. ──
function openAdd() {
  const d = $('add-sheet'), base = profile();
  $('add-copy').hidden = !base; if (base) $('add-copy').textContent = `Copy ${role(base)}`;
  $('add-error').hidden = true; d.showModal();
}
async function addProfile(p, note) {
  const { profiles = [], selectedProfile } = await chrome.storage.local.get(['profiles', 'selectedProfile']);
  const names = new Set(profiles.map(x => x.name)); let name = p.name || 'New résumé', n = 2; while (names.has(name)) name = `${p.name || 'New résumé'} ${n++}`;
  const next = [...profiles, { ...p, name }];
  await chrome.storage.local.set({ profiles: next, ...(selectedProfile && profiles.some(x => x.id === selectedProfile) ? {} : { selectedProfile: p.id }) });
  if (note) notes.set(p.id, note);
  $('add-sheet').close(); toast(`Added ${name}`, () => chrome.storage.local.set({ profiles, selectedProfile }));
  go('resume/' + p.id);
}
async function addFromFile(file) {
  if (!file) return;
  const drop = $('add-drop'); $('add-error').hidden = true; drop.classList.add('busy'); $('add-drop-title').textContent = `Reading ${file.name}…`;
  try { const { draft, warnings, unsure } = await ApplyKitResumeImport.read(file); await addProfile(draft, { file: file.name, warnings, unsure }); }
  catch (e) { $('add-error').textContent = e.message; $('add-error').hidden = false; }
  finally { drop.classList.remove('busy'); $('add-drop-title').textContent = 'Drop a PDF'; }
}
const SHARED_KEYS = ['firstName', 'lastName', 'preferredName', 'email', 'phone', 'phoneType', 'address', 'address2', 'city', 'state', 'postalCode', 'country', 'linkedin', 'github', 'portfolio', 'photo'];
$('add-file').addEventListener('change', () => { const f = $('add-file').files[0]; $('add-file').value = ''; addFromFile(f); });
for (const ev of ['dragenter', 'dragover']) $('add-drop').addEventListener(ev, e => { e.preventDefault(); $('add-drop').classList.add('over'); });
for (const ev of ['dragleave', 'drop']) $('add-drop').addEventListener(ev, e => { e.preventDefault(); $('add-drop').classList.remove('over'); });
$('add-drop').addEventListener('drop', e => addFromFile(e.dataTransfer?.files?.[0]));
$('add-copy').onclick = () => { const base = profile(); if (base) addProfile({ ...JSON.parse(JSON.stringify(base)), id: crypto.randomUUID(), name: `${base.name || role(base)} copy`, updatedAt: Date.now() }); };
$('add-blank').onclick = () => { const base = profile() || {}; addProfile({ ...Object.fromEntries(SHARED_KEYS.filter(k => base[k]).map(k => [k, base[k]])), id: crypto.randomUUID(), name: 'New résumé', workHistory: [], education: [], updatedAt: Date.now() }); };
$('add-close').onclick = () => $('add-sheet').close();
$('add-sheet').addEventListener('click', e => { if (e.target === $('add-sheet')) $('add-sheet').close(); });
async function load() {
  S = { ...S, ...(await chrome.storage.local.get(['profiles', 'selectedProfile', 'applicationPreferences', 'applications', 'pendingAnswers', 'fillTrust', 'workdayAccount', 'resumeSelections', 'weeklyGoal'])) };
  S.profiles ||= []; S.applications ||= []; S.pendingAnswers ||= []; S.fillTrust ||= {};
  try { resumes = await ApplyKitClient.request({ type: 'resume:list' }); } catch { resumes = []; }
}
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && ['profiles', 'selectedProfile', 'applicationPreferences', 'applications', 'pendingAnswers', 'fillTrust', 'workdayAccount', 'resumeSelections', 'weeklyGoal'].some(k => changes[k])) load().then(render); });
(async () => {
  await load(); stageFromHash(); render(); addFromHash();
})();
