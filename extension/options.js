const $ = id => document.getElementById(id);

// All scalar profile fields saved to / loaded from storage.
// Extra fields added in v1.3: preferredName, yearsOfExperience, expectedSalary,
// noticePeriod, workAuthorized, requiresSponsorship, willingToRelocate, workLocation.
const fields = [
  'name', 'firstName', 'lastName', 'preferredName',
  'email', 'phone', 'phoneType',
  'address', 'address2', 'city', 'state', 'postalCode', 'country',
  'jobTitle', 'currentCompany', 'yearsOfExperience', 'expectedSalary', 'noticePeriod',
  'linkedin', 'github', 'portfolio',
  'workAuthorized', 'requiresSponsorship', 'willingToRelocate', 'workLocation',
  'previouslyEmployed', 'previouslyApplied', 'relativesAtEmployer', 'knowsEmployee', 'governmentOfficial', 'seniorCommercialReferral', 'conflictOfInterest',
  'resumeId',
];

// Answers now edits these (per profile, or all profiles at once); the profile page keeps whatever is stored.
const movedKeys = new Set(['workAuthorized', 'requiresSponsorship', 'willingToRelocate', 'workLocation', 'previouslyEmployed', 'previouslyApplied', 'relativesAtEmployer', 'knowsEmployee', 'governmentOfficial', 'seniorCommercialReferral', 'conflictOfInterest']);
// Experience and education are kept newest first: current entries, then by end date, then by start date.
function newestFirst(list) {
  const at = (v, end) => { const m = /^(\d{4})(?:-(\d{2}))?/.exec(v || ''); return m ? +m[1] * 12 + ((m[2] ? +m[2] : end ? 12 : 1) - 1) : null; };
  return list.map((e, i) => ({ e, i })).sort((a, b) => (Number(!!b.e.current) - Number(!!a.e.current)) || ((at(b.e.endDate, true) ?? 1e9) - (at(a.e.endDate, true) ?? 1e9)) || ((at(b.e.startDate) ?? 0) - (at(a.e.startDate) ?? 0)) || a.i - b.i).map(x => x.e);
}
let profiles = [], resumes = [], editingId = null, dirty = false, importing = false, draftMetadata = {};
let ai = {}, lastImport = null, draftPristine = false, photo = '';
const workEditor = ApplyKitHistoryEditor.create($('work-history'), 'work', () => { dirty = true; renderHero(); });
const educationEditor = ApplyKitHistoryEditor.create($('education-history'), 'education', () => { dirty = true; renderHero(); });
const answersEditor = ApplyKitAnswersEditor.create($('custom-answers'), () => { dirty = true; });
const languagesEditor = globalThis.ApplyKitLanguagesEditor && $('languages') ? ApplyKitLanguagesEditor.create($('languages'), () => { dirty = true; }) : null;
if (languagesEditor) $('add-language').onclick = () => { try { languagesEditor.add(); } catch (error) { status(error.message, true); } };
$('add-answer').onclick = () => { try { answersEditor.add(); } catch (error) { status(error.message, true); } };
$('add-work').onclick = () => { try { workEditor.add(); } catch (error) { status(error.message, true); } };
$('add-education').onclick = () => { try { educationEditor.add(); } catch (error) { status(error.message, true); } };
let statusTimer;
$('status').onclick = () => { $('status').hidden = true; };
function status(text, error = false) {
  $('status').hidden = false; $('status').className = 'notice page-status toast' + (error ? ' error' : ''); $('status').textContent = text;
  clearTimeout(statusTimer); if (!error) statusTimer = setTimeout(() => { $('status').hidden = true; }, 7000);
}
const request = message => ApplyKitClient.request(message);
function canLeave() { if (importing) { status('Please wait for the current resume import to finish.'); return false; } return !dirty || confirm('Discard your unsaved profile changes?'); }
function beginImport() {
  importing = true;
  const controls = [...document.querySelectorAll('#profile-form input, #profile-form select, #profile-form textarea, #profile-form button, #new-profile, #upload, #import-upload, #parse-text, .resume-actions button')];
  const prior = controls.map(el => [el, el.disabled]); controls.forEach(el => { el.disabled = true; });
  return () => { importing = false; for (const [el, disabled] of prior) if (el.isConnected) el.disabled = disabled; };
}
// Hero header: who this profile is, how to reach them, and how complete it is.
function renderHero() {
  const value = key => ($(key)?.value || '').trim();
  const first = value('firstName'), last = value('lastName'), full = [first, last].filter(Boolean).join(' ');
  let work = [], education = [];
  try { work = workEditor.read(); education = educationEditor.read(); } catch { /* editors mid-render */ }
  $('profile-avatar').textContent = photo ? '' : ((first[0] || '') + (last[0] || '')).toUpperCase() || '+';
  const avatar = $('profile-avatar');
  if (avatar.style) avatar.style.backgroundImage = photo ? `url("${photo}")` : '';
  avatar.classList?.toggle('has-photo', Boolean(photo)); avatar.title = photo ? 'Change photo' : 'Add a profile photo';
  if ($('photo-remove')) $('photo-remove').hidden = !photo;
  $('hero-name').textContent = full || value('name') || 'New profile';
  const role = [value('jobTitle'), value('currentCompany')].filter(Boolean).join(' at ');
  const place = [value('city'), value('state') || value('country')].filter(Boolean).join(', ');
  $('hero-sub').textContent = [role, place].filter(Boolean).join(' · ') || 'Add your details, or import them from a resume.';
  const chips = [];
  for (const [key, label, href] of [['email', value('email'), 'mailto:' + value('email')], ['phone', value('phone'), ''], ['linkedin', value('linkedin').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), value('linkedin')], ['github', value('github').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), value('github')]]) {
    if (!label) continue;
    const chip = document.createElement(href && /^(https:|mailto:)/.test(href) ? 'a' : 'span'); chip.className = 'chip chip-' + key; chip.textContent = label;
    if (chip.tagName === 'A') { chip.href = href; chip.target = '_blank'; chip.rel = 'noopener'; }
    chips.push(chip);
  }
  $('hero-chips').replaceChildren(...chips);
  const checks = [first, last, value('email'), value('phone'), value('city'), value('country'), value('jobTitle'), value('linkedin'), value('workAuthorized'), work.length, education.length, $('summary')?.value.trim(), $('technicalSkills')?.value.trim()];
  const percent = Math.round(checks.filter(Boolean).length / checks.length * 100);
  $('completeness').textContent = percent + '%'; $('completeness-ring').setAttribute('stroke-dasharray', `${percent} 100`);
  $('count-work').textContent = work.length; $('count-education').textContent = education.length;
}
// ── Profiles gallery: one card per version of you, compared by what differs (resume, use), not by job title ──
let applications = [], selectedProfile = '';
const roleOf = p => String(p?.name || '').replace(/\.(pdf|docx?)$/i, '').split(/\s*[-–—|·]\s*/)[0] || p?.name || 'Untitled profile';
function usage(p) {
  const mine = applications.filter(a => a.profileId === p.id);
  if (!mine.length) return 'Never used';
  const last = mine.map(a => a.appliedAt || String(a.startedAt || '').slice(0, 10)).filter(Boolean).sort().at(-1);
  if (!last) return `Used ${mine.length}×`;
  const days = Math.round((Date.now() - new Date(last + 'T12:00:00').getTime()) / 864e5);
  const when = days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? `${days}d ago` : days < 60 ? `${Math.round(days / 7)}w ago` : new Date(last + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `Used ${mine.length}× · ${when}`;
}
function galleryCard(p) {
  const card = document.createElement('div'); card.className = 'g-card' + (p.id === selectedProfile ? ' filling' : ''); card.setAttribute('role', 'listitem');
  const open = document.createElement('button'); open.type = 'button'; open.className = 'g-open';
  const avatar = document.createElement('span'); avatar.className = 'g-avatar';
  if (p.photo && avatar.style) avatar.style.backgroundImage = `url("${p.photo}")`; else avatar.textContent = ((p.firstName || '')[0] || '' ) + ((p.lastName || '')[0] || '') || '?';
  const name = document.createElement('strong'); name.textContent = roleOf(p);
  const resume = document.createElement('span'); const r = resumes.find(x => x.id === p.resumeId); resume.className = 'g-resume' + (r ? '' : ' none'); const resumeName = document.createElement('span'); resumeName.textContent = r ? r.name : 'No resume'; resume.append(resumeName); resume.title = resumeName.textContent;
  const use = document.createElement('small'); use.className = 'g-use'; use.textContent = usage(p);
  open.append(avatar, name, resume, use);
  if (p.id === selectedProfile) { const badge = document.createElement('span'); badge.className = 'g-filling'; badge.textContent = 'Filling as'; open.append(badge); }
  open.title = p.name || ''; open.setAttribute('aria-label', `${roleOf(p)}${p.id === selectedProfile ? ', filling as' : ''}. ${resume.textContent}. ${use.textContent}. Open`);
  open.onclick = () => { if (canLeave()) edit(p, { reveal: true }); };
  const menu = document.createElement('details'); menu.className = 'g-menu';
  const sum = document.createElement('summary'); sum.setAttribute('aria-label', 'More for ' + roleOf(p)); sum.textContent = '•••';
  const list = document.createElement('div'); list.className = 'g-menu-list';
  const item = (text, fn, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = cls; b.onclick = () => { menu.open = false; fn(); }; list.append(b); };
  if (p.id !== selectedProfile) item('Fill as this profile', () => globalThis.ApplyKitNav?.choose(p.id));
  item('Duplicate', () => { if (!canLeave()) return; edit(p, { reveal: true }); duplicate(); });
  item('Delete…', () => deleteProfile(p.id), 'danger');
  menu.append(sum, list);
  card.append(open, menu);
  return card;
}
function renderProfiles() {
  const box = $('profiles'); box.replaceChildren();
  const countEl = $('profile-count'); if (countEl) countEl.textContent = profiles.length;
  for (const p of profiles) box.append(galleryCard(p));
  const add = document.createElement('button'); add.type = 'button'; add.className = 'g-card g-new'; add.innerHTML = '<span class="g-plus" aria-hidden="true">+</span><strong>New profile</strong><small>From a resume</small>';
  add.onclick = () => openSheet(); box.append(add);
  // A resume no profile uses can start one.
  for (const r of resumes.filter(r => !profiles.some(p => p.resumeId === r.id))) {
    const c = document.createElement('button'); c.type = 'button'; c.className = 'g-card g-unused';
    const doc = document.createElement('span'), title = document.createElement('strong'), note = document.createElement('small');
    doc.className = 'g-doc'; title.textContent = r.name; note.textContent = 'Unused resume · Make a profile'; c.append(doc, title, note);
    c.onclick = () => createFromResume(r); box.append(c);
  }
  if ($('gallery-hint')) $('gallery-hint').hidden = profiles.length !== 1;
  if ($('pf-switch')) {
    $('pf-switch').replaceChildren(...profiles.map(p => Object.assign(document.createElement('option'), { value: p.id, textContent: roleOf(p) })));
    $('pf-switch').hidden = profiles.length < 2 || !editingId; if (editingId) $('pf-switch').value = editingId;
  }
}
async function deleteProfile(id) {
  const p = profiles.find(x => x.id === id); if (!p || !confirm(`Delete “${roleOf(p)}”? Its resume file stays in JobFiller.`)) return;
  try {
    const state = await chrome.storage.local.get(['profiles', 'selectedProfile']);
    const next = (state.profiles || []).filter(x => x.id !== id);
    await chrome.storage.local.set({ profiles: next, ...(state.selectedProfile === id ? { selectedProfile: next[0]?.id || '' } : {}) });
    profiles = next; if (editingId === id) edit(profiles[0] || null); else renderProfiles();
    globalThis.ApplyKitTabs?.show('profiles'); status('Profile deleted.');
  } catch (error) { status(error.message, true); }
}
async function createFromResume(r) {
  if (!canLeave()) return;
  const finishImport = beginImport();
  try {
    status('Extracting resume locally…');
    const stored = await request({ type: 'resume:download', id: r.id });
    if (!stored) throw new Error('Resume no longer exists.');
    const file = new File([Uint8Array.from(atob(stored.data), c => c.charCodeAt(0))], stored.name, { type: stored.type });
    await extractIntoDraft(file, stored);
  } catch (error) { status(error.message, true); }
  finally { finishImport(); }
}
// Arrow keys move between gallery cards.
$('profiles').addEventListener?.('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  const items = [...$('profiles').querySelectorAll('.g-open, .g-new, .g-unused')], i = items.indexOf(document.activeElement); if (i < 0) return;
  e.preventDefault(); items[Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1)))].focus();
});
if ($('pf-switch')) $('pf-switch').onchange = () => { const p = profiles.find(x => x.id === $('pf-switch').value); if (p && p.id !== editingId) { if (canLeave()) edit(p, { reveal: true }); else $('pf-switch').value = editingId; } };
if ($('pf-back')) $('pf-back').onclick = e => { e.preventDefault(); if (!canLeave()) return; if (dirty && editingId) edit(profiles.find(p => p.id === editingId)); globalThis.ApplyKitTabs?.show('profiles'); };
function populateResumes(value = $('resumeId').value) {
  $('resumeId').replaceChildren();
  for (const r of [{ id: '', name: 'No default resume' }, ...resumes]) {
    const option = document.createElement('option'); option.value = r.id; option.textContent = r.name; $('resumeId').append(option);
  }
  $('resumeId').value = resumes.some(r => r.id === value) ? value : '';
}
function edit(profile, { reveal = false } = {}) {
  draftMetadata = { ...profile };
  editingId = profile?.id || null;
  workEditor.render(profile?.workHistory || []); educationEditor.render(profile?.education || []); answersEditor.render(profile?.customAnswers || []); languagesEditor?.render(ApplyKitLanguages.forProfile(profile || {}));
  $('import-review').hidden = true;
  for (const key of fields) $(key).value = profile?.[key] || '';
  photo = profile?.photo || '';
  if (globalThis.ApplyKitMetadataEditor) ApplyKitMetadataEditor.render(profile || {});
  $('editor-title').textContent = profile ? 'Edit profile' : 'Create a profile';
  $('delete-profile').hidden = !profile; $('new-label').hidden = !!profile;
  dirty = false; lastImport = null; renderProfiles(); renderHero(); setViewing(Boolean(profile?.id)); renderResumeTile();
  globalThis.ApplyKitProfilePage?.reviewing(false); globalThis.ApplyKitProfilePage?.refresh();
  // Only user actions switch tabs; the initial load keeps the tab named in the URL.
  if (reveal) { globalThis.ApplyKitTabs?.show('profile'); if (editingId) try { globalThis.history?.replaceState?.(null, '', String(globalThis.location?.href || '').split('#')[0] + '#profile:' + editingId); } catch { /* the URL is a convenience */ } }
}
// Profile photo: shown in the side panel with a copy button. Cropped to a 256 px square JPEG so storage stays small.
if ($('photo-file')) $('profile-avatar').onclick = () => $('photo-file').click();
if ($('photo-file')) $('photo-file').onchange = async () => {
  const file = $('photo-file').files[0]; $('photo-file').value = '';
  if (!file) return;
  try {
    if (!/^image\//.test(file.type)) throw Error('Choose an image file (PNG, JPEG, WebP or GIF).');
    const bitmap = await createImageBitmap(file), size = Math.min(bitmap.width, bitmap.height), canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    canvas.getContext('2d').drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, 256, 256);
    photo = canvas.toDataURL('image/jpeg', 0.88); dirty = true; renderHero(); status('Photo added. Save the profile to keep it.');
  } catch (error) { status(error.message || 'That image could not be read.', true); }
};
if ($('photo-remove')) $('photo-remove').onclick = () => { photo = ''; dirty = true; renderHero(); };
$('new-profile').onclick = () => openSheet();
// ── New profile sheet: from a resume (default), from scratch, or as a copy of the current profile ──
function openSheet() { const d = $('import-sheet'); if (!d.open) d.showModal?.(); $('sheet-copy').hidden = !editingId; }
function closeSheet() { const d = $('import-sheet'); if (d?.open) d.close(); }
$('sheet-close').onclick = closeSheet;
$('import-sheet').addEventListener('click', e => { if (e.target === $('import-sheet')) closeSheet(); });
$('sheet-blank').onclick = () => { if (!canLeave()) return; closeSheet(); edit(null, { reveal: true }); setViewing(false); $('name').focus(); };
$('sheet-copy').onclick = () => { closeSheet(); duplicate(); };
// Dropping a file anywhere on the sheet imports it.
$('import-sheet').addEventListener('dragover', e => { e.preventDefault(); $('import-sheet').classList?.add('dragging'); });
$('import-sheet').addEventListener('dragleave', e => { if (e.target === $('import-sheet')) $('import-sheet').classList?.remove('dragging'); });
$('import-sheet').addEventListener('drop', e => { e.preventDefault(); $('import-sheet').classList?.remove('dragging'); const file = e.dataTransfer?.files?.[0]; if (!file) return; const dt = new DataTransfer(); dt.items.add(file); $('import-upload').files = dt.files; $('import-upload').onchange(); });
function duplicate() {
  if (!editingId || !canLeave()) return;
  const source = profiles.find(p => p.id === editingId); if (!source) return;
  const copy = structuredClone(source); delete copy.id; copy.name = String(source.name || 'Profile').replace(/\.(pdf|docx?)$/i, '') + ' (copy)';
  edit(copy, { reveal: true }); editingId = null; setViewing(false); dirty = true;
  $('editor-title').textContent = 'New profile'; $('delete-profile').hidden = true; $('new-label').hidden = false;
  $('name').focus(); $('name').select?.(); status('A copy of the profile. Rename it, change what differs, then save.');
}
$('duplicate-profile').onclick = duplicate;
// ── Contact-card view: a saved profile reads like a card; Edit (or clicking any field) makes it editable ──
let viewing = false;
function setViewing(on) {
  viewing = on; $('profile-form').classList?.toggle('viewing', on);
  if (editingId) $('editor-title').textContent = on ? 'Profile' : 'Editing profile';
  $('edit-toggle').textContent = on ? 'Edit' : editingId ? 'Done' : 'Edit'; $('edit-toggle').hidden = !editingId && !on;
  $('duplicate-profile').hidden = !editingId;
  for (const el of $('profile-form').querySelectorAll?.('input:not([type=file]):not([type=checkbox]), textarea') || []) el.readOnly = on;
}
$('edit-toggle').onclick = () => {
  if (viewing) { setViewing(false); $('firstName').focus?.(); return; }
  if (dirty) { $('profile-form').requestSubmit(); return; }
  setViewing(true);
};
$('profile-form').addEventListener('focusin', e => { if (viewing && e.target.matches('input:not([type=file]), textarea, select')) setViewing(false); });
$('profile-form').addEventListener('mousedown', e => { if (viewing && e.target.closest('.history-entry, .field, select, .check')) setViewing(false); });
// ── Resume tile: the profile's resume, with download and replace ──
function renderResumeTile() {
  const r = resumes.find(x => x.id === $('resumeId').value);
  $('rt-meta').textContent = r ? `${(r.size / 1024).toFixed(0)} KB · added ${new Date(r.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : resumes.length ? 'No resume chosen. Pick one, or add a new file.' : 'Add the resume to send with this profile.';
  $('rt-download').hidden = !r; $('resume-tile').classList?.toggle('empty', !r);
}
$('resumeId').addEventListener('change', renderResumeTile);
$('rt-download').onclick = async () => {
  try { const file = await request({ type: 'resume:download', id: $('resumeId').value }); if (!file) throw new Error('Resume no longer exists.');
    const blob = new Blob([Uint8Array.from(atob(file.data), c => c.charCodeAt(0))], { type: file.type }); const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); }
  catch (error) { status(error.message, true); }
};
$('rt-file').onchange = async () => {
  const before = new Set(resumes.map(r => r.id));
  await uploadResume($('rt-file'), false);
  const added = resumes.find(r => !before.has(r.id));
  if (added) { setViewing(false); $('resumeId').value = added.id; dirty = true; renderResumeTile(); status('New resume attached. Save the profile to keep it.'); }
};
// Older links: #import opens the sheet; the job-site account moved to Settings.
function legacyHash() {
  const h = (globalThis.location?.hash || '').slice(1);
  if (h === 'workday') location.replace('you.html#sites');
  else if (h === 'import') { openSheet(); try { globalThis.ApplyKitTabs?.show('profiles'); } catch { /* the profile panel is already the default */ } }
}
window.addEventListener('hashchange', legacyHash);
// Back/forward between the gallery and a profile.
window.addEventListener('hashchange', () => { const id = /^#profile:(.+)$/.exec(location.hash)?.[1]; if (id && id !== editingId) { const p = profiles.find(x => x.id === id); if (p && canLeave()) edit(p, { reveal: true }); } });
chrome.storage.onChanged?.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.applications) applications = changes.applications.newValue || [];
  if (changes.selectedProfile) selectedProfile = changes.selectedProfile.newValue || '';
  if (changes.applications || changes.selectedProfile) renderProfiles();
});
$('profile-form').oninput = () => { dirty = true; draftPristine = false; renderHero(); };
$('profile-form').onchange = () => { dirty = true; };
window.addEventListener('beforeunload', event => { if (dirty || importing) { event.preventDefault(); event.returnValue = ''; } });
// Values that belong to one profile only and are never offered to the others.
const ownKeys = new Set(['id', 'name', 'resumeId', 'updatedAt', 'createdAt', 'spokenLanguages']);
const fieldNames = { workHistory: 'work history', education: 'education', customAnswers: 'custom answers', languages: 'languages', certifications: 'certifications', projectsText: 'projects', historyConfirmed: 'history confirmation', historyComplete: 'history completeness', applicationPreferences: 'application preferences' };
const fieldName = key => fieldNames[key] || document.querySelector(`label[for="${key}"]`)?.textContent.replace(/\s*\(.*\)\s*$/, '').trim() || key.replace(/([A-Z])/g, ' $1').toLowerCase();
function changedKeys(before, after) {
  // Missing, empty and false are the same "not set" value, so re-saving an untouched profile never asks.
  const value = v => v == null || v === '' || v === false || (Array.isArray(v) && !v.length) ? '' : JSON.stringify(v);
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(key => !ownKeys.has(key) && value(before[key]) !== value(after[key]));
}
// Asks which other profiles receive the changed fields; resolves to their ids ([] keeps the change on this profile only).
function askPropagation(keys, others) {
  const dialog = $('propagate');
  if (!dialog?.showModal) return Promise.resolve([]);
  const names = keys.map(fieldName);
  $('propagate-fields').textContent = names.length > 4 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : names.join(', ').replace(/, ([^,]*)$/, ' and $1');
  $('propagate-profiles').replaceChildren(...others.map(other => {
    const row = document.createElement('label'); row.className = 'check';
    const box = document.createElement('input'); box.type = 'checkbox'; box.checked = true; box.value = other.id;
    row.append(box, other.name || other.email || 'Untitled profile'); return row;
  }));
  const sync = () => { $('propagate-apply').disabled = !$('propagate-profiles').querySelector('input:checked'); };
  $('propagate-profiles').onchange = sync; sync();
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'apply' ? [...$('propagate-profiles').querySelectorAll('input:checked')].map(box => box.value) : []), { once: true });
    dialog.returnValue = ''; dialog.showModal();
  });
}
$('profile-form').onsubmit = async event => {
  event.preventDefault();
  try {
    const data = Object.fromEntries(fields.filter(key => !movedKeys.has(key)).map(key => [key, $(key).value.trim()]));
    if (photo || draftMetadata.photo) data.photo = photo;
    // The form uses novalidate because most fields sit in hidden tabs; point at the tab that needs attention.
    const missing = ['name', 'firstName', 'lastName', 'email'].find(key => !data[key]);
    if (missing) { globalThis.ApplyKitTabs?.showSub('personal'); $(missing).focus?.(); throw new Error('Enter a profile name, first name, last name, and email.'); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) { globalThis.ApplyKitTabs?.showSub('personal'); $('email').focus?.(); throw new Error('Enter a valid email address.'); }
    const workHistory = newestFirst(ApplyKitProfileModel.validateHistory('work', workEditor.read()));
    const education = newestFirst(ApplyKitProfileModel.validateHistory('education', educationEditor.read()));
    const languages = languagesEditor ? ApplyKitLanguages.validate(languagesEditor.read()) : undefined;
    const languageFields = languages ? { languages, spokenLanguages: languages.map(ApplyKitLanguages.summary) } : {};
    const state = await chrome.storage.local.get('profiles');
    const previous = (state.profiles || []).find(profile => profile.id === editingId);
    // Saved answers and the moved Yes/No facts are edited in Answers: keep what is stored (or what an import found).
    const moved = Object.fromEntries([...movedKeys].map(key => [key, previous ? previous[key] : draftMetadata[key] ?? $(key)?.value?.trim()]).filter(([, v]) => v !== undefined && v !== ''));
    const customAnswers = previous ? previous.customAnswers || [] : draftMetadata.customAnswers || [];
    const profile = { ...draftMetadata, ...previous, ...data, ...moved, ...globalThis.ApplyKitMetadataEditor?.read(), workHistory, education, customAnswers, ...languageFields, id: editingId || crypto.randomUUID(), updatedAt: Date.now() };
    const others = (state.profiles || []).filter(p => p.id !== profile.id);
    const keys = previous ? changedKeys(previous, profile) : [];
    const targets = keys.length && others.length ? new Set(await askPropagation(keys, others)) : new Set();
    const now = Date.now();
    const next = others.map(other => {
      if (!targets.has(other.id)) return other;
      const copy = { ...other, updatedAt: now };
      for (const key of keys) copy[key] = profile[key] === undefined ? undefined : structuredClone(profile[key]);
      if (keys.includes('languages')) copy.spokenLanguages = structuredClone(profile.spokenLanguages);
      return copy;
    });
    next.push(profile);
    await chrome.storage.local.set({ profiles: next, selectedProfile: profile.id });
    profiles = next; edit(profile);
    status(targets.size ? `Profile saved. The change was also applied to ${targets.size} other ${targets.size === 1 ? 'profile' : 'profiles'}.` : 'Profile saved. Choose it from the extension when you apply.');
  } catch (error) { status(error.message, true); }
};
$('delete-profile').onclick = () => deleteProfile(editingId);
async function renderResumes() {
  resumes = await request({ type: 'resume:list' }); populateResumes();
  $('resume-count').textContent = `${resumes.length} ${resumes.length === 1 ? 'file' : 'files'}`;
  if ($('resume-count-nav')) $('resume-count-nav').textContent = resumes.length;
  if (typeof renderResumeTile === 'function') renderResumeTile();
  renderProfiles();
  $('resume-list').replaceChildren();
  if (!resumes.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = 'Your next opportunity starts with a great resume. Add your first one below.'; $('resume-list').append(p); }
  for (const r of resumes) {
    const item = document.createElement('div'); item.className = 'resume-item';
    const info = document.createElement('div'), title = document.createElement('strong'), meta = document.createElement('small');
    const users = profiles.filter(p => p.resumeId === r.id).map(p => String(p.name || '').replace(/\.(pdf|docx?)$/i, '').split(/\s*[-–—|·]\s*/)[0]);
    title.textContent = r.name; meta.textContent = `${(r.size / 1024).toFixed(0)} KB · ${users.length ? 'Used by ' + users.join(', ') : 'Not used by any profile'}`; info.append(title, meta);
    if (!users.length) item.classList?.add('unused');
    const actions = document.createElement('div'); actions.className = 'resume-actions';
    const download = document.createElement('button'); download.textContent = 'Download'; download.onclick = async () => {
      try {
        const file = await request({ type: 'resume:download', id: r.id });
        if (!file) throw new Error('Resume no longer exists.');
        const blob = new Blob([Uint8Array.from(atob(file.data), c => c.charCodeAt(0))], { type: file.type });
        const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      } catch (error) { status(error.message, true); }
    };
    const remove = document.createElement('button'); remove.className = 'danger'; remove.textContent = 'Remove'; remove.onclick = async () => {
      if (importing) { status('Please wait for the current resume import to finish.'); return; }
      if (!confirm(`Remove ${r.name}? Profiles paired with this resume will have no default resume.`)) return;
      try {
        await request({ type: 'resume:delete', id: r.id });
        const state = await chrome.storage.local.get('profiles');
        profiles = (state.profiles || []).map(p => p.resumeId === r.id ? { ...p, resumeId: '' } : p);
        await chrome.storage.local.set({ profiles }); await renderResumes(); renderProfiles(); status('Resume removed.');
      } catch (error) { status(error.message, true); }
    };
    const extract = document.createElement('button'); extract.textContent = 'Create profile'; extract.onclick = async () => {
      if (!canLeave()) return;
      const finishImport = beginImport();
      try {
        status('Extracting resume locally…');
        const stored = await request({ type: 'resume:download', id: r.id });
        if (!stored) throw new Error('Resume no longer exists.');
        const file = new File([Uint8Array.from(atob(stored.data), c => c.charCodeAt(0))], stored.name, { type: stored.type });
        await extractIntoDraft(file, stored);
      } catch (error) { status(error.message, true); }
      finally { finishImport(); }
    };
    actions.append(extract, download, remove); item.append(info, actions); $('resume-list').append(item);
  }
}
function showDraft(profile, warnings, { text, resumeId = '', engine = 'Extracted on this device' }) {
  const filled = ApplyKitProfileModel.withImportDefaults(profile, text);
  if (filled.defaulted.length) warnings.push(`Not found in the resume, so defaults were filled in: ${filled.defaulted.join(', ')}. Change any that don't apply to you.`);
  if (filled.missing.length) warnings.push(`Not found in the resume and left blank (personal details can't be guessed): ${filled.missing.join(', ')}.`);
  const imported = lastImport;
  edit({ ...filled.profile, resumeId }, { reveal: true }); lastImport = imported;
  editingId = null; $('editor-title').textContent = 'Review imported profile';
  $('delete-profile').hidden = true; $('new-label').hidden = false;
  $('import-warnings').replaceChildren();
  for (const warning of warnings) { const li = document.createElement('li'); li.textContent = warning; $('import-warnings').append(li); }
  $('import-source').textContent = text; $('import-engine').textContent = engine; $('import-review').hidden = false; $('refine-ai').hidden = !globalThis.ApplyKitAI;
  dirty = true; draftPristine = true; setViewing(false); closeSheet();
  globalThis.ApplyKitProfilePage?.reviewing(true); globalThis.ApplyKitProfilePage?.refresh();
  globalThis.ApplyKitTabs?.show('profile');
  renderProfiles();
  $('import-review').scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  return filled.profile;
}
function importDraft(text, name, resumeId = '', extraction, file = null) {
  const result = ApplyKitResumeParser.parse(text, name);
  const parsed = JSON.parse(JSON.stringify(result.profile));
  lastImport = { text, name, resumeId, parsed, file, extraWarnings: [...(extraction?.warnings || [])] };
  result.profile = showDraft(result.profile, [...result.warnings, ...lastImport.extraWarnings], { text, resumeId });
  status('Resume extracted into a new draft. Review all details and dates, complete missing fields, then click Save profile.');
  return result;
}
// Optional AI pass: the on-device text goes straight to the chosen LLM provider with the user's key; the reply is schema-checked.
async function extractWithAI({ auto = false } = {}) {
  if (!lastImport || !globalThis.ApplyKitAI) return;
  if (!ai.provider || !ai.keys?.[ai.provider]) { if (!auto) { openSheet(); document.querySelector('.sheet-ai').open = true; $('aiKey').focus?.(); status('Choose an AI provider, add its API key and save the AI settings first.', true); } return; }
  if (!auto && !draftPristine && !confirm('AI extraction replaces the draft, including any edits you made. Continue?')) return;
  const finishImport = beginImport(), button = $('refine-ai'), label = button.querySelector?.('span');
  button.disabled = true; if (label) label.textContent = 'Extracting…';
  try {
    status(`Extracting with ${ApplyKitAI.label(ai.provider)}…`);
    const { text, name, resumeId, parsed, file, extraWarnings } = lastImport;
    const result = await ApplyKitAI.extract(ai, text, { file: name });
    // The local parse fills anything the model left empty.
    const { profile, changed } = ApplyKitAI.merge(parsed, result.profile);
    showDraft(profile, [`Extracted with ${ApplyKitAI.label(result.provider)}. Still review names, employers, dates and bullets before saving.`, ...extraWarnings], { text, resumeId, engine: `Read on this device · structured by ${ApplyKitAI.label(result.provider)} (${result.model}) · updated ${changed.length ? changed.join(', ') : 'nothing'}` });
    lastImport = { text, name, resumeId, parsed, file, extraWarnings };
    status('AI extraction finished. Review the draft, then click Save profile.');
  } catch (error) { status((auto ? 'On-device extraction kept. ' : '') + error.message, true); }
  finally { button.disabled = false; if (label) label.textContent = 'Extract with AI'; finishImport(); }
}
$('refine-ai').onclick = () => extractWithAI();
async function extractIntoDraft(file, resume) {
  const extraction = globalThis.ApplyKitPDF ? await ApplyKitPDF.extractDocument(file) : {text:await ApplyKitResumeText.extract(file)};
  const result = importDraft(extraction.text, resume.name, resume.id, extraction, file);
  await request({type:'resume:save',resume:{...resume,extraction:{...extraction,structured:result.profile,parseWarnings:result.warnings}}});
  if (ai.auto && ai.keys?.[ai.provider]) { importing = false; await extractWithAI({ auto: true }); }
}
async function uploadResume(input, shouldExtract) {
  const file = input.files[0]; if (!file) return;
  if (shouldExtract && !canLeave()) { input.value = ''; return; }
  if (importing) { input.value = ''; return; }
  const finishImport = beginImport();
  let saved = false;
  try {
    if (!/\.(pdf|doc|docx)$/i.test(file.name) || file.size > 8 * 1024 * 1024 || !file.size) throw new Error('Choose a nonempty PDF, DOC, or DOCX up to 8 MB.');
    status(shouldExtract ? 'Saving and extracting your resume locally…' : 'Saving your resume…');
    const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
    const types = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
    const resume = { id: crypto.randomUUID(), name: file.name, size: file.size, type: types[file.name.split('.').pop().toLowerCase()], data, updatedAt: Date.now() };
    await request({ type: 'resume:save', resume }); saved = true; await renderResumes();
    if (shouldExtract) await extractIntoDraft(file, resume);
    else status('Resume added. Choose Create profile to extract its details, or pair it with an existing profile.');
  } catch (error) { status((saved ? 'Resume saved in your library. ' : '') + error.message, true); }
  finally { input.value = ''; finishImport(); }
}
$('upload').onchange = () => uploadResume($('upload'), $('extract-on-upload').checked);
$('import-upload').onchange = () => uploadResume($('import-upload'), true);
$('parse-text').onclick = async () => {
  if (!canLeave()) return;
  try { importDraft($('resume-text').value, 'Imported resume'); if (ai.auto && ai.keys?.[ai.provider]) await extractWithAI({ auto: true }); } catch (error) { status(error.message, true); }
};
function renderAIProvider() {
  const id = $('aiProvider').value, info = globalThis.ApplyKitAI?.PROVIDERS[id];
  $('aiKey').value = ai.keys?.[id] || ''; $('aiModel').value = ai.models?.[id] || '';
  if (info) { $('aiKey').placeholder = info.keyHint; $('aiModel').placeholder = `Default: ${info.model}`; $('aiKeyLabel').textContent = `${info.label} API key`; }
}
function renderAI() {
  $('aiProvider').value = ai.provider || 'groq'; $('aiAuto').checked = !!ai.auto; renderAIProvider();
  const ready = ai.provider && ai.keys?.[ai.provider];
  $('ai-state').textContent = !ready ? 'Off' : `${ApplyKitAI.label(ai.provider)}${ai.auto ? ' · every import' : ''}`;
  $('ai-state').className = 'tag' + (ready ? ' accent' : '');
  if ($('ai-state-sum')) $('ai-state-sum').textContent = ready ? '· ' + $('ai-state').textContent : '· Off';
}
$('aiProvider').onchange = renderAIProvider;
$('ai-form').onsubmit = async event => {
  event.preventDefault();
  const provider = $('aiProvider').value, key = $('aiKey').value.trim(), info = ApplyKitAI.PROVIDERS[provider];
  // Ask for access to the provider's API host inside the click, before any await.
  const granted = key && chrome.permissions?.request ? chrome.permissions.request({ origins: [info.origin] }).catch(() => false) : Promise.resolve(true);
  try {
    if ($('aiAuto').checked && !key) throw new Error(`Enter your ${info.label} API key to use AI extraction for every import.`);
    ai = { ...ai, provider, auto: $('aiAuto').checked, keys: { ...ai.keys, [provider]: key }, models: { ...ai.models, [provider]: $('aiModel').value.trim() }, updatedAt: Date.now() };
    await chrome.storage.local.set({ aiSettings: ai }); renderAI();
    const allowed = await granted;
    status(!key ? 'AI settings saved. AI extraction is off until you add an API key.' : allowed ? `AI settings saved. ${ai.auto ? 'Every import' : 'Extract with AI'} uses ${info.label}.` : `Saved, but Chrome did not allow JobFiller to contact ${info.label}. The request may be blocked.`, key && !allowed);
  } catch (error) { status(error.message, true); }
};
$('ai-clear').onclick = async () => {
  const provider = $('aiProvider').value;
  if (!confirm(`Remove the saved ${ApplyKitAI.label(provider)} API key from this browser?`)) return;
  try { ai = { ...ai, keys: { ...ai.keys, [provider]: '' } }; await chrome.storage.local.set({ aiSettings: ai }); renderAI(); status('API key removed.'); }
  catch (error) { status(error.message, true); }
};
(async () => {
  try { const state = await chrome.storage.local.get(['profiles', 'aiSettings', 'applications', 'selectedProfile']); profiles = state.profiles || []; applications = state.applications || []; selectedProfile = state.selectedProfile || ''; ai = state.aiSettings || {}; renderAI(); await renderResumes();
    const wanted = /^#profile:(.+)$/.exec(globalThis.location?.hash || "")?.[1], open = profiles.find(p => p.id === wanted);
    edit(open || profiles[0] || null, { reveal: Boolean(open) }); legacyHash(); }
  catch (error) { status(error.message, true); }
})();
