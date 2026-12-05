// Shared loader: injects the production automatic scripts (capsule included) into a local fixture page with a stubbed
// runtime and the bundled mock profile. Mock data only; nothing leaves the page.
export const ext = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
export const fixtures = "/Users/lixiong/Desktop/JobApplyAssistant/tests/fixtures/";
export const out = globalThis.OUT || "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/46b3b66c-90f2-4d01-a446-05fd9a2c8c3a/scratchpad/shots/";
const names = ["react-select-bridge", "rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "language-model", "history-platforms", "form-engine", "upload-manager", "workday-auth", "successfactors-auth", "application-tracker", "profile-match", "default-profile", "dock"];
export async function inject(page, { auto = false, accepts = 0, asked = false, profiles: names2 = null, answers = [], past = null, ai = false } = {}) {
  const fs = await import("node:fs/promises");
  const sources = await Promise.all(names.map(n => fs.readFile(ext + n + ".js", "utf8")));
  const boot = await fs.readFile(ext + "auto-bootstrap.js", "utf8");
  await page.evaluate(({ sources, boot, auto, accepts, asked, names2, answers, past, ai }) => {
    try { sessionStorage.clear(); } catch {}
    const attach = Element.prototype.attachShadow; Element.prototype.attachShadow = function (o) { const r = attach.call(this, { ...o, mode: 'open' }); return r; };
    for (const s of sources) (0, eval)(s);
    const base = ApplyKitDefaultProfile.profiles.find(p => p.id === "mock-alex-morgan");
    const withAnswers = { ...base, applicationPreferences: { ...(base.applicationPreferences || {}), answers: [...(base.applicationPreferences?.answers || []), ...answers] } };
    const list = (names2 || [base.name]).map((name, i) => ({ ...withAnswers, id: i ? "m" + i : base.id, name }));
    let current = list[0], trust = { auto, accepts, asked };
    window.__msgs = [];
    // ai: AI-answer requests wait in window.__ai for the Node script to answer them (with a real provider call) via __ai[i].done(reply).
    window.__ai = [];
    window.chrome = { runtime: { id: "fixture", sendMessage: async m => { window.__msgs.push(m);
      if (m.type === "application:ai-answers") { if (!ai) return { ok: true, result: { answers: [], off: true } }; return new Promise(res => window.__ai.push({ m, profile: current, done: r => res({ ok: true, result: r }) })); }
      const r = m.type === "application:auto-profile" ? { enabled: true, auto: trust.auto, policy: { key: m.key, ...trust }, profile: current, preferences: ApplyKitPolicy.effective(undefined, current), resume: null }
        : m.type === "application:profiles" ? { profiles: list.map(p => ({ id: p.id, name: p.name, firstName: p.firstName, lastName: p.lastName, email: p.email, city: p.city, country: p.country })), selected: current.id }
        : m.type === "application:select-profile" ? (current = list.find(p => p.id === m.profileId), { selected: current.id })
        : m.type === "application:fill-accepted" ? (trust.accepts++, { key: m.key, ...trust })
        : m.type === "application:fill-trust" ? (trust = { ...trust, auto: m.auto, asked: true }, { key: m.key, ...trust })
        : m.type === "application:track" ? (m.job?.submitted ? { id: "fixture-app", status: "Submitted" } : { id: "fixture-app", status: "In progress" })
        : m.type === "application:plan" ? (window.__plan || { id: "free", everyStep: false })
        : m.type === "application:past-salary" ? past
        : m.type === "application:capsule-detent" ? { detent: m.detent || window.__detent || 'center' }
        : {};
      return { ok: true, result: r }; }, onMessage: { addListener() {}, removeListener() {} } } };
    (0, eval)(boot);
  }, { sources, boot, auto, accepts, asked, names2, answers, past, ai });
}
export const cap = page => page.evaluate(() => {
  const host = document.querySelector('aside[data-applykit-ui]'); if (!host) return null;
  const r = host.shadowRoot, c = r.querySelector('.card') || r.querySelector('.capsule'), s = r.querySelector('.sheet'), b = c.getBoundingClientRect(), cs = getComputedStyle(c);
  return { text: c.innerText.replace(/\s+/g, ' ').trim(), hidden: c.hidden, h: Math.round(b.height), w: Math.round(b.width), radius: cs.borderRadius, centre: Math.round(b.left + b.width / 2 - innerWidth / 2), bottomGap: Math.round(innerHeight - b.bottom),
    opacity: cs.opacity, sheet: s.hidden ? null : s.innerText.replace(/\s+/g, ' ').trim().slice(0, 400), marks: r.querySelectorAll('.mark').length, checkMarks: r.querySelectorAll('.mark.check').length, live: r.querySelector('[role=status].sr')?.textContent };
});
