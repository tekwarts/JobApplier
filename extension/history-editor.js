(() => {
  const model = globalThis.ApplyKitProfileModel;
  const labels = { company: 'Company', title: 'Job title', employmentType:'Employment type (if known)',degreeLevel:'Degree level (if known)', school: 'School / university', degree: 'Degree / qualification', fieldOfStudy: 'Field of study', location: 'Location', startDate: 'Start date', endDate: 'End date', gpa: 'GPA (optional)', description: 'Description / achievements' };
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pretty = value => { const m = /^(\d{4})(?:-(\d{2}))?$/.exec(value || ''); return m ? (m[2] ? monthNames[+m[2] - 1] + ' ' : '') + m[1] : ''; };
  const icons = {
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    remove: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  };
  function create(container, kind, onChange) {
    function read() {
      return [...container.children].filter(el => el.tagName === 'FIELDSET').map(card => {
        const entry = { ...card.applyKitSource, id: card.dataset.id, current: card.querySelector('[data-key=current]').checked };
        for (const key of model.schemas[kind]) entry[key] = card.querySelector(`[data-key="${key}"]`).value.trim();
        return model.normalizeEntry(kind, entry);
      });
    }
    function render(entries = [], { expand = -1 } = {}) {
      container.replaceChildren();
      if (!entries.length) { const empty = document.createElement('p'); empty.className = 'muted history-empty'; empty.textContent = kind === 'work' ? 'No positions yet. Add your roles, companies, dates, and achievements.' : 'No education yet. Add your schools, qualifications, and attendance dates.'; container.append(empty); }
      entries.forEach((entry, index) => {
        const data = model.normalizeEntry(kind, entry), card = document.createElement('fieldset'); card.className = 'history-entry'; card.dataset.id = data.id || crypto.randomUUID();
        card.applyKitSource = data;
        const legend = document.createElement('legend'); legend.className = 'sr-only'; legend.textContent = `${kind === 'work' ? 'Position' : 'Education'} ${index + 1}`; card.append(legend);
        // Summary header: what this entry is at a glance, always visible.
        const head = document.createElement('div'); head.className = 'entry-head';
        const mark = document.createElement('span'); mark.className = 'entry-mark';
        const text = document.createElement('div'); text.className = 'entry-text';
        const heading = document.createElement('strong'), sub = document.createElement('small'), when = document.createElement('span'); when.className = 'entry-when';
        text.append(heading, sub);
        const controls = document.createElement('div'); controls.className = 'history-controls';
        function action(label, icon, fn, disabled = false) { const button = document.createElement('button'); button.type = 'button'; button.className = 'icon-btn'; button.title = label; button.setAttribute('aria-label', label); button.innerHTML = icon; button.disabled = disabled; button.onclick = fn; controls.append(button); return button; }
        function move(delta) { const next = read(); [next[index], next[index + delta]] = [next[index + delta], next[index]]; render(next); onChange(); }
        const grid = document.createElement('div'); grid.className = 'form-grid entry-body';
        const toggle = action('Edit details', icons.edit, () => setOpen(grid.hidden));
        action('Move up', icons.up, () => move(-1), index === 0); action('Move down', icons.down, () => move(1), index === entries.length - 1);
        action('Remove', icons.remove, () => { const next = read(); next.splice(index, 1); render(next); onChange(); }).className = 'icon-btn danger-icon';
        head.append(mark, text, when, controls); card.append(head);
        const preview = document.createElement('ul'); preview.className = 'entry-preview';
        function summarize() {
          const value = key => card.querySelector(`[data-key="${key}"]`)?.value.trim() || '';
          const primary = kind === 'work' ? value('title') : value('school'), secondary = kind === 'work' ? [value('company'), value('location')] : [[value('degree'), value('fieldOfStudy')].filter(Boolean).join(', '), value('location')];
          heading.textContent = primary || (kind === 'work' ? 'Untitled position' : 'Untitled school');
          sub.textContent = secondary.filter(Boolean).join(' · ');
          const current = card.querySelector('[data-key=current]')?.checked;
          when.textContent = [pretty(value('startDate')), current ? 'Present' : pretty(value('endDate'))].filter(Boolean).join(' – ');
          mark.textContent = (kind === 'work' ? value('company') : value('school')).trim().charAt(0).toUpperCase() || (kind === 'work' ? '•' : '•');
          // Each organisation keeps its own tint (Apple system colours), like app icons in a list.
          const org = (kind === 'work' ? value('company') : value('school')).trim().toLowerCase();
          const tints = ['#0a84ff', '#30b0c7', '#ff9500', '#34c759', '#af52de', '#ff2d55', '#5856d6', '#a2845e'];
          let h = 0; for (const c of org) h = (h * 31 + c.charCodeAt(0)) >>> 0;
          mark.style?.setProperty?.('--tint', tints[h % tints.length]);
          preview.replaceChildren();
          for (const line of value('description').split('\n').map(s => s.replace(/^[•●▪◦*\-]\s*/, '').trim()).filter(Boolean).slice(0, 4)) { const li = document.createElement('li'); li.textContent = line; preview.append(li); }
        }
        function setOpen(open) { grid.hidden = !open; preview.hidden = open || !preview.children.length; card.className = 'history-entry' + (open ? ' open' : ''); toggle.title = open ? 'Collapse' : 'Edit details'; toggle.setAttribute('aria-expanded', String(open)); }
        for (const key of model.schemas[kind]) {
          const field = document.createElement('div'); field.className = 'field' + (key === 'description' ? ' wide' : '');
          const id = `${kind}-${card.dataset.id}-${key}`, label = document.createElement('label'); label.htmlFor = id; label.textContent = labels[key];
          const input = document.createElement(key === 'description' ? 'textarea' : 'input'); input.id = id; input.dataset.key = key; input.value = data[key];
          if (key === 'description') input.rows = 5;
          else { input.type = 'text'; input.maxLength = 500; }
          if (key.endsWith('Date')) { input.placeholder = 'YYYY-MM or YYYY'; input.pattern = '\\d{4}(-(0[1-9]|1[0-2]))?'; input.title = 'Use YYYY-MM or YYYY, e.g. 2024-09 or 2024'; }
          if (key === 'endDate') input.disabled = data.current;
          field.append(label, input); grid.append(field);
        }
        const currentLabel = document.createElement('label'); currentLabel.className = 'check wide';
        const current = document.createElement('input'); current.type = 'checkbox'; current.dataset.key = 'current'; current.checked = data.current;
        current.onchange = () => { const end = card.querySelector('[data-key=endDate]'); end.disabled = current.checked; if (current.checked) end.value = ''; summarize(); onChange(); };
        currentLabel.append(current, document.createTextNode(kind === 'work' ? 'I currently work here' : 'I currently study here')); grid.append(currentLabel);
        card.append(preview, grid); container.append(card);
        card.addEventListener('input', summarize);
        summarize();
        // Filled entries start collapsed to a readable summary; empty or newly added ones open for editing.
        setOpen(index === expand || !(kind === 'work' ? data.title || data.company : data.school || data.degree));
      });
    }
    container.addEventListener('input', onChange);
    return { read, render, add() { const next = read(); if (next.length >= 50) throw new Error('You can save up to 50 entries per section.'); next.push({}); render(next, { expand: next.length - 1 }); onChange(); container.lastElementChild.querySelector('input').focus(); } };
  }
  globalThis.ApplyKitHistoryEditor = { create };
})();
