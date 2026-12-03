// Résumé detail, drawn inside You (same tab): the drill-down from You → Résumés, like System Settings → Wi-Fi → network.
// Contact, address and links are your shared story: editing one updates every résumé that still had the same value.
// Headline, summary, experience, education and skills belong to this résumé only. Everything saves on change, with Undo.
(() => {
  const SHARED = {
    contact: [['firstName', 'First name'], ['lastName', 'Last name'], ['preferredName', 'Preferred name'], ['email', 'Email'], ['phone', 'Phone'], ['phoneType', 'Phone type']],
    address: [['address', 'Street'], ['address2', 'Apt, suite or unit'], ['city', 'City'], ['state', 'Province / state'], ['postalCode', 'Postal code'], ['country', 'Country']],
    links: [['linkedin', 'LinkedIn'], ['github', 'GitHub'], ['portfolio', 'Website']],
  };
  const OWN = [['jobTitle', 'Current title'], ['currentCompany', 'Current company'], ['yearsOfExperience', 'Years of experience']];
  const WORK = [['company', 'Company'], ['title', 'Title'], ['location', 'Location'], ['startDate', 'Start', 'YYYY-MM'], ['endDate', 'End', 'YYYY-MM']];
  const EDU = [['school', 'School'], ['degree', 'Degree'], ['fieldOfStudy', 'Field of study'], ['startDate', 'Start', 'YYYY-MM'], ['endDate', 'End', 'YYYY-MM']];
  let expanded = '', confirmDelete = false, adding = '';

  function render(box, ctx) {
    const { h, S, resumes, toast, check, go, notes } = ctx;
    const p = S.profiles.find(x => x.id === ctx.id);
    if (!p) { box.replaceChildren(h('button', { type: 'button', class: 'back', text: '‹ Résumés', onclick: () => go('resumes') }), h('div', { class: 'grp' }, h('div', { class: 'empty', text: 'This résumé no longer exists.' }))); return; }
    if (ctx.focus) expanded = ctx.focus;
    const others = S.profiles.filter(x => x.id !== p.id);
    const label = ctx.role(p), isDefault = p.id === S.selectedProfile;
    const fileId = S.resumeSelections?.[p.id] ?? p.resumeId, file = resumes.find(r => r.id === fileId);

    // ── saving ──
    async function save(patch, message, { shared = false } = {}) {
      const before = (await chrome.storage.local.get('profiles')).profiles || [];
      const profiles = JSON.parse(JSON.stringify(before)), me = profiles.find(x => x.id === p.id); if (!me) return;
      const spread = new Set();
      for (const [key, value] of Object.entries(patch)) {
        const old = me[key];
        if (shared) for (const o of profiles) if (o.id !== me.id && String(o[key] ?? '') === String(old ?? '') && String(old ?? '') !== String(value ?? '')) { o[key] = value; o.updatedAt = Date.now(); spread.add(o.id); }
        me[key] = value;
      }
      me.updatedAt = Date.now();
      await chrome.storage.local.set({ profiles });
      toast(message + (spread.size ? ` in ${spread.size + 1} résumés` : ''), () => chrome.storage.local.set({ profiles: before }));
    }
    const valueOf = key => p[key] ?? '';
    const sameEverywhere = keys => others.length > 0 && others.every(o => keys.every(k => String(o[k] ?? '') === String(p[k] ?? '')));
    function field(key, text, { shared = false, type = 'text', placeholder = '', options = null, wide = false } = {}) {
      const id = `rf-${key}`;
      const input = options ? h('select', { id, 'aria-label': text }, ...options.map(o => h('option', { value: o, text: o || '—' }))) : h('input', { id, type, value: valueOf(key), placeholder, 'aria-label': text, autocomplete: 'off' });
      if (options) input.value = valueOf(key);
      input.addEventListener('change', async () => {
        const v = input.value.trim();
        if (key === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { input.setAttribute('aria-invalid', 'true'); toast('Enter a valid email address'); return; }
        if ((key === 'firstName' || key === 'lastName' || key === 'email') && !v) { input.setAttribute('aria-invalid', 'true'); input.value = valueOf(key); toast(`${text} can't be empty`); return; }
        if (key === 'yearsOfExperience' && v && !(Number(v) >= 0)) { input.setAttribute('aria-invalid', 'true'); toast('Years should be a number'); return; }
        input.removeAttribute('aria-invalid');
        if (v === String(valueOf(key))) return;
        await save({ [key]: v }, `Changed ${text.toLowerCase()}`, { shared });
      });
      return h('label', { class: 'frow' + (wide ? ' wide' : ''), for: id }, h('span', { class: 'fl', text }), input);
    }
    const group = (title, tag, ...rows) => h('div', { class: 'sec' }, h('div', { class: 'sh' }, h('h2', { text: title }), tag ? h('span', { class: 'tag' + (tag.amber ? ' amber' : ''), text: tag.text, title: tag.title || '' }) : null), h('div', { class: 'grp' }, ...rows));
    const sharedTag = keys => others.length ? (sameEverywhere(keys) ? { text: 'Same in all résumés', title: 'Editing here updates every résumé that has the same value.' } : { text: 'Differs in other résumés', title: 'Editing here updates the résumés that still have the same value.' }) : null;

    // ── header ──
    const avatar = h('div', { class: 'avatar', 'aria-hidden': 'true', text: p.photo ? '' : (([p.firstName, p.lastName].filter(Boolean).map(n => n[0]).join('')) || label[0] || '?').toUpperCase() });
    if (p.photo) avatar.style.backgroundImage = `url("${p.photo}")`;
    // The one name this résumé goes by everywhere (panel, Capsule, History). Empty means "use the name read from the file".
    const derived = ApplyKitProfileMatch.label({ ...p, displayName: '' });
    const nameIn = h('input', { id: 'rf-name', type: 'text', class: 'vname', value: p.displayName || '', 'aria-label': 'Name of this résumé, shown everywhere', placeholder: derived });
    nameIn.addEventListener('change', () => { const v = nameIn.value.trim(); if (v === (p.displayName || '')) return; save({ displayName: v }, v ? `Renamed to ${v}` : `Named ${derived} again`); });
    const def = h('input', { type: 'checkbox', class: 'sw', checked: isDefault, disabled: isDefault, 'aria-label': 'Default for new applications' });
    def.onchange = async () => { const before = S.selectedProfile; await chrome.storage.local.set({ selectedProfile: p.id }); toast(`${label} is now the default`, () => chrome.storage.local.set({ selectedProfile: before })); };
    // The page is about the résumé, not about you: its name is the title, and its controls sit beside it.
    const used = (S.applications || []).filter(a => a.profileId === p.id && a.status !== 'In progress').length;
    const doc = globalThis.ApplyKitIcons ? ApplyKitIcons.tile('resumes', 'xl') : null;
    const header = h('div', { class: 'rhead' }, doc, h('div', { class: 't' }, nameIn,
        h('small', { text: [isDefault ? 'Default for new applications' : 'Not the default', `sent ${used} time${used === 1 ? '' : 's'}`, 'This name appears everywhere ApplyKit shows the résumé'].join(' · ') })),
      h('label', { class: 'inline', title: isDefault ? 'ApplyKit fills with this résumé unless you pick another.' : 'Fill with this résumé by default' }, def, 'Default'),
      h('button', { type: 'button', class: 'btn quiet', text: 'Duplicate', onclick: duplicate }),
      h('button', { type: 'button', class: 'btn danger', text: 'Delete…', onclick: () => { confirmDelete = true; ctx.rerender(); } }));
    const top = confirmDelete ? h('div', { class: 'grp' }, h('div', { class: 'li danger-row' }, h('span', { class: 't' }, h('b', { text: `Delete ${label}?` }), h('span', { text: 'Its résumé file stays in your library. Applications keep their history.' })),
      h('button', { type: 'button', class: 'btn quiet', text: 'Cancel', onclick: () => { confirmDelete = false; ctx.rerender(); } }), h('button', { type: 'button', class: 'btn destructive', text: 'Delete', onclick: remove }))) : null;

    // ── résumé file ──
    const replace = h('input', { type: 'file', accept: '.pdf,.doc,.docx', class: 'sr', id: 'rf-file', 'aria-label': 'Replace résumé file' });
    replace.onchange = async () => {
      const f = replace.files[0]; replace.value = ''; if (!f) return;
      try { const stored = await ApplyKitResumeImport.store(f); const sel = { ...(S.resumeSelections || {}) }; delete sel[p.id]; await chrome.storage.local.set({ resumeSelections: sel }); await save({ resumeId: stored.id }, `Now sending ${stored.name}`); }
      catch (e) { toast(e.message); }
    };
    const library = h('select', { 'aria-label': 'Use another file from your library' }, h('option', { value: '', text: 'Use another file…' }), ...resumes.filter(r => r.id !== fileId).map(r => h('option', { value: r.id, text: r.name })));
    library.onchange = async () => { const id = library.value; if (!id) return; const sel = { ...(S.resumeSelections || {}) }; delete sel[p.id]; await chrome.storage.local.set({ resumeSelections: sel }); await save({ resumeId: id }, `Now sending ${resumes.find(r => r.id === id)?.name || 'that file'}`); };
    const fileCard = h('div', { class: 'grp' }, h('div', { class: 'li filecard' }, h('span', { class: 'doc' + (file ? '' : ' none'), 'aria-hidden': 'true', text: file ? (file.name.split('.').pop() || 'pdf').toUpperCase().slice(0, 4) : '' }),
      h('span', { class: 't' }, h('b', { text: file ? file.name : 'No file yet' }), h('span', { text: file ? [file.size ? Math.max(1, Math.round(file.size / 1024)) + ' KB' : '', file.updatedAt ? 'added ' + new Date(file.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''].filter(Boolean).join(' · ') : 'Attach the file employers receive.' })),
      file ? h('button', { type: 'button', class: 'btn quiet', text: 'Download', onclick: () => ApplyKitResumeImport.download(file.id).catch(e => toast(e.message)) }) : null,
      h('label', { class: 'btn quiet', for: 'rf-file', text: file ? 'Replace…' : 'Attach…' }), replace),
      resumes.length > (file ? 1 : 0) ? h('div', { class: 'li' }, h('span', { class: 't' }, h('span', { text: 'Or choose a file you already added' })), library) : null);

    // ── history ──
    const BLANK = { work: { company: '', title: '', location: '', startDate: '', endDate: '', current: false, description: '' }, education: { school: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '' } };
    const withDraft = (kind, list) => adding === kind ? [{ ...BLANK[kind] }, ...list] : list;
    const work = withDraft('work', Array.isArray(p.workHistory) ? p.workHistory : []), edu = withDraft('education', Array.isArray(p.education) ? p.education : []);
    const when = v => { const m = /^(\d{4})(?:-(\d{2}))?/.exec(v || ''); return m ? (m[2] ? new Date(+m[1], +m[2] - 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : m[1]) : ''; };
    const range = e => [when(e.startDate), e.current ? 'now' : when(e.endDate)].filter(Boolean).join(' – ');
    function historyRows(kind, list, schema) {
      const key = kind === 'work' ? 'workHistory' : 'education';
      const rows = list.map((e, i) => {
        const id = `${kind}-${i}`, isOpen = expanded === id;
        const title = kind === 'work' ? [e.title, e.company].filter(Boolean).join(' · ') : e.school || e.degree;
        const sub = kind === 'work' ? [range(e), e.location].filter(Boolean).join(' · ') : [[e.degree, e.fieldOfStudy].filter(Boolean).join(', '), range(e)].filter(Boolean).join(' · ');
        const unsure = !e.startDate && Boolean(title);
        const head = h('button', { type: 'button', class: 'li' + (isOpen ? ' open' : ''), 'aria-expanded': String(isOpen), id: 'row-' + id, onclick: () => { expanded = isOpen ? '' : id; ctx.rerender(); } },
          h('span', { class: 't' }, h('b', { text: title || (kind === 'work' ? 'New position' : 'New school') }), h('span', { text: sub || 'Add dates' })), unsure ? h('span', { class: 'tag amber', text: 'Check dates' }) : null, h('span', { class: 'chev', text: isOpen ? '⌄' : '›' }));
        if (!isOpen) return [head];
        const draft = { ...e };
        // Dates are month pickers when the stored value is a month; anything else stays editable as text.
        const isMonth = k => /Date$/.test(k) && (!draft[k] || /^\d{4}-\d{2}$/.test(draft[k]));
        const inputs = schema.map(([k, l, ph]) => { const inp = h('input', { id: `${id}-${k}`, type: isMonth(k) ? 'month' : 'text', value: draft[k] || '', placeholder: ph || '', 'aria-label': l }); inp.addEventListener('input', () => { draft[k] = inp.value; }); inp.addEventListener('change', () => commit(false, true)); return h('label', { class: 'field', for: `${id}-${k}` }, h('span', { text: l }), inp); });
        const current = kind === 'work' ? h('input', { type: 'checkbox', class: 'sw', checked: Boolean(draft.current), 'aria-label': 'I work here now' }) : null;
        const endBox = inputs.find(x => x.htmlFor === `${id}-endDate`);
        if (endBox && draft.current) endBox.hidden = true;
        if (current) current.onchange = () => { draft.current = current.checked; if (endBox) endBox.hidden = current.checked; commit(false, true); };
        const desc = h('textarea', { id: `${id}-description`, rows: '4', 'aria-label': 'Description', placeholder: kind === 'work' ? 'What you did, one point per line' : 'Optional' }); desc.value = draft.description || (Array.isArray(draft.bullets) ? draft.bullets.join('\n') : '');
        desc.addEventListener('input', () => { draft.description = desc.value; });
        desc.addEventListener('change', () => commit(false, true));
        const error = h('p', { class: 'err', role: 'alert', hidden: true });
        // Saves as you go (quietly waits while a new entry is still incomplete); Done saves and closes.
        const commit = async (close, quiet) => {
          const entry = { ...list[i], ...draft, ...(draft.current ? { endDate: '' } : {}) };
          if (adding === kind && i === 0 && !Object.values(draft).some(v => v && v !== false)) { if (close) { expanded = ''; adding = ''; ctx.rerender(); } return; }
          const next = list.map((x, j) => j === i ? entry : x);
          try {
            // While editing, the order stays put so focus never jumps; it sorts newest-first when you press Done.
            const checked = ApplyKitProfileModel.validateHistory(kind, next), valid = close ? sortNewest(checked) : checked;
            error.hidden = true; adding = ''; expanded = close ? '' : `${kind}-${i}`;
            await save({ [key]: valid }, kind === 'work' ? 'Saved position' : 'Saved education');
          } catch (err) { if (quiet) return; const msg = err.message.replace(/^(Work|Education) entry \d+: /, ''); error.textContent = msg[0].toUpperCase() + msg.slice(1); error.hidden = false; }
        };
        const editor = h('div', { class: 'editor' }, h('div', { class: 'grid2' }, ...inputs),
          current ? h('label', { class: 'inline' }, current, 'I work here now') : null, h('label', { class: 'field', for: desc.id }, h('span', { text: kind === 'work' ? 'Description' : 'Notes' }), desc), error,
          h('div', { class: 'row2' }, h('button', { type: 'button', class: 'btn danger', text: 'Remove', onclick: async () => { expanded = ''; const hadDraft = adding === kind; adding = ''; if (hadDraft && i === 0) { ctx.rerender(); return; } await save({ [key]: list.filter((_, j) => j !== i && !(hadDraft && j === 0)) }, kind === 'work' ? 'Removed position' : 'Removed education'); } }),
            h('span', { style: 'flex:1' }), h('button', { type: 'button', class: 'btn quiet', text: 'Done', onclick: () => commit(true, false) })));
        editor.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); commit(true, false); } if (ev.key === 'Escape') { expanded = ''; adding = ''; ctx.rerender(); } });
        return [head, editor];
      }).flat();
      if (adding !== kind) rows.push(h('button', { type: 'button', class: 'li add', onclick: () => { adding = kind; expanded = `${kind}-0`; ctx.rerender(); setTimeout(() => document.getElementById(`${kind}-0-${kind === 'work' ? 'company' : 'school'}`)?.focus(), 0); } },
        h('span', { class: 'plus', text: '+' }), h('span', { class: 't' }, h('b', { text: kind === 'work' ? 'Add position' : 'Add education' }))));
      return rows;
    }
    function sortNewest(list) {
      const at = (v, end) => { const m = /^(\d{4})(?:-(\d{2}))?/.exec(v || ''); return m ? +m[1] * 12 + ((m[2] ? +m[2] : end ? 12 : 1) - 1) : null; };
      return list.map((e, i) => ({ e, i })).sort((a, b) => (Number(!!b.e.current) - Number(!!a.e.current)) || ((at(b.e.endDate, true) ?? 1e9) - (at(a.e.endDate, true) ?? 1e9)) || ((at(b.e.startDate) ?? 0) - (at(a.e.startDate) ?? 0)) || a.i - b.i).map(x => x.e);
    }

    const summary = h('textarea', { id: 'rf-summary', rows: '4', 'aria-label': 'Summary', placeholder: 'Two or three sentences employers read first' }); summary.value = p.summary || '';
    summary.addEventListener('change', () => { if (summary.value.trim() !== (p.summary || '')) save({ summary: summary.value.trim() }, 'Changed summary'); });
    const skills = h('textarea', { id: 'rf-skills', rows: '3', 'aria-label': 'Skills', placeholder: 'Go, Kubernetes, PostgreSQL' }); skills.value = Array.isArray(p.technicalSkills) ? p.technicalSkills.join(', ') : p.technicalSkills || '';
    skills.addEventListener('change', () => { if (skills.value.trim() !== String(p.technicalSkills || '')) save({ technicalSkills: skills.value.trim() }, 'Changed skills'); });

    const fresh = notes?.get(p.id);
    const importNote = fresh ? h('div', { class: 'grp note-card' }, h('div', { class: 'pad' }, h('b', { text: `Read from ${fresh.file}` }),
      fresh.unsure.length ? h('span', { class: 'note', text: `Check these, we weren't sure: ${fresh.unsure.join(', ')}.` }) : h('span', { class: 'note', text: 'Everything was found. Give it a quick look.' }),
      fresh.warnings.length ? h('details', { class: 'small' }, h('summary', { text: `${fresh.warnings.length} note${fresh.warnings.length === 1 ? '' : 's'} from reading the file` }), ...fresh.warnings.map(w => h('p', { text: w }))) : null, h('div', {}, h('button', { type: 'button', class: 'btn quiet', text: 'Looks right', onclick: () => { notes.delete(p.id); ctx.rerender(); } })))) : null;

    box.replaceChildren(...[
      h('button', { type: 'button', class: 'back', text: '‹ Résumés', onclick: () => go('resumes') }),
      header, importNote, top,
      h('div', { class: 'ed-split' }, h('div', { class: 'ed-left' }, ...[
      h('div', { class: 'sec' }, h('div', { class: 'sh' }, h('h2', { text: 'Résumé file' })), fileCard),
      group('Contact', sharedTag(SHARED.contact.map(([k]) => k)), h('div', { class: 'frow pair' }, h('span', { class: 'fl', text: 'Name' }), field('firstName', 'First name', { shared: true, placeholder: 'First' }).lastChild, field('lastName', 'Last name', { shared: true, placeholder: 'Last' }).lastChild),
        field('preferredName', 'Preferred name', { shared: true, placeholder: 'Optional' }), field('email', 'Email', { shared: true, type: 'email' }),
        h('div', { class: 'frow pair' }, h('span', { class: 'fl', text: 'Phone' }), field('phone', 'Phone', { shared: true, type: 'tel' }).lastChild, field('phoneType', 'Phone type', { shared: true, options: ['', 'Mobile', 'Home', 'Work'] }).lastChild)),
      group('Address', sharedTag(SHARED.address.map(([k]) => k)), field('address', 'Street', { shared: true }), field('address2', 'Apt, suite or unit', { shared: true, placeholder: 'Optional' }),
        h('div', { class: 'frow pair' }, h('span', { class: 'fl', text: 'City · Province' }), field('city', 'City', { shared: true, placeholder: 'City' }).lastChild, field('state', 'Province / state', { shared: true, placeholder: 'Province / state' }).lastChild),
        h('div', { class: 'frow pair' }, h('span', { class: 'fl', text: 'Postal code · Country' }), field('postalCode', 'Postal code', { shared: true, placeholder: 'Postal code' }).lastChild, field('country', 'Country', { shared: true, placeholder: 'Country' }).lastChild)),
      group('Links', sharedTag(SHARED.links.map(([k]) => k)), ...SHARED.links.map(([k, l]) => field(k, l, { shared: true, type: 'url', placeholder: 'https://' }))),
      group('Headline', { text: 'Only in this résumé' }, ...OWN.map(([k, l]) => field(k, l))),
      group('Summary', { text: 'Only in this résumé' }, h('div', { class: 'frow wide' }, summary)),
      group('Experience', { text: 'Only in this résumé' }, ...historyRows('work', work, WORK)),
      group('Education', { text: 'Only in this résumé' }, ...historyRows('education', edu, EDU)),
      group('Skills', { text: 'Only in this résumé' }, h('div', { class: 'frow wide' }, skills), h('div', { class: 'li' }, h('span', { class: 't' }, h('span', { class: 'wrap', text: 'Separate skills with commas. Years of professional use are set in Profile → Story.' })))),
      ].filter(Boolean)), preview(file)),
    ].filter(Boolean));

    async function duplicate() {
      const { profiles = [] } = await chrome.storage.local.get('profiles');
      const copy = { ...JSON.parse(JSON.stringify(p)), id: crypto.randomUUID(), name: `${p.name || label} copy`, updatedAt: Date.now() };
      await chrome.storage.local.set({ profiles: [...profiles, copy] });
      toast('Duplicated', () => chrome.storage.local.set({ profiles }));
      go('resume/' + copy.id);
    }
    async function remove() {
      const { profiles = [], selectedProfile } = await chrome.storage.local.get(['profiles', 'selectedProfile']);
      const next = profiles.filter(x => x.id !== p.id);
      await chrome.storage.local.set({ profiles: next, ...(selectedProfile === p.id ? { selectedProfile: next[0]?.id || '' } : {}) });
      confirmDelete = false;
      toast(`Deleted ${label}`, () => chrome.storage.local.set({ profiles, selectedProfile }));
      go('resumes');
    }
  }
  // The real file, page by page, kept beside the form while you edit. Built once per file so saving never makes it flicker.
  let shown = { id: null, el: null };
  function preview(file) {
    const id = file && /\.pdf$/i.test(file.name) ? file.id : '';
    if (shown.id === id && shown.el) return shown.el;
    const el = document.createElement('aside'); el.className = 'ed-preview'; el.setAttribute('aria-label', 'What employers receive');
    const head = document.createElement('p'); head.className = 'small'; head.textContent = id ? 'What employers receive' : file ? 'Preview is available for PDF files' : 'No file attached yet';
    el.append(head);
    if (id) {
      const pages = document.createElement('div'); pages.className = 'pages loading'; el.append(pages);
      ApplyKitThumbs.pages(id).then(urls => { pages.classList.remove('loading'); if (!urls.length) { head.textContent = 'This PDF could not be previewed'; return; }
        urls.forEach((u, i) => { const im = document.createElement('img'); im.src = u; im.alt = `Page ${i + 1}`; pages.append(im); }); });
    }
    shown = { id, el }; return el;
  }
  globalThis.ApplyKitResumeEditor = { render, reset() { expanded = ''; confirmDelete = false; adding = ''; } };
})();
