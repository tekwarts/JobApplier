// Shared by the onboarding pages (welcome.html, practice.html): the stage bar at the top and the animated change
// between screens. Within a page a View Transition slides the old screen out and the new one in; between pages the
// same happens through cross-document view transitions (@view-transition in the CSS), so the stage bar and the main
// card morph instead of the page reloading.
(() => {
  const CFG = globalThis.ApplyKitConfig || {};
  const accounts = Boolean(CFG.supabaseUrl && CFG.supabaseAnonKey);
  const ORDER = ['how', 'resume', 'prefs', ...(accounts ? ['account'] : []), 'ready'];
  // Marks finished stages, the current one, and fills the bar up to it. The Account stage only shows when accounts exist.
  // `announce: false` (the practice page) leaves out aria-current="step": the dock reads that marker as the job form's
  // own step indicator ("Step 1 of 5") and would mistake the onboarding for the application.
  function stage(name, { announce = true } = {}) {
    const at = ORDER.indexOf(name);
    for (const li of document.querySelectorAll('.stages li')) {
      const i = ORDER.indexOf(li.dataset.stage);
      li.hidden = i < 0;
      li.classList.toggle('done', i >= 0 && i < at); li.classList.toggle('now', i === at);
      if (i === at && announce) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    }
    const bar = document.querySelector('.stages'); if (bar) bar.style.setProperty('--progress', String(Math.max(0, at) / (ORDER.length - 1)));
  }
  // Runs `change` (which swaps what's on screen) inside a view transition, sliding forward or back.
  function transition(change, direction = 'forward') {
    document.documentElement.dataset.dir = direction;
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return Promise.resolve(); }
    return document.startViewTransition(change).finished.catch(() => {});
  }
  // Leaves for another onboarding page; the browser animates the hop (cross-document view transition).
  function leave(url) { document.documentElement.dataset.dir = 'forward'; location.href = url; }
  globalThis.ApplyKitOnboarding = { accounts, ORDER, stage, transition, leave };
})();
