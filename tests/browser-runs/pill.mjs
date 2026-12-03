// Run with: ego-browser nodejs < tests/browser-runs/pill.mjs
// The Pill on a local job form: resting status, expanded detail (needs you, profiles, contextual action), keyboard,
// best-match offer inside the Pill, profile switch, and Next field walking the fields. Mock profiles only.
const fs = await import("node:fs/promises");
const ext = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const names = ["react-select-bridge", "rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "language-model", "history-platforms", "form-engine", "upload-manager", "workday-auth", "successfactors-auth", "application-tracker", "profile-match", "default-profile"];
const sources = await Promise.all(names.map(n => fs.readFile(ext + n + ".js", "utf8")));
const boot = await fs.readFile(ext + "auto-bootstrap.js", "utf8");
const html = `<!doctype html><meta charset="utf-8"><title>Senior Backend Engineer — Mock Corp</title><style>body{margin:0;font:15px -apple-system,sans-serif;background:#eef0f4}main{max-width:620px;margin:30px auto 160px;padding:24px;background:#fff;border-radius:16px}label{display:block;margin:12px 0 6px;font-weight:600}input,textarea{width:100%;padding:10px;font:inherit;box-sizing:border-box}footer{position:fixed;left:0;right:0;bottom:0;padding:14px;background:#fff;border-top:1px solid #ddd;text-align:right}footer button{padding:10px 20px}</style>
<main><h1>Senior Backend Engineer</h1><h2>Apply for this job</h2><form id="application-form"><label for="first_name">First Name*</label><input id="first_name" name="first_name"><label for="email">Email*</label><input id="email" name="email" type="email">
<label for="why">Why do you want to work at Mock Corp?*</label><textarea id="why" name="why" required></textarea><label for="years">How did you get into backend engineering?*</label><textarea id="years" name="years" required></textarea></form></main><footer><button type="button">Back</button> <button type="button" id="submit">Submit application</button></footer>`;
await fs.writeFile(out + "pill-form.html", html);
const existing = (await listTaskSpaces()).find(s => s.name === "applykit pill");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit pill", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1000, height: 720, deviceScaleFactor: 2, mobile: false });
const load = async () => {
  await page.goto("file://" + out + "pill-form.html");
  await page.evaluate(({ sources, boot }) => {
    const attach = Element.prototype.attachShadow; Element.prototype.attachShadow = function (o) { return attach.call(this, { ...o, mode: 'open' }); };
    for (const s of sources) (0, eval)(s);
    const base = ApplyKitDefaultProfile.profiles.find(p => p.id === "mock-alex-morgan");
    const list = ["AI Fullstack Engineer-Alex Morgan", "Backend Engineer-Alex Morgan", "AI Engineer-Alex Morgan"].map((name, i) => ({ ...base, id: "m" + i, name }));
    let current = list[0];
    window.chrome = { runtime: { id: "fixture", sendMessage: async m => { if (m.type === "application:select-profile") current = list.find(p => p.id === m.profileId);
      return { ok: true, result: m.type === "application:auto-profile" ? { enabled: true, profile: current, preferences: ApplyKitPolicy.effective(undefined, current), resume: null } : m.type === "application:profiles" ? { profiles: list.map(p => ({ id: p.id, name: p.name })), selected: current.id } : {} }; }, onMessage: { addListener() {}, removeListener() {} } } };
    (0, eval)(boot);
  }, { sources, boot });
  await page.waitForTimeout(6500);
};
const S = () => page.evaluate(() => { const r = document.querySelector('aside[data-applykit-ui]').shadowRoot, isl = r.querySelector('.isl'), b = isl.getBoundingClientRect(), footer = document.querySelector('footer').getBoundingClientRect();
  return { state: isl.dataset.state, text: r.querySelector('.isl-text').textContent, open: isl.classList.contains('open'), dockVisible: r.querySelector('.dock').getClientRects().length > 0, offer: r.querySelector('.offer').hidden ? null : r.querySelector('.offer').innerText.replace(/\s+/g, ' ').trim(),
    aboveFooter: b.bottom <= footer.top, centred: Math.abs(b.left + b.width / 2 - innerWidth / 2) < 3, need: [...r.querySelectorAll('.isl-row span')].map(x => x.textContent), primary: r.querySelector('.isl-primary').textContent, who: [...r.querySelectorAll('.isl-who button')].map(x => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')) }; });
for (const scheme of ["light", "dark"]) {
  await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
  await load();
  const rest = await S();
  await page.screenshot({ path: out + `pill-rest-${scheme}.png` });
  const cap = await page.evaluate(() => { const r = document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('.isl-cap').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.mouse.move(cap.x, cap.y); await page.waitForTimeout(800);
  const open = await S();
  await page.screenshot({ path: out + `pill-open-${scheme}.png` });
  if (scheme === "light") {
    console.log((rest.state === "attention" && /Filled \d+ · 2 need you/.test(rest.text) ? "PASS " : "FAIL ") + "resting Pill shows status: " + rest.text);
    console.log((!rest.dockVisible && rest.centred && rest.aboveFooter ? "PASS " : "FAIL ") + "one element, bottom-centre, above the site's sticky footer " + JSON.stringify({ dock: rest.dockVisible, centred: rest.centred, aboveFooter: rest.aboveFooter }));
    console.log((/Backend Engineer fits this job/.test(rest.offer || "") ? "PASS " : "FAIL ") + "best-match offer appears as part of the Pill");
    console.log((open.open && open.need.length === 2 && /^Next field · 1 of 2$/.test(open.primary) && open.who.length === 3 ? "PASS " : "FAIL ") + "hover expands: needs you, profiles, Next field " + JSON.stringify({ need: open.need, primary: open.primary, who: open.who }));
    await page.evaluate(() => document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('.isl-primary').click()); await page.waitForTimeout(700);
    const focused1 = await page.evaluate(() => document.activeElement?.id);
    await page.evaluate(() => document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('.isl-primary').click()); await page.waitForTimeout(700);
    const focused2 = await page.evaluate(() => document.activeElement?.id);
    console.log((focused1 === "why" && focused2 === "years" ? "PASS " : "FAIL ") + `Next field walks the fields (${focused1} → ${focused2})`);
    await page.mouse.move(cap.x, cap.y); await page.waitForTimeout(600);
    await page.evaluate(() => [...document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelectorAll('.isl-who button')][1].click()); await page.waitForTimeout(6000);
    const switched = await S();
    console.log((switched.who.some(w => /^BEBackend Engineer\*$/.test(w)) || /BE/.test(await page.evaluate(() => document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('.isl-mono').textContent)) ? "PASS " : "FAIL ") + "switching profile from the Pill");
    // Keyboard: focus the capsule, Enter opens, Escape closes.
    await page.mouse.move(10, 10); await page.waitForTimeout(700);
    await page.evaluate(() => document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('.isl-cap').focus());
    await page.keyboard.press("Enter"); await page.waitForTimeout(500); const k1 = (await S()).open;
    await page.keyboard.press("Escape"); await page.waitForTimeout(500); const k2 = (await S()).open;
    console.log((k1 && !k2 ? "PASS " : "FAIL ") + "keyboard: Enter expands, Escape collapses");
    // When nothing needs you, the action points at the site's own submit button (never presses it).
    await page.evaluate(() => { document.getElementById('why').value = 'Because.'; document.getElementById('years').value = 'Curiosity.'; document.getElementById('why').dispatchEvent(new Event('input', { bubbles: true })); });
    let submitted = 0; await page.evaluate(() => { document.getElementById('submit').addEventListener('click', () => { window.__clicked = true; }); });
    await page.waitForTimeout(3500);
  }
}
await task.finish({ keep: [] });
