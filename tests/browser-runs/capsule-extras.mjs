// Run with: ego-browser nodejs < tests/browser-runs/capsule-extras.mjs — menu, keyboard, mini, drag, trust, paused, footer lift, suggestion.
const { inject, cap, out, fixtures } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/capsule-lib.mjs");
const task = await taskSpace((await listTaskSpaces()).find(s => s.name === "applykit capsule").id);
const page = (await task.pages())[0];
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 820, deviceScaleFactor: 2, mobile: false });
const R = fn => page.evaluate(`(()=>{const r=document.querySelector('aside[data-applykit-ui]').shadowRoot;${fn}})()`);
const ok = (c, m, d = '') => console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' ' + JSON.stringify(d) : ''));
// 1. footer lift + suggestion (two profiles; title fits the second)
await page.goto("file://" + fixtures + "northwind-footer.html");
await inject(page, { profiles: ["Data Engineer (Data)", "Backend Engineer (Backend)"] });
await page.waitForTimeout(2500);
let c = await cap(page);
ok(c.bottomGap >= 64 + 10, 'capsule sits above the sticky footer', { bottomGap: c.bottomGap });
const callout = await R(`const x=r.querySelector('.callout');return x.hidden?null:x.innerText`);
ok(!callout && /^Backend/.test(c.text) && /Best match/.test(c.text), 'the better résumé becomes the offer itself (no second bubble)', c.text);
await page.screenshot({ path: out + "x1-footer-suggest.png" });
await R(`[...r.querySelectorAll('.cbtn')].find(b=>b.textContent==='Fill').click()`); await page.waitForTimeout(3500);
ok(await page.evaluate(() => __msgs.some(m => m.type === 'application:select-profile' && m.profileId === 'm1')), 'one Fill selects the best match and fills');
// 2. menu
await page.mouse.move(600, 790); await page.waitForTimeout(300);
await R(`r.querySelector('.more').click()`); await page.waitForTimeout(400);
const menu = await R(`const m=r.querySelector('.menu');return m.hidden?null:[...m.querySelectorAll('button,.mh')].map(b=>b.textContent+(b.getAttribute('aria-checked')==='true'?'✓':''))`);
ok(menu && menu.includes('Fill again') && menu.includes('Pause on this site'), '⋯ menu lists secondary actions', menu);
await page.screenshot({ path: out + "x2-menu.png" });
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
ok(await R(`return r.querySelector('.menu').hidden`), 'Escape closes the menu');
// 3. keyboard walk ⌥↓
await page.evaluate(() => document.activeElement?.blur()); await page.evaluate(() => document.getElementById('first_name').focus());
await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(600);
const f1 = await page.evaluate(() => document.activeElement?.id);
await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(600);
const f2 = await page.evaluate(() => document.activeElement?.id);
ok(f1 && f2 && f1 !== f2, '⌥↓ walks items that need you', [f1, f2]);
// 4. mini when the focused field is under the capsule
await page.evaluate(() => { const el = document.getElementById('why'); el.scrollIntoView({ block: 'end' }); window.scrollBy(0, 60); el.focus({ preventScroll: true }); });
await page.waitForTimeout(1800);
const mini = await R(`return r.querySelector('.capsule').classList.contains('mini')`);
const rect = await page.evaluate(() => document.getElementById('why').getBoundingClientRect().bottom);
ok(mini || rect < 820 - 140, 'capsule shrinks to a glyph over the focused field', { mini, fieldBottom: Math.round(rect) });
await page.screenshot({ path: out + "x3-mini.png" });
// 5. drag to the right detent
await page.evaluate(() => document.activeElement?.blur()); await page.waitForTimeout(300);
const box = await R(`const b=r.querySelector('.capsule').getBoundingClientRect();return {x:b.left+30,y:b.top+22}`);
await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.mouse.move(box.x + 200, box.y, { steps: 5 }); await page.mouse.move(1100, box.y, { steps: 8 }); await page.mouse.up();
await page.waitForTimeout(700);
const detent = await R(`return r.querySelector('.dock').dataset.detent`);
c = await cap(page);
ok(detent === 'right' && await page.evaluate(() => __msgs.some(m => m.type === 'application:capsule-detent' && m.detent === 'right')), 'drag snaps to the right detent and is remembered', { detent, centre: c.centre });
await page.screenshot({ path: out + "x4-right.png" });
// 6. trust prompt after the third accepted fill
await page.goto("file://" + fixtures + "northwind-apply.html");
await inject(page, { accepts: 2 });
await page.waitForTimeout(1200);
await R(`[...r.querySelectorAll('.cbtn')].find(b=>b.textContent==='Fill').click()`);
await page.waitForTimeout(5000);
await page.evaluate(() => { const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }; set('clearance', 'Payments'); set('why', 'Because.'); const dt = new DataTransfer(); dt.items.add(new File(['x'], 'cv.pdf')); const f = document.getElementById('resume'); f.files = dt.files; f.dispatchEvent(new Event('change', { bubbles: true })); });
await page.waitForTimeout(2500);
await R(`r.querySelector('.cbtn.amber')?.click()`); await page.waitForTimeout(500);
for (let i = 0; i < 3; i++) { await R(`[...r.querySelectorAll('.cbtn')].find(b=>b.textContent==='✓ Correct')?.click()`); await page.waitForTimeout(400); }
await page.waitForTimeout(1500);
c = await cap(page);
ok(/automatically/.test(c.text), 'after the third fill, the Capsule offers to fill this platform automatically', c.text);
await page.screenshot({ path: out + "x5-trust.png" });
await R(`[...r.querySelectorAll('.cbtn')].find(b=>b.textContent==='Turn on').click()`); await page.waitForTimeout(500);
ok(await page.evaluate(() => __msgs.some(m => m.type === 'application:fill-trust' && m.auto === true)) && /Looks complete|Ready/.test((await cap(page)).text), 'Turn on saves trust and returns to Ready');
// 7. pause from the menu
await R(`r.querySelector('.more').click()`); await page.waitForTimeout(300);
await R(`[...r.querySelectorAll('.menu button')].find(b=>b.textContent==='Pause on this site').click()`); await page.waitForTimeout(500);
c = await cap(page);
ok(/Paused on this site/.test(c.text), 'Pause shows the Paused state with Resume', c.text);
await page.screenshot({ path: out + "x6-paused.png" });
