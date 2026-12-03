// Run with: ego-browser nodejs < tests/browser-runs/greenhouse-affirm-switch.mjs
// Live Greenhouse job board (Affirm, 2026-12-02), mock profiles only, never submitted. Checks that the phone number
// reaches Greenhouse's form state (intl-tel-input), and that switching profiles replaces every field and the resume.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const names = ["react-select-bridge", "rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "language-model", "history-platforms", "form-engine", "upload-manager", "workday-auth", "application-tracker", "default-profile"];
const sources = await Promise.all(names.map(n => fs.readFile(root + n + ".js", "utf8")));
const boot = await fs.readFile(root + "auto-bootstrap.js", "utf8");
const entry = (await listTaskSpaces()).find(s => s.name === "applykit greenhouse affirm");
const task = entry ? await taskSpace(entry.id) : await taskSpace("applykit greenhouse affirm", { profileId: "Default" });
const page = task.page("p1");
await page.goto("https://job-boards.greenhouse.io/affirm/jobs/8207835003");
await page.waitForSelector("#phone", { timeout: 20000 });
const pdf = n => Buffer.from("%PDF-1.4\n% mock resume " + n + "\n%%EOF\n").toString("base64");
await page.evaluate(async ({ sources, boot, a64, b64 }) => {
  document.addEventListener("submit", e => { e.preventDefault(); e.stopImmediatePropagation(); }, true);
  for (const s of sources) (0, eval)(s);
  const a = { ...ApplyKitDefaultProfile.profiles.find(p => p.id === "mock-alex-morgan") };
  const b = { ...a, id: "mock-b", name: "Blake Morgan", firstName: "Blake", email: "blake.mock@example.com", phone: "(437) 555-0199" };
  const resumes = { [a.id]: { id: "ra", name: "Mock Resume Alex.pdf", type: "application/pdf", data: a64, size: atob(a64).length }, [b.id]: { id: "rb", name: "Mock Resume Blake.pdf", type: "application/pdf", data: b64, size: atob(b64).length } };
  let current = a; const profiles = [a, b];
  window.chrome = { runtime: { id: "fixture", sendMessage: async m => { if (m.type === "application:select-profile") current = profiles.find(p => p.id === m.profileId); return { ok: true, result: m.type === "application:auto-profile" ? { enabled: true, profile: current, preferences: ApplyKitPolicy.effective(undefined, current), resume: resumes[current.id] } : {} }; }, onMessage: { addListener() {}, removeListener() {} } } };
  window.__ghState = () => {
    const el = document.getElementById('phone'), k = Object.keys(el).find(k => k.startsWith('__reactFiber$'));
    let f = el[k]; for (let d = 0; d < 7; d++) f = f.return;
    return { first: first_name.value, email: email.value, phoneShown: el.value, phoneForm: f.memoizedProps.value || f.alternate?.memoizedProps?.value || '', resume: [...document.querySelectorAll('.file-upload__filename')].map(x => x.textContent.trim()) };
  };
  (0, eval)(boot);
}, { sources, boot, a64: pdf("Alex"), b64: pdf("Blake") });
await page.waitForTimeout(9000);
const first = await page.evaluate(() => __ghState());
const second = await page.evaluate(async () => { await __applyKitAutomatic.useProfile('mock-b'); await new Promise(r => setTimeout(r, 10000)); return __ghState(); });
console.log(JSON.stringify({ first, second }, null, 1));
const checks = [
  ["phone reaches Greenhouse form state", first.phoneForm === "+14165550142"],
  ["resume A attached", first.resume.join() === "Mock Resume Alex.pdf"],
  ["switch replaces name and email", second.first === "Blake" && second.email === "blake.mock@example.com"],
  ["switch replaces phone in form state", second.phoneForm === "+14375550199"],
  ["switch replaces the resume", second.resume.join() === "Mock Resume Blake.pdf"],
];
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
await task.finish({ keep: [] });
