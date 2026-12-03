// Run with: ego-browser nodejs < tests/browser-runs/ashby-thumbtack-live.mjs
// Live Ashby application (Thumbtack) (2026-12-02), mock profile + mock PDF, never submitted. Prints every fill pass.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const names = ["react-select-bridge", "rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "language-model", "history-platforms", "form-engine", "upload-manager", "workday-auth", "application-tracker", "default-profile"];
const sources = await Promise.all(names.map(n => fs.readFile(root + n + ".js", "utf8")));
const boot = await fs.readFile(root + "auto-bootstrap.js", "utf8");
const entry = (await listTaskSpaces()).find(s => s.name === "applykit ashby thumbtack");
const task = entry ? await taskSpace(entry.id) : await taskSpace("applykit ashby thumbtack", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = task.page("p1");
await page.goto("https://jobs.ashbyhq.com/thumbtack/eceb74c3-a09c-4d08-b8fe-303b28b85ceb/application?utm_source=yXb2l3dvZm");
await page.waitForTimeout(6000);
const pdf = Buffer.from("%PDF-1.4\n% mock resume Alex Morgan\n%%EOF\n").toString("base64");
await page.evaluate(async ({ sources, boot, pdf }) => {
  document.addEventListener("submit", e => { e.preventDefault(); e.stopImmediatePropagation(); }, true);
  for (const s of sources) (0, eval)(s);
  const a = { ...ApplyKitDefaultProfile.profiles.find(p => p.id === "mock-alex-morgan") };
  const resume = { id: "ra", name: "Mock Resume Alex.pdf", type: "application/pdf", data: pdf, size: atob(pdf).length };
  window.__report = null;
  const up = ApplyKitUpload.attach; ApplyKitUpload.attach = async (...x) => { const r = await up(...x); (window.__uploads ||= []).push(r); return r; };
  const orig = ApplyKitFormEngine.fill; ApplyKitFormEngine.fill = async (...x) => { let r; try { r = await orig(...x); } catch (e) { (window.__reports ||= []).push({ error: String(e.stack).slice(0, 600) }); throw e; } (window.__reports ||= []).push({ filled: r.filled, unmatched: r.unmatched, res: (r.resolutions||[]).map(x => x.fieldLabel?.slice(0,50) + ' | ' + x.intent + ' | ' + x.resolvedAnswer + ' | ' + x.fillResult + ' | ' + x.reason) }); return r; };
  window.chrome = { runtime: { id: "fixture", sendMessage: async m => ({ ok: true, result: m.type === "application:auto-profile" ? { enabled: true, profile: a, preferences: ApplyKitPolicy.effective(undefined, a), resume } : {} }), onMessage: { addListener() {}, removeListener() {} } } };
  (0, eval)(boot);
}, { sources, boot, pdf });
await page.waitForTimeout(45000);
const out = await page.evaluate(() => {
  const vals = [...document.querySelectorAll('input:not([type=hidden]):not([type=file]), textarea, button[aria-haspopup], [role=combobox]')].map(el => ApplyKitFormEngine.questionFor(el).slice(0, 50) + ' = ' + (['radio','checkbox'].includes(el.type) ? (el.checked ? 'CHECKED ' + ApplyKitFormEngine.label(el).slice(0,40) : '-') : (el.value || el.textContent || '').trim().slice(0, 60)));
  return { reports: window.__reports, uploads: window.__uploads, candidates: ApplyKitUpload.candidates().map(i => i.outerHTML.slice(0,200)), files: [...document.querySelectorAll('input[type=file]')].map(i => i.outerHTML.slice(0, 200)), vals, resumeArea: document.querySelector('[aria-label^="Select file"]')?.closest('div[class]')?.parentElement?.innerText?.slice(0, 200) };
});
console.log(JSON.stringify(out, null, 1));
await page.screenshot({ path: "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/ef1.png" });
