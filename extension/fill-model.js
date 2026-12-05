// JobFiller 4.0 fill model: the pure rules behind the Fill panel and the Résumé workspace. No DOM, no Chrome APIs.
//
//   chip(source)            → where a filled value came from: résumé · profile · rule · guess · you · missing
//   ledger(status)          → a page's fields grouped for the Fill panel (needs you, check, then by source)
//   fit(profile, …)         → how well a résumé fits a job title, with ✓/✗ reasons (uses profile-match.js)
//   diff(a, b)              → what changes between two résumés, section by section
//   impact(answers, a, b)   → which values already on the page would change if you switched from a to b
//   readiness(profile)      → how much of a typical application form this résumé can fill, and what's missing
(() => {
  const Match = globalThis.ApplyKitProfileMatch || (typeof require === 'function' ? require('./profile-match.js') : null);

  // ── source chips ──
  const CHIPS = {
    resume: { kind: 'resume', label: 'Résumé' },
    profile: { kind: 'profile', label: 'Profile' },
    rule: { kind: 'rule', label: 'Rule' },
    guess: { kind: 'guess', label: 'Guess' },
    you: { kind: 'you', label: 'You' },
    missing: { kind: 'missing', label: 'Missing' },
  };
  // The content script describes sources in words (auto-bootstrap.js SOURCES); each maps to one chip.
  function chip(source) {
    const s = String(source || '').toLowerCase();
    if (!s) return CHIPS.missing;
    if (/typed by you/.test(s)) return CHIPS.you;
    if (/default salary|best guess|typical figure/.test(s)) return CHIPS.guess;
    if (/r[ée]sum[ée]|work history|education|experience|skills/.test(s)) return CHIPS.resume;
    if (/profile|address|location|links/.test(s)) return CHIPS.profile;
    return CHIPS.rule; // saved answers, preferences, authorization, privacy defaults, consent
  }
  const GROUP_ORDER = ['resume', 'profile', 'rule', 'guess', 'you'];
  const GROUP_LABEL = { resume: 'From your résumé', profile: 'From your profile', rule: 'From saved answers and rules', guess: 'Guesses', you: 'Typed by you' };
  const clean = s => String(s || '').replace(/^[\s*✱]+|[\s*✱]+$/g, '').trim();

  // status: the content script's applykit:auto-status reply.
  function ledger(status) {
    const s = status || {}, items = s.items || [];
    const needs = items.filter(i => i.level === 'needs').map(i => ({ id: i.id, label: clean(i.label), chip: CHIPS.missing }));
    const check = items.filter(i => i.level !== 'needs').map(i => ({ id: i.id, label: clean(i.label), value: i.value || '', why: i.provenance || '', chip: CHIPS.guess }));
    // Required fields still empty that the review sheet doesn't list (e.g. before a fill finishes).
    const seen = new Set([...needs, ...check].map(r => r.label.toLowerCase()));
    for (const r of s.review || []) {
      const label = clean(r.label);
      if (!r.required || !label || seen.has(label.toLowerCase())) continue;
      seen.add(label.toLowerCase()); needs.push({ index: r.index, label, chip: CHIPS.missing, review: true });
    }
    const groups = new Map();
    for (const a of s.answers || []) {
      const c = chip(a.source), label = clean(a.label);
      if (!label || seen.has(label.toLowerCase())) continue;
      if (!groups.has(c.kind)) groups.set(c.kind, []);
      groups.get(c.kind).push({ index: a.index, label, value: String(a.value ?? ''), source: a.source, chip: c, rememberable: Boolean(a.rememberable) });
    }
    const ordered = GROUP_ORDER.filter(k => groups.has(k)).map(k => ({ kind: k, label: GROUP_LABEL[k], rows: groups.get(k) }));
    const filled = Math.max(Number(s.filled) || 0, ordered.reduce((n, g) => n + g.rows.length, 0));
    return { needs, check, groups: ordered, counts: { filled, needs: needs.length, check: check.length } };
  }

  // ── fit ──
  const FAMILY = { ai: 'AI / ML', data: 'Data', fullstack: 'Full-stack', backend: 'Backend', frontend: 'Front-end', infra: 'Infrastructure', mobile: 'Mobile', qa: 'QA', security: 'Security', embedded: 'Embedded', product: 'Product', design: 'Design', support: 'Support' };
  const NEAR = { fullstack: ['backend', 'frontend'], backend: ['fullstack'], frontend: ['fullstack'], data: ['ai'], ai: ['data'], infra: ['backend'] };
  const famsOf = p => { const r = Match.families(String(p?.name || '').replace(/\.(pdf|docx?)$/i, '')); return r.size ? r : Match.families(p?.jobTitle); };
  const shortName = p => Match.role(p) || p?.jobTitle || 'Résumé';

  // → { level: best|good|fair|weak|unknown, label, reasons: [{ ok: true|false|null, text }] }
  function fit(profile, profiles, title, history = []) {
    if (!profile) return { level: 'unknown', label: '', reasons: [] };
    const job = Match.families(title);
    if (!String(title || '').trim() || !job.size) return { level: 'unknown', label: '', reasons: title ? [{ ok: null, text: `“${title}” doesn't name a specialty, so any résumé fits` }] : [] };
    const ranked = Match.rank(profiles || [profile], title, history), me = ranked.find(r => r.profile.id === profile.id) || Match.rank([profile], title, history)[0];
    const mine = famsOf(profile), reasons = [];
    for (const f of job) {
      if (mine.has(f)) reasons.push({ ok: true, text: `${FAMILY[f] || f} role, and this résumé is built for it` });
      else if ((NEAR[f] || []).some(n => mine.has(n))) reasons.push({ ok: null, text: `${FAMILY[f] || f} role: close to what this résumé covers` });
      else {
        const other = (profiles || []).find(p => p.id !== profile.id && famsOf(p).has(f));
        reasons.push({ ok: false, text: `${FAMILY[f] || f} role${other ? `: ${shortName(other)} covers it` : ': no résumé is built for it'}` });
      }
    }
    for (const f of mine) if (!job.has(f) && !(NEAR[f] || []).some(n => job.has(n))) reasons.push({ ok: false, text: `Built for ${FAMILY[f] || f}, which this job doesn't mention` });
    if (me?.votes) reasons.push({ ok: true, text: `You sent it for similar roles before` });
    const top = ranked[0], isTop = top && top.profile.id === profile.id && (!ranked[1] || top.score - ranked[1].score >= 1);
    // The label follows the title fit (me.base), so it never contradicts the ✓/✕ reasons; your habit only lifts a weak fit to "Your usual".
    const level = isTop && me.base >= 2 ? 'best' : me.base >= 2 ? 'good' : me.base >= 1 ? 'fair' : me.learned >= 1.5 ? 'usual' : 'weak';
    // A plain fact for the line under the résumé: what the job is and what the résumé was written for. Never a verdict.
    const lower = f => ({ ai: 'AI', qa: 'QA', fullstack: 'full-stack', frontend: 'front-end' }[f] || (FAMILY[f] || f).toLowerCase());
    const jobWords = [...job].map(lower).join(' and '), mineWords = [...mine].map(lower).join(' and ');
    const summary = level === 'best' ? `Best match for this ${jobWords} role` : level === 'good' ? `Written for ${jobWords} roles` : level === 'fair' ? `Close to this ${jobWords} role` : level === 'usual' ? 'What you usually send for roles like this' : mineWords ? `Written for ${mineWords} roles` : `Not written for ${jobWords} roles`;
    return { level, label: { best: 'Best match', good: 'Good fit', fair: 'Fair fit', usual: 'Your usual', weak: 'Other role' }[level], summary, reasons };
  }

  // ── diff ──
  const norm = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  // "Languages: Python, SQL" lines (string or array) → ["Python", "SQL"].
  const skills = p => [...new Set((Array.isArray(p?.technicalSkills) ? p.technicalSkills : [p?.technicalSkills || '']).flatMap(line => String(line).split(/\n+/))
    .flatMap(line => line.replace(/^\s*[^:,]{2,30}:\s*/, '').split(/[,;]+/)).map(s => s.trim()).filter(Boolean))];
  const entryKey = (kind, e) => norm(kind === 'work' ? `${e.company}|${e.title}` : `${e.school}|${e.degree}`).toLowerCase();
  const entryName = (kind, e) => kind === 'work' ? [e.title, e.company].filter(Boolean).join(' · ') : [e.degree, e.school].filter(Boolean).join(' · ');
  const entryText = e => norm(e.description || (Array.isArray(e.bullets) ? e.bullets.join(' ') : ''));
  const SCALARS = [['jobTitle', 'Headline'], ['summary', 'Summary']];
  const SHARED = [['firstName', 'First name'], ['lastName', 'Last name'], ['email', 'Email'], ['phone', 'Phone'], ['city', 'City'], ['country', 'Country'], ['linkedin', 'LinkedIn'], ['github', 'GitHub'], ['portfolio', 'Website']];

  // → [{ section, label, kind: changed|added|removed, from, to, added?, removed? }]
  function diff(a, b, files = {}) {
    const out = [];
    for (const [k, label] of SCALARS) if (norm(a?.[k]) !== norm(b?.[k])) out.push({ section: label, label, kind: !norm(a?.[k]) ? 'added' : !norm(b?.[k]) ? 'removed' : 'changed', from: norm(a?.[k]), to: norm(b?.[k]) });
    const sa = skills(a), sb = skills(b), la = new Set(sa.map(s => s.toLowerCase())), lb = new Set(sb.map(s => s.toLowerCase()));
    const plus = sb.filter(s => !la.has(s.toLowerCase())), minus = sa.filter(s => !lb.has(s.toLowerCase()));
    if (plus.length || minus.length) out.push({ section: 'Skills', label: 'Skills', kind: 'changed', added: plus, removed: minus, from: sa.join(', '), to: sb.join(', ') });
    for (const [kind, field, section] of [['work', 'workHistory', 'Experience'], ['education', 'education', 'Education']]) {
      const ea = a?.[field] || [], eb = b?.[field] || [], mb = new Map(eb.map(e => [entryKey(kind, e), e])), ma = new Map(ea.map(e => [entryKey(kind, e), e]));
      for (const e of ea) {
        const other = mb.get(entryKey(kind, e));
        if (!other) out.push({ section, label: entryName(kind, e), kind: 'removed', from: entryText(e), to: '' });
        else if (entryText(e) !== entryText(other) || norm(e.startDate) !== norm(other.startDate) || norm(e.endDate) !== norm(other.endDate)) out.push({ section, label: entryName(kind, e), kind: 'changed', from: entryText(e), to: entryText(other) });
      }
      for (const e of eb) if (!ma.has(entryKey(kind, e))) out.push({ section, label: entryName(kind, e), kind: 'added', from: '', to: entryText(e) });
    }
    const fa = files[a?.id] ?? a?.resumeId ?? '', fb = files[b?.id] ?? b?.resumeId ?? '';
    if (fa !== fb) out.push({ section: 'File', label: 'Attached file', kind: 'changed', from: files.names?.[fa] || (fa ? 'A file' : 'None'), to: files.names?.[fb] || (fb ? 'A file' : 'None') });
    for (const [k, label] of SHARED) if (norm(a?.[k]) !== norm(b?.[k])) out.push({ section: 'Contact', label, kind: 'changed', from: norm(a?.[k]), to: norm(b?.[k]) });
    return out;
  }

  // Values a résumé could have put on a page: normalized text → the fields that hold it.
  function values(p) {
    const out = new Map(), add = (v, label) => { const n = norm(v).toLowerCase(); if (n.length < 2) return; if (!out.has(n)) out.set(n, new Set()); out.get(n).add(label); };
    for (const [k, label] of [...SCALARS, ...SHARED]) add(p?.[k], label);
    add(skills(p).join(', '), 'Skills');
    for (const e of p?.workHistory || []) { add(e.title, 'Job title'); add(e.company, 'Company'); add(e.description, 'Experience'); }
    for (const e of p?.education || []) { add(e.school, 'School'); add(e.degree, 'Degree'); add(e.fieldOfStudy, 'Field of study'); }
    return out;
  }
  // What résumé p holds for a field label from values(): used to say "before → after".
  function valueAt(p, key) {
    const own = [...SCALARS, ...SHARED].find(([, l]) => l === key); if (own) return norm(p?.[own[0]]);
    const w = (p?.workHistory || [])[0] || {}, e = (p?.education || [])[0] || {};
    return norm({ Skills: skills(p).join(', '), 'Job title': w.title, Company: w.company, Experience: w.description, School: e.school, Degree: e.degree, 'Field of study': e.fieldOfStudy }[key]);
  }
  // answers: status.answers → [{ label, from, to }]. A value on the page changes when the field that held it in résumé a
  // holds something else in résumé b. What you typed yourself never changes.
  function impact(answers, a, b) {
    const va = values(a), vb = values(b), out = [];
    for (const x of answers || []) {
      if (/typed by you/i.test(x.source || '')) continue;
      const n = norm(x.value).toLowerCase();
      if (!n || !va.has(n)) continue;
      const key = [...va.get(n)].find(k => !vb.get(n)?.has(k));
      if (key) out.push({ label: clean(x.label), from: norm(x.value), to: valueAt(b, key) || '(empty)' });
    }
    return out;
  }

  // A pasted job description: which skills it asks for, and which of them each résumé lists. Skills come from your résumés
  // (so "Go" only counts when one of your résumés says Go), matched as whole words.
  function keywords(text, profiles) {
    const t = ' ' + String(text || '').toLowerCase().replace(/\s+/g, ' ') + ' ';
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const all = [...new Map((profiles || []).flatMap(skills).map(k => [k.toLowerCase(), k])).values()];
    const asked = all.filter(k => k.length > 1 && new RegExp('(^|[^a-z0-9+#.])' + esc(k.toLowerCase()) + '($|[^a-z0-9+#])').test(t));
    // "Apache Kafka" on a résumé covers "Kafka" in the posting, and the other way round.
    const word = (big, small) => new RegExp('(^|[^a-z0-9+#])' + esc(small) + '($|[^a-z0-9+#])').test(big);
    const covers = (mine, k) => mine.some(m => m === k || word(m, k) || word(k, m));
    const uniq = [...new Map(asked.map(k => [k.toLowerCase(), k])).values()].filter((k, i, all) => !all.some((o, j) => j !== i && o.length > k.length && word(o.toLowerCase(), k.toLowerCase())));
    return { asked: uniq, by: Object.fromEntries((profiles || []).map(p => { const mine = skills(p).map(k => k.toLowerCase()); return [p.id, { has: uniq.filter(k => covers(mine, k.toLowerCase())), lacks: uniq.filter(k => !covers(mine, k.toLowerCase())) }]; })) };
  }

  // ── readiness ──
  const NEEDS = [['firstName', 'First name'], ['lastName', 'Last name'], ['email', 'Email'], ['phone', 'Phone'], ['city', 'City'], ['country', 'Country'], ['linkedin', 'LinkedIn'], ['jobTitle', 'Headline'], ['summary', 'Summary']];
  function readiness(p, hasFile) {
    if (!p) return { pct: 0, missing: [] };
    const missing = NEEDS.filter(([k]) => !norm(p[k])).map(([, l]) => l);
    if (!(p.workHistory || []).length) missing.push('Experience');
    else if ((p.workHistory || []).some(e => !e.startDate)) missing.push('Start dates in Experience');
    if (!(p.education || []).length) missing.push('Education');
    if (!skills(p).length) missing.push('Skills');
    if (hasFile === false) missing.push('Résumé file');
    const total = NEEDS.length + 3 + (hasFile === undefined ? 0 : 1);
    return { pct: Math.round(100 * (total - missing.length) / total), missing };
  }

  const api = { chip, ledger, fit, diff, impact, keywords, readiness, skills, CHIPS };
  globalThis.ApplyKitFillModel = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
