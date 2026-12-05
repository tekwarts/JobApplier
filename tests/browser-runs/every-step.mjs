// Run with: ego-browser nodejs < tests/browser-runs/every-step.mjs
// "Fill every step" (Pro and Sprint Pass) on the local Workday-style fixture with the mock profile: on Pro a filled
// step goes on by itself; a step with a question left stays for the user; Review never goes on; "Stay here" stops it;
// on Free nothing goes on by itself. Mock data only; the fixture's Submit only shows a thank-you message.
const { inject, fixtures } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/capsule-lib.mjs");
const existing = (await listTaskSpaces()).find(s => s.name === "applykit every step");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit every step", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = await task.newPage();
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 820, deviceScaleFactor: 1, mobile: false });
const results = [], ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + String(x).slice(0, 160) : ''}`);
const cap = pg => pg.evaluate(() => { const h = document.querySelector('aside[data-applykit-ui]'); return h ? { text: (h.shadowRoot || h).textContent.replace(/\s+/g, ' ') } : null; });
const wait = ms => new Promise(r => setTimeout(r, ms));
const hash = () => page.evaluate(() => decodeURIComponent(location.hash.slice(1)));
const open = async plan => { await page.goto("about:blank"); await page.goto("file://" + fixtures + "northwind-steps.html");
  await page.evaluate(p => { window.__plan = p; }, plan); await inject(page, { auto: true }); };

// Pro: step 1 fills, then goes on to step 2 without a tap.
await open({ id: 'pro', everyStep: true });
await wait(4200); let c = await cap(page);
ok('pro: step 1 says it is going on', /Going on to the next step/.test(c?.text || '') || (await hash()) === 'Application Questions', c?.text);
await wait(3500);
ok('pro: moved to step 2 by itself', (await hash()) === 'Application Questions', await hash());
// Step 2 has an essay with no AI here: it waits for the user.
await wait(5000); c = await cap(page);
ok('pro: a step with a question left stays', (await hash()) === 'Application Questions' && !/Going on/.test(c?.text || ''), c?.text);
await page.evaluate(() => { const t = document.getElementById('why'); t.focus(); t.value = 'Mock answer for the fixture.'; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); t.blur(); });
await wait(2500); c = await cap(page);
// The user's answer makes the step complete; a press is the user's (we never auto-press a step we stopped on? it may go on)
const before = await hash();
await wait(4500);
const now = await hash();
ok('pro: never goes past Review on its own', now !== 'done' && !(await page.evaluate(() => /Thank you/.test(document.body.innerText))), `${before} → ${now}`);
if (now === 'Review') { c = await cap(page); ok('pro: Review waits for Submit', !/Going on/.test(c?.text || ''), c?.text); }

// Stay here: stops it on step 1.
await open({ id: 'pro', everyStep: true });
let stay = false;
for (let i = 0; i < 40 && !stay; i++) { await wait(150); stay = await page.evaluate(() => { const r = document.querySelector('aside[data-applykit-ui]')?.shadowRoot; const b = r && [...r.querySelectorAll('button')].find(x => x.textContent.trim() === 'Stay here'); if (b) b.click(); return Boolean(b); }); }
await wait(3500);
ok('pro: "Stay here" keeps the user on step 1', stay && (await hash()) !== 'Application Questions', `stay button: ${stay} · ${await hash()}`);

// Free: nothing goes on by itself.
await open({ id: 'free', everyStep: false });
await wait(8000); c = await cap(page);
ok('free: step 1 waits for Continue', (await hash()) !== 'Application Questions' && /Save and Continue/.test(c?.text || ''), c?.text);

console.log(results.join('\n'));
await task.finish({ keep: [] });
