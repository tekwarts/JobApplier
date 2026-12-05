// Run with: ego-browser nodejs < tests/browser-runs/window7.mjs (serve extension/ on 127.0.0.1:4173 first). Mock data only.
// The five-section window: Profiles (preview, folding, minimap, month picker, apply-to-other-profiles), Common Q&A,
// Learned Q&A, Accounts, Application history board.
const { seed, stub } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/46b3b66c-90f2-4d01-a446-05fd9a2c8c3a/scratchpad/shots/";
const found = (await listTaskSpaces()).find(s => s.name === "applykit window");
const task = found ? await taskSpace(found.id) : await taskSpace("applykit window", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
const st = seed();
st.applicationPreferences.answers = [{ question: "How many years of experience with Kafka?", answer: "4", savedAt: "2026-11-23T12:00:00Z", learnedFrom: "Fieldstone" }];
st.applications.push({ id: "wd1", key: "wd1", company: "Citadel Freight", jobTitle: "Backend Engineer", appliedAt: "2026-11-30", startedAt: "2026-11-30T10:00:00Z", status: "Submitted", platform: "Workday" });
let scriptId = null;
async function open(hash) {
  if (scriptId) await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier: scriptId });
  ({ identifier: scriptId } = await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: "window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message)));addEventListener('unhandledrejection',e=>__errs.push(String(e.reason)));" + stub(st, {}) }));
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto("about:blank"); await page.goto("http://127.0.0.1:4173/app/window.html#" + hash); await page.waitForTimeout(1500);
  // The installed JobFiller also shows its dock on local pages; it is not part of this page.
  await page.evaluate(() => { const kill = () => document.querySelectorAll("[data-applykit-ui]").forEach(n => n.remove()); kill(); new MutationObserver(kill).observe(document.documentElement, { childList: true, subtree: true }); });
}
const res = [], ok = (c, m, x) => res.push((c ? "PASS " : "FAIL ") + m + (x !== undefined ? " " + JSON.stringify(x).slice(0, 240) : ""));
const errs = () => page.evaluate(() => window.__errs);
const shot = n => page.screenshot({ path: out + "w7-" + n + ".png" });

await open("profiles");
const nav = await page.evaluate(() => [...document.querySelectorAll("nav[aria-label=JobFiller] > a")].map(a => a.textContent.trim()));
ok(/Profiles/.test(nav[0]) && /Common/.test(nav[1]) && /Learned/.test(nav[2]) && /Accounts/.test(nav[3]) && /history/.test(nav[4]), "Sidebar order, history last", nav);
ok(!(await errs()).length && await page.evaluate(() => document.querySelectorAll("main [data-sec]").length >= 6 && !document.querySelector("main select")), "Profile renders sections, no native selects", await errs());
await shot("profile");
// Minimap follows scroll.
await page.evaluate(() => { const m = document.querySelector("main"); m.scrollTop = document.getElementById("sec-education").offsetTop - 10; m.dispatchEvent(new Event("scroll")); }); await page.waitForTimeout(400);
ok(await page.evaluate(() => /Education|education/.test(document.querySelector("nav[aria-label=Contents] [aria-current=location]")?.textContent || "") || document.querySelector("nav[aria-label=Contents] button.font-semibold")?.textContent.includes("Education")), "Minimap follows scroll to Education");
await page.hover("nav[aria-label=Contents]"); await page.waitForTimeout(300); await shot("minimap");
// Fold Experience.
await page.evaluate(() => document.querySelector("main")?.scrollTo(0, 0));
await page.click("#sec-experience h2 button"); await page.waitForTimeout(250);
ok(await page.evaluate(() => !document.getElementById("sec-work-0")), "Experience folds");
await page.click("#sec-experience h2 button"); await page.waitForTimeout(250);
// Month picker on the first job's Start.
await page.click("#sec-work-0 button[aria-label^='Start']"); await page.waitForTimeout(250);
ok(await page.evaluate(() => Boolean(document.querySelector("[role=dialog][aria-label=Start]"))), "Month picker opens"); await shot("month");
await page.keyboard.press("Escape");
// Change email → apply bar → apply to the other profile.
await page.fill("input[type=email]", "alex.new@example.com"); await page.press("input[type=email]", "Enter"); await page.waitForTimeout(600);
const bar = await page.evaluate(() => document.querySelector("[aria-label='Apply this change to other profiles']")?.innerText.replace(/\s+/g, " "));
ok(/You changed Email/.test(bar || "") && /Apply to 1 more profile/.test(bar || ""), "Apply-to-other-profiles bar", bar); await shot("applybar");
await page.click("loc=role:button[name*='Apply to 1 more']"); await page.waitForTimeout(500);
ok(await page.evaluate(() => window.__state.profiles.every(p => p.email === "alex.new@example.com")), "Email applied to both profiles");
// Education: degree level select shows options.
await page.click("#sec-education-0 button[aria-label^='Degree:']"); await page.waitForTimeout(250);
ok(await page.evaluate(() => [...document.querySelectorAll("[role=option]")].some(o => /Master/.test(o.textContent))), "Degree level selector"); await page.keyboard.press("Escape");
await page.evaluate(() => document.getElementById("sec-education")?.scrollIntoView()); await page.waitForTimeout(300); await shot("education");
// Preview mode.
const hasPreview = await page.evaluate(() => Boolean(document.getElementById("pv-contact")));
ok(hasPreview || await page.evaluate(() => Boolean(document.querySelector("[role=radiogroup][aria-label=Show]"))), "Left pane shows preview or PDF toggle");

for (const [hash, re, name] of [["common", /Common questions/, "common"], ["learned", /Learned questions/, "learned"], ["accounts", /Your sign-in/, "accounts"], ["history", /Application history/, "history"]]) {
  await open(hash); const t = await page.evaluate(() => document.querySelector("main")?.innerText || "");
  ok(!(await errs()).length && re.test(t), name + " renders", await errs()); await shot(name);
}
await open("common"); await page.click("css=main [role=radiogroup] [role=radio]:nth-child(2) >> nth=0"); await page.waitForTimeout(400);
ok(await page.evaluate(() => /Changed/.test(document.querySelector("main").innerText)), "Common answer change shows Changed + Reset");
await open("learned"); ok(await page.evaluate(() => /Keep/.test(document.querySelector("main").innerText)), "Learned shows pending with Keep");
await open("accounts"); ok(await page.evaluate(() => /Citadel Freight/.test(document.querySelector("main").innerText)), "Accounts lists Workday site");
await open("history"); await page.click("text=Senior Backend Engineer"); await page.waitForTimeout(400);
ok(await page.evaluate(() => Boolean(document.querySelector("aside[aria-label='Application details']"))), "History drawer opens"); await shot("history-drawer");
await open("resumes"); ok(await page.evaluate(() => location.hash === "#resumes" && Boolean(document.querySelector("[data-sec=contact]"))), "Old #resumes link lands on Profiles");
await open("settings"); ok(await page.evaluate(() => /Your sign-in/.test(document.querySelector("main")?.innerText || "")), "Old #settings link lands on Accounts");
console.log(res.join("\n"));
