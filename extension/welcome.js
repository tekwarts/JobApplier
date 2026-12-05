// First run in under a minute: drop a résumé (read on this device), confirm what was found, choose where you can work,
// and the privacy promise. Salary, start date and work style are asked later, the first time a form needs them.
const $ = id => document.getElementById(id);
const COUNTRIES = [['Canada', '🇨🇦'], ['United States', '🇺🇸'], ['United Kingdom', '🇬🇧'], ['Australia', '🇦🇺'], ['Germany', '🇩🇪'], ['India', '🇮🇳'], ['Ireland', '🇮🇪'], ['Netherlands', '🇳🇱'], ['Singapore', '🇸🇬']];
// Step 0 (only when accounts are set up in config.js): sign in with Google, or continue without an account.
const CFG = globalThis.ApplyKitConfig || {}, ACCOUNTS = Boolean(CFG.supabaseUrl && CFG.supabaseAnonKey), FIRST = ACCOUNTS ? 0 : 1, TOTAL = ACCOUNTS ? 5 : 4;
let draft = null, resume = null, step = FIRST, signedIn = false;
const picked = new Set();

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'value') el.value = v; else el.setAttribute(k, v); }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
  return el;
}
function go(n) {
  step = n;
  for (let i = 0; i <= 5; i++) $('s' + i).hidden = i !== n;
  const at = n - FIRST + 1;
  $('step-label').textContent = n <= 4 ? `Step ${at} of ${TOTAL}` : 'Done';
  document.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i === Math.min(at, TOTAL) - 1));
  const target = $('s' + n).querySelector('h1'); target.tabIndex = -1; target.focus({ preventScroll: true });
}
function fail(text) { $('error').textContent = text; $('error').hidden = false; $('drop').classList.remove('busy'); $('drop-title').textContent = 'Drop a PDF'; $('drop-sub').textContent = dropSub(); }
// Signed in with sync on, the résumé is also backed up to the account, so "stays on this Mac" would be untrue.
const dropSub = () => signedIn ? 'or click to choose one. It’s backed up to your ApplyKit account.' : 'or click to choose one. It stays on this Mac.';

// ── Step 1: read the résumé on this device ──
async function take(file) {
  if (!file) return;
  $('error').hidden = true;
  if (!/\.(pdf|doc|docx)$/i.test(file.name) || !file.size || file.size > 8 * 1024 * 1024) return fail('Choose a PDF, DOC or DOCX up to 8 MB.');
  $('drop').classList.add('busy'); $('drop-title').textContent = 'Reading ' + file.name + '…'; $('drop-sub').textContent = signedIn ? 'Reading it…' : 'On this Mac. Nothing is uploaded.';
  try {
    const result = await ApplyKitResumeImport.read(file);
    resume = result.resume; draft = result.draft;
    // Signed in: ApplyKit AI reads the CV too, and its reading wins where it has a value (the built-in one fills the rest).
    if (signedIn && resume?.extraction?.text && globalThis.ApplyKitAI) {
      $('drop-sub').textContent = 'ApplyKit AI is reading it…';
      try { const { profile } = await ApplyKitClient.request({ type: 'account:ai-extract', text: resume.extraction.text, file: file.name });
        const merged = ApplyKitAI.merge(draft, profile).profile; draft = { ...merged, id: draft.id, resumeId: draft.resumeId, name: merged.jobTitle || draft.name, updatedAt: Date.now() }; } catch {}
    }
    renderFound(result.unsure);
    go(2);
  } catch (error) { fail(error.message || 'That file could not be read.'); }
}
$('file').addEventListener('change', () => take($('file').files[0]));
const drop = $('drop');
for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); });
for (const ev of ['dragleave', 'drop']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); });
drop.addEventListener('drop', e => take(e.dataTransfer?.files?.[0]));
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); if (step === 1) take(e.dataTransfer?.files?.[0]); });

// ── Step 2: what we found; amber rows are the ones we're unsure of ──
function renderFound(unsure) {
  const d = draft, work = d.workHistory?.[0], edu = d.education?.[0];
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
  $('found').replaceChildren(...rows.map(r => {
    const row = h('div', { class: 'r' + (r.unsure ? ' unsure' : '') }, h('span', { text: r.value || 'Not found', title: r.value || '' }));
    if (!r.unsure) row.append(h('small', { text: r.label }));
    else if (r.edit) row.append(h('button', { type: 'button', text: r.value ? 'Is this right?' : 'Add it', onclick: () => editRow(row, r) }));
    else row.append(h('small', { text: r.label + ' · check in You' }));
    return row;
  }));
}
function editRow(row, r) {
  const input = h('input', { type: r.key === 'email' ? 'email' : 'text', value: r.value || '', 'aria-label': r.label, placeholder: r.label });
  row.replaceChildren(input, h('small', { text: r.label })); row.classList.remove('unsure'); input.focus();
  input.addEventListener('change', () => {
    const v = input.value.trim();
    if (r.key === 'name') { const parts = v.split(/\s+/); draft.firstName = parts[0] || ''; draft.lastName = parts.slice(1).join(' '); }
    else draft[r.key] = v;
  });
}
$('looks-right').onclick = async () => {
  document.activeElement?.blur?.();
  if (!draft.firstName || !draft.lastName) { const r = [...$('found').children][0]; editRow(r, { key: 'name', label: 'Name', value: [draft.firstName, draft.lastName].filter(Boolean).join(' ') }); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email || '')) { const r = [...$('found').children].find(x => /mail|Not found/i.test(x.textContent)) || $('found').children[1]; editRow(r, { key: 'email', label: 'Email', value: draft.email || '' }); return; }
  const { profiles = [] } = await chrome.storage.local.get('profiles');
  await chrome.storage.local.set({ profiles: [...profiles, draft], selectedProfile: draft.id });
  renderCountries(); go(3);
};

// ── Step 3: where you can work without sponsorship ──
async function renderCountries() {
  const { applicationPreferences } = await chrome.storage.local.get('applicationPreferences');
  const existing = ApplyKitPolicy.effective(applicationPreferences).countries || {};
  picked.clear(); for (const [name, c] of Object.entries(existing)) if (c.workAuthorized === true && c.requiresSponsorship !== true) picked.add(name);
  $('countries').replaceChildren(...[...COUNTRIES, ...Object.keys(existing).filter(n => !COUNTRIES.some(([c]) => c === n)).map(n => [n, '🌐'])].map(([name, flag]) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(picked.has(name)), text: `${flag} ${name}` });
    b.onclick = () => { picked.has(name) ? picked.delete(name) : picked.add(name); b.setAttribute('aria-pressed', String(picked.has(name))); };
    return b;
  }));
}
$('countries-next').onclick = async () => {
  const { applicationPreferences } = await chrome.storage.local.get('applicationPreferences');
  const global = JSON.parse(JSON.stringify(applicationPreferences || ApplyKitPolicy.defaults()));
  global.countries ||= {};
  for (const [name] of COUNTRIES) {
    const before = global.countries[name];
    if (picked.has(name)) global.countries[name] = { ...before, workAuthorized: true, requiresSponsorship: false, futureSponsorship: false, workPermitRequired: false };
    else if (before && before.workAuthorized === true && before.requiresSponsorship !== true) delete global.countries[name];
  }
  global.finalSubmission = 'manual';
  await chrome.storage.local.set({ applicationPreferences: global });
  go(4);
};

// ── Step 4 → done ──
$('finish').onclick = () => go(5);

// ── Step 0: optional Google sign-in ──
document.querySelector('.dots').replaceChildren(...Array.from({ length: TOTAL }, () => h('i')));
if (ACCOUNTS) {
  $('terms').href = `${CFG.siteUrl}/terms.html`; $('privacy').href = `${CFG.siteUrl}/privacy.html`;
  if (CFG.plans?.free) $('perk-ai').textContent = `${CFG.plans.free} ApplyKit AI requests a month, free.`;
  $('google').onclick = async () => {
    $('google').disabled = true; $('google-label').textContent = 'Opening Google…'; $('auth-error').hidden = true;
    try {
      await ApplyKitClient.request({ type: 'account:sign-in' });
      signedIn = true; $('drop-sub').textContent = dropSub();
      // Signed in on another computer before: the synced profiles are already here, so the résumé step is skipped.
      const { profiles = [] } = await chrome.storage.local.get('profiles');
      if (profiles.length) { $('welcome-back').hidden = false; go(5); } else go(1);
    } catch (error) {
      $('auth-error').textContent = error.message; $('auth-error').hidden = false;
      $('google').disabled = false; $('google-label').textContent = 'Continue with Google';
    }
  };
  $('skip').onclick = () => go(1);
  ApplyKitClient.request({ type: 'account:state' }).then(s => { if (s?.account) { signedIn = true; $('drop-sub').textContent = dropSub(); go(1); } else go(0); }).catch(() => go(0));
} else go(1);
