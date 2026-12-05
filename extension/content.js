(() => {
  // Re-injection after an extension update replaces the prior listener and observer.
  const VERSION = '1.2.0';
  if (globalThis.__applyKit?.version === VERSION) return;
  globalThis.__applyKit?.stop();
  const state = { version: VERSION, touched: new WeakSet(), added: new WeakSet(), cancelled: false };
  let observer, timer, expiryTimer, running = false, pending = false, session, expiresAt = 0;
  function stop() { state.cancelled = true; observer?.disconnect(); clearTimeout(timer); clearTimeout(expiryTimer); session = null; }
  async function run(progressive) {
    if (running || !session || state.cancelled || Date.now() > expiresAt) return;
    running = true;
    if (progressive && observer) watchRoots();
    try { return await ApplyKitFormEngine.fill(session.profile, session.resume, { overwrite: progressive ? false : session.overwrite, progressive, addHistory: true }, state); }
    finally { running = false; if (pending && session?.auto && !state.cancelled) { pending = false; schedule(); } }
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => { if (running) { pending = true; return; } run(true).catch(error => console.warn('JobFiller:', error.message)); }, 250);
  }
  function watchRoots() {
    const config = { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class', 'aria-hidden', 'disabled'] };
    observer.observe(document.documentElement, config);
    for (const el of ApplyKitFormEngine.all('*')) if (el.shadowRoot) observer.observe(el.shadowRoot, config);
  }
  function observe() {
    observer?.disconnect();
    observer = new MutationObserver(() => { if (state.cancelled) return; if (running) pending = true; else schedule(); });
    watchRoots();
    // Catch dependent fields inserted during the first fill before observation started.
    schedule();
  }
  function listener(message, sender, respond) {
    if (sender.id !== chrome.runtime.id) return;
    if (message.type === 'applykit:stop') { stop(); respond({ stopped: true }); return; }
    if (message.type !== 'applykit:fill') return;
    // Keep the automatic runner tracking this application; only its filling pauses.
    if (globalThis.__applyKitAutomatic?.pause) globalThis.__applyKitAutomatic.pause(); else globalThis.__applyKitAutomatic?.stop();
    if (running) { respond({ error: 'JobFiller is already filling this form. Wait for it to finish.' }); return; }
    state.cancelled = false; state.touched = new WeakSet(); state.added = new WeakSet();
    session = message; expiresAt = Math.min(message.expiresAt || Infinity, Date.now() + 15 * 60 * 1000);
    clearTimeout(expiryTimer); expiryTimer = setTimeout(stop, Math.max(0, expiresAt - Date.now()));
    trackManual();
    run(false).then(report => { if (message.auto && !state.cancelled) observe(); else { observer?.disconnect(); clearTimeout(expiryTimer); session = null; } respond(report); }, error => respond({ error: error.message }));
    return true;
  }
  // Without the automatic runner (no site access, or automatic filling off), record the job and watch for the
  // site's confirmation here so popup fills still reach the Applications dashboard.
  let trackObserver, trackTimer, trackStop;
  function trackManual() {
    const T = globalThis.ApplyKitTracker;
    if (globalThis.__applyKitAutomatic || !T || trackObserver) return;
    let job; try { job = { ...T.info(document, location), platform: globalThis.ApplyKitAdapters?.detect(location.hostname, document, location) || '' }; } catch { return; }
    const send = update => chrome.runtime.sendMessage({ type: 'application:track', job: { ...job, ...update } }).catch(() => {});
    send({});
    const check = () => { if (!T.submitted(document, location)) return; trackObserver.disconnect(); clearTimeout(trackStop); send({ submitted: true }); };
    trackObserver = new MutationObserver(() => { clearTimeout(trackTimer); trackTimer = setTimeout(check, 1000); });
    trackObserver.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style', 'aria-hidden'] });
    trackStop = setTimeout(() => trackObserver.disconnect(), 2 * 60 * 60 * 1000);
  }
  chrome.runtime.onMessage.addListener(listener);
  globalThis.__applyKit = { version: VERSION, stop() { stop(); chrome.runtime.onMessage.removeListener(listener); } };
})();
