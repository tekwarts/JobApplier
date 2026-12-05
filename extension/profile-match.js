// Chooses the résumé version (profile) for a job, and says why. JobFiller 3.1.
//
// Order of decision (first that applies wins):
//   1. picked    — you chose a version for this job (in the Capsule, the side panel, or the ⋯ menu)
//   2. same-job  — this job was already started or sent with a version (multi-step flows, reloads, coming back later)
//   3. match     — the job title names a specialty one version is built for ("LLM Engineer" → AI Engineer),
//                  plus what you did before for similar titles (learned from your picks and what you sent)
//   4. default   — your default version
//
// Titles and profile roles are reduced to role *families* (AI, backend, fullstack, data, infra, …), so "Machine
// Learning", "ML", "LLM" and "Applied AI" all mean the same thing. Seniority and filler words never decide.
(() => {
  const FAMILIES = [
    ['ai', /\b(?:ai|a\.i\.|ml|machine learning|deep learning|llms?|genai|gen ai|generative ai|nlp|natural language|computer vision|mlops|ai\/ml|ml\/ai|applied ai|applied scientist|research engineer|artificial intelligence|agents?|agentic|rag)\b/],
    ['data', /\b(?:data|analytics|etl|elt|warehouse|warehousing|bi|business intelligence|big data|data platform|analytics engineer|data scientist|data science)\b/],
    ['fullstack', /\b(?:full[\s-]?stack|fullstack|multi[\s-]?stack|multistack|end[\s-]?to[\s-]?end engineer)\b/],
    ['backend', /\b(?:back[\s-]?end|backend|server[\s-]?side|apis?|distributed systems?|microservices?|java|golang|go developer|python developer|node(?:\.js)? developer|payments?|embedded finance)\b/],
    ['frontend', /\b(?:front[\s-]?end|frontend|ui|ux engineer|react|angular|vue|web developer|design systems?|javascript developer|typescript developer)\b/],
    ['infra', /\b(?:devops|dev ops|sre|site reliability|reliability|infrastructure|infra|platform engineer|cloud engineer|production engineer|kubernetes|systems engineer)\b/],
    ['mobile', /\b(?:mobile|ios|android|swift developer|kotlin developer|react native|flutter)\b/],
    ['qa', /\b(?:qa|quality assurance|quality engineer|test engineer|software test|sdet|test automation|automation engineer|tester)\b/],
    ['security', /\b(?:security|appsec|application security|infosec|cyber)\b/],
    ['embedded', /\b(?:embedded systems?|firmware|robotics|hardware)\b/],
    ['product', /\b(?:product manager|product owner|program manager|technical program)\b/],
    ['design', /\b(?:product designer|ux designer|ui designer|visual designer)\b/],
    ['support', /\b(?:customer support|support representative|customer success|help desk|support specialist)\b/],
  ];
  // A fullstack version is a fair (not perfect) fit for a backend or frontend role, and the other way round.
  const NEAR = { fullstack: ['backend', 'frontend'], backend: ['fullstack'], frontend: ['fullstack'], data: ['ai'], ai: ['data'], infra: ['backend'] };
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[_|·–—]+/g, ' ');
  function families(text) {
    const t = ' ' + fold(text).replace(/\s+/g, ' ') + ' ', out = new Set();
    for (const [name, re] of FAMILIES) if (re.test(t)) out.add(name);
    // Product names that end in AI ("BrazeAI", "OpenAI-powered") are AI roles too.
    if (/[a-z]AI\b/.test(String(text || ''))) out.add('ai');
    // "Fullstack" also says backend/frontend words; the family is enough.
    if (out.has('fullstack')) { out.delete('backend'); out.delete('frontend'); }
    // A "Data Scientist"/"ML data" title is AI-led when both appear only through ML words.
    return out;
  }
  // "Backend Engineer-Eddie Li-Canada PR.pdf" → "Backend Engineer"; "Data / ML Engineer (Data/ML)" keeps its slash.
  const role = p => String(p?.name || '').replace(/\.(pdf|docx?)$/i, '').split(/\s*[-–—|·]\s*/)[0].trim();
  // The whole name counts (person names and places never name a family); the profile's job title is the fallback.
  const profileFamilies = p => { const r = families(String(p?.name || '').replace(/\.(pdf|docx?)$/i, '')); return r.size ? r : families(p?.jobTitle); };

  // Evidence from your own history: what you picked or sent for titles with the same families.
  // history: [{ title, profileId, kind: 'pick' | 'sent', at }]. Picks count double; recent ones count more.
  function votes(history, jobFams, now = Date.now()) {
    const key = [...jobFams].sort().join('+'), by = new Map();
    for (const h of history || []) {
      if (!h || !h.profileId) continue;
      if ([...families(h.title)].sort().join('+') !== key) continue;
      const ageDays = Math.max(0, (now - (Date.parse(h.at) || now)) / 864e5);
      const w = (h.kind === 'pick' ? 2 : 1) * (ageDays > 120 ? 0.5 : 1);
      by.set(h.profileId, (by.get(h.profileId) || 0) + w);
    }
    return by;
  }

  // Returns every profile with a score and the reasons behind it, best first.
  function rank(profiles, jobTitle, history = [], now = Date.now()) {
    const job = families(jobTitle), learned = votes(history, job, now), total = [...learned.values()].reduce((a, b) => a + b, 0);
    return (profiles || []).map(profile => {
      const mine = profileFamilies(profile), why = [];
      let s = 0;
      for (const f of job) {
        if (mine.has(f)) { s += 3; why.push(f); }
        else if ((NEAR[f] || []).some(n => mine.has(n))) s += 1;
      }
      // A version built for a specialty the job doesn't mention fits a little worse (AI Fullstack for a plain Fullstack role).
      for (const f of mine) if (!job.has(f) && !(NEAR[f] || []).some(n => job.has(n))) s -= 1;
      // Learned: up to +3 for the version you chose most often for this kind of title.
      const v = learned.get(profile.id) || 0, share = total ? v / total : 0, bonus = total >= 1 ? Math.min(3, 3 * share * Math.min(1, total / 2)) : 0;
      return { profile, score: s + bonus, base: s, learned: bonus, votes: v, why };
    }).sort((a, b) => b.score - a.score);
  }

  // The clear winner for this title, or null. Needs a real reason (score ≥ 2) and a margin over the runner-up.
  function best(profiles, jobTitle, history = [], now) {
    if (!String(jobTitle || '').trim()) return null;
    const ranked = rank(profiles, jobTitle, history, now);
    // A real fit (score ≥ 2), or a clear habit of yours for titles like this one.
    if (!ranked.length || !(ranked[0].score >= 2 || ranked[0].learned >= 1.5 && ranked[0].score > -1)) return null;
    if (ranked[1] && ranked[0].score - ranked[1].score < 1) return null;
    return ranked[0];
  }

  const label = { ai: 'AI', data: 'data', fullstack: 'full-stack', backend: 'backend', frontend: 'front-end', infra: 'infrastructure', mobile: 'mobile', qa: 'QA', security: 'security', embedded: 'embedded', product: 'product', design: 'design', support: 'support' };
  // decide({ profiles, defaultId, title, jobKey, pick, applications, picks }) → { profile, reason, detail }.
  // applications: stored history; picks: [{ title, profileId, at }] you chose explicitly.
  function decide({ profiles = [], defaultId = '', title = '', jobKey = '', pick = null, applications = [], picks = [], automatic = true, now = Date.now() } = {}) {
    const byId = id => profiles.find(p => p.id === id) || null;
    const fallback = byId(defaultId) || (profiles.length === 1 ? profiles[0] : profiles[0] || null);
    if (pick && byId(pick)) return { profile: byId(pick), reason: 'picked', detail: 'You chose it for this job' };
    if (jobKey) {
      const same = applications.find(a => (a.key === jobKey || (a.keys || []).includes(jobKey)) && byId(a.profileId));
      if (same) return { profile: byId(same.profileId), reason: 'same-job', detail: same.appliedAt ? 'Sent with it before' : 'Started with it' };
    }
    if (automatic && profiles.length > 1 && title) {
      const history = [...picks.map(p => ({ ...p, kind: 'pick' })),
        ...applications.filter(a => a.profileId && a.jobTitle && a.status && a.status !== 'In progress' && a.status !== 'Withdrawn').map(a => ({ title: a.jobTitle, profileId: a.profileId, kind: 'sent', at: a.appliedAt || a.updatedAt }))];
      const top = best(profiles, title, history, now);
      if (top && (!fallback || top.profile.id !== fallback.id || top.base > 0)) {
        const learnedLed = top.learned > 0 && top.base <= 0;
        const fams = top.why.map(f => label[f] || f);
        return { profile: top.profile, reason: learnedLed ? 'learned' : 'match',
          detail: learnedLed ? 'What you usually send for roles like this' : `Best fit for this ${fams.length ? fams.join(' + ') + ' ' : ''}role` };
      }
    }
    return { profile: fallback, reason: 'default', detail: 'Your default résumé' };
  }

  // The one name a résumé goes by, everywhere (panel, Capsule, window, History): the name you gave it, or one read from
  // its file name ("Backend Engineer-Alex-Canada.pdf" → "Backend Engineer"; "(Data/ML)" → "Data/ML"; a bare person name → its job title).
  function displayName(p) {
    const own = String(p?.displayName || '').trim(); if (own) return own;
    const name = String(p?.name || '').replace(/\.(pdf|docx?)$/i, ''), code = name.match(/\(([^)]{2,24})\)/)?.[1]; if (code) return code;
    const r = name.split(/\s*[-–—|·:(]\s*/)[0].trim();
    if (!r || r.length < 5 || (p?.firstName && r.toLowerCase().includes(String(p.firstName).toLowerCase()))) return String(p?.jobTitle || r || 'Résumé');
    return r;
  }
  const api = { best, rank, decide, families, role, label: displayName };
  globalThis.ApplyKitProfileMatch = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
