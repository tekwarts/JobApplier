// Run with: ego-browser nodejs < tests/browser-runs/welcome.mjs — onboarding with a fictional résumé, stubbed storage.
const { ext, out, stub } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const fs = await import("node:fs/promises");
const SCHEME = (await fs.readFile(out + "scheme.txt", "utf8").catch(() => "light")).trim();
const task = await taskSpace((await listTaskSpaces()).find(s => s.name === "applykit capsule").id);
const page = (await task.pages())[0];
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: SCHEME }] });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1100, height: 860, deviceScaleFactor: 2, mobile: false });
const { identifier } = await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: stub({ profiles: [], applicationPreferences: undefined }) });
await page.goto("http://127.0.0.1:4173/welcome.html"); await page.waitForTimeout(600);
await page.screenshot({ path: out + SCHEME + "-w1.png" });
await page.setInputFiles("#file", ["/Users/lixiong/Desktop/JobApplyAssistant/tests/fixtures/mock-resume.pdf"]);
await page.waitForFunction(() => !document.getElementById('found-step').hidden || !document.getElementById('error').hidden, undefined, { timeout: 15000 }).catch(() => {});
console.log(await page.evaluate(() => ({ error: document.getElementById('error').hidden ? '' : document.getElementById('error').textContent, found: document.getElementById('found').innerText })));
await page.screenshot({ path: out + SCHEME + "-w2.png" });
await page.click("#looks-right"); await page.waitForTimeout(500); await page.screenshot({ path: out + SCHEME + "-w3.png" });
await page.click("text=United States"); await page.click("#countries-next"); await page.waitForTimeout(400); await page.screenshot({ path: out + SCHEME + "-w4.png" });
// One login for job sites: the email comes from the résumé; Suggest fills a strong password; Save stores workdayAccount.
console.log(await page.evaluate(() => ({ email: document.getElementById('login-email').value, why: document.querySelector('#logins .sub').textContent })));
await page.click("#login-save"); await page.waitForTimeout(200);
console.log(await page.evaluate(() => document.getElementById('login-error').textContent));
await page.click("#login-suggest"); await page.screenshot({ path: out + SCHEME + "-w5.png" });
await page.click("#login-save"); await page.waitForTimeout(500); await page.screenshot({ path: out + SCHEME + "-w6.png" });
console.log(JSON.stringify(await page.evaluate(() => ({ screen: location.hash, login: __state.workdayAccount && { ...__state.workdayAccount, password: __state.workdayAccount.password ? 'set(' + __state.workdayAccount.password.length + ')' : '' } }))));
console.log(JSON.stringify(await page.evaluate(() => ({ profiles: __state.profiles.map(p => ({ name: p.name, first: p.firstName, last: p.lastName, email: p.email, work: (p.workHistory || []).length, edu: (p.education || []).length, skills: p.technicalSkills })), selected: __state.selectedProfile ? 'set' : '', countries: __state.applicationPreferences?.countries }))));
await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier });
