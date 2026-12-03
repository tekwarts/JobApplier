// Run with: ego-browser nodejs < tests/browser-runs/you-resume.mjs (serve extension/ on 127.0.0.1:4173 first).
// Résumé editing inside You, in the same tab: open, shared vs own edits, add position, validation, delete, Add sheet.
const { out, seed, stub } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const fs = await import("node:fs/promises");
const SCHEME = (await fs.readFile(out + "scheme.txt", "utf8").catch(() => "light")).trim();
const found = (await listTaskSpaces()).find(s => s.name === "applykit look");
const task = found ? await taskSpace(found.id) : await taskSpace("applykit look");
const page = (await task.pages())[0];
await page.cdp("Network.enable", {}); await page.cdp("Network.setCacheDisabled", { cacheDisabled: true });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: SCHEME }] });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 2, mobile: false });
const { identifier } = await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: stub(seed()) });
const ok = (c, m, d) => console.log((c ? "PASS " : "FAIL ") + m + (d !== undefined ? " " + JSON.stringify(d) : ""));
const shot = n => page.screenshot({ path: out + SCHEME + "-yr-" + n + ".png" });
const S = () => page.evaluate(() => window.__state);
await page.goto("about:blank"); await page.goto("http://127.0.0.1:4173/you.html#resumes"); await page.waitForTimeout(1000);
const loc0 = await page.evaluate(() => location.pathname);
await page.click("#resumes a.t >> nth=1"); await page.waitForTimeout(700);
ok(await page.evaluate(() => location.pathname) === loc0 && /#resume\/mock-data/.test(await page.url()), "clicking a résumé stays on you.html", await page.url());
ok(await page.evaluate(() => !document.getElementById('detail').hidden && document.querySelectorAll('#main > .sec:not([hidden])').length === 0), "detail replaces the sections in place");
ok(await page.evaluate(() => document.querySelector('.side a.on')?.dataset.sec) === 'resumes', "sidebar keeps Résumés selected");
await shot("1-detail");
// shared edit: email changes in both résumés (same value before)
await page.fill("#rf-email", "alex.new.mock@example.com"); await page.press("#rf-email", "Tab"); await page.waitForTimeout(500);
let st = await S();
ok(st.profiles.every(p => p.email === "alex.new.mock@example.com"), "shared field updates every résumé with the same value", st.profiles.map(p => p.email));
ok(await page.evaluate(() => document.activeElement?.id), "focus survives the save", await page.evaluate(() => document.activeElement?.id));
const toast = await page.evaluate(() => document.getElementById('toast').innerText);
ok(/Undo/.test(toast), "save shows an Undo toast", toast);
await page.click("#toast button"); await page.waitForTimeout(400);
ok((await S()).profiles.every(p => p.email !== "alex.new.mock@example.com"), "Undo restores");
// own edit
await page.fill("#rf-jobTitle", "ML Platform Engineer"); await page.press("#rf-jobTitle", "Tab"); await page.waitForTimeout(500);
st = await S();
ok(st.profiles.find(p => p.id === 'mock-data').jobTitle === "ML Platform Engineer" && st.profiles.find(p => p.id !== 'mock-data').jobTitle !== "ML Platform Engineer", "headline changes only this résumé");
// invalid email
await page.fill("#rf-email", "not-an-email"); await page.press("#rf-email", "Tab"); await page.waitForTimeout(300);
ok(await page.evaluate(() => document.getElementById('rf-email').getAttribute('aria-invalid')) === 'true' && (await S()).profiles.every(p => p.email !== 'not-an-email'), "invalid email is flagged and not saved");
await page.fill("#rf-email", "alex.morgan.mock@example.com"); await page.press("#rf-email", "Tab"); await page.waitForTimeout(300);
// add a position whose end is before its start (a month picker makes malformed dates impossible), then fix it
const setMonth = (id, v) => page.evaluate(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
await page.click("text=Add position"); await page.waitForTimeout(300);
ok(await page.evaluate(() => document.getElementById('work-0-startDate')?.type === 'month'), "dates use a month picker");
await page.fill("#work-0-company", "Ledgerline"); await page.fill("#work-0-title", "Staff Engineer");
await setMonth("work-0-startDate", "2025-03"); await page.waitForTimeout(300);
await page.evaluate(() => { const c = document.querySelector('.editor input[aria-label="I work here now"]'); if (c?.checked) c.click(); }); await page.waitForTimeout(300);
const endId = await page.evaluate(() => document.querySelector('.editor input[id$="-endDate"]')?.id);
await setMonth(endId, "2024-01"); await page.waitForTimeout(300);
await page.click(".editor .btn:text-is(\"Done\")"); await page.waitForTimeout(300);
const err = await page.evaluate(() => document.querySelector('.editor .err:not([hidden])')?.textContent);
ok(Boolean(err), "an impossible date range shows an inline error", err);
await shot("2-position-error");
const endId2 = await page.evaluate(() => document.querySelector('.editor input[id$="-endDate"]')?.id);
await setMonth(endId2, "2025-11"); await page.waitForTimeout(500);
st = await S();
ok(st.profiles.find(p => p.id === 'mock-data').workHistory.some(w => w.company === 'Ledgerline' && w.startDate === '2025-03' && w.endDate === '2025-11'), "fixing it saves on its own, no Save button", st.profiles.find(p => p.id === 'mock-data').workHistory.map(w => w.company + ' ' + w.startDate + '-' + w.endDate));
ok(await page.evaluate(() => !document.querySelector('#detail .btn:not(.quiet):not(.danger):not(.destructive)')?.textContent?.match(/^Save/)), "no Save buttons in the résumé editor");
// story row deep link from overview
await page.goto("http://127.0.0.1:4173/you.html#story"); await page.waitForTimeout(800);
await page.click("#story a.li >> nth=0"); await page.waitForTimeout(700);
ok(await page.evaluate(() => Boolean(document.querySelector('.editor')) && location.hash.includes('/work-0')), "a Story row opens that position expanded", await page.url());
await shot("3-story-deeplink");
// back
await page.click(".back"); await page.waitForTimeout(500);
ok(await page.evaluate(() => location.hash === '#resumes' && document.getElementById('detail').hidden), "‹ Résumés returns to the list");
// browser back goes to the previous view
await page.evaluate(() => history.back()); await page.waitForTimeout(500);
ok(await page.evaluate(() => location.hash.startsWith('#resume/')), "browser Back returns to the résumé", await page.url());
// delete with in-page confirmation
await page.goto("http://127.0.0.1:4173/you.html#resume/mock-data"); await page.waitForTimeout(700);
await page.click("text=Delete…"); await page.waitForTimeout(300); await shot("4-delete-confirm");
await page.click(".btn.destructive"); await page.waitForTimeout(600);
ok((await S()).profiles.length === 1 && await page.evaluate(() => location.hash === '#resumes'), "delete asks in the page, then removes and returns");
// Add sheet: read the fictional PDF
await page.click("#resumes .li.add"); await page.waitForTimeout(400); await shot("5-add-sheet");
await page.setInputFiles("#add-file", ["/Users/lixiong/Desktop/JobApplyAssistant/tests/fixtures/mock-resume.pdf"]);
await page.waitForFunction(() => location.hash.startsWith('#resume/') , undefined, { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(600);
ok(await page.evaluate(() => location.hash.startsWith('#resume/') && Boolean(document.querySelector('.note-card'))), "Add reads the file and opens the new résumé with what to check", await page.evaluate(() => document.querySelector('.note-card')?.innerText));
await shot("6-imported");
await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier });
