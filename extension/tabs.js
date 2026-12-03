// Side-tab navigation for the settings pages: one panel visible at a time, remembered in the URL hash.
(() => {
  const panels = () => [...document.querySelectorAll('[data-panel]')];
  function show(name, { replace = true } = {}) {
    const list = panels(); if (!list.length) return;
    const full = name; name = String(name || '').split(':')[0]; // #profile:ID names a panel plus what it shows
    if (!list.some(panel => panel.dataset.panel === name)) name = list[0].dataset.panel;
    for (const panel of list) panel.hidden = panel.dataset.panel !== name;
    for (const link of document.querySelectorAll('[data-tab]')) {
      const on = link.dataset.tab === name || (link.dataset.alias || '').split(' ').includes(name);
      link.classList.toggle('active', on);
      if (on) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    }
    if (replace && location.hash !== '#' + full && location.hash.split(':')[0] !== '#' + name) try { history.replaceState(null, '', location.href.split('#')[0] + '#' + name); } catch { /* the URL is a convenience */ }
    window.scrollTo({ top: 0 });
  }
  function showSub(name) {
    const subpanels = [...document.querySelectorAll('[data-subpanel]')];
    if (!subpanels.some(panel => panel.dataset.subpanel === name)) name = subpanels[0]?.dataset.subpanel;
    for (const panel of subpanels) panel.hidden = panel.dataset.subpanel !== name;
    for (const tab of document.querySelectorAll('[data-subtab]')) {
      const on = tab.dataset.subtab === name;
      tab.classList.toggle('active', on); tab.setAttribute('aria-selected', String(on)); tab.tabIndex = on ? 0 : -1;
    }
  }
  document.addEventListener('click', event => {
    const tab = event.target.closest?.('[data-tab]');
    if (tab) { event.preventDefault(); show(tab.dataset.tab); return; }
    const sub = event.target.closest?.('[data-subtab]');
    if (sub) { event.preventDefault(); showSub(sub.dataset.subtab); }
  });
  // Arrow keys move between sub-tabs, as in a standard tablist.
  document.addEventListener('keydown', event => {
    const current = event.target.closest?.('[data-subtab]'); if (!current || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const tabs = [...current.parentElement.querySelectorAll('[data-subtab]')], next = tabs[(tabs.indexOf(current) + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    showSub(next.dataset.subtab); next.focus();
  });
  window.addEventListener('hashchange', () => show(location.hash.slice(1), { replace: false }));
  // A required or invalid field in a hidden tab is revealed so the browser can point at it.
  document.addEventListener('invalid', event => {
    const sub = event.target.closest?.('[data-subpanel]'); if (sub?.hidden) showSub(sub.dataset.subpanel);
    const panel = event.target.closest?.('[data-panel]'); if (panel?.hidden) show(panel.dataset.panel);
  }, true);
  show(location.hash.slice(1), { replace: false });
  // A hash such as #profiles also names an element (the sidebar's profile list), and the browser scrolls to it on
  // load. Panels always open at the top.
  window.addEventListener('load', () => { if (panels().some(panel => panel.dataset.panel === location.hash.slice(1).split(':')[0])) window.scrollTo({ top: 0 }); }, { once: true });
  showSub(document.querySelector('[data-subtab]')?.dataset.subtab);
  globalThis.ApplyKitTabs = { show, showSub };
})();
