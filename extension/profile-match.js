// Picks the profile that best fits a job title, so the user does not have to choose among near-identical profiles.
// Profiles are usually named "<Role>-<Person>-<Note>" (e.g. "Backend Engineer-Eddie Li-Canada PR"); the role and the
// profile's job title are compared with the posting's title. Generic words never decide a match.
(() => {
  const norm = value => String(value || '').toLowerCase().replace(/full[\s-]?stack/g, 'fullstack').replace(/front[\s-]?end/g, 'frontend').replace(/back[\s-]?end/g, 'backend')
    .replace(/machine learning/g, 'ml').replace(/artificial intelligence/g, 'ai').replace(/\bllms?\b|generative ai|gen ai|genai/g, 'ai').replace(/[^a-z0-9+#]+/g, ' ').trim();
  const GENERIC = new Set(['senior', 'sr', 'junior', 'jr', 'staff', 'principal', 'lead', 'engineer', 'engineers', 'engineering', 'developer', 'software', 'ii', 'iii', 'iv', 'i', 'the', 'and', 'of', 'for', 'with', 'in', 'a', 'an', 'to', 'pdf', 'canada', 'pr', 'remote', 'hybrid', 'intern', 'new', 'grad', 'level', 'contract', 'full', 'time', 'part']);
  const words = text => norm(text).split(' ').filter(w => w && !GENERIC.has(w) && !/^\d+$/.test(w));
  const role = p => String(p?.name || '').replace(/\.pdf$/i, '').split(/\s*[-–—|·]\s*/)[0] || '';
  // Role words weigh more than the profile's free-form job title; whole-title phrase matches win outright.
  function score(profile, jobTitle) {
    const title = new Set(words(jobTitle)), r = words(role(profile)), t = words(profile?.jobTitle);
    if (!title.size || !r.length && !t.length) return 0;
    let s = 0;
    // Each role word the job shares counts; each it does not ("Fullstack" for an LLM job) counts against.
    for (const w of r) s += title.has(w) ? 3 : -1;
    for (const w of t) if (title.has(w)) s += 1;
    return s;
  }
  // Returns { profile, score } for the clear winner, or null when nothing fits or two profiles tie.
  function best(profiles, jobTitle) {
    const ranked = (profiles || []).map(profile => ({ profile, score: score(profile, jobTitle) })).sort((a, b) => b.score - a.score);
    if (!ranked.length || ranked[0].score < 2) return null;
    if (ranked[1] && ranked[1].score === ranked[0].score) return null;
    return ranked[0];
  }
  const api = { best, score, role, words };
  globalThis.ApplyKitProfileMatch = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
