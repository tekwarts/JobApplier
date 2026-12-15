(() => {
  const A = globalThis.ApplyKitAdapters, R = globalThis.ApplyKitRules, H = globalThis.ApplyKitHistoryRules;
  const fieldSelector = 'input, textarea, select, [role="combobox"], [role="radio"], [aria-haspopup="listbox"], button[aria-pressed], a.select2-choice, button, [role="checkbox"]';
  const wrapperSelector = '[data-automation-id^="formField"], .ashby-application-form-field-entry, [data-field-path], .ashby-application-form-field, .application-question, .field, .form-field, [data-testid="form-field"], [role="group"], fieldset';

  function all(selector, root = document) {
    const output = [...root.querySelectorAll(selector)];
    // JobFiller's own dock is never part of the employer's form.
    for (const node of root.querySelectorAll('*')) if (node.shadowRoot && !node.hasAttribute('data-applykit-ui')) output.push(...all(selector, node.shadowRoot));
    return [...new Set(output)];
  }
  function byId(el, id) { return el.getRootNode?.().getElementById?.(id) || document.getElementById(id); }
  // Visible words only: icon markup carries fallback text ("SVGs not supported by this browser.") that is not a label.
  function text(el) {
    if (!el) return '';
    let raw = el.textContent || '';
    if (el.querySelector?.('svg, object, noscript, style, script, template')) { const copy = el.cloneNode(true); copy.querySelectorAll('svg, object, noscript, style, script, template').forEach(n => n.remove()); raw = copy.textContent || ''; }
    return raw.replace(/\s+/g, ' ').trim();
  }
  function directLabel(wrapper) {
    return text(wrapper?.querySelector?.(':scope > label, :scope > legend, :scope > .application-label, :scope > .ashby-application-form-question-title, :scope > [data-automation-id="formLabel"]'));
  }
  // Forms without label links (Gem) put the question in a short text block just before the field's container.
  // Walk up a few levels; siblings holding the same choice group are skipped, any other field ends the search.
  const captionFields = 'input:not([type="hidden"]), textarea, select, button, [role="combobox"]';
  // A placeholder-like aria-label ("Select", "Search", "textbox" on Rippling) names the control, not the question.
  const placeholderAria = /^\s*(?:select|select one|select an option|select\.\.\.|please select|choose|choose one|search|textbox|text box|combobox|input|dropdown|file|file[- ]input|file[- ]upload|upload|upload file|choose file)(?:\s+required)?\s*\*?\s*$/i; // Workday questionnaires: " Select One Required"
  // A listbox button's aria-label often ends with its current choice ("State –Select–", then "State Texas" on BambooHR):
  // drop it, so the question, and the field's identity, stay the same whatever is picked.
  function realAria(el) {
    let a = el.getAttribute?.('aria-label') || '';
    if (el.tagName === 'BUTTON' && el.getAttribute?.('aria-haspopup') === 'listbox') { a = a.replace(/\s+required\s*$/i, ''); const own = String(el.textContent || '').replace(/\s+/g, ' ').trim(); if (own && a.trim() === own) a = ''; if (own && a.trim().endsWith(own) && a.trim() !== own) a = a.trim().slice(0, -own.length).trim(); }
    // An aria-label that only repeats the field's internal name ("MiddleName" on icims_f_MiddleName) names nothing.
    if (a && !/\s/.test(a.trim()) && /[a-z][A-Z]|_/.test(a) && String((el.name || '') + ' ' + (el.id || '')).toLowerCase().includes(a.trim().toLowerCase())) return '';
    return placeholderAria.test(a) ? '' : a;
  }
  // A radio or checkbox with no <label> (iCIMS classic forms): the text right after it, up to the next control.
  function adjacentText(el) {
    let n = el.parentElement && el.parentElement.children.length === 1 && !el.parentElement.matches('label,p,div,td,li,form') ? el.parentElement : el, out = '';
    for (let sib = n.nextSibling, i = 0; sib && i < 6; sib = sib.nextSibling, i++) {
      if (sib.nodeType === 1 && (sib.matches?.('input,select,textarea,button,br') || sib.querySelector?.('input,select,textarea'))) break;
      out += sib.textContent || '';
      if (out.trim().length > 60) break;
    }
    return out.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  }
  function captionAbove(el) {
    const choice = ['radio','checkbox'].includes(el.type);
    // Custom dropdowns nest deep (Rippling: the question sits seven levels above its role=combobox div).
    for (let node = el, depth = 0; node && node !== document.body && depth < 8; node = node.parentElement, depth++) {
      for (let prev = node.previousElementSibling, hops = 0; prev && hops < 3; prev = prev.previousElementSibling, hops++) {
        const fields = [...prev.querySelectorAll(captionFields), ...(prev.matches(captionFields) ? [prev] : [])];
        if (fields.length) { if (choice && fields.every(f => f.type === el.type)) continue; return ''; }
        const t = text(prev).replace(/\s*\*$/, '').trim();
        if (t && t.length <= 400) return t;
      }
    }
    return '';
  }
  // The checkbox group a box belongs to: its field wrapper, else the nearest ancestor holding several boxes (Gem).
  function choiceGroup(el) {
    const wrapper = el.closest?.(wrapperSelector);
    if (wrapper?.querySelectorAll?.('input[type="checkbox"]').length > 1) return wrapper;
    for (let node = el.parentElement, depth = 0; node && depth < 5; node = node.parentElement, depth++) {
      const boxes = node.querySelectorAll?.('input[type="checkbox"]') || [];
      if (boxes.length > 1) return [...(node.querySelectorAll?.('input:not([type="checkbox"]):not([type="hidden"]), textarea, select, button') || [])].length ? null : node;
    }
    return wrapper || null;
  }
  // Ashby's education/work widgets put one <label for="…-school"> before each control's container, but the control has
  // no such id. Use the single label of the control's own small container (never a wider section's title). Split date
  // dropdowns ("Month…", "Year…") get Month / Year added so each half is told apart.
  // An option's own name. Rich menus put extra facts in separate blocks (Ashby schools: "Shanghai University" ·
  // "China" · "shu.edu.cn"); the first leaf text is the name, so "Shanghai University" is matched exactly and never
  // confused with "Shanghai University of Sport".
  function optionName(o) {
    const label = o.getAttribute?.('data-automation-label'); if (label) return label;
    const leaves = [...(o.querySelectorAll?.('span, div') || [])].filter(n => !n.children.length && text(n));
    const own = leaves.length >= 2 ? text(leaves[0]) : text(o);
    // Web components (SmartRecruiters <spl-dropdown-item>): the option's text is slotted in from its host element.
    if (!own && o.querySelector?.('slot')) { const host = o.getRootNode?.()?.host; if (host) return text(host); }
    return own;
  }
  const normalizeLoose = t => String(t ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  function orphanLabel(el) {
    let node = el;
    for (let i = 0; i < 3 && node?.parentElement; i++) {
      const box = node.parentElement;
      const labels = [...box.querySelectorAll(':scope > label, :scope > div > label')].filter(l => { if (l.contains(el)) return false; if (!l.htmlFor) return true; const target = l.ownerDocument?.getElementById(l.htmlFor);
        // No such id, or the id names a wrapper <div> around this control (Ashby's split Start Date) rather than a control.
        return !target || !target.matches?.('input, select, textarea, button') && target.contains(el); });
      const fields = box.querySelectorAll('input:not([type=hidden]), select, textarea, [role="combobox"]');
      if (labels.length === 1 && [...fields].every(f => f.tagName === el.tagName || f === el) && fields.length <= 2) {
        let t = text(labels[0]);
        if (el.tagName === 'SELECT') { const first = String(el.options?.[0]?.text || ''); if (/^month/i.test(first)) t += ' Month'; else if (/^year/i.test(first)) t += ' Year'; }
        return t;
      }
      if (labels.length > 1 || fields.length > 2) return '';
      node = box;
    }
    return '';
  }
  function label(el) {
    // A <label> that wraps its control would otherwise read the control's own text too: a dropdown's every option.
    // Suggestion popups inside the label (Lever's location search: "No location found…", every suggestion) are not the
    // question either.
    const ownText = l => { if (!l.querySelector?.('select,textarea,input,option')) return text(l); const c = l.cloneNode(true); c.querySelectorAll('select,textarea,input,option,datalist,[role="listbox"],[role="option"],[class*="dropdown-container"],[class*="dropdown-menu"],[class*="dropdown-results"],[class*="suggestions"],[class*="autocomplete-results"]').forEach(n => n.remove()); return text(c); };
    const explicit = [...(el.labels || [])].map(ownText).filter(Boolean).join(' ');
    const labelled = (el.getAttribute?.('aria-labelledby') || '').split(/\s+/).filter(Boolean).map(id => text(byId(el, id))).join(' ');
    const wrapper = el.closest?.(wrapperSelector);
    // A placeholder-like aria-label ("Select", "Search", "textbox" on Rippling) names the control, not the question.
    const aria = realAria(el);
    const own = ['radio','checkbox'].includes(el.type) ? '' : explicit || labelled || aria || orphanLabel(el) || directLabel(wrapper);
    const orphan = explicit || labelled || aria ? '' : orphanLabel(el);
    let result = explicit || labelled || aria || orphan || directLabel(wrapper) || (!own && !['radio','checkbox'].includes(el.type) ? captionAbove(el) : '') || (['radio','checkbox'].includes(el.type) ? adjacentText(el) : '') || el.placeholder || el.name || el.id || el.getAttribute?.('data-automation-id') || '';
    // Web components (SmartRecruiters <spl-textarea>): the question sits beside the component, in its parent's own text.
    if ((!result || /^[*\s]*$/.test(result) || result === el.id || result === el.name) && el.getRootNode?.()?.host) {
      // The component's own light-DOM text is its slotted label; otherwise its parent's text around it.
      const strip = t => t.replace(/\b\d+\s*\/\s*\d+\b/g, '').replace(/\s+/g, ' ').trim();
      for (let host = el.getRootNode().host, depth = 0; host && depth < 3; host = host.getRootNode?.()?.host, depth++) {
        const own = strip(text(host));
        if (own.length >= 3) { result = own.length > 400 ? own.slice(0, 300) + '…' : own; break; }
        const parent = host.parentElement; if (!parent) continue;
        const copy = parent.cloneNode(true); copy.querySelectorAll(host.tagName.toLowerCase()).forEach(n => n.remove());
        const around = strip(text(copy));
        if (around.length >= 3 && around.length <= 400) { result = around; break; }
      }
    }
    if (/^(month|year|mm|yyyy)$/i.test(result)) {
      let parent = el.parentElement;
      for (let i = 0; parent && i < 5; i++, parent = parent.parentElement) {
        const context = directLabel(parent) || parent.getAttribute?.('data-automation-id') || '';
        if (/start|from|end|toDate|graduation/i.test(context)) { result = context + ' ' + result; break; }
      }
    }
    return result;
  }
  function visible(el) {
    // An iCIMS dropdown hides its <select>; what the user sees (and uses) is its <a role=combobox>.
    const ic = el.tagName === 'SELECT' && icims(el); if (ic) return !el.disabled && visible(ic.a);
    if (el.disabled || el.readOnly && !combo(el) || el.closest?.('[hidden], [inert], [aria-hidden="true"]')) return false;
    return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none';
  }
  function historyContext(el) {
    let parent = el.parentElement;
    for (let depth = 0; parent && depth < 10; depth++, parent = parent.parentElement) {
      if (['BODY', 'HTML'].includes(parent.tagName)) break;
      // A <form> is a boundary, but it is still checked itself: Oracle wraps each work/education entry in its own small
      // form ("timeline form"), and only at that level are the entry's fields seen together.
      const lastLevel = parent.tagName === 'FORM';
      // A labelled page section (Workday "Social Network URLs", "Websites") is a boundary: a field that found no
      // history entry inside its own section must not be claimed by Education/Work sections next to it.
      const boundary = parent.matches?.('[role="group"][aria-labelledby$="-section"], fieldset[aria-labelledby$="-section"]');
      const inputs = [...parent.querySelectorAll('input, textarea, select, [role="combobox"]')].filter(n => n.type !== 'hidden' && n.type !== 'file');
      if (inputs.length < 2 || inputs.length > 50) { if (boundary || lastLevel) break; continue; }
      const title = text(parent.querySelector(':scope > legend, :scope > h2, :scope > h3, :scope > h4')) || parent.getAttribute?.('aria-label') || parent.getAttribute?.('data-automation-id') || '';
      const kind = H.kind(inputs.map(label), title); if (!kind) { if (boundary || lastLevel) break; continue; }
      const primary = kind === 'work' ? 'company' : 'school';
      const matches = inputs.filter(node => H.classify(label(node), kind, node.tagName === 'TEXTAREA' || node.tagName === 'INPUT' && ['text', 'search', ''].includes(node.type) && node.getAttribute?.('role') !== 'combobox' ? 'text' : '') === primary);
      return { element: parent, type: kind, ambiguous: matches.length > 1 };
    } return null;
  }
  function contexts() {
    const elements = all(fieldSelector), groups = { work: new Map(), education: new Map() }, map = new Map();
    for (const el of elements) {
      const c = historyContext(el); map.set(el, c);
      // Entries are numbered by their fields; a plain button next to them ("Add Experience") never claims a number,
      // or the first real entry would be filled with the profile's second job.
      const field = el.matches ? el.matches('input, textarea, select, [role="combobox"], [aria-haspopup="listbox"], [role="radio"], [role="checkbox"]') : el.tagName !== 'BUTTON';
      if (c && field && !c.ambiguous && !groups[c.type].has(c.element)) groups[c.type].set(c.element, groups[c.type].size);
    }
    return { elements, groups, map };
  }
  function nativeSet(el, value) {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, String(value)); else el.value = String(value);
    el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  }
  function insertText(el, value) {
    try { el.focus?.({ preventScroll: true }); el.select?.(); return globalThis.document?.execCommand?.('insertText', false, String(value)) === true && el.value === String(value); } catch { return false; }
  }
  // Workday copies a typed answer into its form model only when the field loses focus; without that, Save reports
  // "is required and must have a value" although the box shows the answer. Search boxes are never committed this way.
  function commit(el) {
    if (globalThis.FocusEvent && el.dispatchEvent) { el.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true })); el.dispatchEvent(new FocusEvent('blur', { composed: true })); }
    if (globalThis.document?.activeElement === el) el.blur?.();
  }
  // Chrome reports the change/input events caused by element.click() as trusted, so the automatic runner would
  // take JobFiller's own clicks for the user's choices. Controls JobFiller is about to click are remembered briefly.
  const actedAt = new WeakMap();
  function acted(el) { actedAt.set(el, Date.now()); }
  function actedRecently(el) { return Date.now() - (actedAt.get(el) || 0) < 1500; }
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function until(fn, ms = 1000) { const end = Date.now() + ms; do { const value = fn(); if (value) return value; await wait(40); } while (Date.now() < end); return null; }
  // Workday search prompts (data-uxi-widget-type="selectinput") only accept values chosen from their result list.
  const workdayPrompt = el => el.getAttribute?.('data-uxi-widget-type') === 'selectinput';
  // Plain "Select an option" buttons that open a role=listbox menu (Gem). Remembered once seen, because the button
  // shows the chosen option afterwards.
  // Placeholders often wear decoration: "–Select–" (BambooHR), "-- Select --", "— Choose —".
  const undecorated = t => String(t || '').replace(/^[\s\-–—_.:·•]+|[\s\-–—_.:·•]+$/g, '');
  function placeholderButton(el) {
    if (el.tagName !== 'BUTTON' || el.type !== 'button') return false;
    if (el.hasAttribute?.('data-applykit-listbox')) return true;
    if (!/^(?:select|choose|pick)(?: an?| one| your)?(?: option| answer| one)?\.{0,3}$/i.test(undecorated(text(el)))) return false;
    el.setAttribute?.('data-applykit-listbox', ''); return true;
  }
  function combo(el) { return placeholderButton(el) || el.matches?.('a.select2-choice') || workdayPrompt(el) || el.getAttribute?.('role') === 'combobox' || el.getAttribute?.('aria-haspopup') === 'listbox' || el.getAttribute?.('aria-autocomplete') || Boolean(el.closest?.('.select__control, .select2-container, [data-automation-id="selectWidget"]')); }
  function displayValue(el) {
    // Workday search prompts show chosen values as selected-item chips beside an empty search box.
    const chips = el.closest?.('[data-automation-id="multiSelectContainer"], [data-uxi-widget-type="multiselect"]')?.querySelectorAll?.('[data-automation-id="selectedItem"]');
    if (chips?.length) return [...chips].map(text).filter(Boolean).join(', ');
    if (el.tagName === 'SELECT') return el.value && !/^(select|choose|please select|make a selection|none selected)/i.test(undecorated(el.selectedOptions[0]?.text).replace(/^[\s\-—–_.]+/, '')) ? el.selectedOptions[0]?.text || el.value : '';
    // react-select (Greenhouse): the committed choice, never search text left in its input.
    if (reactSelectInput(el)) { const r = bridge(el, { op: 'value' }); if (r?.ok) return String(r.value || ''); }
    if (combo(el)) {
      // A listbox button shows its own choice; a surrounding group may hold other widgets' chips (Workday phone section).
      // A placeholder ("Select One") means empty; never borrow a neighbour's chip (Workday Phone Device Type sits beside Country Phone Code).
      if (el.tagName === 'BUTTON' || el.tagName === 'A') { const own = text(el); if (own && !/^(select|choose|search|make a selection|please select|none selected)/i.test(undecorated(own))) return own; if (el.getAttribute?.('aria-haspopup') === 'listbox' || el.hasAttribute?.('data-applykit-listbox')) return ''; }
      const wrapper = el.closest?.('.ant-select, .select__control, .select2-container, [data-automation-id="selectWidget"], [role="group"], .ashby-application-form-field');
      // Multi-selects (react-select "Check all that apply") show each choice as a chip.
      const multi = [...(wrapper?.querySelectorAll?.('[class*="multi-value__label"], [class*="multiValue"] [class*="label"], [class*="MultiValueLabel"], .ant-select-selection-item-content') || [])].map(text).filter(Boolean);
      if (multi.length) return [...new Set(multi)].join(', ');
      // Ant Design (Dayforce): the chosen option is .ant-select-selection-item (its title holds the full text).
      const selected = wrapper?.querySelector?.('[class*="singleValue"], [class*="single-value"], .select2-chosen, [data-automation-id="selectedItem"], .ant-select-selection-item');
      if (text(selected)) return text(selected);
      if (el.tagName === 'BUTTON' || el.tagName === 'A') { const t = text(el); return /select|choose|search|make a selection/i.test(t) ? '' : t; }
      // A div with role=combobox (Rippling) shows its choice as its own text, or a placeholder when empty.
      if (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') { const t = text(el); return t && !/^(?:select|choose|search|please select)\b/i.test(undecorated(t)) ? t : ''; }
    }
    return String(el.value || '').trim();
  }
  // Some listbox buttons (BambooHR Fabric) ignore synthetic clicks but open on keyboard Enter.
  async function openPopup(el) {
    const previous = new Set(all('[role="option"], [data-automation-id="promptOption"]').filter(visible));
    el.focus?.(); el.click?.();
    // Ant Design selects (Dayforce) open on a mousedown on their .ant-select-selector, not on clicks to the input.
    const ant = el.closest?.('.ant-select')?.querySelector?.('.ant-select-selector');
    if (ant && el.getAttribute?.('aria-expanded') !== 'true' && globalThis.MouseEvent) {
      ant.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true, button: 0 }));
      await until(() => el.getAttribute('aria-expanded') === 'true', 600);
      return;
    }
    if (el.getAttribute?.('aria-haspopup') !== 'listbox' || el.tagName === 'INPUT') return;
    // Ignore options that were already visible (e.g. Workday renders selected items as role=option).
    const opened = () => el.getAttribute('aria-expanded') === 'true' || all('[role="option"], [data-automation-id="promptOption"]').some(o => visible(o) && !previous.has(o));
    if (await until(opened, 900)) return;
    // Menus that open on press (BambooHR's fab-Select) ignore a bare click(): send a real-looking press at the
    // button's centre. Keyboard openers need the page to have focus, which a background tab does not.
    if (globalThis.MouseEvent && el.getBoundingClientRect) {
      const r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, composed: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0, view: globalThis.window };
      const P = globalThis.PointerEvent || MouseEvent;
      el.dispatchEvent(new P('pointerdown', { ...o, pointerType: 'mouse', isPrimary: true, buttons: 1 })); el.dispatchEvent(new MouseEvent('mousedown', { ...o, buttons: 1 }));
      el.dispatchEvent(new P('pointerup', { ...o, pointerType: 'mouse', isPrimary: true })); el.dispatchEvent(new MouseEvent('mouseup', o)); el.dispatchEvent(new MouseEvent('click', { ...o, detail: 1 }));
      if (await until(opened, 600)) return;
    }
    // Keyboard openers carry which as well as keyCode: BambooHR's fab-Select reads which and ignores the rest.
    for (const [key, code, keyCode] of [['Enter', 'Enter', 13], ['ArrowDown', 'ArrowDown', 40]]) {
      el.focus?.();
      el.dispatchEvent(new KeyboardEvent('keydown', { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true }));
      if (await until(opened, 500)) return;
    }
  }
  // ── iCIMS "type to search" dropdowns: a hidden <select> whose options load from iCIMS only after a search, driven by an
  // <a role=combobox> and a search box. Placeholder rows ("— Make a Selection —", "— Enter Manually —") have negative
  // indexes. Address lookups (geolocation) only list results for a typed search.
  function icims(el) {
    if (el?.tagName !== 'SELECT' || !el.id || !el.hasAttribute?.('icimsdropdown-enabled')) return null;
    const doc = el.ownerDocument, a = doc?.getElementById(el.id + '_icimsDropdown'), box = doc?.getElementById(el.id + '_icimsDropdown_ctnr');
    return a && box ? { a, box, search: box.querySelector('input.dropdown-search'), lookup: el.hasAttribute('geolocation') } : null;
  }
  const icimsRows = c => [...c.box.querySelectorAll('li.result-selectable[role="option"]')].filter(li => Number(li.getAttribute('dropdown-index')) >= 0);
  const rowName = li => li.getAttribute('title') || text(li);
  async function icimsSearch(c, query) {
    if (c.box.classList.contains('dropdown-invisible')) { c.a.click(); await until(() => !c.box.classList.contains('dropdown-invisible'), 800); }
    if (c.search) { nativeSet(c.search, query); c.search.dispatchEvent(new KeyboardEvent('keyup', { key: String(query).slice(-1) || ' ', bubbles: true })); }
    await wait(350); // the previous list stays until iCIMS answers
    await until(() => icimsRows(c).length && (c.box.querySelector('.dropdown-loading.hide') || !c.box.querySelector('.dropdown-loading')), 4000);
    return icimsRows(c);
  }
  async function icimsClose(c) {
    if (c.box.classList.contains('dropdown-invisible')) return;
    c.search?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true }));
    await wait(80); if (!c.box.classList.contains('dropdown-invisible')) c.a.click();
  }
  async function icimsOptions(el) {
    const c = icims(el); if (c.lookup) return { labels: [], multi: false, chosen: [] };
    const labels = [...new Set((await icimsSearch(c, '')).map(rowName).filter(Boolean))].slice(0, 300);
    await icimsClose(c); return { labels, multi: false, chosen: [] };
  }
  // Searches with the answer and picks: the same text, a match, a result that starts with it (address lookups:
  // "33 Charles Street East" → "33 Charles Street East, Toronto, ON, Canada"), or the closest option for an answer.
  async function icimsPick(el, value, key, profile, state, search = value) {
    const c = icims(el); if (!c || state?.cancelled) return false;
    const rows = await icimsSearch(c, search || value), want = A.normalize(value);
    const fallback = key === 'answer' && globalThis.ApplyKitQuestions?.optionFallback ? ApplyKitQuestions.optionFallback(rows.map(rowName), value) : null;
    const pick = rows.find(li => A.normalize(rowName(li)) === want) || rows.find(li => A.matches(rowName(li), value, key, profile))
      || (want ? rows.find(li => A.normalize(rowName(li)).startsWith(want)) : null) || (fallback ? rows.find(li => rowName(li) === fallback) : null);
    if (!pick || state?.cancelled) { await icimsClose(c); return false; }
    activate(pick);
    return Boolean(await until(() => el.value !== '' && el.value != null, 2000));
  }
  // The choices of a custom dropdown (a div/button with role=combobox): open it, read the options, close it again.
  // Returns { labels, multi, chosen }; react-select dropdowns (Greenhouse) answer through the bridge without opening.
  async function comboOptions(el) {
    if (icims(el)) return icimsOptions(el);
    if (reactSelectInput(el)) {
      const reply = bridge(el, { op: 'options' });
      if (reply?.ok) return { labels: reply.async ? [] : [...new Set(reply.options)].slice(0, 300), multi: Boolean(reply.multi), chosen: reply.chosen || [] };
    }
    const selector = '[role="option"], .select2-result-label, [data-automation-id="promptOption"], [data-automation-id="menuItem"]';
    const previous = new Set(all(selector).filter(visible));
    await openPopup(el);
    const found = await until(() => { const o = optionsFor(el, previous).filter(x => x.getAttribute?.('aria-disabled') !== 'true'); return o.length ? o : null; }, 1500) || [];
    const labels = [...new Set(found.map(o => o.getAttribute?.("data-automation-label") || text(o)).filter(Boolean))].slice(0, 300);
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
    await wait(60);
    if (el.getAttribute?.('aria-expanded') === 'true') { el.click?.(); await wait(60); }
    el.blur?.();
    return { labels, multi: false, chosen: [] };
  }
  // Un-ticks one choice of a react-select multi-select.
  function comboRemove(el, label) { if (reactSelectInput(el)) bridge(el, { op: 'remove', label }); }
  function optionsFor(el, previous) {
    const ids = [el.getAttribute?.('aria-controls'), el.getAttribute?.('aria-owns')].filter(Boolean).flatMap(x => x.split(/\s+/));
    const roots = ids.map(id => byId(el, id)).filter(Boolean);
    const selector = '[role="option"], .select2-result-label, [data-automation-id="promptOption"], [data-automation-id="menuItem"]';
    if (roots.length) return roots.flatMap(root => [...root.querySelectorAll(selector), ...(root.matches?.(selector) ? [root] : [])]).filter(visible);
    const candidates = all(selector).filter(visible), fresh = candidates.filter(option => !previous.has(option));
    if (fresh.length) return fresh;
    const lists = all('[role="listbox"]').filter(visible);
    if (lists.length === 1) return [...lists[0].querySelectorAll(selector)].filter(visible);
    const wrapper = el.closest?.('.select2-container');
    return wrapper ? [...wrapper.querySelectorAll(selector)].filter(visible) : [];
  }
  // react-select inputs (Greenhouse and others) only react to trusted events; react-select-bridge.js (page MAIN world)
  // selects through the component API. Returns null when no bridge answers, so the generic path can run instead.
  function bridge(el, request) {
    el.removeAttribute?.('data-applykit-react-select');
    el.dispatchEvent(new CustomEvent('applykit:react-select', { detail: JSON.stringify(request), bubbles: true, composed: true }));
    const reply = el.getAttribute?.('data-applykit-react-select'); el.removeAttribute?.('data-applykit-react-select');
    try { return reply ? JSON.parse(reply) : null; } catch { return null; }
  }
  const reactSelectInput = el => el.tagName === 'INPUT' && el.getAttribute?.('role') === 'combobox' && Boolean(el.id && byId(el, 'react-select-' + el.id + '-live-region') || el.closest?.('[class*="select__control"], [class*="-control"]')?.querySelector?.('[class*="placeholder"], [class*="singleValue"], [class*="single-value"]'));
  async function selectReact(el, value, key, profile, state, search) {
    let reply = bridge(el, { op: 'options' });
    if (!reply) return null;
    if (!reply.ok) return reply.error === 'not-react-select' ? null : false;
    // Labels such as "Canada +1" match the value ("Canada (+1)") or the search text ("Canada") followed by a code.
    const bare = x => A.normalize(String(x || '')).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    // Degree types: "Master of Science" → the generic "Master's Degree" (never a different level).
    const level = x => { const t = bare(x); return /\bmaster|\bm ?sc\b|\bmba\b|\bmeng\b|\bm s\b/.test(t) ? 'master' : /\bbachelor|\bb ?sc\b|\bbeng\b|\bb a\b|\bb s\b/.test(t) ? 'bachelor' : /ph ?d|doctor of philosophy|doctorate/.test(t) ? 'doctorate' : /\bassociate/.test(t) ? 'associate' : /high school|secondary/.test(t) ? 'high school' : ''; };
    const byLevel = labels => { const want = key === 'degree' && level(value); if (!want) return undefined; const same = labels.filter(l => level(l) === want); return same.find(l => /\bdegree\b/i.test(l) && !/business administration/i.test(l)) || same[0]; };
    const pickLabel = labels => labels.find(label => bare(label) === bare(value)) || byLevel(labels) || (key === 'answer' && !labels.some(label => A.matches(label, value, key, profile)) ? globalThis.ApplyKitQuestions?.optionFallback?.(labels, value) : null) || labels.find(label => A.matches(label, value, key, profile)) || labels.find(label => bare(label) === bare(value) || search && (A.matches(label, search, key, profile) || new RegExp('^' + bare(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\+?\\d+$').test(bare(label))));
    let label = pickLabel(reply.options);
    // Async option lists load from a search; wait for results instead of typing into the box. Try the full list
    // first (degree types), then the search text, then just the city for location lookups.
    for (const term of [...new Set(['', String(search || value), key === 'location' ? profile?.city || '' : ''])]) {
      if (label || state.cancelled) break;
      if (term === '' && reply.options.length) continue;
      const started = bridge(el, { op: 'options', search: term });
      if (!started?.loading) continue;
      await until(() => !bridge(el, { op: 'options' })?.loading, 4000);
      const loaded = bridge(el, { op: 'options' });
      label = loaded?.ok ? pickLabel(loaded.options) : null;
    }
    if (!label || state.cancelled) return false;
    const done = bridge(el, { op: 'select', label });
    if (!done?.ok) return false;
    // Confirm with the component's committed value; the visible text can be abbreviated ("+1" for "Canada +1").
    const committed = current => current && (current === label || bare(label).startsWith(bare(current) + ' ') || A.matches(current, label, key, profile) || A.matches(current, value, key, profile));
    return Boolean(await until(() => committed(bridge(el, { op: 'value' })?.value), 1500));
  }
  async function selectCombo(el, value, key, profile, state, search = value) {
    if (state.cancelled) return false;
    if (icims(el)) return icimsPick(el, value, key, profile, state, search);
    if (reactSelectInput(el)) { const result = await selectReact(el, value, key, profile, state, search); if (result !== null) return result; }
    const previous = new Set(all('[role="option"], .select2-result-label, [data-automation-id="promptOption"], [data-automation-id="menuItem"]').filter(visible));
    const original = el.value || '';
    await openPopup(el);
    if (el.matches?.('a.select2-choice')) {
      const searches = all('.select2-drop-active input.select2-input').filter(visible);
      if (searches.length === 1 && !state.cancelled) { nativeSet(searches[0], value); searches[0].dispatchEvent(new KeyboardEvent('keyup', { key: String(value).at(-1) || '', bubbles: true })); }
    }
    const candidate = o => o.getAttribute?.('aria-disabled') !== 'true' && A.matches(optionName(o), value, key, profile);
    const pick = found => found.find(o => o.getAttribute?.('data-automation-id') === 'promptOption') || found[0];
    // Short Workday prompts list every option on open; pick directly instead of searching (searches miss paraphrases).
    const listed = workdayPrompt(el) ? await until(() => pick(optionsFor(el, previous).filter(candidate)), 900) : null;
    if (listed && !state.cancelled) { activate(listed); return Boolean(await until(() => A.matches(displayValue(el), value, key, profile) || displayValue(el) && A.matches(displayValue(el), listed.getAttribute?.('data-automation-label') || text(listed), key, profile), 800)); }
    if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && !el.readOnly && !state.cancelled) nativeSet(el, search || value);
    // Workday searches on Enter and lists matching leaf options; category rows only drill down.
    if (workdayPrompt(el) && !state.cancelled) for (const type of ['keydown','keypress','keyup']) el.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    let option = await until(() => {
      if (state.cancelled) return null;
      // Prefer the clickable Workday leaf over its wrapper rows.
      return pick(optionsFor(el, previous).filter(candidate));
    }, workdayPrompt(el) ? 3000 : 1200);
    // Type-to-filter menus (Ashby, Workday) only list options containing the typed text, so "Prefer not to answer"
    // finds nothing when the option reads "Prefer not to say". Retry shorter searches; only a full match is clicked.
    if (!option && el.tagName === 'INPUT' && !el.readOnly && !state.cancelled) {
      const full = A.normalize(search || value);
      const queries = globalThis.ApplyKitQuestions?.isNonDisclosure(value) ? ['prefer not', 'decline', 'not to', 'wish']
        : [String(search || value).split(/[\s,(/]+/)[0]].filter(q => q && q.length >= 3 && A.normalize(q) !== full);
      for (const query of queries) {
        nativeSet(el, query);
        if (workdayPrompt(el)) for (const type of ['keydown','keypress','keyup']) el.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
        option = await until(() => state.cancelled ? null : pick(optionsFor(el, previous).filter(candidate)), workdayPrompt(el) ? 2000 : 900);
        // Type-to-filter lists never show everything; a close option among this search's results ("California (CA)") counts.
        if (!option && key === 'answer' && globalThis.ApplyKitQuestions?.optionFallback) {
          const shown = optionsFor(el, previous).filter(o => o.getAttribute?.('aria-disabled') !== 'true'), name = o => optionName(o);
          const best = ApplyKitQuestions.optionFallback(shown.map(name), value); if (best) option = shown.find(o => name(o) === best);
        }
        if (option || state.cancelled) break;
      }
    }
    if (state.cancelled) return false;
    // No option names the answer: take the closest category ("LinkedIn" → "Social Network"), from the full list.
    if (!option && key === 'answer' && globalThis.ApplyKitQuestions?.optionFallback) {
      if (el.tagName === 'INPUT' && !el.readOnly) { nativeSet(el, ''); await wait(500); }
      const listed = optionsFor(el, previous).filter(o => o.getAttribute?.('aria-disabled') !== 'true'), name = o => optionName(o);
      const best = ApplyKitQuestions.optionFallback(listed.map(name), value);
      if (best) option = listed.find(o => name(o) === best);
    }
    if (!option) {
      if (el.tagName === 'INPUT') nativeSet(el, original);
      await closePopup(el); el.blur?.(); return false;
    }
    activate(option);
    // aria-selected only marks the highlighted row in type-ahead inputs, so an input must show the choice itself.
    const chosen = optionName(option);
    const committed = () => (A.matches(displayValue(el), value, key, profile) || chosen && A.normalize(displayValue(el)) === A.normalize(chosen)) && el.getAttribute?.('aria-expanded') !== 'true' || el.tagName !== 'INPUT' && option.getAttribute?.('aria-selected') === 'true' && A.matches(displayValue(el) || chosen, value, key, profile);
    if (await until(committed, 600)) return true;
    // Some listboxes (Workday "How Did You Hear About Us?") commit on press/release rather than click. Retry once
    // with a full press on single-select lists only, where a second activation cannot untick anything.
    const list = option.closest?.('[role="listbox"]');
    if (!option.isConnected || list?.getAttribute?.('aria-multiselectable') === 'true' || !option.dispatchEvent || !globalThis.MouseEvent) return false;
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) option.dispatchEvent(new (globalThis.PointerEvent && type.startsWith('pointer') ? PointerEvent : MouseEvent)(type, { bubbles: true, cancelable: true, composed: true, button: 0 }));
    return Boolean(await until(committed, 800));
  }
  // A menu left open swallows the next dropdown's click (BambooHR closes it instead of opening the next one), so a
  // failed pick always closes its menu: a full Escape (BambooHR ignores one without keyCode) on the control and on
  // whatever holds focus inside the menu.
  async function closePopup(el) {
    const esc = () => new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true });
    el.dispatchEvent(esc());
    const active = el.ownerDocument?.activeElement;
    if (active && active !== el && active !== el.ownerDocument.body) active.dispatchEvent(esc());
    if (el.getAttribute?.('aria-haspopup') === 'listbox') await until(() => el.getAttribute('aria-expanded') !== 'true', 400);
  }
  // Menus such as Ashby's select the highlighted row on click, so hover the option first; hovering never toggles.
  function activate(option) {
    if (option.dispatchEvent && globalThis.MouseEvent) for (const type of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter', 'pointermove', 'mousemove']) option.dispatchEvent(new (globalThis.PointerEvent && type.startsWith('pointer') ? PointerEvent : MouseEvent)(type, { bubbles: !/enter$/.test(type), cancelable: true, composed: true }));
    option.click();
  }
  // Lever's "Current location" searches on keydown (city only) and selects a result on mousedown.
  const regionCodes = { ontario: 'on', quebec: 'qc', 'british columbia': 'bc', alberta: 'ab', manitoba: 'mb', saskatchewan: 'sk', 'nova scotia': 'ns', 'new brunswick': 'nb', 'newfoundland and labrador': 'nl', 'prince edward island': 'pe', canada: 'can', 'united states': 'usa', 'united kingdom': 'gbr' };
  async function leverLocation(el, profile) {
    if (!profile.city) return false;
    el.focus?.(); nativeSet(el, profile.city);
    el.dispatchEvent(new KeyboardEvent('keydown', { key: profile.city.slice(-1), bubbles: true }));
    const options = await until(() => { const found = all('.dropdown-location').filter(visible); return found.length ? found : null; }, 4000);
    if (!options) return false;
    const want = [profile.state, profile.country].filter(Boolean).map(v => A.normalize(v));
    const score = option => { const parts = A.normalize(text(option)).split(' '); if (!A.normalize(text(option)).startsWith(A.normalize(profile.city))) return 0; return 1 + want.filter(w => A.normalize(text(option)).includes(w) || regionCodes[w] && parts.includes(regionCodes[w])).length; };
    const best = options.map(o => [o, score(o)]).sort((a, b) => b[1] - a[1])[0];
    if (!best || best[1] < 1 + Math.min(want.length, 2) && want.length) return false;
    best[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    return Boolean(await until(() => document.getElementById('selected-location')?.value, 1000));
  }
  function questionFor(el) {
    const wrapper = el.closest?.(wrapperSelector + ', [role="radiogroup"], [data-applykit-radiogroup]');
    // A radio group named by aria-labelledby (Workable) carries the question; its options only say Yes / No.
    const named = (wrapper?.getAttribute?.('aria-labelledby') || '').split(/\s+/).filter(Boolean).map(id => text(byId(el, id))).join(' ').trim();
    const direct = directLabel(wrapper) || (/radiogroup/.test(wrapper?.getAttribute?.('role') || '') ? named : '');
    // A wrapper holding other questions too is a form section (Eightfold "Position Specific Questions" group); its
    // caption is the section title, so the field's own label is the question.
    const choice = ['radio','checkbox'].includes(el.type) || el.getAttribute?.('role') === 'radio' || el.hasAttribute?.('aria-pressed');
    const others = direct && !choice && [...(wrapper.querySelectorAll?.('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]):not([type="file"]), textarea, select, [role="combobox"]:not(input)') || [])].some(node => node !== el && !node.contains(el) && !el.contains(node) && node.parentElement !== el.parentElement && visible(node));
    // (Workday puts a hidden helper text box beside each listbox button; it is part of the same widget, not another question.)
    if (direct && !others) return direct;
    if (!direct && choice) { const caption = captionAbove(el); if (caption) return caption; }
    return realAria(el) || label(el) || direct;
  }

  // Phone numbers with a separate dialing-code picker (Workday) are entered without the country code.
  const dialCountries = { 1: ['Canada','United States'], 44: ['United Kingdom'], 61: ['Australia'], 49: ['Germany'], 91: ['India'], 86: ['China'], 33: ['France'] };
  function splitPhone(phone, country = '') {
    const raw = String(phone || '').trim(), match = /^\+\s*(\d{1,3})[\s.-]*(.*)$/.exec(raw);
    if (!match) {
      // No "+code" in the saved number: the profile country gives it (Canada → +1), so dialing-code pickers can be set.
      const code = Object.keys(dialCountries).find(c => (dialCountries[c] || []).some(name => A.normalize(name) === A.normalize(country))) || '';
      return { code, national: raw, country: code ? country : '' };
    }
    let code = match[1], rest = match[2];
    // "+14378899598" has no separator: NANP numbers carry 10 national digits after +1.
    if (!/[\s.()-]/.test(raw.slice(1 + code.length, 2 + code.length)) && code.startsWith('1') && rest.length + code.length - 1 === 10) { rest = code.slice(1) + rest; code = '1'; }
    const names = dialCountries[code] || [];
    return { code, national: rest.trim(), country: names.find(name => A.normalize(name) === A.normalize(country)) || names[0] || '' };
  }
  function hasDialPicker(el) {
    const section = el.closest?.('[data-automation-id="phoneSection"], [role="group"], fieldset, form') || document;
    if (el.id?.startsWith('phoneNumber--') || section.querySelector?.('[id$="countryPhoneCode"], [data-automation-id="formField-countryPhoneCode"]')) return true;
    // Dayforce: a "Country dialing code" select sits beside each phone box in the same form row.
    // Shadow-DOM inputs (UI5) look around their host component.
    for (let p = (el.getRootNode?.()?.host || el).parentElement, depth = 0; p && depth < 4; p = p.parentElement, depth++)
      if (all('[role="combobox"], select, input', p).some(x => x !== el && dialLabel.test(A.normalize(label(x))))) return true;
    return false;
  }
  // SuccessFactors labels its picker "Mobile Phone - Country".
  const dialLabel = /\b(?:country (?:phone |calling |dialing )?code|phone country code|dialing code|calling code)\b|^(?:mobile |home |work |cell )?phone country$/;

  // Build the profile value for a given field element, respecting history context.
  function linkedinUrl(value) {
    const raw = String(value).trim(), match = /^(?:https?:\/\/)?(?:[a-z]{2,3}\.|www\.)?linkedin\.com(\/.*)?$/i.exec(raw);
    return match ? 'https://www.linkedin.com' + (match[1] || '/') : raw;
  }
  function fieldValue(el, profile, context, groups, pageContext = {}) {
    // Workday listbox buttons are labelled "Select One Required"; reports name the question instead.
    let primary = label(el);
    if (/^\s*(?:select one|select|choose one)(?: required)?\s*$/i.test(primary)) primary = questionFor(el) || primary;
    if (context) {
      if (context.ambiguous) return { label: primary };
      const typed = el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' && ['text', 'search', ''].includes(el.type) && el.getAttribute?.('role') !== 'combobox';
      const key = H.classify(primary, context.type, typed ? 'text' : '');
      const entries = context.type === 'work' ? profile.workHistory : profile.education;
      let index = groups[context.type].get(context.element);
      // Oracle edits one entry at a time in a small form under the saved ones: fill it with the first entry not saved yet.
      const timeline = context.element.tagName === 'FORM' && context.element.closest?.('.timeline-container');
      if (timeline && entries?.length) {
        const outside = A.normalize(String(timeline.textContent || '').replace(String(context.element.textContent || ''), ' '));
        const name = e => A.normalize((context.type === 'work' ? e?.company : e?.school) || '');
        const next = entries.findIndex(e => name(e) && !outside.includes(name(e)));
        index = next >= 0 ? next : entries.length;
      }
      return { label: primary, key, value: H.value(entries?.[index], key, el) };
    }
    // Explicit saved custom answer wins
    if (globalThis.ApplyKitQuestions) {
      const peers = el.type === 'radio' && el.name ? all('input[type="radio"]').filter(r => r.name === el.name) : el.getAttribute?.('role') === 'radio' ? [...(el.closest?.('[role="radiogroup"], [data-applykit-radiogroup]')?.querySelectorAll?.('[role="radio"]') || [])] : [];
      const options = el.tagName === 'SELECT' ? [...el.options].filter(option=>option.value&&!option.disabled).map(option=>option.text) : peers.length > 1 ? peers.map(p => (p.tagName === 'INPUT' ? label(p) : text(p) || p.getAttribute?.('label') || p.getAttribute?.('aria-label')) || p.value).filter(Boolean) : [];
      // Checkbox groups ("Please check one of the boxes below:") list their choices as labelled boxes.
      const boxes = el.type === 'checkbox' ? [...(choiceGroup(el)?.querySelectorAll?.('input[type="checkbox"]') || [])] : [];
      const choices = boxes.length > 1 ? boxes.map(b => label(b) || b.value).filter(Boolean) : options;
      // A question that says nothing by itself is classified with its choices ("Yes, I have a disability…").
      let question = questionFor(el);
      // A lone checkbox under a caption that says nothing ("Stay Connected") is answered by its own text ("I understand …").
      if (el.type === 'checkbox' && boxes.length < 2 && ApplyKitQuestions.classify(question) === 'UNKNOWN' && label(el) && ApplyKitQuestions.classify(label(el)) !== 'UNKNOWN') question = label(el);
      // Only a few statement-like choices ("Yes, I have a disability…"); a long list (states, countries) is data, and its
      // names would make "State" look like some other question.
      if (choices.length > 1 && choices.length <= 12 && ApplyKitQuestions.classify(question) === 'UNKNOWN') { const withChoices = question + ' ' + choices.join(' '); if (ApplyKitQuestions.classify(withChoices) !== 'UNKNOWN') question = withChoices; }
      const resolution = ApplyKitQuestions.resolve(question, options, profile, {...pageContext,inputType:el.tagName === 'TEXTAREA' ? 'textarea' : el.type,combo:Boolean(combo(el) || reactSelectInput(el))});
      if (resolution.intent !== 'UNKNOWN' || resolution.resolvedAnswer !== null) return {label:primary,key:'answer',value:resolution.manualReview?null:resolution.resolvedAnswer,resolution};
    }
    const saved = A.explicitAnswer(profile, questionFor(el));
    if (saved !== null) return { label: primary, key: 'answer', value: saved };
    if (dialLabel.test(A.normalize(primary)) || /countryPhoneCode$/.test(el.id || '')) {
      const phone = splitPhone(profile.phone, profile.country);
      return { label: primary, key: 'phoneCountryCode', value: phone.code && phone.country ? `${phone.country} (+${phone.code})` : null, search: phone.country };
    }
    let key = el.matches?.('input.location-input') ? 'location' : R.classify(primary, el.autocomplete || '');
    // Meaningful visible questions veto identifier aliases; opaque platform IDs do not.
    const blocked = R.isSensitive(primary);
    const identifiers = [el.name, el.id, el.getAttribute?.('data-automation-id')].filter(Boolean);
    const opaque = !primary || identifiers.some(id => A.normalize(id) === A.normalize(primary));
    if (!key && !blocked && opaque) key = identifiers.map(A.alias).find(Boolean) || ({ email: 'email', tel: 'phone' })[el.type];

    // Compose composite values
    let value;
    if (key === 'fullName') value = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
    else if (key === 'location') value = [profile.city, profile.state, profile.country].filter(Boolean).join(', ');
    else if (key === 'phone' && hasDialPicker(el)) value = splitPhone(profile.phone, profile.country).national;
    // autocomplete="tel-national" asks for the local number; plain digits are the one format every validator takes.
    else if (key === 'phone' && /\btel-national\b/.test(el.autocomplete || el.getAttribute?.('autocomplete') || '')) value = splitPhone(profile.phone, profile.country).national.replace(/\D/g, '');
    else value = profile[key];
    // Workday rejects "https://linkedin.com/in/…" ("Invalid LinkedIn URL") but accepts the canonical
    // "https://www.linkedin.com/in/…", which every site takes; normalise whatever the profile stores.
    if (key === 'linkedin' && value) value = linkedinUrl(value);

    return { label: primary, key, value };
  }

  function emptyReport() {
    return {
      filled: [], preserved: 0, unmatched: [], attached: [], uploadNotes: [], historyNotes: [],
      platform: A.detect(globalThis.location?.hostname || '', document, globalThis.location),
    };
  }

  async function addHistory(profile, state, report, skip = new Set()) {
    if (!profile.workHistory?.length && !profile.education?.length) return;
    for (const type of ['work', 'education']) {
      const required = Math.min((type === 'work' ? profile.workHistory : profile.education)?.length || 0, 10);
      if (!required || skip.has(type)) continue;
      let tries = 0;
      while (!state.cancelled && tries++ < required && contexts().groups[type].size < required) {
        const before = contexts().groups[type].size;
        const buttons = all('button, a[role="button"], a.add-another-education, a.add-another-employment').filter(visible);
        const button = buttons.find(b => {
          if (b.tagName === 'BUTTON' && b.type === 'submit') return false;
          const automation = b.getAttribute?.('data-automation-id') || '', caption = A.normalize(text(b));
          const known = type === 'work'
            ? /addWorkExperience|addEmployment/.test(automation) || b.matches?.('.add-another-employment')
            : /addEducation/.test(automation) || b.matches?.('.add-another-education');
          if (known) return true;
          return type === 'work'
            ? /^add (another )?(work experience|experience|employment|position|job)$/.test(caption)
            : /^add (another )?(education|school|qualification)$/.test(caption);
        });
        // Oracle's timeline adds an entry only after the open one is saved: never press its Add buttons for the user.
        if (button?.closest?.('.timeline-container') || /^timeline-add-/.test(button?.id || '')) {
          report.historyNotes.push(`Save this ${type === 'work' ? 'job' : 'school'}, then press “Add ${type === 'work' ? 'Experience' : 'Education'}”: JobFiller fills the next one.`); break;
        }
        if (!button || state.added.has(button) && before === 0) break;
        state.added.add(button); button.click();
        if (!await until(() => contexts().groups[type].size > before, 1500)) {
          report.historyNotes.push(`Could not add another ${type} entry automatically. Add it manually, then fill again.`); break;
        }
      }
    }
  }

  // Signature dates ("Date" under the signature name on Workday's disability self-identification form,
  // "Today's date", "Date signed") are today's date. Workday splits them into Month/Day/Year spinbuttons.
  const signedLabel = /^(?:todays? date|date signed|signed date|signature date|date of signature|current date|date today)$/;
  // "When would you be available to start?" as Month/Day/Year boxes: the start date from setup, else today + notice period.
  const startLabel = /\b(?:when (?:would|could|can|will) you be available to (?:start|begin)|available (?:to start|start) date|earliest (?:possible |available )?start date|availability date|date (?:you are )?available to start|desired start date)\b/;
  function startDate(prefs = {}) {
    const a = prefs.availability || {}, d = new Date();
    if (/^\d{4}-\d{2}-\d{2}$/.test(a.earliestStartDate || '')) { const [y, m, day] = a.earliestStartDate.split('-'); return { year: y, month: m, day }; }
    const n = String(a.noticePeriod || ''), num = Number((/\d+/.exec(n) || [0])[0]);
    const days = a.immediate === true || /immediate/i.test(n) ? 0 : /month/i.test(n) ? num * 30 : /week/i.test(n) ? num * 7 : /day/i.test(n) ? num : 14;
    d.setDate(d.getDate() + days);
    return { year: String(d.getFullYear()), month: String(d.getMonth() + 1).padStart(2, '0'), day: String(d.getDate()).padStart(2, '0') };
  }
  function signatureDateFields() {
    let context = null;
    const signing = () => context ??= /self.?identif|signature|sign(?:ed)? (?:on|by)/i.test(document.body?.innerText || '');
    const found = all('[data-automation-id^="formField"], fieldset, .field, .form-field, [data-testid="form-field"]').filter(w => {
      if (/dateSignedOn|signatureDate|todaysDate/i.test(w.getAttribute?.('data-automation-id') || '')) return true;
      const l = A.normalize(directLabel(w)).replace(/\s*\*$/, '').trim();
      const parts = w.querySelector?.('[data-automation-id^="dateSection"], input[type="date"]');
      return parts && (signedLabel.test(l) || l === 'date' && signing() || startLabel.test(l));
    });
    return found.filter(w => !found.some(other => other !== w && other.contains(w)));
  }
  function localToday() { const d = new Date(); return { year: String(d.getFullYear()), month: String(d.getMonth() + 1).padStart(2, '0'), day: String(d.getDate()).padStart(2, '0') }; }
  async function fillSignatureDate(wrapper, state, report, opts) {
    const name = directLabel(wrapper).replace(/\s*\*$/, '') || 'Date', today = startLabel.test(A.normalize(name)) ? startDate(opts.context?.preferences) : localToday();
    const native = wrapper.querySelector('input[type="date"]');
    if (native) {
      if (state.touched.has(native)) return;
      if (native.value && !opts.overwrite) { report.preserved++; state.touched.add(native); return; }
      acted(native); nativeSet(native, `${today.year}-${today.month}-${today.day}`); state.touched.add(native);
      (native.value ? report.filled : report.unmatched).push(name); return;
    }
    const part = key => { const el = wrapper.querySelector(`[data-automation-id="dateSection${key}-input"], input[id$="dateSection${key}-input"], [data-automation-id="dateSection${key}"] input`); return el; };
    const parts = { Month: part('Month'), Day: part('Day'), Year: part('Year') }, present = Object.entries(parts).filter(([, el]) => el);
    if (!present.length) { report.unmatched.push(name); return; }
    const first = present[0][1];
    if (state.touched.has(first)) return;
    // Boxes that show a date Workday still calls missing (a restored draft) are entered again and committed.
    const flagged = [...wrapper.querySelectorAll('[data-automation-id="inputAlert"]')].some(a => visible(a) && text(a));
    if (present.every(([, el]) => String(el.value || '').trim()) && !opts.overwrite && !flagged) { report.preserved++; state.touched.add(first); return; }
    const workday = globalThis.ApplyKitHistoryPlatforms?.create({ text, label, visible, nativeSet, until, wait, openPopup, normalize: A.normalize }).workday;
    state.touched.add(first); acted(first); wrapper.setAttribute('data-applykit-filled', startLabel.test(A.normalize(name)) ? 'start' : 'today');
    // Each box: focus, set, input and change (what Workday's date widget listens to); verified live on RBC, 2026-12-13.
    for (const [key, el] of present) {
      if (!visible(el)) wrapper.querySelector(`[data-automation-id="dateSection${key}-display"]`)?.click();
      const digits = today[key.toLowerCase()];
      el.focus?.(); el.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      nativeSet(el, digits); el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: digits }));
      await wait(60);
      if (workday && !String(el.value || '').replace(/^0+/, '').startsWith(digits.replace(/^0+/, ''))) await workday.typeDigits(el, digits);
    }
    // Workday commits a date only on change plus a focus-out that leaves the whole date widget (as a real Tab away does);
    // without them the boxes show the date but the form still says it is required.
    for (const [, el] of present) el.dispatchEvent(new Event('change', { bubbles: true }));
    const last = present[present.length - 1][1], away = document.querySelector('[data-automation-id="pageFooterNextButton"]') || document.body;
    last.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: away })); last.dispatchEvent(new FocusEvent('blur', { relatedTarget: away })); last.blur?.();
    await wait(60);
    const same = (el, digits) => String(el.value || '').replace(/^0+/, '') === digits.replace(/^0+/, '');
    (present.every(([key, el]) => same(el, today[key.toLowerCase()])) ? report.filled : report.unmatched).push(name);
  }

  // Workday "Type to Add Skills": each skill is searched and picked as a chip; the profile's skills, up to eight.
  async function fillWorkdaySkills(profile, state, report) {
    if (!/\.myworkday(?:jobs|site)\.com$/.test(globalThis.location?.hostname || '')) return;
    const box = document.querySelector('[data-automation-id="formField-skills"]'), input = box?.getAttribute?.('data-automation-id') === 'formField-skills' ? box.querySelector('input') : null;
    if (!input || !visible(input) || state.touched.has(input)) return;
    const chips = () => [...box.querySelectorAll('[data-automation-id="selectedItem"]')].map(text).filter(Boolean);
    state.touched.add(input);
    if (chips().length) { report.preserved++; return; }
    for (const skill of (profile.technicalSkills || []).slice(0, 8)) {
      if (state.cancelled) break;
      if (chips().some(c => A.matches(c, skill, 'skill'))) continue;
      await selectCombo(input, skill, 'skill', profile, state).catch(() => false);
      await wait(250);
    }
    (chips().length ? report.filled : report.unmatched).push('Skills');
  }
  // The nearest block around a field that holds a past employer's entry: another field there names the employer, and
  // the block is not the candidate's own section (no first/last name field).
  function employerBlock(el) {
    const named = (n, re) => [...n.querySelectorAll('input:not([type=hidden]),select,textarea')].some(f => f !== el && re.test(A.normalize(label(f))));
    for (let n = el.parentElement, i = 0; n && n !== document.body && i < 8; n = n.parentElement, i++) {
      // The candidate's own block: first/last name, or one "Name" / "Email" box (Ashby), seen before any employer field.
      if (named(n, /\b(?:first name|last name|given name|surname)\b|^(?:(?:full |legal |your )?name|e ?mail(?: address)?|your e ?mail)$/)) return false;
      if (named(n, /\b(?:employer(?: name)?|name of (?:company|employer)|company(?: name)?|organization name)\b/)) return true;
    }
    return false;
  }
  async function fill(profile, resume, opts = {}, state = {}) {
    state.touched ||= new WeakSet(); state.added ||= new WeakSet(); state.attempts ||= new WeakMap();
    const report = emptyReport(); report.resolutions = [];
    // Platform adapters (Workable, Workday) own their repeatable sections; the generic pass skips them.
    const platform = opts.addHistory !== false && globalThis.ApplyKitHistoryPlatforms
      ? await ApplyKitHistoryPlatforms.fill({ text, label, visible, nativeSet, until, wait, openPopup, normalize: A.normalize }, profile, state, report)
      : { types: new Set(), roots: [] };
    if (opts.addHistory !== false) await addHistory(profile, state, report, platform.types);
    const { elements, groups, map } = contexts();
    report.historyGroups = { work: groups.work.size, education: groups.education.size };
    const signatureDates = signatureDateFields();
    for (const el of elements) {
      if (state.cancelled) break;
      if (platform.roots.some(root => root.contains(el)) || signatureDates.some(root => root.contains(el))) continue;
      if (state.manual?.has(el) || state.manualKeys?.has(identity(el))) {report.preserved++;continue;}
      if (opts.progressive && (state.touched.has(el) || (state.attempts.get(el) || 0) >= 3)) continue;
      // Custom checkboxes (UI5 ui5-checkbox: a role=checkbox element in a shadow root) behave like real ones.
      const roleBox = el.tagName !== 'INPUT' && el.getAttribute?.('role') === 'checkbox';
      // Workable / UI5: a role=radio wrapper around a hidden native radio is the control the user clicks.
      const roleRadio = el.tagName !== 'INPUT' && el.getAttribute?.('role') === 'radio';
      const isRadio = el.type === 'radio' || el.getAttribute?.('role') === 'radio' || el.getAttribute?.('aria-pressed') !== null && el.getAttribute?.('aria-pressed') !== undefined;
      if (!visible(el) || el.type === 'file' || ['hidden','password','reset','image'].includes(el.type) || el.type === 'submit' && (!isRadio || el.form) || el.type === 'button' && !combo(el) && !isRadio) continue;
      if (el.type === 'search' && !combo(el)) continue;
      if (!roleBox && !roleRadio && !['INPUT','TEXTAREA','SELECT','BUTTON'].includes(el.tagName) && el.querySelector?.('input, textarea, select')) continue;
      // Each field is handled once per page: later automatic passes only take new fields (conditional questions,
      // the next step), plus a single correction of a value the website's own parser overwrote.
      // A failed commit (an answer existed but did not stick, e.g. a widget that hydrated late) may retry, up to
      // three attempts in total; fields that filled, were preserved or have no answer are not revisited.
      // Choice buttons (Yes/No, aria-pressed, role=radio) share their question's identity; key each option separately.
      // An empty dropdown whose options change (State after Country: Canadian provinces → US states) counts as a new field.
      const optionsKey = el.tagName === 'SELECT' && !el.value ? ':' + el.options.length + ':' + (el.options[1]?.text || '') + ':' + (el.options[el.options.length - 1]?.text || '') : '';
      const correcting = Boolean(state.machineParsed?.has(el)), seenKey = identity(el) + (isRadio ? ':' + (text(el) || label(el)) : '') + optionsKey;
      const retry = () => { if ((state.attempts.get(el) || 0) < 3) state.seen?.delete(seenKey); };
      if (state.seen) { if (state.seen.has(seenKey) && !correcting) continue; state.seen.add(seenKey); state.machineParsed?.delete(el); }
      const field = fieldValue(el, profile, map.get(el), groups, opts.context), { key, value } = field;
      // A previous employer's block (iCIMS classic "Employment History": Employer, Address, Phone, Your Job Title, Supervisor)
      // never gets the candidate's own address, phone or current title.
      if (!map.get(el) && ['address', 'address2', 'city', 'state', 'postalCode', 'country', 'phone', 'jobTitle', 'currentCompany'].includes(key) && employerBlock(el)) { report.unmatched.push(field.label || key); continue; }
      if(field.resolution)report.resolutions.push({...field.resolution,fieldType:el.type||el.tagName,fieldIdentity:identity(el),fieldLabel:field.label});
      if (['checkbox','radio'].includes(el.type) || isRadio || roleBox) {
        try {
        if (key !== 'current' && key !== 'answer') continue;
        if (/\b(consent|agree|certify|terms|privacy|signature)\b/i.test(questionFor(el)) && field.resolution?.source !== 'consent-preference') continue;
        let checkboxChoice;
        const group=el.type === 'checkbox' ? choiceGroup(el) : null,peers=[...(group?.querySelectorAll?.('input[type="checkbox"]')||[])];
        // Yes/No also picks among statement boxes ("No, I do not have a disability…") when one box says it.
        const statementBoxes = peers.length > 1 && /^(yes|no)$/i.test(String(value)) && peers.some(peer => A.matches(label(peer), value, 'answer'));
        if (el.type === 'checkbox' && key === 'answer' && (statementBoxes || !/^(yes|no|true|false|1|0)$/i.test(String(value)))) {
          const answers=String(value??'').split(/[,;\n]/).map(s=>s.trim()).filter(Boolean);
          if(peers.length<2||!answers.length||!answers.every(answer=>peers.some(peer=>A.matches(label(peer),answer,'answer')||A.matches(peer.value,answer,'answer')))){report.unmatched.push(field.label);continue;}
          checkboxChoice=answers.some(answer=>A.matches(label(el),answer,'answer')||A.matches(el.value,answer,'answer'));
        }
        const optionText = text(el) || (el.getAttribute?.('role') === 'radio' ? el.getAttribute('label') || el.getAttribute('aria-label') : '') || label(el), mapped = field.resolution?.matchingAvailableOption;
        const choice = key === 'current' ? Boolean(value) : isRadio ? A.matches(optionText, value, 'answer') || A.matches(el.value, value, 'answer') || Boolean(mapped && A.normalize(optionText) === A.normalize(mapped)) : checkboxChoice ?? /^(yes|true|1)$/i.test(String(value));
        if (value === null || value === undefined) { if(field.label)report.unmatched.push(field.label); continue; }
        if (isRadio && !choice) continue; // Another option in this group carries the answer.
        const checked = el.checked ?? (el.getAttribute?.('aria-checked') === 'true' || el.getAttribute?.('aria-pressed') === 'true');
        // Overwriting (after a profile switch) never flips a choice the user made in the same group.
        if (isRadio && opts.overwrite && state.manual) {
          const peers = el.type === 'radio' && el.name ? all('input[type="radio"]').filter(r => r.name === el.name) : [...(el.closest?.(wrapperSelector + ', [role="radiogroup"], [data-applykit-radiogroup]')?.querySelectorAll?.('input[type="radio"], [role="radio"], button[aria-pressed]') || [])];
          if (peers.some(peer => state.manual.has(peer) || state.manualKeys?.has(identity(peer)))) { report.preserved++; state.touched.add(el); continue; }
        }
        if (isRadio && !opts.overwrite) {
          const group = el.closest?.(wrapperSelector + ', [role="radiogroup"], [data-applykit-radiogroup]');
          const selected = [...(group?.querySelectorAll?.('input[type="radio"], [role="radio"], button[aria-pressed]') || [])].some(peer => peer.checked || peer.getAttribute?.('aria-checked') === 'true' || peer.getAttribute?.('aria-pressed') === 'true');
          if (selected) { report.preserved++; state.touched.add(el); continue; }
        }
        // A history "currently studying / working" box the site ticked from the résumé follows the profile instead.
        if (checked && !opts.overwrite && !(key === 'current' && map.get(el) && state.manual && !state.manual.has(el))) { report.preserved++; state.touched.add(el); continue; }
        state.attempts.set(el,(state.attempts.get(el)||0)+1);
        // Wrapper widgets (Workable role=radio) react to their inner label, not to clicks on the wrapper itself.
        const target = (roleRadio || roleBox) ? (el.querySelector?.('label') || el.querySelector?.('input') || el) : el;
        if (checked !== choice) { acted(el); acted(target); if (target.click) target.click(); else { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked').set.call(el, choice); el.dispatchEvent(new Event('change', { bubbles: true })); } }
        const state_=()=>el.checked??(el.getAttribute?.('aria-checked')==='true'||el.getAttribute?.('aria-pressed')==='true');
        // Choice buttons (Ashby Yes/No) update aria-pressed after React re-renders; wait briefly before judging.
        const committed=Boolean(state_())===choice?state_():(await until(()=>Boolean(state_())===choice,600),state_());
        if(Boolean(committed)!==choice){report.unmatched.push(field.label);retry();continue;}
        state.touched.add(el);state.filledKeys?.add(identity(el)); report.filled.push(field.label);
        } catch(error) {report.unmatched.push(`${field.label} (${error.message})`);}
        continue;
      }
      if (value === null || value === undefined || value === '') { if (field.label) report.unmatched.push(field.label); continue; }
      // "Prefer not to answer" is a choice, not something to type: an optional free-text box (e.g. Pronouns) stays blank.
      if (['INPUT','TEXTAREA'].includes(el.tagName) && !combo(el) && globalThis.ApplyKitQuestions?.isNonDisclosure(value) && !(el.required || el.getAttribute?.('aria-required') === 'true')) { report.preserved++; state.touched.add(el); continue; }
      // Sites often preselect a country (geolocation/company default); correct it unless the user chose it.
      // Only the automatic runner tracks trusted user edits (state.manual), so only it may correct presets.
      const presetCountry = key === 'country' && state.manual && !state.manual.has(el) && !state.manualKeys?.has(identity(el)) && !state.touched.has(el) && displayValue(el) && !A.matches(displayValue(el), value, key, profile);
      // Education / work entries: sites pre-fill them from the uploaded résumé (Ashby) and often get dates or majors wrong.
      // A value there that contradicts the profile is corrected, unless the user typed it.
      const historyFix = Boolean(map.get(el)) && state.manual && !state.manual.has(el) && !state.manualKeys?.has(identity(el)) && displayValue(el) && !A.matches(displayValue(el), value, key, profile) && normalizeLoose(displayValue(el)) !== normalizeLoose(value);
      // A phone box beside a dialing-code picker must hold the local number; a site pre-fill with "+1 …" fails validation.
      const phoneFix = key === 'phone' && state.manual && !state.manual.has(el) && !state.manualKeys?.has(identity(el)) && /^\s*\+/.test(displayValue(el)) && (hasDialPicker(el) || /\btel-national\b/.test(el.autocomplete || '')) && !/^\s*\+/.test(String(value));
      const dialOnly = key === 'phone' && /^\s*\+\d{1,4}\s*$/.test(displayValue(el));
      if (displayValue(el) && !dialOnly && !opts.overwrite && !correcting && !presetCountry && !historyFix && !phoneFix) { report.preserved++; state.touched.add(el); continue; }
      try {
        if(!combo(el))state.attempts.set(el,(state.attempts.get(el)||0)+1);
        let success = false;
        if (icims(el)) {
          success = await icimsPick(el, value, key, profile, state, field.search);
        } else if (el.tagName === 'SELECT') {
          const options = [...el.options].filter(o => !o.disabled && o.value);
          const mapped = field.resolution?.matchingAvailableOption;
          const option = options.find(o => A.matches(o.text, value, key, profile)) || options.find(o => A.matches(o.value, value, key, profile)) || (mapped ? options.find(o => A.normalize(o.text) === A.normalize(mapped)) : null);
          if (option) { el.value = option.value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); success = el.value === option.value; }
        } else if (el.matches?.('input.location-input') && key === 'location') {
          state.attempts.set(el, (state.attempts.get(el) || 0) + 1);
          success = await leverLocation(el, profile);
        } else if (combo(el)) {
          state.attempts.set(el, (state.attempts.get(el) || 0) + 1);
          // Type-to-filter month lists (Oracle) are searched by name: typing "3" would filter every month out.
          const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
          success = await selectCombo(el, value, key, profile, state, field.search || (key?.endsWith(':month') && MONTHS[Number(value) - 1]) || undefined);
        } else if (['INPUT','TEXTAREA'].includes(el.tagName)) {
          nativeSet(el, value);
          // intl-tel-input phone boxes (Greenhouse) pick the country inside the first input event, after the page
          // already read an empty number; a second input event stores the full number in the form state.
          if (el.matches?.('.iti__tel-input, [data-intl-tel-input-id]')) { await wait(60); el.dispatchEvent(new Event('input', { bubbles: true, composed: true })); }
          // Inputs that throw away script-set values (ADP Workforce Now resets them inside the input event) accept the
          // browser's own text insertion, which reaches the page as a native input event.
          if (el.value !== String(value) && insertText(el, value)) await wait(30);
          commit(el);
          // Phone boxes reformat as they go ("+1 512-555-0142" → "+1 512 555 0142"): the digits decide.
          success = el.value === String(value) || key === 'phone' && el.value.replace(/\D/g, '') === String(value).replace(/\D/g, '');
          // A site that rejects the formatted number (HelloFresh: "This Phone Number Format is not Allowed") gets one retry
          // with plain local digits.
          if (key === 'phone' && success && await until(() => el.getAttribute?.('aria-invalid') === 'true', 500)) {
            const digits = splitPhone(profile.phone, profile.country).national.replace(/\D/g, '');
            if (digits && digits !== el.value) { nativeSet(el, digits); commit(el); await wait(300); success = el.value === digits; }
          }
        }
        if (success) { state.touched.add(el);state.filledKeys?.add(identity(el));state.expected ||= new Map();state.expected.set(el,displayValue(el));report.filled.push(field.label || key); } else { report.unmatched.push(field.label || key); retry(); }
      } catch (error) { report.unmatched.push(`${field.label || key} (${error.message})`); retry(); }
    }
    for (const wrapper of signatureDates) if (!state.cancelled) await fillSignatureDate(wrapper, state, report, opts);
    if (!state.cancelled) await fillWorkdaySkills(profile, state, report);
    // Resume file attachment
    if (resume && !state.cancelled) {
      const files = all('input[type="file"]').filter(el => !el.disabled); let found = false;
      for (const el of files) {
        const primary = label(el), hint = [primary, el.name, el.id, el.closest?.('[id*="resume"], [data-automation-id*="resume"], .ashby-application-form-field')?.getAttribute?.('id')].filter(Boolean).join(' ');
        if (!R.fileKind(hint, files.length)) continue;
        found = true; if (opts.progressive && (state.touched.has(el) || (state.attempts.get(el) || 0) >= 3)) continue;
        if (el.files?.length && !opts.overwrite) { report.preserved++; state.touched.add(el); continue; }
        const accepts = (el.accept || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean), ext = '.' + resume.name.split('.').pop().toLowerCase();
        if (accepts.length && !accepts.some(a => a === ext || a === resume.type || a === '*/*' || a.endsWith('/*') && resume.type.startsWith(a.slice(0,-1)))) { report.uploadNotes.push('The selected resume format is not accepted by this upload field.'); continue; }
        try {
          const file = new File([Uint8Array.from(atob(resume.data), c => c.charCodeAt(0))], resume.name, { type: resume.type, lastModified: resume.updatedAt });
          const transfer = new DataTransfer(); transfer.items.add(file); el.files = transfer.files;
          el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
          if (el.files?.[0]?.name === resume.name) { state.touched.add(el); report.attached.push(resume.name); }
          else report.uploadNotes.push('The website did not retain the selected resume. Attach it manually.');
        } catch (error) { report.uploadNotes.push(`Resume attachment failed: ${error.message}`); }
      }
      if (!found) report.uploadNotes.push('No resume upload field is available yet. Open the application form or add the file manually.');
    }
    for (const [kind, entries] of [['work', profile.workHistory || []], ['education', profile.education || []]])
      // Pages without a history section (Ashby, most Lever forms read the resume instead) get no note.
      if (!platform.types.has(kind) && groups[kind].size && entries.length > groups[kind].size)
        report.historyNotes.push(`This page has room for ${groups[kind].size} of your ${entries.length} ${kind === 'work' ? 'work' : 'education'} entries. Add the rest with the page's Add button; JobFiller fills them in saved order.`);
    for(const resolution of report.resolutions){
      resolution.fillResult=state.filledKeys?.has(resolution.fieldIdentity)||report.filled.includes(resolution.fieldLabel)?'populated':report.unmatched.includes(resolution.fieldLabel)?'unanswered-or-failed':'preserved-or-not-selected';
      if(resolution.fillResult==='unanswered-or-failed'&&!resolution.reason)resolution.reason='The control did not confirm a matching committed answer.';
    }
    return report;
  }

  // Fields without a name or id are keyed by their question; a question asked twice (Gem repeats "How did you hear
  // about …?") gets its position among those fields, so the second copy is not taken for the first.
  let sameQuestion = { at: 0, map: null };
  function identity(el) {
    // Oracle's Month and Year boxes of one date share a name ("startDate"); a shared name is told apart by id.
    let base = el.name || el.id;
    if (el.name && el.id && !['radio', 'checkbox'].includes(el.type) && el.ownerDocument?.querySelectorAll) {
      try { if (el.ownerDocument.querySelectorAll(`[name="${CSS.escape(el.name)}"]:not([type=radio]):not([type=checkbox])`).length > 1) base = el.id; } catch {}
    }
    if (base) return [base, el.type === 'radio' ? label(el) : ''].join(':');
    const q = questionFor(el);
    if (!['radio','checkbox'].includes(el.type) && globalThis.document?.querySelectorAll) {
      if (!sameQuestion.map || Date.now() - sameQuestion.at > 300) {
        const map = new Map();
        for (const node of all('button[data-applykit-listbox], input:not([name]):not([id]):not([type="radio"]):not([type="checkbox"]), textarea:not([name]):not([id])')) { const k = node.tagName + '\u0000' + questionFor(node); if (!map.has(k)) map.set(k, []); map.get(k).push(node); }
        sameQuestion = { at: Date.now(), map };
      }
      const peers = sameQuestion.map.get(el.tagName + '\u0000' + q) || [], index = peers.indexOf(el);
      if (index > 0) return [q + ' #' + (index + 1), ''].join(':');
    }
    return [q, el.type === 'radio' ? label(el) : ''].join(':');
  }
  globalThis.ApplyKitFormEngine = { actedRecently, linkedinUrl, splitPhone, openPopup, comboOptions, comboRemove, isReactSelect: el => Boolean(el && reactSelectInput(el)), isIcims: el => Boolean(icims(el)), isLookup: el => Boolean(icims(el)?.lookup), fill, label, all, historyContext, fieldValue, selectCombo, displayValue,questionFor,identity,visible };
})();
