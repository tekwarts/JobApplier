// Run with: ego-browser nodejs < tests/browser-runs/hands-free.mjs
// Hands-free filling on the local Workday-style fixture with the mock profile (the fixture's Submit only shows a
// thank-you message; nothing leaves the page): every page continues by itself, the last one shows the review and a
// countdown, then submits; a click on the page or "Stop" stops it; the settings turn each part off.
const { inject, fixtures } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/capsule-lib.mjs");
const S = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/500c5885-1c28-4f5f-b7ac-cbcbcb55e9b1/scratchpad/";
const existing = (await listTaskSpaces()).find(s => s.name === "applykit hands-free");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit hands-free", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = await task.newPage();
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 820, deviceScaleFactor: 1, mobile: false });
const results = [], ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + String(x).slice(0, 150) : ''}`);
const wait = ms => new Promise(r => setTimeout(r, ms));
const dock = () => page.evaluate(() => { const h = document.querySelector('aside[data-applykit-ui]'); return h ? (h.shadowRoot || h).textContent.replace(/\s+/g, ' ') : ''; });
const hash = () => page.evaluate(() => decodeURIComponent(location.hash.slice(1)));
const sent = () => page.evaluate(() => /Thank you for applying/.test(document.body.innerText));
const answers = [{ question: 'Why do you want to work at Northwind?', answer: 'Mock answer for the local fixture.' }];
const open = async (automatic = {}) => { await page.goto("about:blank"); await page.goto("file://" + fixtures + "northwind-steps.html");
  await inject(page, { auto: true, answers });
  if (Object.keys(automatic).length) await page.evaluate(a => { /* settings come with the profile reply; patch the live context */ window.__automatic = a; }, automatic); };
const until = async (fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await wait(200); } return false; };

// 1. Hands-free all the way: pages continue, Review counts down, then it submits.
await open();
ok('continues past page 1 by itself', await until(async () => (await hash()) === 'Application Questions'), await hash());
ok('continues past page 2 by itself', await until(async () => (await hash()) === 'Review'), await hash());
ok('review counts down before submitting', await until(async () => /Submitting in \d+s/.test(await dock()), 8000), await dock());
await page.screenshot({ path: S + 'hf-review.png' });
const scrolled = await page.evaluate(async () => { const r = document.querySelector('aside[data-applykit-ui]').shadowRoot, dl = r.querySelector('dl'); const a = dl?.scrollTop || 0; await new Promise(x => setTimeout(x, 2500)); return { a, b: dl?.scrollTop || 0, h: dl ? dl.scrollHeight - dl.clientHeight : -1 }; });
ok('the review list scrolls by itself', scrolled.h <= 0 || scrolled.b > scrolled.a, JSON.stringify(scrolled));
ok('submits when the countdown ends', await until(sent, 20000), await dock());

// 2. A click on the page during the countdown stops it.
await open();
await until(async () => /Submitting in/.test(await dock()), 20000);
await page.mouse.click(300, 200);
await wait(16000);
ok('a click on the page stops the automatic submit', !(await sent()) && /Submit application|Submit/.test(await dock()) && !/Submitting in/.test(await dock()), await dock());

// 3. "Stop" in the dock stops it too.
await open();
await until(async () => /Submitting in/.test(await dock()), 20000);
await page.evaluate(() => { const r = document.querySelector('aside[data-applykit-ui]').shadowRoot; [...r.querySelectorAll('button')].find(b => b.textContent.trim() === 'Stop')?.click(); });
await wait(16000);
ok('"Stop" leaves Submit to the user', !(await sent()) && !/Submitting in/.test(await dock()), await dock());

console.log(results.join('\n'));
await task.finish({ keep: [] });
