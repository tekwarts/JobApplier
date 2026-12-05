// Runs in the page's MAIN world. React dropdowns built on react-select (Greenhouse, many others) ignore untrusted
// (script-dispatched) events, so a content script cannot open their menu or click an option. This bridge selects
// through react-select's own component API instead — the same call a real click makes.
// Protocol (strings only, so it crosses the isolated/main world boundary):
//   content script dispatches CustomEvent('applykit:react-select', { detail: JSON }) on the input element;
//   this bridge writes the JSON reply to the element's data-applykit-react-select attribute synchronously.
//   { op: 'options', search? } → { ok, options: [labels], loading }   (search triggers async option loading)
//   { op: 'select', label }    → { ok, value }
//   { op: 'value' }            → { ok, value }   (label of the committed selection)
(() => {
  if (window.__applyKitReactSelectBridge) return;
  window.__applyKitReactSelectBridge = true;
  const ATTRIBUTE = 'data-applykit-react-select';
  function fibers(el) {
    const key = Object.keys(el).find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
    const list = [];for (let fiber = key && el[key], depth = 0; fiber && depth < 80; fiber = fiber.return, depth++) list.push(fiber);
    return list;
  }
  function instanceFor(el) {
    for (const fiber of fibers(el)) { const node = fiber.stateNode; if (node && typeof node.selectOption === 'function' && node.props && 'options' in node.props) return node; }
    return null;
  }
  // Async option sources: react-select Async (loadOptions(text) → options[]) and async-paginate (→ {options}).
  const loaderFor = el => fibers(el).map(f => f.memoizedProps).find(p => p && typeof p.loadOptions === 'function');
  const loaded = new WeakMap();
  const flatten = options => (options || []).flatMap(o => Array.isArray(o?.options) ? o.options : [o]);
  const labelOf = (select, option) => String(select.getOptionLabel ? select.getOptionLabel(option) : option?.label ?? '');
  function handle(el, request) {
    const select = instanceFor(el);
    if (!select) return { ok: false, error: 'not-react-select' };
    const cache = loaded.get(el) || { options: [], loading: false };
    const options = [...flatten(select.props.options), ...cache.options.filter(o => !flatten(select.props.options).includes(o))].filter(o => !(select.isOptionDisabled?.(o, select.props.value ? [].concat(select.props.value) : [])));
    if (request.op === 'options') {
      if ('search' in request && !request.search && !loaderFor(el)) return { ok: true, options: options.map(o => labelOf(select, o)), loading: false };
      // Async selects (school, city) load options for a search text; results are kept for the following select.
      // An empty search loads a loader's full list (e.g. degree types).
      const loader = 'search' in request && loaderFor(el);
      if (loader) {
        const entry = { options: [], loading: true }; loaded.set(el, entry);
        Promise.resolve(loader.loadOptions(String(request.search), [], loader.additional))
          .then(result => { entry.options = flatten(Array.isArray(result) ? result : result?.options); })
          .catch(() => {}).finally(() => { entry.loading = false; });
        return { ok: true, options: [], loading: true };
      }
      // Without a loader, searchable selects fetch results from their own input handler (e.g. a city lookup).
      if (request.search && typeof select.onInputChange === 'function') {
        const before = flatten(select.props.options).length;
        loaded.set(el, { options: [], loading: false, until: Date.now() + 3000, before });
        select.onInputChange(String(request.search), { action: 'input-change', prevInputValue: '' });
        return { ok: true, options: [], loading: true };
      }
      const waiting = cache.until > Date.now() && flatten(select.props.options).length === (cache.before ?? -1);
      return { ok: true, options: options.map(o => labelOf(select, o)), loading: cache.loading || waiting || Boolean(select.props.isLoading), multi: Boolean(select.props.isMulti), async: Boolean(loaderFor(el)),
        chosen: [].concat(select.props.value ?? []).filter(Boolean).map(o => labelOf(select, o)) };
    }
    if (request.op === 'value') {
      const current = [].concat(select.props.value ?? []).filter(Boolean);
      return { ok: true, value: current.map(o => labelOf(select, o)).join(', ') };
    }
    if (request.op === 'select') {
      const option = options.find(o => labelOf(select, o) === request.label);
      if (!option) return { ok: false, error: 'option-not-found' };
      // In a multi-select, selecting a chosen option removes it; an option already chosen stays as it is.
      const chosen = [].concat(select.props.value ?? []).filter(Boolean);
      if (chosen.some(o => labelOf(select, o) === request.label)) { select.blurInput?.(); return { ok: true, value: labelOf(select, option) }; }
      select.selectOption(option);
      select.blurInput?.();
      return { ok: true, value: labelOf(select, option) };
    }
    // A multi-select choice the user un-ticked in the dock.
    if (request.op === 'remove') {
      const chosen = [].concat(select.props.value ?? []).filter(Boolean), option = chosen.find(o => labelOf(select, o) === request.label);
      if (option && typeof select.removeValue === 'function') select.removeValue(option);
      select.blurInput?.();
      return { ok: true };
    }
    return { ok: false, error: 'unknown-op' };
  }
  document.addEventListener('applykit:react-select', event => {
    const el = event.target;
    let reply;
    try { reply = handle(el, JSON.parse(String(event.detail || '{}'))); }
    catch (error) { reply = { ok: false, error: String(error?.message || error) }; }
    el.setAttribute?.(ATTRIBUTE, JSON.stringify(reply));
  }, true);
})();
// Some career sites (Phenom: HelloFresh) announce a finished upload with a native alert ("Hooray! Your resume has been
// successfully uploaded."), which freezes the page until someone clicks OK. Only such pure success notices are skipped
// (logged to the console instead); every other alert, confirm or prompt behaves exactly as the site wrote it.
(() => {
  if (window.top !== window || window.__applyKitAlertShim) return;
  window.__applyKitAlertShim = true;
  const original = window.alert;
  const success = /\b(?:successfully uploaded|uploaded successfully|has been (?:successfully )?uploaded|upload (?:was )?successful)\b/i;
  const problem = /\b(?:error|fail|failed|invalid|not allowed|too large|mandatory|required|please)\b/i;
  window.alert = function (message) {
    const text = String(message ?? '');
    if (success.test(text) && !problem.test(text)) { console.info('[JobFiller] skipped the site\'s upload notice:', text); return undefined; }
    return original.apply(this, arguments);
  };
})();
