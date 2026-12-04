// Run with: ego-browser nodejs < tests/browser-runs/window5.mjs (serve extension/ on 127.0.0.1:4173 first). Mock data only.
const { seed, stub } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/46b3b66c-90f2-4d01-a446-05fd9a2c8c3a/scratchpad/shots/";
const found = (await listTaskSpaces()).find(s => s.name === "applykit window");
const task = found ? await taskSpace(found.id) : await taskSpace("applykit window", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
const st = seed();
st.applicationPreferences = { ...(st.applicationPreferences || {}), answers: [
  { question: "Will you now or in the future require visa sponsorship?", answer: "No", country: "Canada", savedAt: "2026-11-20T12:00:00Z", learnedFrom: "Shopify" },
  { question: "Are you legally authorized to work in the United States?", answer: "No", country: "United States", savedAt: "2026-11-21T12:00:00Z" },
  { question: "What are your salary expectations?", answer: "180,000 CAD", country: "Canada", savedAt: "2026-11-22T12:00:00Z", learnedFrom: "Northwind Labs" },
  { question: "How many years of experience with Kafka?", answer: "4", savedAt: "2026-11-23T12:00:00Z" },
  { question: "Why do you want to work here?", answer: "I've spent five years building payment systems that merchants rely on, and I want to work where reliability is the product.", savedAt: "2026-11-24T12:00:00Z" },
  { question: "Gender", answer: "Prefer not to say", savedAt: "2026-11-24T12:00:00Z" }] };
const answers = [{ index: 0, label: "First name", value: "Alex", source: "From your profile" }, { index: 1, label: "Email", value: "alex.morgan.mock@example.com", source: "From your profile" }, { index: 2, label: "Pronouns", value: "they/them", source: "Typed by you" }];
const status = { kind: "review", company: "Northwind Labs", jobTitle: "Senior Backend Engineer", platform: "Greenhouse", filled: 8, answers, profile: { id: st.profiles[0].id }, items: [{ id: "n:salary", label: "Salary expectations", level: "needs" }, { id: "c:k8s", label: "Years with Kubernetes", level: "check", value: "4" }], url: "https://jobs.example/apply" };
let scriptId = null;
async function open(url, statuses, w) {
  if (scriptId) await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier: scriptId });
  ({ identifier: scriptId } = await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: stub(st, statuses) }));
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto("about:blank"); await page.goto(url); await page.waitForTimeout(1500);
}

const errors = [];
page.events?.().on?.("console", m => { if (m.type === "error") errors.push(m.text); });
for (const hash of (globalThis.HASHES || ["about", "settings", "answers", "applications", "resumes", "resume/" + st.profiles[0].id])) {
  await open("http://127.0.0.1:4173/you.html#" + hash, {}, 1280);
  if (hash === "applications") {
    await page.evaluate(() => document.querySelector(".hrow")?.click()); await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelectorAll(".spill")[1]?.click()); await page.waitForTimeout(400);
  }
  if (hash === "settings") { await page.screenshot({ path: out + "w-settings-all.png" }); await page.fill("#set-q", "workday"); await page.waitForTimeout(300); }
  if (hash === "about") { await page.screenshot({ path: out + "w-about-top.png" }); await page.evaluate(() => { const i = document.getElementById("about-email"); i.value = "alex@example"; i.dispatchEvent(new Event("change")); }); await page.waitForTimeout(200); await page.evaluate(() => document.querySelector("#looking").scrollIntoView()); await page.waitForTimeout(200); await page.screenshot({ path: out + "w-about-looking.png" }); }
  if (hash === "about-x") { await page.evaluate(() => [...document.querySelectorAll("#looking button.fact")][0]?.click()); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector("#looking .psel-b")?.click()); await page.waitForTimeout(300); }
  await page.screenshot({ path: out + "w-" + hash.replace(/\W/g, "_").slice(0, 20) + ".png" });
  console.log(hash, JSON.stringify(await page.evaluate(() => ({ err: window.__err || null, h: document.body.scrollHeight }))));
}
console.log("console errors", errors.slice(0, 5));
console.log("done", await page.evaluate(() => document.title));
