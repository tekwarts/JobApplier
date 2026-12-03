// Run with: ego-browser nodejs < tests/browser-runs/first-run-and-submit.mjs
// (1) Fresh install: the side panel shows only the welcome card, whose button opens Import.
// (2) Submission moment: when the page turns into a confirmation, the dock confirms it with this week's count.
const fs = await import("node:fs/promises");
const ext = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const existing = (await listTaskSpaces()).find(s => s.name === "applykit first run");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit first run", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
// (1) side panel with empty storage
const stub = `<script>window.__opened=[];window.chrome={runtime:{id:'stub',getURL:p=>'chrome-extension://stub/'+p,sendMessage:async()=>({ok:true,result:[]}),openOptionsPage(){}},storage:{local:{get:async()=>({}),set:async()=>{}},onChanged:{addListener(){}}},
 tabs:{query:async()=>[{id:1,url:'https://example.com/'}],sendMessage:async()=>null,create:async o=>__opened.push(o.url),onActivated:{addListener(){}},onUpdated:{addListener(){}}},permissions:{contains:async()=>true}};</script>`;
const html = (await fs.readFile(ext + "sidepanel.html", "utf8")).replace("<head>", `<head><base href="file://${ext}">` + stub);
await fs.writeFile(out + "first-run.html", html);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 380, height: 820, deviceScaleFactor: 2, mobile: false });
await page.goto("file://" + out + "first-run.html"); await page.waitForTimeout(1500);
await page.mouse.move(5, 5); await page.screenshot({ path: out + "first-run.png" });
const fr = await page.evaluate(() => ({ welcome: !document.getElementById('welcome').hidden, others: [...document.querySelectorAll('.sp2-me, #hero, #review-section')].map(n => n.hidden) }));
await page.click('#welcome-import', { label: "import your resume" }); await page.waitForTimeout(200);
const opened = await page.evaluate(() => window.__opened);
console.log((fr.welcome && fr.others.every(Boolean) ? "PASS " : "FAIL ") + "fresh install shows only the welcome card " + JSON.stringify(fr));
console.log((opened[0] === "chrome-extension://stub/options.html#import" ? "PASS " : "FAIL ") + "Import your resume opens the import page");
// (2) submission moment on a local application page
const names = ["react-select-bridge", "rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "language-model", "history-platforms", "form-engine", "upload-manager", "workday-auth", "successfactors-auth", "application-tracker", "profile-match", "default-profile"];
const sources = await Promise.all(names.map(n => fs.readFile(ext + n + ".js", "utf8")));
const boot = await fs.readFile(ext + "auto-bootstrap.js", "utf8");
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1000, height: 700, deviceScaleFactor: 2, mobile: false });
await page.goto("file://" + out + "offers-form.html");
await page.evaluate(({ sources, boot }) => {
  const attach = Element.prototype.attachShadow; Element.prototype.attachShadow = function (o) { return attach.call(this, { ...o, mode: 'open' }); };
  for (const s of sources) (0, eval)(s);
  const p = { ...ApplyKitDefaultProfile.profiles.find(x => x.id === "mock-alex-morgan"), name: "Backend Engineer-Alex Morgan" };
  window.chrome = { runtime: { id: "fixture", sendMessage: async m => ({ ok: true, result: m.type === "application:auto-profile" ? { enabled: true, profile: p, preferences: ApplyKitPolicy.effective(undefined, p), resume: null } : m.type === "application:profiles" ? { profiles: [{ id: p.id, name: p.name }], selected: p.id } : m.type === "application:week" ? { count: 15, goal: 10 } : {} }), onMessage: { addListener() {}, removeListener() {} } } };
  (0, eval)(boot);
}, { sources, boot });
await page.waitForTimeout(6000);
// The site confirms the application (single-page app: the form is replaced by a thank-you message).
await page.evaluate(() => { document.querySelector('main').innerHTML = '<h1>Thank you for applying!</h1><p>We received your application.</p>'; });
await page.waitForTimeout(4500);
const moment = await page.evaluate(() => { const o = document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('.offer'); return o.hidden ? null : o.innerText.replace(/\s+/g, ' ').trim(); });
await page.screenshot({ path: out + "submitted.png" });
const pillText = await page.evaluate(() => document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('.pill').textContent);
console.log((pillText === 'Submitted · saved to Applications' ? "PASS " : "FAIL ") + "status capsule switches to Submitted");
console.log((/Application submitted 15 this week · goal 10/.test(moment || "") ? "PASS " : "FAIL ") + "submission moment shows this week's count (" + moment + ")");
await task.finish({ keep: [] });
