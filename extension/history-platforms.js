// Platform adapters for repeatable work/education/language sections that live behind "Add" buttons.
// Each adapter fills only empty entries it created or found empty, never clicks Save/Continue/Submit,
// and returns the section roots it handled so the generic engine leaves those controls alone.
(() => {
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const OPTION = '[role="option"], [data-automation-id="promptOption"], [data-automation-id="menuItem"]';

  function create(h) {
    const { text, visible, nativeSet, until, wait, normalize } = h;
    const ym = value => /^\d{4}-\d{2}$/.test(value || '') ? { year: value.slice(0, 4), month: value.slice(5, 7) } : /^\d{4}$/.test(value || '') ? { year: value, month: '' } : null;
    const enabled = b => b && !b.disabled && b.getAttribute('aria-disabled') !== 'true';
    const visibleOptions = () => [...document.querySelectorAll(OPTION)].filter(visible);
    function escape(el) { el?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }
    function key(el, k) {
      for (const type of ['keydown', 'keypress', 'keyup'])
        el.dispatchEvent(new KeyboardEvent(type, { key: k, code: k === 'Enter' ? 'Enter' : '', keyCode: k === 'Enter' ? 13 : 0, which: k === 'Enter' ? 13 : 0, bubbles: true, cancelable: true }));
    }
    // Workday prompts render a virtualized list (about 7 rows); scroll it until a clear match appears.
    function scroller(option) {
      for (let box = option?.parentElement; box && box !== document.body; box = box.parentElement)
        if (box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY)) return box;
      return null;
    }
    async function chooseOption(opener, score, { search, raw } = {}) {
      const before = new Set(visibleOptions());
      if (h.openPopup) await h.openPopup(opener); else { opener.focus?.(); opener.click(); }
      if (search && ['INPUT', 'TEXTAREA'].includes(opener.tagName)) { nativeSet(opener, search); key(opener, 'Enter'); }
      // Placeholders ("No Items.", "Loading") appear before search results arrive.
      const candidates = () => visibleOptions().filter(o => (!before.has(o) || search) && !/^(no items|no results|loading|searching)\b/i.test(text(o)));
      if (!await until(() => candidates().length, search ? 6000 : 1500) && !search) {
        // Freshly added Workday panels can ignore the first click while they hydrate; try once more.
        escape(opener); await wait(400);
        if (h.openPopup) await h.openPopup(opener); else opener.click();
        await until(() => candidates().length, 2500);
      }
      if (candidates().length) await wait(search ? 400 : 100);
      if (!candidates().length) { escape(opener); if (search) nativeSet(opener, ''); opener.blur?.(); return false; }
      let best = null;
      for (let page = 0; page < 40; page++) {
        for (const o of candidates()) { const s = score.raw || raw ? score(text(o)) : score(normalize(text(o))); if (s > 0 && (!best || s > best.s)) best = { o, s, t: text(o) }; }
        if (best?.s >= 3) break;
        const box = scroller(candidates()[0]); if (!box) break;
        const top = box.scrollTop; box.scrollTop += Math.max(box.clientHeight - 20, 40); box.dispatchEvent(new Event('scroll'));
        await wait(200);
        if (box.scrollTop === top) break;
      }
      if (best && !best.o.isConnected) best.o = candidates().find(o => text(o) === best.t) || null;
      if (!best?.o) { escape(opener); if (search && opener.tagName === 'INPUT') nativeSet(opener, ''); opener.blur?.(); return false; }
      (best.o.querySelector('[data-automation-id="promptLeafNode"]') || best.o).click();
      await wait(250);
      return true;
    }
    // Names must match exactly (ignoring parenthesised translations such as "Shanghai University (上海大学)").
    const exact = value => Object.assign(candidate => { const v = normalize(value), main = normalize(candidate.replace(/\s*\(.*$/, '')); return candidate === v || main === v || normalize(candidate.replace(/\([^)]*\)/g, '')) === v ? 3 : 0; }, { raw: true });

    // ── Workable ────────────────────────────────────────────────────────────
    const workable = {
      sections: { work: 'experience', education: 'education' },
      detect: () => Boolean(document.querySelector?.('[data-ui="experience"] button[data-ui="add-section"], [data-ui="education"] button[data-ui="add-section"]')),
      savedKeys(section, type) {
        return [...section.querySelectorAll('[data-ui="group"]')].map(group => {
          const dd = name => text(group.querySelector(`dd[data-ui="${name}"]`));
          return normalize(type === 'work' ? `${dd('title')} ${dd('company')}` : `${dd('school')} ${dd('degree')}`);
        });
      },
      // Masked MM/YYYY inputs ignore synthetic typing; the month picker accepts clicks.
      async pickMonth(input, value) {
        const date = ym(value); if (!date?.month) return false;
        const field = input.closest('label') || input.parentElement, monthName = months[Number(date.month) - 1];
        input.focus?.(); input.click();
        for (let i = 0; i < 80; i++) {
          const dialog = await until(() => field.querySelector('dialog[open], [role="dialog"]'), 600);
          if (!dialog) return false;
          const option = dialog.querySelector(`[role="option"][aria-label="Choose ${monthName} ${date.year}"]`);
          if (option) { option.click(); return Boolean(await until(() => input.value === `${date.month}/${date.year}`, 600)); }
          const shown = Number(dialog.querySelector('[role="listbox"]')?.getAttribute('aria-label')?.match(/\d{4}/)?.[0]);
          const step = dialog.querySelector(`button[aria-label="${!shown || shown > Number(date.year) ? 'Previous Year' : 'Next Year'}"]`);
          if (!step) return false;
          step.click(); await wait(40);
        }
        return false;
      },
      async fill(profile, state, report) {
        const handled = { types: new Set(), roots: [] };
        state.historyPlatformAdded ||= new Set();
        for (const [type, name] of Object.entries(this.sections)) {
          const section = document.querySelector(`[data-ui="${name}"]`);
          const addButton = () => section?.querySelector('button[data-ui="add-section"]');
          if (!addButton()) continue;
          handled.types.add(type); handled.roots.push(section);
          const entries = (type === 'work' ? profile.workHistory : profile.education) || [];
          // Workable lists the latest-added item first, so add oldest first.
          for (const entry of entries.slice(0, 10).reverse()) {
            if (state.cancelled) return handled;
            const id = 'workable:' + normalize(type === 'work' ? `${entry.title} ${entry.company}` : `${entry.school} ${entry.degree}`);
            if (state.historyPlatformAdded.has(id) || this.savedKeys(section, type).includes(id.slice(9))) continue;
            if (section.querySelector('[data-ui="editor"]')) { report.historyNotes.push(`Finish or cancel the open Workable ${name} entry, then JobFiller will add the rest.`); break; }
            const ready = await until(() => enabled(addButton()) && addButton(), 2000);
            ready?.click();
            const editor = ready && await until(() => section.querySelector('[data-ui="editor"]'), 2000);
            if (!editor) { report.historyNotes.push(`Could not open a Workable ${name} entry. Add it manually.`); break; }
            state.historyPlatformAdded.add(id);
            const values = type === 'work'
              ? { title: entry.title, company: entry.company, summary: entry.description }
              : { school: entry.school, degree: entry.degree, field_of_study: entry.fieldOfStudy };
            for (const [field, value] of Object.entries(values)) { const el = editor.querySelector(`[name="${field}"]`); if (el && value) nativeSet(el, value); }
            const label = entry.title || entry.school;
            const start = editor.querySelector('input[name="start_date"]');
            if (start && entry.startDate && !await this.pickMonth(start, entry.startDate)) report.historyNotes.push(`Check the start date of Workable ${name} "${label}".`);
            if (entry.current) {
              const current = editor.querySelector('[role="checkbox"]#current, [role="checkbox"][aria-labelledby*="current"]');
              if (current && current.getAttribute('aria-checked') !== 'true') current.click();
            } else {
              const end = await until(() => editor.querySelector('input[name="end_date"]'), 300);
              if (end && entry.endDate && !await this.pickMonth(end, entry.endDate)) report.historyNotes.push(`Check the end date of Workable ${name} "${label}".`);
            }
            editor.querySelector('button[data-ui="save-section"]')?.click();
            if (!await until(() => !section.contains(editor), 1500)) { report.historyNotes.push(`Workable did not accept the ${name} entry "${label}". Review the open entry and click Update.`); break; }
            report.filled.push(`${name}: ${label}`);
          }
        }
        return handled;
      },
    };

    // ── Workday ─────────────────────────────────────────────────────────────
    // "My Experience": section groups (aria-labelledby="Work-Experience-section") with an Add/Add Another
    // button (data-automation-id="add-button"); each click adds a numbered panel whose control ids look like
    // "workExperience-12--jobTitle". Older tenants use data-automation-id="jobTitle" etc.
    const workday = {
      sections: [
        { type: 'work', heading: /^work experience$/, prefix: /^workExperience-\d+--/ },
        { type: 'education', heading: /^education$/, prefix: /^education-\d+--/ },
        { type: 'language', heading: /^languages?$/, prefix: /^language-\d+--/ },
      ],
      detect: () => /(^|\.)myworkday(jobs|site)\.com$/.test(globalThis.location?.hostname || '') || Boolean(document.querySelector?.('[data-automation-id="applyFlowPage"], [data-automation-id="jobApplicationPage"]')),
      // Workday buttons usually have no type attribute, so they report type "submit"; match by automation id/caption.
      addButtons: () => [...document.querySelectorAll('button, [role="button"]')].filter(b => (b.getAttribute('data-automation-id') === 'add-button' || /^add( another)?$/i.test(text(b))) && visible(b)),
      headingText: group => { const ids = (group.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean); return normalize(ids.map(id => text(document.getElementById(id))).join(' ')); },
      section(def) {
        // Current Workday: <div role="group" aria-labelledby="Work-Experience-section"> holding the Add button.
        for (const group of document.querySelectorAll('[role="group"][aria-labelledby$="-section"], fieldset[aria-labelledby$="-section"]')) {
          const heading = this.headingText(group) || normalize(group.getAttribute('aria-labelledby').replace(/-section$/, ''));
          if (!def.heading.test(heading)) continue;
          const button = [...group.querySelectorAll('[data-automation-id="add-button"], button')].find(b => (b.getAttribute('data-automation-id') === 'add-button' || /^add( another)?$/i.test(text(b))) && visible(b));
          if (button) return { root: group, button };
        }
        for (const button of this.addButtons()) {
          const aria = normalize(button.getAttribute('aria-label') || '').replace(/^add (another )?/, '');
          let root = null;
          for (let p = button.parentElement, depth = 0; p && depth < 8; p = p.parentElement, depth++) {
            const title = normalize(p.getAttribute('aria-labelledby') ? text(document.getElementById(p.getAttribute('aria-labelledby'))) : '') || normalize(text(p.querySelector(':scope > h2, :scope > h3, :scope > div > h2, :scope > div > h3, h3, h2')));
            if (this.addButtons().filter(b => p.contains(b)).length > 1) break;
            if (title && def.heading.test(title)) { root = p; }
          }
          if (root || def.heading.test(aria)) return { root: root || button.parentElement?.parentElement, button };
        }
        return null;
      },
      // What the generic pass must leave to this adapter. A labelled section group is exact. Without one, the
      // section root is a guessed ancestor that can also hold unrelated fields (Workday's "Social Network URLs"
      // LinkedIn input sits beside Work Experience), so only the section's own panel controls are claimed.
      owner(found, def) {
        if (found.root.matches?.('[role="group"][aria-labelledby$="-section"], fieldset[aria-labelledby$="-section"]')) return found.root;
        const panelBox = '[role="group"][aria-labelledby$="-panel"], fieldset[aria-labelledby$="-panel"], [data-automation-id^="workExperience-"], [data-automation-id^="education-"], [data-automation-id^="language-"]';
        return { contains: el => def.prefix.test(el.id || '') || Boolean(el.closest?.(panelBox)) || this.panels(found, def).some(p => p.root !== found.root && p.root.contains(el)) };
      },
      // A panel is the set of controls sharing one id prefix (or one role=group leaf panel).
      panels(section, def) {
        const labelled = [...section.root.querySelectorAll('[role="group"][aria-labelledby$="-panel"], fieldset[aria-labelledby$="-panel"]')];
        if (labelled.length) return labelled.map(root => ({ root, prefix: ([...root.querySelectorAll('[id]')].map(el => el.id.match(def.prefix)?.[0]).find(Boolean)) || '' }));
        const groups = new Map();
        for (const el of section.root.querySelectorAll('input, textarea, button, [role="combobox"], [role="spinbutton"]')) {
          const prefix = (el.id || '').match(def.prefix)?.[0];
          if (!prefix) continue;
          if (!groups.has(prefix)) groups.set(prefix, el.closest('[role="group"]:not([aria-labelledby$="-section"])') || el.closest('[data-automation-id^="workExperience-"], [data-automation-id^="education-"], [data-automation-id^="language-"]') || section.root);
        }
        if (groups.size) return [...groups].map(([prefix, root]) => ({ prefix, root }));
        const leaf = [...section.root.querySelectorAll('[role="group"], [data-automation-id^="workExperience-"], [data-automation-id^="education-"], [data-automation-id^="language-"]')]
          .filter(g => g.querySelector('input, textarea, button[aria-haspopup]') && !g.querySelector('[role="group"] [role="group"]'));
        return leaf.map(root => ({ prefix: '', root }));
      },
      field(panel, name, labelPattern) {
        const r = panel.root;
        const direct = (panel.prefix && document.getElementById(panel.prefix + name))
          || r.querySelector(`[id$="--${name}"], [name="${name}"], [data-automation-id="${name}"]`)
          || r.querySelector(`[data-automation-id="formField-${name}"] input, [data-automation-id="formField-${name}"] textarea, [data-automation-id="formField-${name}"] button`);
        if (direct) return direct;
        if (!labelPattern) return null;
        return [...r.querySelectorAll('input, textarea, button[aria-haspopup]')].find(el => labelPattern.test(normalize(h.label(el)))) || null;
      },
      dateParts(panel, name) {
        const box = (panel.prefix && document.getElementById(panel.prefix + name)) || panel.root.querySelector(`[id$="--${name}"], [data-automation-id="formField-${name}"]`);
        const scope = box?.closest?.(`[data-automation-id="formField-${name}"]`) || box || null;
        const asInput = el => !el ? null : el.tagName === 'INPUT' ? el : el.querySelector('input');
        const find = part => asInput((panel.prefix && document.getElementById(`${panel.prefix}${name}-dateSection${part}-input`))
          || scope?.querySelector?.(`[data-automation-id="dateSection${part}-input"], input[id$="dateSection${part}-input"], [data-automation-id="dateSection${part}"]`)
          || panel.root.querySelector(`[id*="${name}"][id*="dateSection${part}"]:not([id$="-display"]), [id*="${name}" i][data-automation-id^="dateSection${part}"]:not([data-automation-id$="-display"])`));
        return { month: find('Month'), year: find('Year'), display: part => scope?.querySelector?.(`[data-automation-id="dateSection${part}-display"]`) };
      },
      // Workday's spinbutton date parts validate on blur and clear values React has not seen yet:
      // set + InputEvent first, fall back to per-digit key/beforeinput/input, and blur only after all parts.
      same: (el, digits) => String(el.value || '').replace(/^0+/, '') === digits.replace(/^0+/, ''),
      async typeDigits(el, digits) {
        el.focus?.();
        for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
        nativeSet(el, digits);
        el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: digits }));
        await wait(30);
        if (this.same(el, digits)) return true;
        let typed = '';
        nativeSet(el, '');
        for (const ch of digits) {
          typed += ch;
          el.dispatchEvent(new KeyboardEvent('keydown', { key: ch, code: 'Digit' + ch, bubbles: true, cancelable: true }));
          el.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: ch }));
          if (!this.same(el, typed)) { const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set; setter ? setter.call(el, typed) : (el.value = typed); }
          el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ch }));
          el.dispatchEvent(new KeyboardEvent('keyup', { key: ch, code: 'Digit' + ch, bubbles: true }));
          await wait(15);
        }
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return this.same(el, digits);
      },
      async setDate(panel, name, value, report, label) {
        const date = ym(value); if (!date) return;
        const parts = this.dateParts(panel, name);
        if (!parts.month && !parts.year) { report.historyNotes.push(`Enter the ${name.replace(/([A-Z])/g, ' $1').toLowerCase()} of Workday entry "${label}" manually (date field not recognized).`); return; }
        if (parts.month && !visible(parts.month)) parts.display('Month')?.click();
        if (parts.year && !visible(parts.year)) parts.display('Year')?.click();
        if (parts.month && date.month) await this.typeDigits(parts.month, date.month);
        if (parts.year) await this.typeDigits(parts.year, date.year);
        // A year edit can clear the month; restore it before leaving the field.
        if (parts.month && date.month && !this.same(parts.month, date.month)) await this.typeDigits(parts.month, date.month);
        const last = parts.year || parts.month;
        last.dispatchEvent(new Event('blur', { bubbles: true })); last.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); last.blur?.();
        await wait(60);
        const ok = (!parts.month || !date.month || this.same(parts.month, date.month)) && (!parts.year || this.same(parts.year, date.year));
        if (!ok) report.historyNotes.push(`Check the ${name.replace(/([A-Z])/g, ' $1').toLowerCase()} of Workday entry "${label}" (Workday did not keep the typed date).`);
      },
      async setText(el, value) {
        if (!el || !value) return false;
        if (String(el.value || '').trim()) return true;
        const prompt = el.getAttribute('data-automation-id') === 'searchBox' || el.getAttribute('data-uxi-widget-type') === 'selectinput' || el.closest('[data-uxi-widget-type="multiselect"], [data-automation-id="multiSelectContainer"], [data-automation-id="multiselectInputContainer"]');
        if (!prompt) { nativeSet(el, value); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); return true; }
        return chooseOption(el, exact(value), { search: value });
      },
      async setCheckbox(el, checked) {
        if (!el) return;
        const now = el.checked ?? el.getAttribute('aria-checked') === 'true';
        if (Boolean(now) !== checked) el.click();
        await wait(150);
      },
      degreeScore(entry) {
        const level = normalize(entry.degreeLevel || ''), degree = normalize(entry.degree || '');
        const patterns = { bachelor: /bachelor|undergraduate|\bb ?(eng|sc|s|a)\b/, master: /master|\bm ?(eng|sc|s|a|ba)\b/, doctorate: /doctor|ph ?d/, associate: /associate/ };
        const pattern = patterns[level] || Object.entries(patterns).find(([k]) => degree.includes(k))?.[1];
        return option => option === degree ? 4 : pattern?.test(option) ? (/degree/.test(option) ? 3 : 2) : 0;
      },
      panelEmpty(panel, type) {
        if (type === 'language') return [...panel.root.querySelectorAll('button[aria-haspopup="listbox"]')].some(b => /^(select one|select|)$/i.test(text(b)));
        const main = type === 'work' ? this.field(panel, 'jobTitle', /job title|title/) : type === 'education' ? this.field(panel, 'schoolName', /school|university|institution/) || this.field(panel, 'school') : this.field(panel, 'language', /^language/);
        if (!main) return true;
        return main.tagName === 'BUTTON' ? /^(select one|select|)$/i.test(text(main)) : !String(main.value || '').trim() && !main.closest('[data-automation-id="formField-schoolName"], [data-automation-id="formField-school"]')?.querySelector('[data-automation-id="selectedItem"]');
      },
      async fillWork(panel, entry, report) {
        const label = entry.title || entry.company;
        await this.setText(this.field(panel, 'jobTitle', /job title|^title/), entry.title);
        await this.setText(this.field(panel, 'companyName', /company|employer/) || this.field(panel, 'company'), entry.company);
        await this.setText(this.field(panel, 'location', /location/), entry.location);
        await this.setCheckbox(this.field(panel, 'currentlyWorkHere', /currently work/), entry.current === true);
        await this.setDate(panel, 'startDate', entry.startDate, report, label);
        if (!entry.current) await this.setDate(panel, 'endDate', entry.endDate, report, label);
        await this.setText(this.field(panel, 'roleDescription', /description|responsibilit/) || this.field(panel, 'description'), entry.description);
      },
      async fillEducation(panel, entry, report) {
        const label = entry.school || entry.degree;
        const school = this.field(panel, 'schoolName', /school|university|institution/) || this.field(panel, 'school');
        if (school && !await this.setText(school, entry.school)) report.historyNotes.push(`Select the school for "${label}" manually (no matching Workday option for "${entry.school}"; consider "Other").`);
        const degree = this.field(panel, 'degree', /^degree/);
        if (degree?.tagName === 'BUTTON' || degree?.getAttribute?.('aria-haspopup')) {
          if (/^(select one|select|)$/i.test(text(degree)) && !await chooseOption(degree, this.degreeScore(entry))) report.historyNotes.push(`Select the degree for "${label}" manually.`);
        } else await this.setText(degree, entry.degree);
        const field = this.field(panel, 'fieldOfStudy', /field of study|major/);
        if (field && entry.fieldOfStudy && !await this.setText(field, entry.fieldOfStudy)) report.historyNotes.push(`Select the field of study for "${label}" manually (no exact Workday option for "${entry.fieldOfStudy}").`);
        await this.setText(this.field(panel, 'gradeAverage', /gpa|grade average|overall result/), entry.gpa);
        const first = ym(entry.startDate), last = ym(entry.endDate);
        if (this.dateParts(panel, 'firstYearAttended').year) {
          if (first) await this.setDate(panel, 'firstYearAttended', first.year, report, label);
          if (last && !entry.current) await this.setDate(panel, 'lastYearAttended', last.year, report, label);
        } else {
          await this.setDate(panel, 'startDate', entry.startDate, report, label);
          if (!entry.current) await this.setDate(panel, 'endDate', entry.endDate, report, label);
        }
      },
      // Language panels: language listbox, "I am fluent" checkbox and one proficiency listbox per skill.
      // Values come from the profile's languages (ApplyKitLanguages); each listbox takes the closest option on its scale.
      async fillLanguage(panel, entry, report) {
        const L = globalThis.ApplyKitLanguages;
        const language = this.field(panel, 'language', /^language/);
        if (language && /^(select one|select|)$/i.test(text(language)) && !await chooseOption(language, exact(entry.language))) { report.historyNotes.push(`Select the language "${entry.language}" manually (no matching Workday option).`); return; }
        await this.setCheckbox(this.field(panel, 'native', /fluent|native/), entry.fluent === true);
        const ratings = [...panel.root.querySelectorAll('button[aria-haspopup="listbox"], [role="combobox"]')].filter(el => el !== language);
        for (const rating of ratings) {
          const caption = h.label(rating) || rating.getAttribute('aria-label') || '';
          const skill = L.skillOf(caption), wanted = L.level(entry, skill);
          if (!wanted) { report.historyNotes.push(`Set a level for ${entry.language} in your profile to fill "${caption}".`); continue; }
          const current = text(rating);
          if (!/^(select one|select|)$/i.test(current)) continue; // Keep any level already chosen (possibly by the user).
          if (!await chooseOption(rating, option => L.score(option, wanted), { raw: true })) report.historyNotes.push(`Choose the ${skill || 'proficiency'} level for ${entry.language} manually (no option close to "${wanted}").`);
        }
      },
      async fill(profile, state, report) {
        const handled = { types: new Set(), roots: [] };
        state.historyPlatformAdded ||= new Set(); state.historyPlatformPanels ||= new WeakSet();
        const lists = { work: profile.workHistory || [], education: profile.education || [], language: globalThis.ApplyKitLanguages ? (L => L.length ? L : [ApplyKitLanguages.fromText('English (Fluent)')].filter(Boolean))(ApplyKitLanguages.forProfile(profile)) : [] }; // no languages listed: English, fluent (the résumé is in English)
        for (const def of this.sections) {
          if (state.cancelled) break;
          const found = this.section(def); if (!found?.root) continue;
          handled.types.add(def.type); handled.roots.push(this.owner(found, def));
          const entries = lists[def.type].slice(0, 10); if (!entries.length) continue;
          // Add panels until there is one per saved entry; never add more than that in this document.
          let added = false;
          while (!state.cancelled && this.panels(found, def).length < entries.length) {
            const count = this.panels(found, def).length, addKey = `workday:${def.type}:${count}`;
            if (state.historyPlatformAdded.has(addKey)) break;
            const button = await until(() => { const s = this.section(def); return enabled(s?.button) && s.button; }, 2000);
            if (!button) break;
            state.historyPlatformAdded.add(addKey); button.click(); added = true;
            if (!await until(() => this.panels(this.section(def) || found, def).length > count, 3000)) { report.historyNotes.push(`Could not add another Workday ${def.type} entry. Click Add, then JobFiller fills it.`); break; }
            Object.assign(found, this.section(def) || found);
          }
          if (added) await wait(900); // Let newly added panels finish rendering before using their dropdowns.
          const panels = this.panels(found, def);
          for (let i = 0; i < Math.min(panels.length, entries.length); i++) {
            if (state.cancelled) break;
            const panel = panels[i];
            if (state.historyPlatformPanels.has(panel.root) && panel.root !== found.root || !this.panelEmpty(panel, def.type)) continue;
            state.historyPlatformPanels.add(panel.root);
            try {
              if (def.type === 'work') await this.fillWork(panel, entries[i], report);
              else if (def.type === 'education') await this.fillEducation(panel, entries[i], report);
              else await this.fillLanguage(panel, entries[i], report);
              report.filled.push(`Workday ${def.type} ${i + 1}: ${entries[i].title || entries[i].school || entries[i].language}`);
            } catch (error) { report.historyNotes.push(`Workday ${def.type} ${i + 1}: ${error.message}`); }
          }
        }
        return handled;
      },
    };

    return { workable, workday };
  }

  async function fill(helpers, profile, state, report) {
    const adapters = create(helpers), handled = { types: new Set(), roots: [] };
    for (const adapter of [adapters.workable, adapters.workday]) {
      if (!adapter.detect()) continue;
      const result = await adapter.fill(profile, state, report);
      result.types.forEach(t => handled.types.add(t)); handled.roots.push(...result.roots);
    }
    return handled;
  }

  const api = { fill, create };
  globalThis.ApplyKitHistoryPlatforms = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
