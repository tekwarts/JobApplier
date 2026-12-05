// JobFiller 3.0 pipeline model: stages, follow-ups, "Up next" ranking and Find. Pure functions over stored
// applications, so the Companion, the Library board and the Node tests share one set of rules.
// Stored status values stay as 2.x wrote them ('In progress', 'Submitted', …); only the words people see changed.
(() => {
  const STAGES = [
    { status: 'In progress', id: 'started', label: 'Started' },
    { status: 'Submitted', id: 'applied', label: 'Applied' },
    { status: 'Interview', id: 'interviewing', label: 'Interviewing' },
    { status: 'Offer', id: 'offer', label: 'Offer' }
  ];
  const ENDS = [{ status: 'Rejected', id: 'closed', label: 'Closed' }, { status: 'Withdrawn', id: 'withdrawn', label: 'Withdrawn' }];
  const ALL = [...STAGES, ...ENDS];
  const FOLLOW_UP_DAYS = 7, SNOOZE_DAYS = 3, STALE_DAYS = 2, DAY = 864e5;
  const NOT_A_JOB = /^(?:recaptcha|hcaptcha|warmup page|are you still with us\??|session (?:expired|timeout)|(?:career opportunities: )?(?:create (?:an )?account|sign in|log in|login|register)|enter your information|verify (?:your )?(?:email|identity))$/i;

  const stageOf = status => ALL.find(s => s.status === status) || STAGES[0];
  const label = status => stageOf(status).label;
  const isJob = a => Boolean(a) && !NOT_A_JOB.test(String(a.jobTitle || '').trim());
  const isOpen = a => STAGES.some(s => s.status === a.status);

  // Local calendar days as YYYY-MM-DD; parsing a bare day at noon avoids time-zone edge flips.
  const dayKey = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const parseDay = v => { if (!v) return null; const s = String(v); const d = new Date(s.length <= 10 ? s + 'T12:00:00' : s); return isNaN(d) ? null : d; };
  const daysSince = (v, now = new Date()) => { const d = parseDay(v); return d ? Math.floor((startOf(now) - startOf(d)) / DAY) : null; };
  const startOf = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const weekStart = (now = new Date()) => { const x = new Date(now); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dayKey(x); };
  const addDays = (now, n) => { const x = new Date(now); x.setDate(x.getDate() + n); return dayKey(x); };
  const snoozed = (a, now) => Boolean(a.snoozedUntil) && a.snoozedUntil > dayKey(now);

  // Applied 7+ days ago (or followed up 7+ days ago), no reply, not snoozed.
  function followUpDue(a, now = new Date()) {
    if (!isJob(a) || a.status !== 'Submitted' || !a.appliedAt || snoozed(a, now)) return false;
    const since = [a.appliedAt, a.followedUpAt].filter(Boolean).sort().pop();
    return daysSince(since, now) >= FOLLOW_UP_DAYS;
  }
  // Started 2+ days ago and never sent.
  function staleStart(a, now = new Date()) {
    if (!isJob(a) || a.status !== 'In progress' || snoozed(a, now)) return false;
    const d = daysSince(a.startedAt || a.updatedAt, now);
    return d !== null && d >= STALE_DAYS;
  }

  // Pure updates: each returns a new applications array and leaves the input untouched (Undo keeps the old one).
  function update(apps, id, change, now = new Date()) {
    return (apps || []).map(a => { if (a.id !== id) return a; const next = { ...a }; change(next); next.updatedAt = new Date(now).toISOString(); return next; });
  }
  const move = (apps, id, status, now = new Date()) => update(apps, id, a => {
    a.status = status;
    if (status !== 'In progress' && !a.appliedAt) a.appliedAt = dayKey(now);
    if (status !== 'Submitted') delete a.snoozedUntil;
  }, now);
  const markFollowedUp = (apps, id, now = new Date()) => update(apps, id, a => { a.followedUpAt = dayKey(now); delete a.snoozedUntil; }, now);
  const snooze = (apps, id, now = new Date(), days = SNOOZE_DAYS) => update(apps, id, a => { a.snoozedUntil = addDays(now, days); }, now);
  const discard = (apps, id) => (apps || []).filter(a => a.id !== id);
  // ⌥→ / ⌥←: one stage forward or back along the four forward stages; an ended application re-enters at Applied.
  function step(status, dir) {
    const i = STAGES.findIndex(s => s.status === status);
    if (i < 0) return dir > 0 ? 'Submitted' : null;
    const j = i + (dir > 0 ? 1 : -1);
    return j >= 0 && j < STAGES.length ? STAGES[j].status : null;
  }

  function counts(apps, now = new Date()) {
    const jobs = (apps || []).filter(isJob), wk = weekStart(now), by = {};
    for (const s of ALL) by[s.id] = jobs.filter(a => a.status === s.status).length;
    return { ...by, total: jobs.length, week: jobs.filter(a => a.appliedAt && a.appliedAt >= wk && !['In progress', 'Withdrawn'].includes(a.status)).length,
      followUps: jobs.filter(a => followUpDue(a, now)).length };
  }

  // One ranked list of what needs the user (R-UN-1…3). tabs: [{ tabId, windowId, url, title, status }] from the open
  // application tabs (status is the content script's auto-status report). Lower rank first; ties go to the oldest.
  function upNext({ tabs = [], apps = [], pending = [] } = {}, now = new Date()) {
    const items = [], tabUrls = new Set();
    for (const t of tabs) {
      const s = t.status || {}, n = (s.items || []).length, company = s.company || host(t.url);
      if (t.url) tabUrls.add(stripUrl(t.url));
      if (n) items.push({ kind: 'tab-needs', rank: 0, key: 'tab:' + t.tabId, tabId: t.tabId, windowId: t.windowId, company, title: company, subtitle: `${n} need${n === 1 ? 's' : ''} you${s.jobTitle ? ' · ' + s.jobTitle : ''}`, primary: 'Go', age: 0 });
      else if (s.kind === 'ready' && s.primary?.final) items.push({ kind: 'tab-ready', rank: 1, key: 'tab:' + t.tabId, tabId: t.tabId, windowId: t.windowId, company, title: company, subtitle: 'Ready to send' + (s.jobTitle ? ' · ' + s.jobTitle : ''), primary: 'Go', age: 0 });
      else if (s.kind === 'offer') items.push({ kind: 'tab-offer', rank: 1, key: 'tab:' + t.tabId, tabId: t.tabId, windowId: t.windowId, company, title: company, subtitle: 'Not filled yet' + (s.jobTitle ? ' · ' + s.jobTitle : ''), primary: 'Go', age: 0 });
    }
    for (const a of apps) {
      if (followUpDue(a, now)) {
        const d = daysSince([a.appliedAt, a.followedUpAt].filter(Boolean).sort().pop(), now);
        items.push({ kind: 'follow-up', rank: 2, key: 'fu:' + a.id, appId: a.id, url: a.url, company: a.company, title: a.company || 'Application', subtitle: `${a.followedUpAt ? 'Followed up' : 'Applied'} ${d} days ago · no reply`, primary: 'Done', age: d });
      } else if (staleStart(a, now) && !(a.url && tabUrls.has(stripUrl(a.url)))) {
        const d = daysSince(a.startedAt || a.updatedAt, now);
        items.push({ kind: 'stale', rank: 3, key: 'st:' + a.id, appId: a.id, url: a.url, company: a.company, title: a.company || 'Application', subtitle: `Started ${d === 1 ? 'yesterday' : d + ' days ago'}${a.jobTitle ? ' · ' + a.jobTitle : ''}`, primary: a.url ? 'Finish' : 'Open', age: d });
      }
    }
    if (pending.length) items.push({ kind: 'answers', rank: 4, key: 'answers', title: `${pending.length} answer${pending.length === 1 ? '' : 's'} to keep`, subtitle: String(pending[0].question || '').slice(0, 90), primary: 'Review', age: 0 });
    return items.sort((a, b) => a.rank - b.rank || b.age - a.age);
  }
  const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const stripUrl = url => String(url || '').replace(/[?#].*$/, '').replace(/\/(apply|application)(\/.*)?$/i, '').replace(/\/$/, '');

  // Find (R-FD-1): details, résumé facts, saved answers and applications in one ranked list.
  function index({ profile, answers = [], apps = [] } = {}) {
    const out = [], p = profile || {};
    const add = (group, label, value, extra = {}) => { if (value && String(value).trim()) out.push({ group, label, value: String(value).trim(), ...extra }); };
    const name = [p.firstName, p.lastName].filter(Boolean).join(' ');
    add('Details', 'Name', name); add('Details', 'Email', p.email); add('Details', 'Phone', p.phone);
    add('Details', 'LinkedIn', p.linkedin); add('Details', 'GitHub', p.github); add('Details', 'Website', p.portfolio);
    add('Details', 'Address', [p.address, p.city, p.state, p.postalCode, p.country].filter(Boolean).join(', '));
    add('Details', 'Bio', p.summary);
    for (const w of p.workHistory || []) add('Résumé', [w.title, w.company].filter(Boolean).join(' · '), [w.title, w.company, [w.startDate, w.current ? 'Present' : w.endDate].filter(Boolean).join(' – ')].filter(Boolean).join(', '), { keywords: (w.technologies || []).join(' ') });
    for (const e of p.education || []) add('Résumé', [e.degree, e.school].filter(Boolean).join(' · '), [e.degree, e.fieldOfStudy, e.school].filter(Boolean).join(', '));
    for (const line of p.technicalSkills || []) add('Résumé', String(line).split(':')[0].slice(0, 40), String(line).includes(':') ? String(line).split(':').slice(1).join(':').trim() : line);
    for (const a of answers) add('Answers', a.question, a.answer);
    for (const a of apps.filter(isJob)) out.push({ group: 'Applications', label: a.company || 'Application', value: [a.jobTitle, label(a.status)].filter(Boolean).join(' · '), appId: a.id, open: true });
    return out;
  }
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function search(entries, query, limit = 30) {
    const words = fold(query).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const scored = [];
    for (const e of entries) {
      const lab = fold(e.label), hay = lab + ' ' + fold(e.value) + ' ' + fold(e.keywords);
      if (!words.every(w => hay.includes(w))) continue;
      scored.push({ e, s: words.reduce((n, w) => n + (lab.startsWith(w) ? 3 : lab.includes(w) ? 2 : 1), 0) });
    }
    const order = ['Details', 'Résumé', 'Answers', 'Applications'];
    return scored.sort((a, b) => order.indexOf(a.e.group) - order.indexOf(b.e.group) || b.s - a.s).slice(0, limit).map(x => x.e);
  }

  // A stable colour per company, shared by every surface.
  const TILE_COLORS = ['#2d6a4f', '#6e56cf', '#b45309', '#0e7490', '#be185d', '#1d4ed8', '#7c2d12', '#4d7c0f', '#9333ea', '#0f766e'];
  const tileColor = name => TILE_COLORS[[...String(name || '?')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TILE_COLORS.length];
  function relative(v, now = new Date()) {
    const d = daysSince(v, now); if (d === null) return '';
    if (d <= 0) return 'Today'; if (d === 1) return 'Yesterday'; if (d < 7) return `${d} days ago`;
    const x = parseDay(v); return x.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: x.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' });
  }

  const api = { STAGES, ENDS, ALL, FOLLOW_UP_DAYS, SNOOZE_DAYS, STALE_DAYS, stageOf, label, isJob, isOpen, dayKey, daysSince, weekStart, followUpDue, staleStart,
    move, markFollowedUp, snooze, discard, step, counts, upNext, index, search, tileColor, relative, host };
  globalThis.ApplyKitPipeline = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
