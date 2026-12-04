// Run with: ego-browser nodejs < tests/browser-runs/panel5.mjs (serve extension/ on 127.0.0.1:4173 first). Mock data only.
// The React side panel (app/panel.html): an application tab mid-review, then an idle tab.
const { seed, stub } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/46b3b66c-90f2-4d01-a446-05fd9a2c8c3a/scratchpad/shots/";
const found = (await listTaskSpaces()).find(s => s.name === "applykit window");
const task = found ? await taskSpace(found.id) : await taskSpace("applykit window", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
const st = seed();
const answers = [{ index: 0, label: "First name", value: "Alex", source: "From your profile" }, { index: 1, label: "Email", value: "alex.morgan.mock@example.com", source: "From your profile" }, { index: 2, label: "Pronouns", value: "they/them", source: "Typed by you" }];
const review = { kind: "review", company: "Northwind Labs", jobTitle: "Senior Backend Engineer", platform: "Greenhouse", filled: 8, answers, step: { index: 1, total: 3, name: "Questions" }, profile: { id: st.profiles[0].id }, items: [{ id: "n:salary", label: "Salary expectations", level: "needs" }, { id: "c:k8s", label: "Years with Kubernetes", level: "check", value: "4" }], url: "https://jobs.example/apply" };
let scriptId = null;
async function open(url, statuses) {
  if (scriptId) await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier: scriptId });
  ({ identifier: scriptId } = await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: stub(st, statuses) }));
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: 400, height: 860, deviceScaleFactor: 1, mobile: false });
  await page.goto("about:blank"); await page.goto(url); await page.waitForTimeout(1500);
}
await open("http://127.0.0.1:4173/app/panel.html", { 1: review });
await page.screenshot({ path: out + "p5-review.png" });
console.log("review:", (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 300));
await open("http://127.0.0.1:4173/app/panel.html", {});
await page.screenshot({ path: out + "p5-idle.png" });
console.log("idle:", (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 300));
