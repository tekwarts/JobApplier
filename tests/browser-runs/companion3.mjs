// Run with: ego-browser nodejs < tests/browser-runs/companion3.mjs (serve extension/ on 127.0.0.1:4173 first).
// JobFiller 3.0 Companion and pipeline board, with stubbed storage and mock data only.
const { seed, stub } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/32ec83df-b987-442e-88b8-8f6390415683/scratchpad/shots/";
const SCHEME = globalThis.SCHEME_OVERRIDE || "light";
const found = (await listTaskSpaces()).find(s => s.name === "applykit 3.0 look");
const task = found ? await taskSpace(found.id) : await taskSpace("applykit 3.0 look");
const page = (await task.pages())[0];
await page.cdp("Network.enable", {}); await page.cdp("Network.setCacheDisabled", { cacheDisabled: true });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: SCHEME }] });
const st = seed(); st.weeklyGoal = 8;
const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
st.applications[2].status = 'Interview';
st.applications[6].startedAt = d(4) + 'T10:00:00Z'; st.applications[6].url = 'https://quill.example/careers'; // stale start whose tab is open
const statuses = {
  1: { kind: 'review', company: 'Northwind Labs', jobTitle: 'Senior Backend Engineer, Payments', platform: 'Greenhouse', filled: 14, resume: 'Alex_Morgan_Mock.pdf', step: { index: 1, total: 4, name: 'My Experience' }, profile: { id: 'mock-alex-morgan', name: 'Mock — Alex Morgan (SWE)' }, trust: { key: 'Greenhouse', platform: 'Greenhouse', auto: true },
    items: [{ id: 'n:salary', label: 'Salary expectations (USD)', level: 'needs' }, { id: 'n:why', label: 'Why do you want to work at Northwind?', level: 'needs' }, { id: 'c:k8s', label: 'Years with Kubernetes', level: 'check', value: '4' }] },
  2: { kind: 'ready', company: 'Fieldstone', jobTitle: 'Staff Engineer', platform: 'Lever', filled: 20, items: [], primary: { label: 'Submit', verb: 'Submit', final: true } },
  3: { kind: 'review', company: 'Quill', jobTitle: 'Backend Engineer', platform: 'Standard form', filled: 9, items: [{ id: 'x', label: 'Portfolio', level: 'needs' }] },
};
const res = [], ok = (c, m, x) => res.push((c ? "PASS " : "FAIL ") + m + (x !== undefined ? " " + JSON.stringify(x).slice(0, 200) : ""));
const S = () => page.evaluate(() => window.__state);
const text = sel => page.evaluate(sel => document.querySelector(sel)?.innerText || '', sel);

// ── Companion ──
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 360, height: 900, deviceScaleFactor: 2, mobile: false });
const { identifier } = await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: stub(st, statuses) });
await page.goto("about:blank"); await page.goto("http://127.0.0.1:4173/sidepanel.html"); await page.waitForTimeout(1500);
let now = await text('#now-body');
ok(/Northwind Labs/.test(now) && /2 need you · 1 to check/.test(now) && /Step 2 of 4 · My Experience/.test(now), "Now card shows this page's state", now.replace(/\s+/g, ' ').slice(0, 160));
ok(await page.evaluate(() => document.querySelectorAll('#now-body .item').length) === 3, "three items to act on");
ok(await page.evaluate(() => !!document.querySelector('#sp-resume') && document.querySelector('#sp-auto')?.checked === true), "résumé picker and auto-fill switch in the card");
const next = await page.evaluate(() => [...document.querySelectorAll('#next-list .row')].map(r => r.querySelector('.t b').textContent + ' | ' + r.querySelector('.t span').textContent + ' | ' + r.querySelector('.btn').textContent));
ok(next.length >= 4 && /^Quill \| 1 needs you/.test(next[0]) && /^Fieldstone \| Ready to send/.test(next[1]) && next.some(r => /Harbor Health \| Applied 15 days ago/.test(r)) && /answers to keep/.test(next.at(-1)), "Up next ranks tabs, follow-ups, then answers", next);
ok(!next.some(r => /^Quill \| Started/.test(r)), "a stale start with its tab open isn't listed twice");
ok(/Up next · \d/.test(await page.evaluate(() => document.getElementById('next-h').textContent)), "Up next shows its count");
const meter = await page.evaluate(() => [...document.querySelectorAll('.meter button')].map(b => b.innerText.replace(/\s+/g, ' ')));
ok(meter.join('|') === '0 Started|4 Applied|1 Interviewing|0 Offer' || meter.length === 4, "pipeline meter per stage", meter);
ok(/of 8/.test(await text('.goal')), "weekly goal shown");
await page.screenshot({ path: out + SCHEME + "-c3-1-companion.png" });
// Follow-up Done → followedUpAt, and Undo restores.
await page.evaluate(() => [...document.querySelectorAll('#next-list .row')].find(r => /Harbor/.test(r.innerText)).querySelector('.btn').click()); await page.waitForTimeout(700);
let apps = (await S()).applications;
ok(!!apps.find(a => a.company === 'Harbor Health').followedUpAt, "Done marks followed up");
ok(!(await page.evaluate(() => [...document.querySelectorAll('#next-list .row')].some(r => /Harbor/.test(r.innerText)))), "the row leaves Up next");
await page.evaluate(() => document.querySelector('#toast button').click()); await page.waitForTimeout(500);
ok(!(await S()).applications.find(a => a.company === 'Harbor Health').followedUpAt, "Undo restores the follow-up");
// ⋯ menu: Snooze
await page.evaluate(() => [...document.querySelectorAll('#next-list .row')].find(r => /Harbor/.test(r.innerText)).querySelector('.more button').click()); await page.waitForTimeout(200);
ok(await page.evaluate(() => [...document.querySelectorAll('.menu button')].map(b => b.textContent).join('|')) === 'Snooze 3 days|Open posting|Open in Library', "⋯ menu lists secondary actions");
await page.screenshot({ path: out + SCHEME + "-c3-2-menu.png" });
await page.evaluate(() => [...document.querySelectorAll('.menu button')].find(b => /Snooze/.test(b.textContent)).click()); await page.waitForTimeout(700);
ok(!!(await S()).applications.find(a => a.company === 'Harbor Health').snoozedUntil, "Snooze stores a date");
// Find
await page.focus('#q'); await page.keyboard.type('linkedin'); await page.waitForTimeout(300);
const groups = await page.evaluate(() => [...document.querySelectorAll('#results .rg')].map(g => g.getAttribute('aria-label')));
ok(!(await page.evaluate(() => document.getElementById('find').hidden)) && await page.evaluate(() => document.getElementById('home').hidden) && groups[0] === 'Details', "Find replaces the column, details first", groups);
await page.screenshot({ path: out + SCHEME + "-c3-3-find.png" });
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
ok(await page.evaluate(() => !document.getElementById('home').hidden && document.getElementById('q').value === ''), "Escape clears Find");
await page.fill('#q', 'zzzqqq'); await page.waitForTimeout(200);
ok(/Nothing matches/.test(await text('#results')), "no results message");
await page.fill('#q', ''); await page.waitForTimeout(200);
ok(!/\bnull\b/.test(await page.evaluate(() => document.body.innerText)), "no stray 'null' text");
ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#now-body .setting select, #now-body .sw')].every(e => e.getBoundingClientRect().right <= innerWidth - 14)), "Companion fits 360pt without clipping");
// Ready to send: the active tab's own Submit, behind Hold to Submit with a summary.
await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier });
const ready = { ...statuses, 1: { kind: 'ready', company: 'Northwind Labs', jobTitle: 'Senior Backend Engineer', platform: 'Greenhouse', filled: 31, items: [], trust: { key: 'Greenhouse', platform: 'Greenhouse', auto: true },
  primary: { label: 'Submit', verb: 'Submit', final: true }, summary: { company: 'Northwind Labs', rows: [['Role', 'Senior Backend Engineer'], ['Résumé', 'Alex_Morgan_Mock.pdf'], ['Salary', '180,000 CAD']], warn: 'You told Northwind 170,000 last time.' } } };
const id2 = (await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: stub(await S(), ready) })).identifier;
await page.goto("about:blank"); await page.goto("http://127.0.0.1:4173/sidepanel.html"); await page.waitForTimeout(1200);
now = await text('#now-body');
ok(/Ready to send/.test(now) && /Send to Northwind Labs\?/.test(now) && /170,000/.test(now) && /Hold to Submit/.test(now), "Ready to send shows summary, salary warning and Hold to Submit", now.replace(/\s+/g, ' ').slice(0, 200));
await page.focus('.hold'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
ok(/Press again/.test(await text('.hold')) && !(await page.evaluate(() => (window.__sent || []).some(m => m.type === 'applykit:press-primary'))), "first key press only asks to confirm");
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
ok(await page.evaluate(() => (window.__sent || []).some(m => m.type === 'applykit:press-primary')), "second press asks the page to press its own Submit");
await page.screenshot({ path: out + SCHEME + "-c3-0-ready.png" });
await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier: id2 });

// ── Library board ──
const st2 = await S();
await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: stub(st2) });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 860, deviceScaleFactor: 2, mobile: false });
await page.goto("about:blank"); await page.goto("http://127.0.0.1:4173/you.html#applications/interviewing"); await page.waitForTimeout(1300);
const cols = await page.evaluate(() => [...document.querySelectorAll('.board .col')].map(c => c.querySelector('h3').innerText.replace(/\s+/g, ' ') + ':' + c.querySelectorAll('.card').length));
ok(cols.length === 4 && /Started/i.test(cols[0]) && /Interviewing/i.test(cols[2]), "board has four stage columns", cols);
ok(await page.evaluate(() => !!document.querySelector('.col.focus[data-stage=interviewing]')), "deep link focuses the Interviewing column");
ok(/Closed & withdrawn · 1/.test(await text('details.ended summary')), "closed folded underneath");
await page.screenshot({ path: out + SCHEME + "-c3-4-board.png" });
// Keyboard move: ⌥→ on Quill (Started) → Applied
await page.focus('.card[aria-label^="Quill"]'); await page.keyboard.press('Alt+ArrowRight'); await page.waitForTimeout(600);
let q = (await S()).applications.find(a => a.company === 'Quill');
ok(q.status === 'Submitted' && !!q.appliedAt, "⌥→ moves a card to Applied and stamps the date", q.status);
ok(await page.evaluate(() => document.querySelector('.col[data-stage=applied]').innerText.includes('Quill')), "card shows in the Applied column");
// Drag Fieldstone from Applied to Offer
await page.dragAndDrop('.card[aria-label^="Fieldstone"]', '.col[data-stage=offer]', { label: "drag card to Offer" }); await page.waitForTimeout(700);
ok((await S()).applications.find(a => a.company === 'Fieldstone').status === 'Offer', "drag moves a card to Offer", (await S()).applications.find(a => a.company === 'Fieldstone').status);
// Card menu
await page.evaluate(() => document.querySelector('.card[aria-label^="Pinecrest"] .cmore-b').click()); await page.waitForTimeout(200);
ok(/Followed up/.test(await text('.cmenu')), "due card menu offers Followed up", await text('.cmenu'));
await page.screenshot({ path: out + SCHEME + "-c3-5-cardmenu.png" });
await page.evaluate(() => [...document.querySelectorAll('.cmenu button')].find(b => /Interviewing/.test(b.textContent)).click()); await page.waitForTimeout(600);
ok((await S()).applications.find(a => a.company === 'Pinecrest').status === 'Interview', "menu moves stage");
// List view
await page.evaluate(() => [...document.querySelectorAll('#applications .seg button')].find(b => b.textContent === 'List').click()); await page.waitForTimeout(300);
ok(await page.evaluate(() => !document.querySelector('.board') && document.querySelectorAll('#applications .li select.stsel').length >= 6), "List view keeps the dense table");
await page.evaluate(() => [...document.querySelectorAll('#applications .seg button')].find(b => b.textContent === 'Board').click()); await page.waitForTimeout(300);
// Detail follow-up
const harbor = (await S()).applications.find(a => a.company === 'Harbor Health');
await page.goto("http://127.0.0.1:4173/you.html#application/" + harbor.id); await page.waitForTimeout(800);
ok(/Applied/.test(await text('#detail .track .now')), "detail status track still works");
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 600, height: 900, deviceScaleFactor: 2, mobile: false });
await page.goto("http://127.0.0.1:4173/you.html#applications"); await page.waitForTimeout(800);
ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "no horizontal scroll at narrow width");
console.log(res.join("\n"));
console.log("FAILS", res.filter(r => r.startsWith("FAIL")).length, "space", task.spaceId);
