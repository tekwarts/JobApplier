// The first-run lesson (learn.html). Five things to do, each by the user's own click on a practice application drawn
// after a real Greenhouse page, with the dock drawn after the real one (ui/src/dock/Dock.jsx): its bar (status ·
// "Filling as" profile chip · one button · fold · more) and the sheet above it (profile picker, what the employer
// will receive, the success check). As in the product, the page's own fields get the values with nothing painted on
// them; answers ApplyKit's AI wrote are marked AI in the dock. Nothing here is stored or sent.
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const COMPANY = 'Northwind Labs', JOB = 'Operations Manager, Fulfillment';
  const PROFILES = {
    ops: { label: 'Operations', resume: 'Sam-Rivera-Operations.pdf', years: '8+ years', best: true,
      why: 'Northwind is scaling same-day fulfillment, the work I do best. At Harbor Fresh I ran replenishment for 300+ stores and cut order cycle time 32% with new pick paths and a WMS rollout.' },
    chain: { label: 'Supply Chain', resume: 'Sam-Rivera-Supply-Chain.pdf', years: '5–7 years',
      why: 'I plan supply for 300+ stores at Harbor Fresh and led our S&OP process. Northwind’s growth in same-day delivery needs that planning discipline behind it.' },
  };
  const COMMON = { first: 'Sam', last: 'Rivera', email: 'sam.rivera@example.com', phone: '+1 416 555 0187', li: 'https://www.linkedin.com/in/sam-rivera-ops', auth: 'Yes' };
  const ORDER = ['first', 'last', 'email', 'phone', 'cv', 'li', 'auth', 'years', 'why'];
  const LABELS = { first: 'First Name', last: 'Last Name', email: 'Email', phone: 'Phone', cv: 'Resume/CV', li: 'LinkedIn Profile', auth: 'Are you legally authorized to work in Canada?', years: 'Years of operations management experience', why: 'Why do you want to work at Northwind Labs?' };
  const value = (key, p) => key === 'cv' ? PROFILES[p].resume : key === 'years' || key === 'why' ? PROFILES[p][key] : COMMON[key];

  const LESSONS = [
    { title: 'Open a job application.', short: 'Fill',
      body: 'ApplyKit waits at the bottom of every application page. It already knows the job and which of your profiles fits it best.',
      do: 'Press <b>Fill</b> in the dock.' },
    { title: 'Everything is filled.', short: 'Read',
      body: 'Name, contact details, your résumé file, dropdowns: all from your profile. The question your profile couldn’t answer got an answer written from your résumé and the job post, marked <span class="ai-mark">AI</span> in the dock.',
      do: 'Read it over. Click any field on the page to change it.', next: 'Looks good' },
    { title: 'Switch profile in one tap.', short: 'Profiles',
      body: 'Keep a profile for each kind of job, each with its own résumé. If ApplyKit picked the wrong one, switch: the fields that come from your profile change with it.',
      do: 'Tap <b>Filling as</b> in the dock, then choose <b>Supply Chain</b>.' },
    { title: 'You press Submit.', short: 'Submit',
      body: 'Nothing is sent until you say so. ApplyKit presses the site’s own Submit button, and only when you do.',
      do: 'Press <b>Submit application</b> in the dock.' },
    { title: 'It’s in your history.', short: 'History',
      body: 'Every application you send is saved with what you sent. Open ApplyKit from Chrome’s toolbar to see it. Tip: pin ApplyKit with the puzzle piece <span class="kbd">🧩</span> so it’s always one click away.',
      do: 'Click the <b>ApplyKit icon</b> in the toolbar, top right.' },
  ];
  let lesson = 0, profile = 'ops', dock = 'offer', picker = false, filled = new Set(), edited = new Set();

  // ── The coach ──
  $('lessons').innerHTML = LESSONS.map((l, i) => `<li data-i="${i}"><i>${i + 1}</i>${l.short}</li>`).join('');
  function coach() {
    const l = LESSONS[lesson], done = lesson >= LESSONS.length;
    [...$('lessons').children].forEach((li, i) => { li.className = i < lesson ? 'done' : i === lesson ? 'now' : ''; });
    document.querySelector('.skip').hidden = done;
    $('count').textContent = done ? 'Done' : `Lesson ${lesson + 1} of ${LESSONS.length}`;
    $('kicker').textContent = done ? 'That’s ApplyKit' : `Lesson ${lesson + 1}`;
    $('title').textContent = done ? 'You know how it works.' : l.title;
    $('body').innerHTML = done ? 'Open any job application and the dock is there. Press Fill, read what it wrote, press Submit. Now let’s make it yours: ApplyKit reads your résumé on this computer.' : l.body;
    $('do').innerHTML = done ? '' : l.do; $('do').hidden = done;
    $('actions').innerHTML = done ? '<a class="cta" href="welcome.html#yours">Now, yours →</a><button type="button" class="link" id="again">Do the lesson again</button>'
      : l.next ? `<button type="button" class="cta" id="next">${l.next}</button>` : '';
    $('next')?.addEventListener('click', () => go(lesson + 1));
    $('again')?.addEventListener('click', reset);
    hint();
  }
  // The thing to press next pulses, with a small "here" tag.
  function hint() {
    document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint'));
    const target = lesson === 0 ? '[data-act="fill"]' : lesson === 2 ? (picker ? '[data-pick="chain"]' : '[data-act="chip"]') : lesson === 3 ? '[data-act="submit"]'
      : lesson === 4 ? ($('panel').hidden ? '#tb' : $('win').hidden ? '[data-act="open"]' : '') : '';
    if (target) document.querySelector(target)?.classList.add('hint');
  }
  function go(n) { lesson = n; coach(); if (n < LESSONS.length) $('title').focus({ preventScroll: true }); }

  // ── The page: values go into its own fields ──
  function put(key, v) {
    const box = document.querySelector(`[data-f="${key}"]`); if (!box) return;
    if (key === 'cv') { $('cv-empty').hidden = Boolean(v); $('cv-file').hidden = !v; $('cv-name').textContent = v || ''; }
    else box.querySelector('input,textarea').value = v || '';
    // Scroll the practice page (not the window) to the field, as a real page would.
    if (v) { const pg = $('page'); pg.scrollTo({ top: Math.max(0, box.offsetTop - pg.clientHeight / 2 + box.offsetHeight / 2), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  }
  for (const key of ORDER) document.querySelector(`[data-f="${key}"] input:not([readonly]), [data-f="${key}"] textarea`)?.addEventListener('input', () => edited.add(key));

  // ── The dock ──
  const chev = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const AI = '<span class="ai-mark"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z"/></svg>AI</span>';
  const chip = () => `<button type="button" class="d-chip" data-act="chip" aria-expanded="${picker}" aria-label="Filling as Sam · ${PROFILES[profile].label}. Change profile"><span class="d-av">SR</span><span class="d-who"><small>Filling as</small><b>Sam · ${PROFILES[profile].label}</b></span>${chev}</button>`;
  const ring = p => { const C = 2 * Math.PI * 12; return `<svg class="d-glyph" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="12" fill="none" stroke="#E6ECFB" stroke-width="3.5"/><circle cx="15" cy="15" r="12" fill="none" stroke="#3366F0" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" transform="rotate(-90 15 15)"/></svg>`; };
  const check = '<span class="d-glyph d-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
  const logo = '<span class="d-glyph d-logo" aria-hidden="true">A</span>';
  const tail = '<span class="d-icon" aria-hidden="true">' + chev + '</span><span class="d-icon more" aria-hidden="true">···</span>';
  function render() {
    let sheet = '', bar = '';
    const job = `${JOB} · ${COMPANY}`;
    if (picker) sheet = `<div class="d-sheet-h"><b>Fill as which profile?</b></div><div class="d-picks" role="radiogroup" aria-label="Profiles">${Object.entries(PROFILES).map(([id, p]) =>
      `<button type="button" role="radio" aria-checked="${id === profile}" data-pick="${id}" class="${id === profile ? 'on' : ''}"><i></i><span class="d-av big">SR</span><span class="d-pt"><b>Sam Rivera · ${p.label}</b><small>🇨🇦 Toronto, ON · sam.rivera@example.com</small></span>${p.best ? '<em>Best match</em>' : ''}</button>`).join('')}</div>
      <p class="d-note">Switching updates the fields that come from your profile. Anything you typed stays.</p>`;
    if (dock === 'offer') bar = `${logo}<span class="d-text"><b>Ready to fill</b><small>${esc(job)}</small></span>${chip()}<button type="button" class="d-btn" data-act="fill">Fill</button>${tail}`;
    else if (dock === 'filling') { const p = filled.size / ORDER.length; bar = `${ring(p)}<span class="d-text"><b>Filling · ${Math.round(p * 100)}%</b><small>${filled.has('years') && !filled.has('why') ? 'Writing an answer from Sam’s résumé…' : esc(job)}</small></span>${chip()}${tail}`; }
    else if (dock === 'ready') {
      if (!picker) sheet = `<div class="d-sheet-h row"><b>What ${COMPANY} will receive</b>${chip()}</div><dl class="d-review" tabindex="0" aria-label="Fields and answers">${ORDER.map(k => {
        const v = k === 'cv' ? PROFILES[profile].resume : (document.querySelector(`[data-f="${k}"] input, [data-f="${k}"] textarea`)?.value || '');
        return `<div class="${k === 'why' ? 'is-ai' : ''}"><dt>${k === 'why' && !edited.has('why') ? AI + ' ' : ''}${esc(LABELS[k])}</dt><dd>${esc(v)}</dd></div>`; }).join('')}</dl>
        <p class="d-note">ApplyKit presses ${COMPANY}’s own “Submit application” button, nothing else.</p>`;
      bar = `${check}<span class="d-text"><b>Ready to submit</b><small>${esc(job)}</small></span><button type="button" class="d-btn" data-act="submit">Submit application</button>${tail}`;
    } else if (dock === 'submitting') {
      sheet = `<div class="d-big"><svg viewBox="0 0 84 84" width="84" height="84" aria-hidden="true"><circle cx="42" cy="42" r="36" fill="#F5F8FF" stroke="#E6ECFB" stroke-width="5"/><g class="spin"><path d="M42 6a36 36 0 0 1 36 36" fill="none" stroke="#3366F0" stroke-width="5" stroke-linecap="round"/></g></svg><b>Submitting to ${COMPANY}…</b><small>Pressing the site’s own Submit button</small></div>`;
      bar = `${ring(.3)}<span class="d-text"><b>Submitting…</b><small>Don’t close this tab</small></span>`;
    } else if (dock === 'sent') sheet = `<div class="d-big" role="status"><svg viewBox="0 0 84 84" width="84" height="84" aria-hidden="true"><circle cx="42" cy="42" r="36" fill="#EEFAF4"/><circle class="draw-ring" cx="42" cy="42" r="36" fill="none" stroke="#1FA971" stroke-width="5" stroke-linecap="round" transform="rotate(-90 42 42)"/><path class="draw-check" d="M28 43l10 10 19-21" fill="none" stroke="#1FA971" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg><b>Application sent</b><small>${esc(job)}</small></div>`;
    $('dock').innerHTML = dock === 'gone' ? '' : `<div class="d-card">${sheet ? `<section class="d-sheet">${sheet}</section>` : ''}${bar ? `<div class="d-bar" role="group" aria-label="ApplyKit">${bar}</div>` : ''}</div>`;
    hint();
  }

  // ── What the user does ──
  function fill(onlyProfile) {
    dock = 'filling'; picker = false; render();
    const keys = onlyProfile ? ['cv', 'years', 'why'].filter(k => !edited.has(k)) : ORDER;
    if (!onlyProfile) filled = new Set();
    keys.forEach((k, i) => setTimeout(() => {
      put(k, value(k, profile)); filled.add(k);
      if (i === keys.length - 1) setTimeout(() => { dock = 'ready'; render(); if (lesson === 0) go(1); if (lesson === 2 && onlyProfile) setTimeout(() => go(3), 900); }, 500);
      else render();
    }, (k === 'why' ? 1300 : 0) + i * 260));
  }
  $('dock').addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act, pick = e.target.closest('[data-pick]')?.dataset.pick;
    if (act === 'fill' && dock === 'offer') fill(false);
    else if (act === 'chip' && dock !== 'filling') { picker = !picker; render(); }
    else if (pick) { picker = false; const changed = pick !== profile; profile = pick; if (changed) fill(true); else render(); }
    else if (act === 'submit' && dock === 'ready') {
      if (lesson < 3) { go(3); }
      dock = 'submitting'; render();
      setTimeout(() => { dock = 'sent'; render(); }, 1300);
      setTimeout(() => { dock = 'gone'; render(); go(4); }, 3300);
    }
  });

  // ── History: toolbar icon → side panel → Open ApplyKit → Application history ──
  const HISTORY = [[COMPANY, JOB, 'Today', 'Submitted', 1], ['Harbor & Pine', 'Supply Chain Manager', 'Yesterday', 'Interviewing'], ['Cobalt Freight', 'Operations Lead', 'Mon', 'Submitted'], ['Lakeshore Grocers', 'Distribution Center Manager', 'Nov 28', 'Offer']];
  $('tb').addEventListener('click', () => {
    if (lesson < 4) return;
    $('panel').innerHTML = `<div class="p-head"><span class="d-glyph d-logo">A</span><b>ApplyKit</b><button type="button" class="p-open" data-act="open" title="Open ApplyKit"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>Open ApplyKit</button></div>
      <div class="p-ok"><span class="d-glyph d-check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div><b>Submitted to ${COMPANY}</b><small>Saved to History</small></div></div>
      <p class="p-note">The side panel shows how far filling got on the page you’re on. Everything else lives in the ApplyKit window.</p>`;
    $('panel').hidden = false; $('do').innerHTML = 'Now press <b>Open ApplyKit</b> at the top of the side panel.'; hint();
  });
  $('panel').addEventListener('click', e => {
    if (!e.target.closest('[data-act="open"]')) return;
    $('win').innerHTML = `<nav class="w-side"><div class="w-brand"><span class="d-glyph d-logo">A</span>ApplyKit</div><span>Profiles</span><span>Common Q&amp;A</span><span>Learned Q&amp;A</span><span>Job-site logins</span><span class="on">Application history</span></nav>
      <div class="w-main"><h4>Application history</h4><div class="w-week"><div><b>This week</b><small>4 of 5 applications</small></div><span class="w-goal"><i></i></span></div>
      <ul>${HISTORY.map(([co, job, day, st, fresh], i) => `<li class="${fresh ? 'fresh' : ''}" style="--i:${i}"><span class="w-logo l${i}">${co[0]}</span><span class="w-what"><b>${esc(co)}</b><small>${esc(job)}</small></span><span class="w-day">${day}</span><span class="w-pill ${st.toLowerCase()}">${st}</span></li>`).join('')}</ul></div>`;
    $('win').hidden = false; $('panel').hidden = true; hint();
    setTimeout(() => go(5), 1400);
  });

  function reset() {
    lesson = 0; profile = 'ops'; dock = 'offer'; picker = false; filled = new Set(); edited = new Set();
    for (const k of ORDER) put(k, ''); $('panel').hidden = true; $('win').hidden = true; $('page').scrollTop = 0;
    render(); coach();
  }
  reset();
})();
