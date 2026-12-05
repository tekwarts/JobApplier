// Looping illustrations for the onboarding: each scene acts out one step with the practice candidate (Sam Rivera,
// practice-candidate.js), e.g. "upload" drags Sam's résumé into the drop zone and reads it. Built from HTML and CSS
// (scenes.css) instead of GIF or video: sharp at any size, a few KB, and editable as text.
// ApplyKitScenes.mount(container, name) starts a scene (replacing any running one); unmount(container) stops it.
// mount(container, 'submit', { onSubmit }) is the hands-on version: no cursor, the user presses Submit themselves.
(() => {
  const SAM = { name: 'Sam Rivera', email: 'sam.rivera.practice@example.com', phone: '+1 416-555-0187', city: 'Toronto, Ontario',
    role: 'Operations Manager · Harbor Fresh · 2021–now', edu: 'York University · B.Com · 2017', skills: 'Lean Six Sigma, WMS, S&OP' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CURSOR = '<div class="sc-cursor" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.6L10 19z"/></svg></div>';
  const field = (label, cls = '') => `<div class="sc-field ${cls}"><label>${esc(label)}</label><div class="sc-in"><span></span></div></div>`;

  // Each scene: html, a list of [ms, action] and the loop length. Actions get helpers bound to the scene's root.
  const SCENES = {
    upload: { loop: 7200, html: `<div class="sc-desk">
        <div class="sc-file"><span class="sc-pdf">PDF</span><b>Sam-Rivera-Resume.pdf</b></div>
        <div class="sc-drop"><svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5M12 17v-6M9 14l3-3 3 3"/></svg><b>Drop a PDF</b><small>It stays on this computer</small><div class="sc-got"><span class="sc-pdf">PDF</span><div><b>Sam-Rivera-Resume.pdf</b><small>1 page · read</small></div></div></div>
        <div class="sc-read"><span>Reading Sam-Rivera-Resume.pdf…</span><i><b></b></i></div>
        <div class="sc-ok">✓ Read on this computer. Nothing uploaded.</div></div>`,
      steps: [[300, h => h.cursor('.sc-file')], [1100, h => h.add('.sc-file', 'held')], [1300, h => { h.moveWith('.sc-file', '.sc-drop'); h.cursor('.sc-drop'); }], [2300, h => h.add('.sc-drop', 'over')],
        [2700, h => { h.add('.sc-file', 'gone'); h.add('.sc-read', 'on'); }], [4600, h => { h.add('.sc-read', 'done'); h.add('.sc-drop', 'got'); h.add('.sc-ok', 'on'); h.rest(); }]] },

    found: { loop: 6800, html: `<div class="sc-found">
        <div class="sc-page"><b>Sam Rivera</b><i></i><i class="w60"></i><em></em><i></i><i class="w80"></i><i></i><em></em><i class="w70"></i><i></i><div class="sc-scan"></div></div>
        <div class="sc-rows">${[['Name', SAM.name], ['Email', SAM.email], ['Location', SAM.city], ['Role', SAM.role], ['Education', SAM.edu], ['Skills', SAM.skills]].map(([k, v]) => `<div class="sc-row"><small>${k}</small><span>${esc(v)}</span></div>`).join('')}</div></div>`,
      steps: [[200, h => h.add('.sc-scan', 'go')], ...[0, 1, 2, 3, 4, 5].map(i => [700 + i * 520, h => h.add(`.sc-row:nth-child(${i + 1})`, 'on')])] },

    fill: { loop: 8200, html: `<div class="sc-app"><p class="sc-co">Northwind Labs</p><h4>Operations Manager, Fulfillment</h4>
        ${field('Full name')}${field('Email')}${field('Most recent employer')}${field('Résumé', 'file')}${field('Tell us about an improvement you led', 'big ai')}
        <div class="sc-dock"><span class="sc-dot"></span><span class="sc-status"><b>Filling…</b><small>0 of 5 fields</small></span><span class="sc-go off">Submit</span></div></div>`,
      steps: [[400, h => h.type('.sc-field:nth-of-type(1)', SAM.name, 1)], [1200, h => h.type('.sc-field:nth-of-type(2)', SAM.email, 2)], [2200, h => h.type('.sc-field:nth-of-type(3)', 'Harbor Fresh Distribution', 3)],
        [3200, h => h.type('.sc-field:nth-of-type(4)', '📄 Sam-Rivera-Resume.pdf', 4)], [4000, h => h.type('.sc-field:nth-of-type(5)', 'At Harbor Fresh I redesigned pick paths and rolled out a new WMS, cutting order cycle time 32%.', 5, 18)],
        [6600, h => { h.status('Filled', '5 fields · 1 AI answer', 'ok'); h.add('.sc-go', 'on'); }]] },

    answer: { loop: 7200, html: `<div class="sc-app"><p class="sc-co">Northwind Labs</p><h4>Operations Manager, Fulfillment</h4>
        ${field('First name')}${field('Years of operations management experience', 'wait')}
        <div class="sc-dock tall"><div class="sc-q"><small>1 question for you</small><b>Years of operations management experience?</b>
          <div class="sc-opts"><span>2–4 years</span><span>5–7 years</span><span class="pick">8+ years</span></div></div>
          <div class="sc-dockrow"><span class="sc-dot warn"></span><span class="sc-status"><b>Almost done</b><small>1 question left</small></span><span class="sc-go off">Submit</span></div></div></div>`,
      steps: [[0, h => h.text('.sc-field:nth-of-type(1)', 'Sam')], [900, h => h.cursor('.sc-opts .pick')], [2000, h => { h.add('.sc-opts .pick', 'press'); h.click(); }],
        [2500, h => { h.text('.sc-field:nth-of-type(2)', '8+ years'); h.remove('.sc-field:nth-of-type(2)', 'wait'); h.add('.sc-q', 'gone'); h.status('Ready to submit', 'Everything is filled', 'ok'); h.add('.sc-go', 'on'); h.rest(); }]] },

    submit: { loop: 7000, html: `<div class="sc-review"><h4>What Northwind Labs will receive</h4>
        ${[['Résumé', 'Sam-Rivera-Resume.pdf'], ['Name', SAM.name], ['Email', SAM.email], ['Employer', 'Harbor Fresh Distribution'], ['Improvement', '✦ AI · At Harbor Fresh I redesigned…']].map(([k, v]) => `<div class="sc-row on"><small>${k}</small><span>${esc(v)}</span></div>`).join('')}
        <div class="sc-dockrow"><span class="sc-dot ok"></span><span class="sc-status"><b>Ready to submit</b><small>You press it, never ApplyKit alone</small></span><button type="button" class="sc-go on" tabindex="-1">Submit</button></div>
        <div class="sc-sent"><span>✓</span><b>Application sent</b><small>Operations Manager · Northwind Labs</small></div></div>`,
      steps: [[900, h => h.cursor('.sc-go')], [2000, h => { h.add('.sc-go', 'press'); h.click(); }], [2500, h => { h.add('.sc-sent', 'on'); h.rest(); }]] },

    where: { loop: 6800, html: `<div class="sc-where"><p class="sc-label">Where can Sam work without sponsorship?</p>
        <div class="sc-chips"><span class="ca">🇨🇦 Canada</span><span>🇺🇸 United States</span><span>🇬🇧 United Kingdom</span></div>
        <div class="sc-app mini"><p class="sc-co">On a Canadian application</p>
          <div class="sc-field"><label>Are you legally authorized to work in Canada?</label><div class="sc-radios"><span class="y"><i></i>Yes</span><span><i></i>No</span></div></div>
          <div class="sc-field"><label>Will you require visa sponsorship?</label><div class="sc-in"><span></span></div></div></div></div>`,
      steps: [[700, h => h.cursor('.sc-chips .ca')], [1700, h => { h.add('.sc-chips .ca', 'on'); h.click(); }], [2600, h => { h.add('.sc-radios .y', 'on'); h.rest(); }], [3200, h => h.type('.sc-where .sc-field:nth-of-type(2)', 'No', 0)]] },

    private: { loop: 6400, html: `<div class="sc-app"><p class="sc-co">Voluntary self-identification</p><span class="sc-lock">🔒 Private by default</span>
        ${field('Gender')}${field('Race / ethnicity')}${field('Veteran status')}${field('Disability')}</div>`,
      steps: [0, 1, 2, 3].map(i => [500 + i * 800, h => h.type(`.sc-field:nth-of-type(${i + 1})`, 'Prefer not to say', 0, 30)]) },

    account: { loop: 6800, html: `<div class="sc-acct"><div class="sc-google"><svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>Continue with Google</div>
        <div class="sc-me"><span class="sc-av">SR</span><div><b>Sam Rivera</b><small>${esc(SAM.email)}</small></div></div>
        ${['Profile', 'Résumé', 'Q&A answers'].map(x => `<div class="sc-sync"><span>${x}</span><em>Synced ✓</em></div>`).join('')}</div>`,
      steps: [[700, h => h.cursor('.sc-google')], [1700, h => { h.add('.sc-google', 'press'); h.click(); }], [2300, h => { h.add('.sc-me', 'on'); h.rest(); }], ...[0, 1, 2].map(i => [2900 + i * 450, h => h.add(`.sc-sync:nth-of-type(${i + 1})`, 'on')])] },
  };
  // The end of "How it works": Sam's application, sent.
  SCENES.sent = { loop: 0, html: `<div class="sc-review"><div class="sc-sent on still"><span>✓</span><b>Application sent</b><small>Operations Manager · Northwind Labs</small><em>Sam’s whole application took about a minute.</em></div></div>`, steps: [] };
  SCENES.ready = SCENES.fill;

  const running = new WeakMap();
  function helpers(root, timers) {
    const q = s => root.querySelector(s);
    const at = el => { const r = root.getBoundingClientRect(), b = el.getBoundingClientRect(); return [b.left - r.left + b.width / 2, b.top - r.top + b.height / 2]; };
    const h = {
      add: (s, c) => q(s)?.classList.add(c), remove: (s, c) => q(s)?.classList.remove(c),
      cursor(s) { const c = q('.sc-cursor'), el = q(s); if (!c || !el) return; const [x, y] = at(el); c.classList.add('on'); c.style.transform = `translate(${x - 4}px, ${y - 2}px)`; },
      rest() { const c = q('.sc-cursor'); if (c) c.classList.remove('on'); },
      click() { const c = q('.sc-cursor'); if (!c) return; c.classList.remove('click'); void c.offsetWidth; c.classList.add('click'); },
      moveWith(s, target) { const el = q(s), t = q(target); if (!el || !t) return; const [x1, y1] = at(el), [x2, y2] = at(t); el.style.transform = `translate(${x2 - x1}px, ${y2 - y1}px) scale(.9)`; },
      text(s, v) { const f = q(s); if (!f) return; f.querySelector('span').textContent = v; f.classList.add('on'); },
      // Types v into a field; `n` updates the dock's "n of 5 fields".
      type(s, v, n, speed = 12) {
        const f = q(s); if (!f) return; const span = f.querySelector('span'); f.classList.add('typing', 'on'); let i = 0;
        const id = setInterval(() => { i += Math.max(1, Math.round(v.length / speed)); span.textContent = v.slice(0, i); if (i >= v.length) { clearInterval(id); f.classList.remove('typing'); if (n) h.status('Filling…', `${n} of 5 fields`); } }, 45);
        timers.push(() => clearInterval(id));
      },
      status(title, sub, tone) { const b = q('.sc-status b'), sm = q('.sc-status small'), d = q('.sc-dot'); if (b) b.textContent = title; if (sm) sm.textContent = sub; if (d && tone) d.className = 'sc-dot ' + tone; },
    };
    return h;
  }
  function mount(container, name, { onSubmit } = {}) {
    unmount(container);
    const scene = SCENES[name]; if (!container || !scene) return;
    // Hands-on Submit: the user's own press sends Sam's application.
    if (onSubmit && name === 'submit') {
      container.innerHTML = `<div class="sc sc--submit hands-on">${scene.html}</div>`;
      const root = container.firstElementChild, go = root.querySelector('.sc-go');
      go.tabIndex = 0; go.classList.add('invite'); go.setAttribute('aria-label', 'Submit Sam’s practice application');
      go.addEventListener('click', () => {
        go.classList.remove('invite'); go.classList.add('press'); go.disabled = true;
        setTimeout(() => root.querySelector('.sc-sent').classList.add('on'), 250);
        onSubmit();
      }, { once: true });
      running.set(container, () => {});
      return go;
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers = []; let alive = true;
    const run = () => {
      if (!alive) return;
      timers.splice(0).forEach(stop => stop());
      container.innerHTML = `<div class="sc sc--${name}">${scene.html}${CURSOR}</div>`;
      const root = container.firstElementChild, h = helpers(root, timers);
      // Reduced motion: the finished frame, no movement.
      if (still) { for (const [, act] of scene.steps) try { act(h); } catch {} h.rest(); return; }
      for (const [t, act] of scene.steps) { const id = setTimeout(() => { try { act(h); } catch {} }, t); timers.push(() => clearTimeout(id)); }
      if (scene.loop) { const id = setTimeout(run, scene.loop); timers.push(() => clearTimeout(id)); }
    };
    running.set(container, () => { alive = false; timers.splice(0).forEach(stop => stop()); });
    run();
  }
  function unmount(container) { running.get(container)?.(); running.delete(container); }
  globalThis.ApplyKitScenes = { mount, unmount, names: Object.keys(SCENES) };
})();
