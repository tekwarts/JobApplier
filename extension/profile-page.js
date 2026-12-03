// The profile as one page: a sticky section index, Experience and Education as timelines edited in a sheet, skills
// and certifications as tokens, an address that reads like an address, a tappable "to finish" list, and "check this"
// bands after a resume import. Builds on options.js (workEditor, educationEditor, setViewing, dirty…), which owns
// loading and saving; nothing here writes storage.
(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const parse = v => { const m = /^(\d{4})(?:-(\d{2}))?/.exec(v || ''); return m ? { y: +m[1], m: m[2] ? +m[2] : null } : null; };
  const pretty = v => { const d = parse(v); return d ? (d.m ? MONTHS[d.m - 1] + ' ' : '') + d.y : ''; };
  const monthIndex = (v, end) => { const d = parse(v); return d ? d.y * 12 + ((d.m ?? (end ? 12 : 1)) - 1) : null; };
  const nowIndex = () => { const n = new Date(); return n.getFullYear() * 12 + n.getMonth(); };
  const span = months => { if (months == null || months < 0) return ''; const y = Math.floor((months + 1) / 12), m = (months + 1) % 12; return [y ? `${y} yr` : '', m ? `${m} mo` : ''].filter(Boolean).join(' ') || '1 mo'; };
  const TINTS = ['#0a84ff', '#30b0c7', '#ff9500', '#34c759', '#af52de', '#ff2d55', '#5856d6', '#a2845e'];
  const tint = t => TINTS[[...String(t || '').toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
  const mark = () => { dirty = true; renderHero(); };
  // Newest first: current roles, then by end date, then by start date.
  const order = list => list.map((e, i) => ({ e, i })).sort((a, b) => (b.e.current - a.e.current) || ((monthIndex(b.e.endDate, true) ?? 1e9) - (monthIndex(a.e.endDate, true) ?? 1e9)) || ((monthIndex(b.e.startDate) ?? 0) - (monthIndex(a.e.startDate) ?? 0)) || a.i - b.i).map(x => x.e);

  // ── Timelines ──────────────────────────────────────────────────────────────────────────────
  function problems(kind, e) {
    const out = [];
    if (!e.startDate) out.push('Add a start date');
    if (!e.current && !e.endDate) out.push(kind === 'work' ? 'Add an end date, or mark it current' : 'Add an end date');
    if (e.startDate && e.endDate && monthIndex(e.endDate, true) < monthIndex(e.startDate)) out.push('Ends before it starts');
    if (kind === 'work' && !e.location) out.push('Add a location');
    return out;
  }
  function timeline(kind) {
    const editor = kind === 'work' ? workEditor : educationEditor, list = $(kind === 'work' ? 'work-timeline' : 'education-timeline');
    let entries = []; try { entries = order(editor.read()); } catch { return; }
    list.replaceChildren(...entries.map(e => {
      const li = el('li', 'tl-item'), b = el('button', 'tl-card'); b.type = 'button'; b.dataset.id = e.id;
      const org = kind === 'work' ? e.company : e.school;
      const mono = el('span', 'tl-mono', (org || '?').trim().charAt(0).toUpperCase()); mono.style.background = tint(org);
      const body = el('span', 'tl-body');
      const title = el('strong', '', (kind === 'work' ? e.title : [e.degree, e.fieldOfStudy].filter(Boolean).join(', ')) || (kind === 'work' ? 'Untitled position' : 'Untitled'));
      if (e.current) title.append(el('em', 'tl-now', kind === 'work' ? 'Current' : 'Studying now'));
      const end = e.current ? nowIndex() : monthIndex(e.endDate, true), start = monthIndex(e.startDate);
      const when = [pretty(e.startDate), e.current ? 'now' : pretty(e.endDate)].filter(Boolean).join(' – ');
      const meta = el('span', 'tl-meta', [org, e.location, when, start != null && end != null ? span(end - start) : ''].filter(Boolean).join(' · '));
      body.append(title, meta);
      const bullets = String(e.description || '').split('\n').map(s => s.replace(/^[•●▪◦*\-]\s*/, '').trim()).filter(Boolean);
      if (bullets.length) { const ul = el('ul', 'tl-bullets'); for (const line of bullets.slice(0, 2)) ul.append(el('li', '', line)); if (bullets.length > 2) ul.append(el('li', 'more', `+${bullets.length - 2} more`)); body.append(ul); }
      const issues = problems(kind, e);
      if (issues.length) body.append(el('span', 'tl-issue', issues.join(' · ')));
      b.setAttribute('aria-label', `${title.textContent}, ${meta.textContent}. Edit`);
      b.append(mono, body); b.onclick = () => openEntry(kind, e.id);
      li.append(b); return li;
    }));
    if (!entries.length) list.append(el('li', 'tl-empty', kind === 'work' ? 'No positions yet.' : 'No education yet.'));
    if (kind === 'work') {
      // Total experience: the union of all job date ranges, so overlapping roles are not counted twice.
      const ranges = entries.map(e => [monthIndex(e.startDate), e.current ? nowIndex() : monthIndex(e.endDate, true)]).filter(([a, b]) => a != null && b != null && b >= a).sort((x, y) => x[0] - y[0]);
      let total = 0, cur = null; for (const [a, b] of ranges) { if (!cur || a > cur[1] + 1) { if (cur) total += cur[1] - cur[0] + 1; cur = [a, b]; } else cur[1] = Math.max(cur[1], b); } if (cur) total += cur[1] - cur[0] + 1;
      const companies = new Set(entries.map(e => (e.company || '').trim().toLowerCase()).filter(Boolean)).size;
      $('work-total').textContent = entries.length ? `${(total / 12).toFixed(total % 12 ? 1 : 0).replace(/\.0$/, '')} years of experience · ${companies} ${companies === 1 ? 'company' : 'companies'}` : '';
      $('idx-work').textContent = entries.length || '';
    } else $('idx-education').textContent = entries.length || '';
  }

  // ── Entry sheet: the editor's own card moves into the sheet while it is edited, then back ──
  let open = null; // { kind, card, home, next }
  function openEntry(kind, id) {
    if (viewing) setViewing(false);
    const store = $(kind === 'work' ? 'work-history' : 'education-history');
    const card = [...store.children].find(c => c.dataset?.id === id); if (!card) return;
    open = { kind, card, next: card.nextSibling };
    $('entry-sheet-title').textContent = kind === 'work' ? 'Position' : 'Education';
    $('entry-slot').replaceChildren(card); card.classList?.add('in-sheet');
    const body = card.querySelector('.entry-body'); if (body) body.hidden = false;
    for (const input of card.querySelectorAll('input, textarea')) input.readOnly = false;
    $('entry-sheet').showModal?.();
    setTimeout(() => card.querySelector('input:not([type=checkbox])')?.focus(), 60);
  }
  function closeEntry({ remove = false } = {}) {
    if (!open) return;
    const { kind, card, next } = open, store = $(kind === 'work' ? 'work-history' : 'education-history'), editor = kind === 'work' ? workEditor : educationEditor;
    open = null; card.classList?.remove('in-sheet');
    if (next && next.parentNode === store) store.insertBefore(card, next); else store.append(card);
    if ($('entry-sheet').open) $('entry-sheet').close();
    const empty = kind === 'work' ? !card.querySelector('[data-key=title]')?.value.trim() && !card.querySelector('[data-key=company]')?.value.trim() : !card.querySelector('[data-key=school]')?.value.trim() && !card.querySelector('[data-key=degree]')?.value.trim();
    if (remove || empty) { const id = card.dataset.id; editor.render(editor.read().filter(e => e.id !== id)); mark(); }
    refresh();
  }
  $('entry-done').onclick = () => closeEntry();
  $('entry-remove').onclick = () => { if (confirm('Remove this entry from the profile?')) closeEntry({ remove: true }); };
  $('entry-sheet').addEventListener('cancel', e => { e.preventDefault(); closeEntry(); });
  $('entry-sheet').addEventListener('click', e => { if (e.target === $('entry-sheet')) closeEntry(); });
  // Add opens the new, empty entry straight in the sheet.
  for (const [button, kind] of [['add-work', 'work'], ['add-education', 'education']]) $(button).onclick = () => {
    const editor = kind === 'work' ? workEditor : educationEditor;
    try { if (viewing) setViewing(false); editor.add(); } catch (error) { status(error.message, true); return; }
    const store = $(kind === 'work' ? 'work-history' : 'education-history'), card = [...store.children].filter(c => c.tagName === 'FIELDSET').at(-1);
    if (card) openEntry(kind, card.dataset.id);
  };

  // ── Tokens for skills and certifications (stored one per line, as before) ──
  function tokens(box) {
    const area = $(box.dataset.for), values = area.value.split('\n').map(s => s.trim()).filter(Boolean);
    const write = list => { area.value = list.join('\n'); mark(); tokens(box); };
    box.replaceChildren(...values.map((v, i) => { const t = el('span', 'token', v); const x = el('button', 'token-x'); x.type = 'button'; x.setAttribute('aria-label', 'Remove ' + v); x.textContent = '✕'; x.onclick = () => write(values.filter((_, j) => j !== i)); t.append(x); return t; }));
    const input = el('input', 'token-input'); input.type = 'text'; input.placeholder = values.length ? 'Add…' : box.id === 'skills-tokens' ? 'Add a skill, e.g. Python, then Enter' : 'Add a certification, then Enter';
    input.setAttribute('aria-label', box.id === 'skills-tokens' ? 'Add a skill' : 'Add a certification');
    const commit = () => { const parts = input.value.split(/[,\n]/).map(s => s.trim()).filter(Boolean); if (!parts.length) return; const seen = new Set(values.map(v => v.toLowerCase())); write([...values, ...parts.filter(p => !seen.has(p.toLowerCase()))]); box.querySelector('.token-input')?.focus(); };
    input.onkeydown = e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit(); } else if (e.key === 'Backspace' && !input.value && values.length) write(values.slice(0, -1)); };
    input.onblur = () => { if (input.value.trim()) commit(); };
    box.append(input);
    if (box.id === 'skills-tokens') $('idx-skills').textContent = values.length || '';
  }

  // ── Small pieces ──
  function address() {
    const v = id => ($(id)?.value || '').trim();
    const line2 = [v('city'), [v('state'), v('postalCode')].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    $('address-summary').textContent = [[v('address'), v('address2')].filter(Boolean).join(', '), line2, v('country')].filter(Boolean).join('\n') || 'No address yet';
  }
  // Selects marked .as-seg get a segmented control in front of them (the select keeps the value).
  function segments() {
    for (const select of document.querySelectorAll('select.as-seg')) {
      let seg = select.previousElementSibling?.classList?.contains('seg') ? select.previousElementSibling : null;
      if (!seg) { seg = el('span', 'seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', select.labels?.[0]?.textContent || 'Choose'); select.before(seg); select.hidden = true;
        for (const o of select.options) { const b = el('button', '', o.textContent); b.type = 'button'; b.dataset.value = o.value; b.setAttribute('role', 'radio'); b.onclick = () => { if (viewing) setViewing(false); select.value = o.value; select.dispatchEvent(new Event('change', { bubbles: true })); mark(); paint(); }; seg.append(b); } }
      const paint = () => { for (const b of seg.children) b.setAttribute('aria-checked', String(b.dataset.value === select.value)); };
      paint(); select.onchange = paint;
    }
  }
  // "To finish": the profile's gaps as tappable items, each jumping to the place to fix it.
  function todo() {
    const v = id => ($(id)?.value || '').trim(), items = [];
    const need = (cond, text, target) => { if (cond) items.push([text, target]); };
    need(!v('phone'), 'Add a phone number', 'phone');
    need(!v('city') || !v('country'), 'Add your city and country', 'city');
    need(!v('linkedin'), 'Add your LinkedIn', 'linkedin');
    need(!v('summary'), 'Write a short summary', 'summary');
    let work = [], edu = []; try { work = workEditor.read(); edu = educationEditor.read(); } catch {}
    need(!work.length, 'Add your work experience', 'add-work');
    const bad = work.filter(e => problems('work', e).length).length; need(bad, `${bad} ${bad === 1 ? 'job needs' : 'jobs need'} a detail`, 'work-timeline');
    need(!edu.length, 'Add your education', 'add-education');
    need(!v('technicalSkills'), 'Add your skills', 'skills-tokens');
    const box = $('pf-todo');
    box.hidden = !items.length || !v('firstName');
    box.replaceChildren(el('span', 'pf-todo-h', 'To finish'), ...items.slice(0, 5).map(([text, target]) => { const b = el('button', 'pf-todo-item', text); b.type = 'button'; b.onclick = () => go(target); return b; }));
  }
  function go(id) {
    const t = $(id); if (!t) return;
    if (viewing && !/^(add-|work-timeline)/.test(id)) setViewing(false);
    t.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (/^add-/.test(id)) setTimeout(() => t.click(), 350);
    else if (id === 'work-timeline') { const card = t.querySelector('.tl-issue')?.closest('.tl-card'); if (card) setTimeout(() => card.focus(), 350); }
    else setTimeout(() => (t.matches('input,textarea,select') ? t : t.querySelector('input'))?.focus({ preventScroll: true }), 350);
  }
  // Sticky index: the section in view is highlighted.
  function index() {
    const links = [...document.querySelectorAll('.pf-index a')];
    for (const a of links) a.onclick = e => { e.preventDefault(); $(a.getAttribute('href').slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    if (!globalThis.IntersectionObserver) return;
    const seen = new Map();
    const io = new IntersectionObserver(list => {
      for (const x of list) seen.set(x.target.dataset.sec, x.intersectionRatio);
      const best = [...seen].sort((a, b) => b[1] - a[1])[0]?.[0];
      for (const a of links) a.classList.toggle('active', a.dataset.sec === best);
    }, { threshold: [0, .15, .35, .6, 1], rootMargin: '-80px 0px -40% 0px' });
    for (const s of document.querySelectorAll('.pf-sec')) io.observe(s);
  }
  // After a resume import, each section asks to be checked once.
  function reviewing(on) {
    for (const band of document.querySelectorAll('.pf-check')) { band.hidden = !on; band.closest('.pf-sec')?.classList.toggle('to-check', on); }
  }
  for (const b of document.querySelectorAll('.pf-ok')) b.onclick = () => {
    const band = b.closest('.pf-check'); band.hidden = true; band.closest('.pf-sec')?.classList.remove('to-check');
    if (b.dataset.confirm === 'history' && !$('historyConfirmed').checked) { $('historyConfirmed').checked = true; mark(); }
  };

  // "Same in all 4 profiles" / "Same in 2 of 4" / "Only in AI Engineer": how this part compares with the other
  // versions of you, from what is stored (so it describes the saved profile, not unsaved edits).
  function sameTags() {
    const me = profiles.find(p => p.id === editingId), others = profiles.filter(p => p.id !== editingId);
    const norm = v => JSON.stringify(Array.isArray(v) ? v.map(x => x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'id').sort()) : x) : v ?? '');
    for (const target of document.querySelectorAll('[data-keys]')) {
      target.querySelector('.same-tag')?.remove();
      if (!me || !others.length) continue;
      const keys = target.dataset.keys.split(' ');
      const empty = keys.every(k => norm(me[k]) === '""' || norm(me[k]) === '[]');
      if (empty) continue;
      const same = others.filter(o => keys.every(k => norm(o[k]) === norm(me[k]))).length;
      const tag = el('span', 'same-tag ' + (same === others.length ? 'all' : same ? 'some' : 'only'),
        same === others.length ? `Same in all ${profiles.length} profiles` : same ? `Same in ${same + 1} of ${profiles.length}` : `Only in ${String(me.name || '').replace(/\.(pdf|docx?)$/i, '').split(/\s*[-–—|·]\s*/)[0]}`);
      target.append(tag);
    }
  }
  function refresh() {
    if (open) return;
    sameTags(); // the sheet is editing a card that is not in its list right now
    timeline('work'); timeline('education'); address(); segments(); todo();
    for (const box of document.querySelectorAll('.tokens')) tokens(box);
    let langs = 0; try { langs = languagesEditor?.read().length || 0; } catch {}
    $('idx-languages').textContent = langs || ''; if ($('count-languages')) $('count-languages').textContent = langs;
  }
  // Edits anywhere keep the address, timelines and list current.
  let t; $('profile-form').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { address(); todo(); }, 150); });
  $('profile-form').addEventListener('change', e => { if (e.target.closest('#languages')) refresh(); });
  index();
  globalThis.ApplyKitProfilePage = { refresh, reviewing, order };
})();
