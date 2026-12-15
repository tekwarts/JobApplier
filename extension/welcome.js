// Setup after the lesson (learn.html, see welcome.html): "Now, yours." reads the user's résumé on this computer, greets
// them by name, pre-picks where they can work from it, and they're ready. Screens change with a view transition.
const $ = id => document.getElementById(id);
const OB = globalThis.ApplyKitOnboarding, CFG = globalThis.ApplyKitConfig || {};
const COUNTRIES = [['United States', '🇺🇸'], ['Canada', '🇨🇦'], ['United Kingdom', '🇬🇧'], ['Australia', '🇦🇺'], ['Germany', '🇩🇪'], ['India', '🇮🇳'], ['Ireland', '🇮🇪'], ['Netherlands', '🇳🇱'], ['Singapore', '🇸🇬']];
const ALIASES = { 'United States': /^(united states|usa?|u\.s\.a?\.?)$/i, 'United Kingdom': /^(united kingdom|uk|u\.k\.|great britain|england|scotland|wales)$/i };
const SCREENS = ['yours', 'found-step', 'where', 'logins', 'ready'];
let draft = null, step = '', signedIn = false;
const picked = new Set();

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'value') el.value = v; else el.setAttribute(k, v); }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
  return el;
}
$('dots').replaceChildren(...SCREENS.map(() => h('li')));

function show(id) {
  step = id;
  for (const name of SCREENS) $(name).hidden = name !== id;
  const at = SCREENS.indexOf(id);
  [...$('dots').children].forEach((d, i) => { d.classList.toggle('on', i === at); d.classList.toggle('past', i < at); });
  const screen = $(id);
  const target = screen.querySelector('h1'); target.tabIndex = -1; target.focus({ preventScroll: true });
  history.replaceState(null, '', '#' + id);
}
function go(id) { const back = SCREENS.indexOf(id) < SCREENS.indexOf(step); return OB.transition(() => show(id), back ? 'back' : 'forward'); }
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => go(b.dataset.go);

// ── Now, yours: the résumé is read on this computer ──
const DROP_SUB = 'PDF or Word · or click to choose';
function fail(text) { $('error').textContent = text; $('error').hidden = false; $('drop').classList.remove('busy'); $('drop-title').textContent = 'Drop your résumé'; $('drop-sub').textContent = DROP_SUB; }
async function take(file) {
  if (!file) return;
  $('error').hidden = true;
  if (!/\.(pdf|doc|docx)$/i.test(file.name) || !file.size || file.size > 8 * 1024 * 1024) return fail('Choose a PDF, DOC or DOCX up to 8 MB.');
  $('drop').classList.add('busy'); $('drop-title').textContent = 'Reading ' + file.name + '…'; $('drop-sub').textContent = 'On this computer';
  try {
    const result = await ApplyKitResumeImport.read(file);
    const resume = result.resume; draft = result.draft;
    // Signed in: JobFiller AI reads it too, and its reading wins where it has a value.
    if (signedIn && resume?.extraction?.text && globalThis.ApplyKitAI) {
      $('drop-sub').textContent = 'JobFiller AI is reading it…';
      try { const { profile } = await ApplyKitClient.request({ type: 'account:ai-extract', text: resume.extraction.text, file: file.name });
        const merged = ApplyKitAI.merge(draft, profile).profile; draft = { ...merged, id: draft.id, resumeId: draft.resumeId, name: merged.jobTitle || draft.name, updatedAt: Date.now() }; } catch {}
    }
    renderFound(result.unsure);
    go('found-step');
  } catch (error) { fail(error.message || 'That file could not be read.'); }
}
$('file').addEventListener('change', () => take($('file').files[0]));
const drop = $('drop');
for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); });
for (const ev of ['dragleave', 'drop']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); });
drop.addEventListener('drop', e => take(e.dataTransfer?.files?.[0]));
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); if (step === 'yours') take(e.dataTransfer?.files?.[0]); });

// ── Hello, <name>: what was found; amber rows are the ones to check ──
function renderFound(unsure) {
  const d = draft, work = d.workHistory?.[0], edu = d.education?.[0];
  $('h-found').textContent = d.preferredName || d.firstName ? `Hello, ${d.preferredName || d.firstName}.` : 'Hello.';
  const range = e => [String(e?.startDate || '').slice(0, 4), e?.current ? 'now' : String(e?.endDate || '').slice(0, 4)].filter(Boolean).join('–');
  const rows = [
    { key: 'name', label: 'Name', value: [d.firstName, d.lastName].filter(Boolean).join(' '), unsure: unsure.includes('name'), edit: true },
    { key: 'email', label: 'Email', value: d.email, unsure: !d.email, edit: true },
    { key: 'phone', label: 'Phone', value: d.phone, unsure: !d.phone, edit: true },
    { key: 'city', label: 'Location', value: [d.city, d.state, d.country].filter(Boolean).join(', '), unsure: !d.city },
    { label: 'Role', value: work ? `${work.title || ''}${work.company ? ' · ' + work.company : ''}${range(work) ? ' · ' + range(work) : ''}` : '', unsure: !work || !work.startDate },
    { label: 'Education', value: edu ? [edu.school || edu.degree, range(edu)].filter(Boolean).join(' · ') : '', unsure: !edu || !edu.endDate && !edu.startDate },
    { label: 'Skills', value: String(d.technicalSkills || '').split(/[,;]/).map(x => x.trim()).filter(Boolean).slice(0, 5).join(', ') },
  ].filter(r => r.value || r.unsure);
  $('found').replaceChildren(...rows.map((r, i) => {
    const row = h('div', { class: 'r' + (r.unsure ? ' unsure' : ''), style: `--i:${i}` }, h('small', { text: r.label }), h('span', { text: r.value || 'Not found', title: r.value || '' }));
    if (r.unsure && r.edit) row.append(h('button', { type: 'button', text: r.value ? 'Fix' : 'Add', onclick: () => editRow(row, r) }));
    return row;
  }));
}
function editRow(row, r) {
  const input = h('input', { type: r.key === 'email' ? 'email' : 'text', value: r.value || '', 'aria-label': r.label, placeholder: r.label });
  row.replaceChildren(h('small', { text: r.label }), input); row.classList.remove('unsure'); input.focus();
  input.addEventListener('change', () => {
    const v = input.value.trim();
    if (r.key === 'name') { const parts = v.split(/\s+/); draft.firstName = parts[0] || ''; draft.lastName = parts.slice(1).join(' '); }
    else draft[r.key] = v;
  });
}
$('looks-right').onclick = async () => {
  document.activeElement?.blur?.();
  if (!draft.firstName || !draft.lastName) { const r = [...$('found').children][0]; editRow(r, { key: 'name', label: 'Name', value: [draft.firstName, draft.lastName].filter(Boolean).join(' ') }); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email || '')) { const r = [...$('found').children].find(x => /mail/i.test(x.textContent)) || $('found').children[1]; editRow(r, { key: 'email', label: 'Email', value: draft.email || '' }); return; }
  const { profiles = [] } = await chrome.storage.local.get('profiles');
  await chrome.storage.local.set({ profiles: [...profiles, draft], selectedProfile: draft.id });
  await renderCountries(); go('where');
};

// ── Where you can work: pre-picked from saved choices and the country on the résumé ──
async function renderCountries() {
  const { applicationPreferences } = await chrome.storage.local.get('applicationPreferences');
  const existing = ApplyKitPolicy.effective(applicationPreferences).countries || {};
  picked.clear(); for (const [name, c] of Object.entries(existing)) if (c.workAuthorized === true && c.requiresSponsorship !== true) picked.add(name);
  const country = String(draft?.country || '').trim();
  const home = COUNTRIES.find(([name]) => (ALIASES[name] || new RegExp(`^${name}$`, 'i')).test(country));
  if (home) picked.add(home[0]);
  const saved = String(ApplyKitPolicy.effective(applicationPreferences).eligibility?.citizenship || '').trim();
  $('citizenship').value = saved;
  $('citizen-list').replaceChildren(...[...COUNTRIES.map(([n]) => n), 'China', 'Mexico', 'Brazil', 'France', 'Philippines', 'Pakistan', 'Nigeria', 'South Korea', 'Japan', 'Vietnam'].map(n => h('option', { value: n })));
  $('countries').replaceChildren(...[...COUNTRIES, ...Object.keys(existing).filter(n => !COUNTRIES.some(([c]) => c === n)).map(n => [n, '🌐'])].map(([name, flag]) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(picked.has(name)), text: `${flag} ${name}` });
    b.onclick = () => { picked.has(name) ? picked.delete(name) : picked.add(name); b.setAttribute('aria-pressed', String(picked.has(name))); };
    return b;
  }));
}
$('citizenship').addEventListener('input', () => { $('where-error').hidden = true; });
$('countries-next').onclick = async () => {
  const { applicationPreferences } = await chrome.storage.local.get('applicationPreferences');
  const global = JSON.parse(JSON.stringify(applicationPreferences || ApplyKitPolicy.defaults()));
  global.countries ||= {};
  for (const [name] of COUNTRIES) {
    const before = global.countries[name];
    if (picked.has(name)) global.countries[name] = { ...before, workAuthorized: true, requiresSponsorship: false, futureSponsorship: false, workPermitRequired: false };
    else if (before && before.workAuthorized === true && before.requiresSponsorship !== true) delete global.countries[name];
  }
  const citizenship = $('citizenship').value.split(/\s*[,;/]\s*|\s+and\s+/).map(v => v.trim()).filter(Boolean).join(', ');
  if (!citizenship) { $('where-error').textContent = 'Add your citizenship. JobFiller needs it for visa questions.'; $('where-error').hidden = false; $('citizenship').focus(); return; }
  global.eligibility = { ...(global.eligibility || {}), citizenship };
  await chrome.storage.local.set({ applicationPreferences: global });
  await renderLogin(); go('logins');
};

// ── One login for job sites: Workday, SuccessFactors and iCIMS want an account per company. Saved as the same
// workdayAccount the Job-site logins page edits; the email defaults to the résumé's. ──
let savedLogin = null;
function suggestPassword() {
  const W = ['Maple', 'Harbor', 'Quartz', 'Ember', 'Willow', 'Cobalt', 'Juniper', 'Signal', 'Lantern', 'Copper', 'Meadow', 'Tidal'], r = new Uint32Array(4); crypto.getRandomValues(r);
  return `${W[r[0] % W.length]}-${W[r[1] % W.length]}-${10 + r[2] % 89}-${W[r[3] % W.length]}!`;
}
function showPassword(on) { $('login-password').type = on ? 'text' : 'password'; $('login-show').textContent = on ? 'Hide' : 'Show'; $('login-show').setAttribute('aria-pressed', String(on)); }
function passwordButtons() { const has = Boolean($('login-password').value); $('login-suggest').hidden = has; $('login-show').hidden = !has; }
async function renderLogin() {
  savedLogin = (await chrome.storage.local.get('workdayAccount')).workdayAccount || null;
  $('login-email').value = savedLogin?.email || draft?.email || '';
  $('login-password').value = '';
  $('login-password').placeholder = savedLogin?.password ? 'Saved · type to change' : 'At least 8 characters';
  $('login-pw-label').textContent = savedLogin?.password ? 'Password (saved)' : 'Password';
  $('login-error').hidden = true; showPassword(false); passwordButtons();
}
for (const id of ['login-email', 'login-password']) $(id).addEventListener('input', () => { $('login-error').hidden = true; passwordButtons(); });
$('login-suggest').onclick = () => { $('login-error').hidden = true; $('login-password').value = suggestPassword(); showPassword(true); passwordButtons(); $('login-password').focus(); };
$('login-show').onclick = () => showPassword($('login-password').type === 'password');
$('login-skip').onclick = () => go('ready');
$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('login-email').value.trim(), password = $('login-password').value;
  const fail = (text, el) => { $('login-error').textContent = text; $('login-error').hidden = false; el.focus(); };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Enter a valid email.', $('login-email'));
  if (!password && !savedLogin?.password) return fail('Choose a password, or tap Suggest for a strong one.', $('login-password'));
  if (password && password.length < 8) return fail('Use at least 8 characters. Most job sites require it.', $('login-password'));
  await chrome.storage.local.set({ workdayAccount: { autoCreate: true, enabled: true, ...(savedLogin || {}), email, ...(password ? { password } : {}), updatedAt: Date.now() } });
  go('ready');
});

// ── Ready: optional Google backup, one quiet line ──
if (OB.accounts) {
  $('privacy').href = `${CFG.siteUrl}/privacy.html`;
  const FREE = globalThis.ApplyKitPlans?.PLANS.free;
  if (FREE) $('backup-note').firstChild.textContent = 'Required to fill applications. Free: sync across computers, plus JobFiller AI that writes answers your profile doesn’t cover. ';
  ApplyKitClient.request({ type: 'account:state' }).then(s => { signedIn = Boolean(s?.account); $('backup').hidden = signedIn; }).catch(() => { $('backup').hidden = false; });
  $('google').onclick = async () => {
    $('google').disabled = true; $('google-label').textContent = 'Opening Google…'; $('auth-error').hidden = true;
    try { await ApplyKitClient.request({ type: 'account:sign-in' }); signedIn = true; $('google-label').textContent = 'Backed up ✓'; }
    catch (error) { $('auth-error').textContent = error.message; $('auth-error').hidden = false; $('google').disabled = false; $('google-label').textContent = 'Back up with Google'; }
  };
}

const start = location.hash.slice(1);
if (start === 'logins') renderLogin();
show(SCREENS.includes(start) ? start : 'yours');
