// Run with: ego-browser nodejs < tests/browser-runs/capsule-polish.mjs
// 2.2 polish on local fixtures with the mock profile: Hold to Submit (short press does nothing, hold sends, keyboard
// needs two presses), the send summary, the toolbar badge, past-answer suggestions, and Workday-style steps.
const { inject, cap, out, fixtures } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/capsule-lib.mjs");
const fs = await import("node:fs/promises");
const SCHEME = (await fs.readFile(out + "scheme.txt", "utf8").catch(() => "light")).trim();
const existing = (await listTaskSpaces()).find(s => s.name === "applykit capsule");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit capsule", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 820, deviceScaleFactor: 2, mobile: false });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: SCHEME }] });
const results = [], ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + String(x).slice(0, 140) : ''}`);
const R = fn => page.evaluate(`(()=>{const r=document.querySelector('aside[data-applykit-ui]').shadowRoot;${fn}})()`);
const shot = n => page.screenshot({ path: out + SCHEME + "-pol-" + n + ".png" });
const answers = [{ question: 'Why do you want to work at Fieldstone?', answer: 'I want to build payment systems people never have to think about, and your ledger team is doing exactly that.' }];
const past = { company: 'Northwind Labs', answer: '150000', appliedAt: '2026-10-02' };
// ── single-page form ──
await page.goto("about:blank"); await page.goto("file://" + fixtures + "northwind-apply.html");
await inject(page, { answers, past }); await page.waitForTimeout(1200);
await R(`[...r.querySelectorAll('.cbtn')].find(b=>b.textContent==='Fill').click()`); await page.waitForTimeout(6000);
await R(`[...r.querySelectorAll('.cbtn')].find(b=>/Review/.test(b.textContent)).click()`); await page.waitForTimeout(600);
const sheet = await R(`return r.querySelector('.sheet').innerText`);
ok('essay suggestion offered', /From your past answers/i.test(sheet) && /payment systems people never/.test(sheet), sheet.replace(/\s+/g, ' ').slice(0, 120));
await shot('1-suggest');
await R(`[...r.querySelectorAll('.sugg .cbtn')][0].click()`); await page.waitForTimeout(400);
ok('suggestion fills the essay', await page.evaluate(() => /payment systems people never/.test(document.getElementById('why').value)));
// resolve the rest: confirm checks, answer the short question, attach a file
for (let i = 0; i < 3; i++) await R(`[...r.querySelectorAll('.cbtn')].find(b=>b.textContent==='✓ Correct')?.click()`);
await R(`const i=r.querySelector('.row input[type=text]');if(i){i.value='Payments platform';i.dispatchEvent(new Event('input'));[...r.querySelectorAll('.cbtn')].find(b=>b.textContent==='Use').click()}`);
await page.waitForTimeout(800);
await page.evaluate(() => { const dt = new DataTransfer(); dt.items.add(new File(["%PDF-1.4 mock"], "Alex_Morgan_Mock.pdf", { type: "application/pdf" })); const f = document.getElementById('resume'); f.files = dt.files; f.dispatchEvent(new Event('change', { bubbles: true })); });
await page.waitForTimeout(2500);
let c = await cap(page);
ok('ready shows Hold to Submit', /Hold to Submit/.test(c.text), c.text);
await R(`r.querySelector('.cbtn.hold').dispatchEvent(new MouseEvent('mouseenter'))`); await page.waitForTimeout(400);
const sum = await R(`const s=r.querySelector('.summary');return s.hidden?null:s.innerText`);
ok('send summary', /Send to Northwind Labs\?/.test(sum || '') && /Résumé/.test(sum) && /Answers/.test(sum), (sum || '').replace(/\s+/g, ' '));
ok('past salary warning', /Last time you told Northwind Labs 150000/.test(sum || ''), (sum || '').replace(/\s+/g, ' '));
await shot('2-ready-summary');
const box = await R(`const b=r.querySelector('.cbtn.hold').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}`);
// short press: nothing is sent
await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.waitForTimeout(300); await page.mouse.up(); await page.waitForTimeout(600);
ok('short press sends nothing', await page.evaluate(() => Boolean(document.getElementById('application_form'))));
// keyboard: first press asks, it does not send
await R(`r.querySelector('.cbtn.hold').focus()`); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
c = await cap(page); ok('keyboard asks to confirm', /Press again to Submit/.test(c.text) && await page.evaluate(() => Boolean(document.getElementById('application_form'))), c.text);
await page.waitForTimeout(4300);
// hold for one second: the site's own Submit is pressed
await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.waitForTimeout(500); await shot('3-holding'); await page.waitForTimeout(800); await page.mouse.up();
await page.waitForTimeout(3500);
ok('hold submits through the site button', await page.evaluate(() => /Thank you for applying/.test(document.body.innerText)));
c = await cap(page); ok('learning card after submit', c.sheet && /Applied to/.test(c.sheet), (c.sheet || c.text));
const badges = await page.evaluate(() => window.__msgs.filter(m => m.type === 'application:badge').map(m => m.text));
ok('toolbar badge follows the state', badges.some(t => /^\d+$/.test(t)) && badges.includes('✓'), JSON.stringify(badges));
await shot('4-after');
// ── multi-step (Workday-style) ──
await page.goto("about:blank"); await page.goto("file://" + fixtures + "northwind-steps.html");
await inject(page, { auto: true, answers }); await page.waitForTimeout(5000);
c = await cap(page); ok('step 1 ready with Continue', /Step 1 of 3/.test(c.text) && /Save and Continue/.test(c.text), c.text);
await shot('5-step1');
await page.keyboard.down('Meta'); await page.keyboard.press('Enter'); await page.keyboard.up('Meta'); await page.waitForTimeout(5000);
c = await cap(page); ok('⌘↩ continues to step 2', await page.evaluate(() => location.hash.includes('Application')) && /Step 2 of 3/.test(c.text), c.text);
await shot('6-step2');
await page.evaluate(() => { const t = document.getElementById('why'); t.focus(); t.value = 'I like ledgers.'; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); t.blur(); });
await page.waitForTimeout(2500);
c = await cap(page);
if (/Save and Continue/.test(c.text)) await R(`[...r.querySelectorAll('.cbtn')].find(b=>b.textContent==='Save and Continue').click()`);
await page.waitForTimeout(4500);
c = await cap(page); ok('last step holds to Submit', /Step 3 of 3/.test(c.text) && /Hold to Submit/.test(c.text), c.text);
await shot('7-step3');
console.log(results.join("\n"));
