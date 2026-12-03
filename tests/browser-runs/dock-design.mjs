// Run with: ego-browser nodejs < tests/browser-runs/dock-design.mjs
// Visual check of the in-page dock (profile monograms, glass disc with activity ring, status capsule) on a local form.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const names = ["react-select-bridge", "rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "language-model", "history-platforms", "form-engine", "upload-manager", "workday-auth", "successfactors-auth", "application-tracker", "default-profile"];
const sources = await Promise.all(names.map(n => fs.readFile(root + n + ".js", "utf8")));
const boot = await fs.readFile(root + "auto-bootstrap.js", "utf8");
const html = `<!doctype html><meta charset="utf-8"><title>Senior Software Engineer — Mock Corp</title>
<style>body{margin:0;font:15px -apple-system,sans-serif;background:linear-gradient(135deg,#f7f3ee,#e9f0fb 60%,#fdf0f4)}main{max-width:620px;margin:40px auto;padding:28px;background:#fff;border-radius:16px}
label{display:block;margin:14px 0 6px;font-weight:600}input,textarea{width:100%;padding:10px;border:1px solid #ccd;border-radius:8px;font:inherit}h1{margin:0 0 8px}.hero{height:120px;border-radius:12px;background:url(data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="120"><rect width="600" height="120" fill="#0b3d91"/><circle cx="520" cy="40" r="90" fill="#ff9f0a"/><circle cx="420" cy="110" r="60" fill="#30d158"/></svg>')}) center/cover}</style>
<main><div class="hero"></div><h1>Apply: Senior Software Engineer</h1><form id="application-form">
<label for="first_name">First Name*</label><input id="first_name" name="first_name">
<label for="last_name">Last Name*</label><input id="last_name" name="last_name">
<label for="email">Email*</label><input id="email" name="email" type="email">
<label for="phone">Phone*</label><input id="phone" name="phone" type="tel">
<label for="why">Why do you want to work at Mock Corp?*</label><textarea id="why" name="why" required></textarea>
<label for="city">City</label><input id="city" name="city"></form></main>`;
await fs.writeFile(out + "dock-form.html", html);
const existing = (await listTaskSpaces()).find(s => s.name === "applykit dock design");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit dock design", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 900, height: 760, deviceScaleFactor: 2, mobile: false });
for (const scheme of ["light", "dark"]) {
  await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
  await page.goto("file://" + out + "dock-form.html");
  await page.evaluate(({ sources, boot }) => {
    for (const s of sources) (0, eval)(s);
    const base = ApplyKitDefaultProfile.profiles.find(p => p.id === "mock-alex-morgan");
    const list = ["AI Fullstack Engineer-Alex Morgan", "Backend Engineer-Alex Morgan", "AI Engineer-Alex Morgan", "Fullstack Engineer-Alex Morgan"].map((name, i) => ({ ...base, id: "m" + i, name }));
    let current = list[0];
    window.chrome = { runtime: { id: "fixture", sendMessage: async m => { if (m.type === "application:select-profile") current = list.find(p => p.id === m.profileId);
      return { ok: true, result: m.type === "application:auto-profile" ? { enabled: true, profile: current, preferences: ApplyKitPolicy.effective(undefined, current), resume: null } : m.type === "application:profiles" ? { profiles: list.map(p => ({ id: p.id, name: p.name })), selected: current.id } : {} }; }, onMessage: { addListener() {}, removeListener() {} } } };
    (0, eval)(boot);
  }, { sources, boot });
  await page.waitForTimeout(scheme === "light" ? 600 : 400);
  await page.screenshot({ path: out + `dock-${scheme}-busy.png` });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: out + `dock-${scheme}-attention.png` });
  // Hover the second profile monogram to show its glass label.
  const pos = await page.evaluate(() => { const host = document.querySelector('aside[data-applykit-ui]'); return host ? true : false; });
  await page.mouse.move(870, 300); await page.waitForTimeout(100);
  const balls = await page.cdp("Runtime.evaluate", { expression: "1" });
  await page.screenshot({ path: out + `dock-${scheme}-final.png` });
  console.log(scheme, 'dock present', pos);
}
await task.finish({ keep: [] });
