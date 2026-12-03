// Run with: ego-browser nodejs < tests/browser-runs/dock-offers.mjs
// Best-match profile offer and "Remember this answer?" on a local job form, with real (trusted) typing.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const names = ["react-select-bridge", "rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "language-model", "history-platforms", "form-engine", "upload-manager", "workday-auth", "successfactors-auth", "application-tracker", "profile-match", "default-profile"];
const sources = await Promise.all(names.map(n => fs.readFile(root + n + ".js", "utf8")));
const boot = await fs.readFile(root + "auto-bootstrap.js", "utf8");
const html = `<!doctype html><meta charset="utf-8"><title>Senior Backend Engineer — Mock Corp</title><style>body{font:15px -apple-system,sans-serif;background:#f3f4f8}main{max-width:620px;margin:30px auto;padding:24px;background:#fff;border-radius:16px}label{display:block;margin:12px 0 6px;font-weight:600}input,textarea{width:100%;padding:10px;font:inherit}</style>
<main><h1>Senior Backend Engineer</h1><h2>Apply for this job</h2><form id="application-form"><label for="first_name">First Name*</label><input id="first_name" name="first_name"><label for="email">Email*</label><input id="email" name="email" type="email">
<label for="why">Why do you want to work at Mock Corp?*</label><textarea id="why" name="why"></textarea></form></main>`;
await fs.writeFile(out + "offers-form.html", html);
const existing = (await listTaskSpaces()).find(s => s.name === "applykit dock offers");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit dock offers", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1000, height: 760, deviceScaleFactor: 2, mobile: false });
await page.goto("file://" + out + "offers-form.html");
await page.evaluate(({ sources, boot }) => {
  const attach = Element.prototype.attachShadow; Element.prototype.attachShadow = function (o) { return attach.call(this, { ...o, mode: 'open' }); };
  for (const s of sources) (0, eval)(s);
  const base = ApplyKitDefaultProfile.profiles.find(p => p.id === "mock-alex-morgan");
  const list = ["AI Fullstack Engineer-Alex Morgan", "Backend Engineer-Alex Morgan", "AI Engineer-Alex Morgan", "Fullstack Engineer-Alex Morgan"].map((name, i) => ({ ...base, id: "m" + i, name }));
  let current = list[0]; window.__saved = [];
  window.chrome = { runtime: { id: "fixture", sendMessage: async m => { if (m.type === "application:select-profile") current = list.find(p => p.id === m.profileId); if (m.type === "application:save-answer") __saved.push(m);
    return { ok: true, result: m.type === "application:auto-profile" ? { enabled: true, profile: current, preferences: ApplyKitPolicy.effective(undefined, current), resume: null } : m.type === "application:profiles" ? { profiles: list.map(p => ({ id: p.id, name: p.name })), selected: current.id } : {} }; }, onMessage: { addListener() {}, removeListener() {} } } };
  (0, eval)(boot);
}, { sources, boot });
await page.waitForTimeout(7000);
const ui = () => page.evaluate(() => { const r = document.querySelector('aside[data-applykit-ui]').shadowRoot; const o = r.querySelector('.offer'); return { offer: o.hidden ? null : o.innerText.replace(/\s+/g, ' ').trim(), active: r.querySelector('.isl-mono')?.textContent }; });
const first = await ui(); console.log('offer:', JSON.stringify(first));
await page.screenshot({ path: out + "offer-profile.png" });
await page.evaluate(() => document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('.offer .oy').click());
await page.waitForTimeout(5000);
const after = await ui(); console.log('after Use:', JSON.stringify(after));
await page.click('#why', { label: "answer why" });
await page.keyboard.type("I love building reliable backend systems.");
await page.waitForTimeout(2600);
const rem = await ui(); console.log('remember:', JSON.stringify(rem));
await page.screenshot({ path: out + "offer-remember.png" });
await page.evaluate(() => document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('.offer .oy')?.click());
await page.waitForTimeout(600);
const saved = await page.evaluate(() => window.__saved);
const checks = [
  ["best-match offer names Backend Engineer", /Backend Engineer fits this job/.test(first.offer || "")],
  ["Use switches to the Backend profile", after.active === "BE"],
  ["typed answer offers Remember", /Remember this answer\?/.test(rem.offer || "")],
  ["Remember saves the exact question and answer", saved.length === 1 && /Why do you want to work at Mock Corp/.test(saved[0].question) && saved[0].answer === "I love building reliable backend systems."],
];
for (const [n, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + n);
await task.finish({ keep: [] });
