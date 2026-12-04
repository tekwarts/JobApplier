// Run with: ego-browser nodejs < tests/browser-runs/window6.mjs (serve extension/ on 127.0.0.1:4173 first). Mock data only.
// The React window (app/window.html): every page, the selector popover, the History drawer, Settings search, résumé tabs.
const { seed, stub } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/46b3b66c-90f2-4d01-a446-05fd9a2c8c3a/scratchpad/shots/";
const found = (await listTaskSpaces()).find(s => s.name === "applykit window");
const task = found ? await taskSpace(found.id) : await taskSpace("applykit window", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
const st = seed();
st.applicationPreferences = { ...(st.applicationPreferences || {}), answers: [
  { question: "Will you now or in the future require visa sponsorship?", answer: "No", country: "Canada", savedAt: "2026-11-20T12:00:00Z", learnedFrom: "Shopify" },
  { question: "What are your salary expectations?", answer: "180,000 CAD", country: "Canada", savedAt: "2026-11-22T12:00:00Z", learnedFrom: "Northwind Labs" },
  { question: "How many years of experience with Kafka?", answer: "4", savedAt: "2026-11-23T12:00:00Z" },
  { question: "Why do you want to work here?", answer: "I've spent five years building payment systems that merchants rely on, and I want to work where reliability is the product.", savedAt: "2026-11-24T12:00:00Z" }] };
let scriptId = null;
async function open(hash) {
  if (scriptId) await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier: scriptId });
  ({ identifier: scriptId } = await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: "window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message)));addEventListener('unhandledrejection',e=>__errs.push(String(e.reason)));" + stub(st, {}) }));
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto("about:blank"); await page.goto("http://127.0.0.1:4173/app/window.html#" + hash); await page.waitForTimeout(1500);
}
const res = [], ok = (c, m, x) => res.push((c ? "PASS " : "FAIL ") + m + (x !== undefined ? " " + JSON.stringify(x).slice(0, 200) : ""));
const state = () => page.evaluate(() => ({ errs: window.__errs, text: document.querySelector("main")?.innerText.replace(/\s+/g, " ").slice(0, 160), natives: [...document.querySelectorAll("main select")].length }));
const shot = n => page.screenshot({ path: out + "w6-" + n + ".png" });

await open("about"); let s = await state(); ok(!s.errs.length && /You/.test(s.text) && !s.natives, "Profile renders, no native selects", s); await shot("about");
await page.click("loc=role:button[name='Country: Canada']"); await page.waitForTimeout(300);
ok(await page.evaluate(() => Boolean(document.querySelector("[role=listbox]"))), "Country selector opens its popover"); await shot("about-country");
await page.keyboard.press("Escape");
await page.evaluate(() => document.querySelector("main section:nth-of-type(5)")?.scrollIntoView()); await page.waitForTimeout(200); await shot("about-looking");
await open("resumes"); s = await state(); ok(!s.errs.length && /Résumés/.test(s.text), "Résumés gallery", s); await shot("resumes");
await open("resume/" + st.profiles[0].id); await page.click("loc=role:radio[name*='Experience']"); await page.waitForTimeout(300); s = await state(); ok(!s.errs.length && /Headline/.test(s.text), "Résumé editor Experience tab", s); await shot("editor");
await open("answers"); s = await state(); ok(!s.errs.length && /Answers/.test(s.text), "Answers", s); await shot("answers");
await open("applications"); await page.evaluate(() => document.querySelector("main [role=button][tabindex='0']")?.click()); await page.waitForTimeout(400);
s = await state(); ok(!s.errs.length && await page.evaluate(() => Boolean(document.querySelector("aside[aria-label='Application details']"))), "History with drawer", s); await shot("history");
await open("settings"); await page.fill("input[type=search] >> nth=1", "workday"); await page.waitForTimeout(300); s = await state(); ok(!s.errs.length && /Workday/.test(s.text) && !/Keyboard/.test(s.text), "Settings search filters", s); await shot("settings");
console.log(res.join("\n"));
