// Run with: ego-browser nodejs < tests/browser-runs/capsule.mjs   (pass "dark" via env-less flag file: see SCHEME below)
// The Capsule end to end on a local Greenhouse-style form: offer → fill → review sheet → resolve → ready → submit →
// learning card. Mock profile only; the fixture's submit handler only swaps in a thank-you message.
const { inject, cap, out, fixtures } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/capsule-lib.mjs");
const fs = await import("node:fs/promises");
const SCHEME = (await fs.readFile(out + "scheme.txt", "utf8").catch(() => "light")).trim();
const existing = (await listTaskSpaces()).find(s => s.name === "applykit capsule");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit capsule", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 820, deviceScaleFactor: 2, mobile: false });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: SCHEME }] });
await page.goto("file://" + fixtures + "northwind-apply.html");
await inject(page);
await page.waitForTimeout(1500);
const R = fn => page.evaluate(`(()=>{const r=document.querySelector('aside[data-applykit-ui]').shadowRoot;${fn}})()`);
const shot = async name => page.screenshot({ path: out + SCHEME + "-" + name + ".png" });
const log = async (name) => { const c = await cap(page); console.log(name.padEnd(10), JSON.stringify(c)); return c; };
await log("offer"); await shot("1-offer");
await R(`[...r.querySelectorAll('.cbtn')].find(b=>b.textContent==='Fill').click()`);
await page.waitForTimeout(120); await log("filling"); await shot("2-filling");
await page.waitForTimeout(6000); await log("review"); await shot("3-review");
await R(`[...r.querySelectorAll('.cbtn')].find(b=>/Review/.test(b.textContent)).click()`);
await page.waitForTimeout(700); await log("sheet"); await shot("4-sheet");
// Confirm the two checks, answer the short question inline (with Remember on), then write the essay on the page.
await R(`[...r.querySelectorAll('.cbtn')].filter(b=>b.textContent==='✓ Correct')[0].click()`); await page.waitForTimeout(400);
await R(`const i=r.querySelector('.row input[type=text]');i.value='Payments platform';i.dispatchEvent(new Event('input'))`);
await R(`[...r.querySelectorAll('.cbtn')].find(b=>b.textContent==='Use').click()`); await page.waitForTimeout(500);
await log("resolved2"); await shot("5-sheet-progress");
await R(`[...r.querySelectorAll('.cbtn')].filter(b=>b.textContent==='✓ Correct')[0].click()`); await page.waitForTimeout(400);
await R(`[...r.querySelectorAll('.cbtn')].find(b=>/Jump to field/.test(b.textContent)&&b.closest('.row').innerText.includes('Northwind')).click()`);
await page.waitForTimeout(800);
console.log("focused", await page.evaluate(() => document.activeElement?.id));
await page.keyboard.type("I want to build payment rails that feel invisible.");
await page.waitForTimeout(2500); await log("after-essay"); await shot("6-after-essay");
const fileInput = "/Users/lixiong/Desktop/JobApplyAssistant/tests/fixtures/northwind-apply.html";
await page.evaluate(() => { const dt = new DataTransfer(); dt.items.add(new File(["%PDF-1.4 mock"], "Alex_Morgan_Mock.pdf", { type: "application/pdf" })); const f = document.getElementById('resume'); f.files = dt.files; f.dispatchEvent(new Event('change', { bubbles: true })); });
await page.waitForTimeout(2500); await log("ready"); await shot("7-ready");
await page.waitForTimeout(3500); await log("faded");
await page.evaluate(() => document.querySelector('button.submit').click());
await page.waitForTimeout(3500); await log("learn"); await shot("8-learn");
await R(`r.querySelector('.li input[type=checkbox]').click()`);await page.waitForTimeout(200);await shot('8b-learn-on');
await R(`r.querySelector('.foot .cbtn:last-child').click()`); await page.waitForTimeout(800);
await log("saved"); await shot("9-saved");
console.log(JSON.stringify(await page.evaluate(() => window.__msgs.filter(m => !/profiles|detent/.test(m.type)).map(m => m.type + (m.question ? ':' + m.question + '=' + m.answer : '') + (m.job?.submitted ? ':submitted snapshot=' + (m.job.snapshot?.answers?.length) : '')))));
