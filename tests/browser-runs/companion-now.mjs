// Run with: ego-browser nodejs < tests/browser-runs/companion-now.mjs (serve extension/ on 127.0.0.1:4173 first).
// The Companion's Now card: step bar, send summary and Hold to Submit (asks the page to press its own button).
const { out, seed, stub, STATUSES } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const fs = await import("node:fs/promises");
const SCHEME = (await fs.readFile(out + "scheme.txt", "utf8").catch(() => "light")).trim();
const found = (await listTaskSpaces()).find(s => s.name === "applykit look");
const task = found ? await taskSpace(found.id) : await taskSpace("applykit look");
const page = (await task.pages())[0];
await page.cdp("Network.enable", {}); await page.cdp("Network.setCacheDisabled", { cacheDisabled: true });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: SCHEME }] });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 360, height: 760, deviceScaleFactor: 2, mobile: false });
const ready = { 1: { kind: 'ready', company: 'Northwind Labs', jobTitle: 'Senior Backend Engineer', platform: 'Workday', filled: 18, items: [], resume: 'Alex_Morgan_Mock.pdf', profile: { id: 'mock-alex-morgan', name: 'Mock' }, trust: { key: 'Workday', platform: 'Workday', auto: false },
  step: { index: 2, total: 3, name: 'Review' }, primary: { label: 'Submit', final: true, verb: 'Submit' },
  summary: { company: 'Northwind Labs', rows: [['Role', 'Senior Backend Engineer'], ['Résumé', 'Alex_Morgan_Mock.pdf'], ['Answers', '14, 2 typed by you'], ['Salary', '$165,000']], warn: 'Last time you told Northwind Labs 150000 (2026-10-02).' } } };
const { identifier } = await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: stub(seed(), ready) });
const res = [], ok = (c, m, d) => res.push((c ? "PASS " : "FAIL ") + m + (d !== undefined ? " " + JSON.stringify(d).slice(0, 160) : ""));
await page.goto("about:blank"); await page.goto("http://127.0.0.1:4173/sidepanel.html"); await page.waitForTimeout(1200);
await page.evaluate(() => document.querySelector('#tab-today').click()); await page.waitForTimeout(500);
const t = await page.evaluate(() => document.getElementById('page-card').innerText.replace(/\s+/g, ' '));
ok(/Step 3 of 3 · Review/.test(t) && /Send to Northwind Labs\?/.test(t) && /Last time you told/.test(t) && /Hold to Submit/.test(t), "Now card: step, summary, hold", t);
await page.screenshot({ path: out + SCHEME + "-cn-1-now.png" });
const b = await page.evaluate(() => { const r = document.querySelector('.btn.hold').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await page.mouse.move(b.x, b.y); await page.mouse.down(); await page.waitForTimeout(300); await page.mouse.up(); await page.waitForTimeout(300);
ok(!(await page.evaluate(() => (window.__sent || []).some(m => m.type === 'applykit:press-primary'))), "short press sends nothing");
await page.mouse.move(b.x, b.y); await page.mouse.down(); await page.waitForTimeout(1250); await page.mouse.up(); await page.waitForTimeout(300);
ok(await page.evaluate(() => (window.__sent || []).some(m => m.type === 'applykit:press-primary')), "hold asks the page to press Submit");
ok(await page.evaluate(() => document.querySelectorAll('.seg button').length === 2 && !document.getElementById('tab-you')), "two tabs: Today and Applications");
ok(await page.evaluate(() => /Filling with/.test(document.getElementById('setup').innerText) && /Fill automatically/.test(document.getElementById('setup').innerText) && document.querySelectorAll('#setup .tile').length >= 2), "résumé menu and auto-fill switch live in Today");
const g = await page.evaluate(() => document.getElementById('glance').innerText.replace(/\s+/g, ' '));
ok(/this week/.test(g) && /waiting/.test(g), "tappable counts in Today", g);
await page.evaluate(() => [...document.querySelectorAll('#glance .stat')].find(b => /waiting/.test(b.innerText)).click()); await page.waitForTimeout(400);
ok(await page.evaluate(() => !document.getElementById('view-applications').hidden && /Waiting/.test(document.querySelector('.filters [aria-pressed=true]')?.textContent || '')), "a count opens Applications filtered");
await page.screenshot({ path: out + SCHEME + "-cn-2-apps.png" });
await page.evaluate(() => { const s = document.querySelector('select[aria-label="Status for Northwind Labs"]'); s.value = 'Interview'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(400);
ok(await page.evaluate(() => window.__state.applications.find(a => a.company === 'Northwind Labs').status === 'Interview'), "status changes from the list");
await page.evaluate(() => document.querySelector('.filters button').click()); await page.waitForTimeout(200);
await page.evaluate(() => [...document.querySelectorAll('#apps .li.app button.t')].find(b => /Quill/.test(b.innerText)).click()); await page.waitForTimeout(400);
ok(await page.evaluate(() => /Started/.test(document.querySelector('#apps .track .now')?.textContent || '')), "detail shows the status progression");
await page.screenshot({ path: out + SCHEME + "-cn-3-detail.png" });
await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier });
console.log(res.join("\n"));
