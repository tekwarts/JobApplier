// Run with: ego-browser nodejs < tests/browser-runs/pages.mjs — screenshots the Companion's three tabs and the You page.
const { ext, out, seed, stub, STATUSES } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const fs = await import("node:fs/promises");
const SCHEME = (await fs.readFile(out + "scheme.txt", "utf8").catch(() => "light")).trim();
const existing = (await listTaskSpaces()).find(s => s.name === "applykit capsule");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit capsule");
const page = (await task.pages())[0];
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: SCHEME }] });
const { identifier } = await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: stub(seed(), STATUSES) });
const errors = [];
// Companion at side-panel width
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 360, height: 900, deviceScaleFactor: 2, mobile: false });
await page.goto("file://" + ext + "sidepanel.html"); await page.waitForTimeout(1200);
await page.screenshot({ path: out + SCHEME + "-cp-today.png" });
for (const v of ["applications", "you"]) { await page.click(`button[data-view=${v}]`); await page.waitForTimeout(500); await page.screenshot({ path: out + SCHEME + "-cp-" + v + ".png" }); }
await page.click("button[data-view=applications]"); await page.waitForTimeout(300);
await page.click("text=Northwind Labs"); await page.waitForTimeout(400); await page.screenshot({ path: out + SCHEME + "-cp-detail.png" });
console.log("companion", JSON.stringify(await page.evaluate(() => ({ title: document.querySelector('.view:not([hidden]) .lt')?.textContent, text: document.querySelector('.view:not([hidden])').innerText.slice(0, 300) }))));
// You page
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 2, mobile: false });
await page.goto("file://" + ext + "you.html"); await page.waitForTimeout(1200);
await page.screenshot({ path: out + SCHEME + "-you-1.png" });
await page.evaluate(() => document.getElementById('answers').scrollIntoView()); await page.waitForTimeout(300);
await page.screenshot({ path: out + SCHEME + "-you-2.png" });
await page.evaluate(() => document.getElementById('sites').scrollIntoView()); await page.waitForTimeout(300);
await page.screenshot({ path: out + SCHEME + "-you-3.png" });
await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier });
