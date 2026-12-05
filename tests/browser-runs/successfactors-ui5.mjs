// Run with: ego-browser nodejs < tests/browser-runs/successfactors-ui5.mjs
// SuccessFactors application wizard replica built from the same SAP UI5 v2.15 web components (tests/fixtures/successfactors-ui5.html).
// Mock profile and mock PDF only.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/";
const names = ["rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "language-model", "history-platforms", "form-engine", "upload-manager", "default-profile"];
const sources = await Promise.all(names.map(n => fs.readFile(root + "extension/" + n + ".js", "utf8")));
const entry = (await listTaskSpaces()).find(s => s.name === "applykit successfactors ui5");
const task = entry ? await taskSpace(entry.id) : await taskSpace("applykit successfactors ui5", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = task.page("p1");
await page.goto("file://" + root + "tests/fixtures/successfactors-ui5.html");
await page.waitForFunction(() => window.__fixtureReady === true, undefined, { timeout: 30000 });
await page.waitForTimeout(800);
// The user's installed JobFiller must not be running here (it has no file:// access by default); stop if it is.
if (await page.evaluate(() => Boolean(window.__applyKitAutomatic || document.querySelector('[data-applykit-root], applykit-panel')))) { console.log('ABORT: installed JobFiller is active on file:// pages'); await task.finish({ keep: [] }); process.exit(0); }
const pdf = Buffer.from("%PDF-1.4\n% mock resume Alex Morgan\n%%EOF\n").toString("base64");
await page.evaluate(async ({ sources, pdf }) => {
  for (const s of sources) (0, eval)(s);
  const profile = { ...ApplyKitDefaultProfile.profiles.find(p => p.id === "mock-alex-morgan") };
  const resume = { id: "ra", name: "Mock Resume Alex.pdf", type: "application/pdf", data: pdf, size: atob(pdf).length };
  const context = { company: 'Munich Re', country: 'Canada', preferences: ApplyKitPolicy.effective(undefined, profile) };
  window.__result = null;
  (async () => {
    const upload = await ApplyKitUpload.attach(resume, {}, {});
    const report = await ApplyKitFormEngine.fill(profile, null, { addHistory: false, context }, {});
    window.__result = { upload, filled: report.filled, unmatched: report.unmatched, res: report.resolutions.map(r => (r.fieldLabel || '').slice(0, 45) + ' | ' + r.intent + ' | ' + r.resolvedAnswer + ' | ' + r.fillResult) };
  })().catch(e => { window.__result = { error: String(e.stack) }; });
}, { sources, pdf });
await page.waitForFunction(() => window.__result, undefined, { timeout: 120000 });
const out = await page.evaluate(() => {
  const vals = [...document.querySelectorAll('ui5-input')].map(i => i.getAttribute('accessible-name').slice(0, 45) + ' = ' + (i.value || '') + (i.dataset.picked !== undefined ? ' [picked: ' + i.dataset.picked + ']' : ''));
  const boxes = [...document.querySelectorAll('ui5-checkbox')].map(c => c.getAttribute('accessible-name') + ' = ' + c.checked);
  const fu = document.getElementById('resume'); const files = fu.shadowRoot?.querySelector('input[type=file]')?.files;
  return { ...window.__result, vals, boxes, resumeFile: files?.[0]?.name || '', resumeShown: fu.value || '', changes: window.__changes };
});
console.log(JSON.stringify(out, null, 1));
const v = name => (out.vals.find(x => x.startsWith(name.slice(0, 45) + ' =')) || '').split(' = ')[1] || '';
const checks = [
  ["resume attached to the shadow-DOM uploader", out.resumeFile === "Mock Resume Alex.pdf"],
  ["first/last name, email", v("First Name") === "Alex" && v("Last Name") === "Morgan" && v("Email") === "alex.morgan.mock@example.com"],
  ["phone country picked from the list", /Canada \(\+1\) \[picked: Canada \(\+1\)\]/.test(v("Mobile Phone - Country"))],
  ["mobile phone without country code", v("Mobile Phone") === "416-555-0142"],
  ["address, province (picked), city, postal code", v("Address Line 1") && /\[picked: Ontario\]/.test(v("State/Region/Province")) && v("City") === "Toronto" && v("Zip/Postal Code")],
  ["salary expectation", /^\d+$/.test(v("Target TOTAL annual compensation expectation (base + bonus)"))],
  ["worked for Munich Re before: No (picked)", /\[picked: No\]/.test(v("Have you worked for Munich Re Group or its affiliates before?"))],
  ["how did you hear: LinkedIn (picked)", /\[picked: LinkedIn\]/.test(v("How did you hear about this position?"))],
  ["work authorization: Yes (picked)", /\[picked: Yes\]/.test(v("Do you currently have unrestricted authorization to work in the country in which the position is located?"))],
  ["demographics: I prefer not to answer (picked)", ["What is your gender?", "Which of the following best describes your ethnicity?", "Do you identify as a member of the LGBTQ+ community?", "Are you a person living with a disability?"].every(q => /\[picked: I prefer not to answer\]/.test(v(q)))],
  ["I Accept ticked (auto-consent on)", out.boxes.includes("I Accept = true")],
  ["SMS opt-in left for the user", out.boxes.includes("Opt in to receive SMS communications = false")],
];
for (const [n, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + n);
await task.finish({ keep: [] });
await page.screenshot({ path: "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/sf-ui5.png" });
