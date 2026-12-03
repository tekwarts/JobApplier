// Spoken-language profile model shared by the options page and application filling.
// Entry: { language, fluent, overall, reading, speaking, writing, listening } — skill levels fall back to overall.
(() => {
  const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Fluent', 'Native'];
  const SKILLS = ['reading', 'speaking', 'writing', 'listening'];
  const norm = value => String(value ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  // Rank 1–5 for the wording different ATS tenants use (CEFR, ILR-style, numeric scales).
  function rank(text) {
    const t = norm(text);
    if (!t) return 0;
    if (/\b(native|mother tongue|bilingual|first language|c2)\b/.test(t)) return t.includes('c2') && !/native|bilingual/.test(t) ? 4 : 5;
    if (/\b(fluent|fluency|full professional|expert|excellent|superior|distinguished|5)\b/.test(t)) return 4;
    if (/\b(advanced|proficient|professional working|very good|c1|4)\b/.test(t)) return 3;
    if (/\b(intermediate|conversational|working|limited working|good|moderate|b1|b2|3)\b/.test(t)) return 2;
    if (/\b(beginner|basic|elementary|limited|novice|fair|a1|a2|1|2)\b/.test(t)) return 1;
    return 0;
  }
  const levelFor = text => LEVELS[rank(text) - 1] || '';

  function fromText(spoken) {
    const match = String(spoken || '').match(/^\s*([^(:\-–]+?)\s*(?:[(:\-–]\s*([^)]*)\)?)?\s*$/);
    if (!match || !match[1]) return null;
    const overall = levelFor(match[2] || '') || '';
    return { language: match[1].trim(), fluent: rank(overall) >= 4, overall, reading: '', speaking: '', writing: '', listening: '' };
  }
  function clean(entry = {}) {
    const out = { language: String(entry.language || '').trim(), fluent: entry.fluent === true, overall: String(entry.overall || '').trim() };
    for (const skill of SKILLS) out[skill] = String(entry[skill] || '').trim();
    return out;
  }
  // Structured languages win; older profiles are derived from the "English (C1)" text list.
  function forProfile(profile = {}) {
    if (Array.isArray(profile.languages) && profile.languages.length) return profile.languages.map(clean).filter(l => l.language);
    return (profile.spokenLanguages || []).map(fromText).filter(Boolean);
  }
  function validate(entries) {
    if (!Array.isArray(entries) || entries.length > 20) throw new Error('Keep languages to 20 or fewer.');
    const seen = new Set();
    return entries.map((entry, index) => {
      const e = clean(entry);
      if (!e.language) throw new Error(`Language ${index + 1}: enter the language name, or remove it.`);
      const key = norm(e.language); if (seen.has(key)) throw new Error(`${e.language} is listed twice.`); seen.add(key);
      if (!e.overall) throw new Error(`${e.language}: choose an overall level.`);
      return e;
    });
  }
  const summary = entry => `${entry.language}${entry.overall ? ` (${entry.overall})` : ''}`;
  const level = (entry, skill) => (skill && entry[skill]) || entry.overall || '';

  // Best option for a wanted level: exact wording, else same rank, else the nearest rank (ties go up).
  function score(optionText, wanted) {
    const o = norm(optionText), w = norm(wanted);
    if (!o || /^select( one)?$/.test(o)) return 0;
    if (o === w) return 100;
    const ro = rank(optionText), rw = rank(wanted);
    if (!ro || !rw) return 0;
    return 50 - Math.abs(ro - rw) * 10 + (ro > rw ? 1 : 0);
  }
  function skillOf(label) {
    const t = norm(label);
    if (/\bread/.test(t)) return 'reading';
    if (/\b(speak|spoken|oral|conversation)/.test(t)) return 'speaking';
    if (/\b(writ|written)/.test(t)) return 'writing';
    if (/\b(listen|comprehension|understand)/.test(t)) return 'listening';
    return '';
  }

  const api = { LEVELS, SKILLS, rank, levelFor, fromText, forProfile, validate, summary, level, score, skillOf };
  globalThis.ApplyKitLanguages = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
