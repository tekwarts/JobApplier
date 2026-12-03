// Options-page editor for structured spoken languages (ApplyKitLanguages model).
(() => {
  const L = globalThis.ApplyKitLanguages;
  function create(container, onChange) {
    function select(id, value, blankLabel) {
      const el = document.createElement('select'); el.id = id;
      for (const [v, t] of [['', blankLabel], ...L.LEVELS.map(level => [level, level])]) { const o = document.createElement('option'); o.value = v; o.textContent = t; el.append(o); }
      el.value = L.LEVELS.includes(value) ? value : (L.levelFor(value) || '');
      return el;
    }
    function field(label, control, wide) {
      const box = document.createElement('div'); box.className = 'field' + (wide ? ' wide' : '');
      const caption = document.createElement('label'); caption.htmlFor = control.id; caption.textContent = label; box.append(caption, control); return box;
    }
    function read() {
      return [...container.querySelectorAll('[data-language-row]')].map(row => {
        const get = key => row.querySelector(`[data-key="${key}"]`);
        const entry = { language: get('language').value.trim(), fluent: get('fluent').checked, overall: get('overall').value };
        for (const skill of L.SKILLS) entry[skill] = get(skill).value;
        return entry;
      });
    }
    function render(entries = []) {
      container.replaceChildren();
      if (!entries.length) { const p = document.createElement('p'); p.className = 'history-empty'; p.textContent = 'No languages yet.'; container.append(p); }
      entries.forEach((entry, index) => {
        // One row: the language, its level on a five-step scale, and the per-skill levels folded under Details.
        const row = document.createElement('fieldset'); row.className = 'lang-row'; row.dataset.languageRow = 'true';
        const legend = document.createElement('legend'); legend.className = 'sr-only'; legend.textContent = entry.language || `Language ${index + 1}`; row.append(legend);
        const uid = crypto.randomUUID();
        const name = document.createElement('input'); name.id = `lang-${uid}-language`; name.dataset.key = 'language'; name.value = entry.language || ''; name.placeholder = 'Language'; name.maxLength = 60; name.className = 'lang-name';
        name.setAttribute('aria-label', 'Language');
        name.oninput = () => { legend.textContent = name.value.trim() || `Language ${index + 1}`; };
        const overall = select(`lang-${uid}-overall`, entry.overall, 'Choose a level'); overall.dataset.key = 'overall'; overall.hidden = true;
        const scale = document.createElement('span'); scale.className = 'lang-scale'; scale.setAttribute('role', 'radiogroup'); scale.setAttribute('aria-label', 'Level');
        const paint = () => { for (const b of scale.children) b.setAttribute('aria-checked', String(b.dataset.value === overall.value)); };
        for (const level of [...L.LEVELS].reverse()) {
          const b = document.createElement('button'); b.type = 'button'; b.dataset.value = level; b.textContent = level; b.setAttribute('role', 'radio');
          b.onclick = () => { overall.value = level; paint(); overall.dispatchEvent(new Event('change', { bubbles: true })); };
          scale.append(b);
        }
        paint();
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'lang-remove'; remove.title = 'Remove language'; remove.setAttribute('aria-label', 'Remove ' + (entry.language || 'language')); remove.textContent = '✕';
        remove.onclick = () => { const next = read(); next.splice(index, 1); render(next); onChange(); };
        const top = document.createElement('div'); top.className = 'lang-top'; top.append(name, scale, overall, remove);
        const more = document.createElement('details'); more.className = 'lang-more';
        const summary = document.createElement('summary'); summary.textContent = 'Details: reading, speaking, writing, listening';
        const grid = document.createElement('div'); grid.className = 'form-grid';
        for (const skill of L.SKILLS) {
          const s = select(`lang-${uid}-${skill}`, entry[skill], 'Same as overall'); s.dataset.key = skill;
          grid.append(field(skill[0].toUpperCase() + skill.slice(1), s));
        }
        const fluentLabel = document.createElement('label'); fluentLabel.className = 'check wide';
        const fluent = document.createElement('input'); fluent.type = 'checkbox'; fluent.dataset.key = 'fluent'; fluent.checked = entry.fluent === true;
        fluentLabel.append(fluent, document.createTextNode('Answer “Yes” to “I am fluent in this language”'));
        grid.append(fluentLabel); more.append(summary, grid);
        row.append(top, more); container.append(row);
      });
    }
    container.addEventListener('input', onChange); container.addEventListener('change', onChange);
    return { render, read, add() { const entries = read(); if (entries.length >= 20) throw new Error('Keep languages to 20 or fewer.'); entries.push({ overall: '' }); render(entries); onChange(); } };
  }
  const api = { create }; globalThis.ApplyKitLanguagesEditor = api; if (typeof module !== 'undefined') module.exports = api;
})();
