// Run with: ego-browser nodejs < tests/browser-runs/dock-redesign.mjs
// The redesigned dock (pill / bar / sheet / capsule, outline = this step's progress) on local fixtures with the mock
// profile. Nothing leaves the page: the fixture's Submit only shows a thank-you message.
globalThis.OUT = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/d37177aa-ff01-43c3-a181-1e6ce8e5a2fd/scratchpad/";
const { inject, fixtures } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/capsule-lib.mjs");
const S = globalThis.OUT;
const existing = (await listTaskSpaces()).find(s => s.name === "jobfiller dock redesign");
const task = existing ? await taskSpace(existing.id) : await taskSpace("jobfiller dock redesign", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0] || await task.newPage();
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 860, deviceScaleFactor: 2, mobile: false });
const results = [], ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + String(x).slice(0, 160) : ''}`);
const wait = ms => new Promise(r => setTimeout(r, ms));
const D = () => page.evaluate(() => {
  const h = document.querySelector('aside[data-applykit-ui]'); if (!h) return null; const r = h.shadowRoot, c = r.querySelector('[data-card]');
  if (!c) return { text: '' };
  const p = r.querySelector('.dock-edge .p'), b = c.getBoundingClientRect(), sc = r.querySelector('section');
  return { text: c.innerText.replace(/\s+/g, ' ').trim(), w: Math.round(b.width), h: Math.round(b.height), edge: p ? (p.classList.contains('run') ? 'run' : Math.round(100 - parseFloat(p.style.strokeDashoffset || '100'))) : null,
    wait: c.classList.contains('dock-wait'), mini: c.classList.contains('dock-mini'), scroll: sc ? [Math.round(sc.scrollTop), sc.scrollHeight - sc.clientHeight] : null };
});
const until = async (fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await wait(150); } return false; };
const shot = async n => { const r = await page.evaluate(() => { const c = document.querySelector('aside[data-applykit-ui]')?.shadowRoot?.querySelector('[data-card]')?.getBoundingClientRect(); return c ? [c.x, c.y, c.width, c.height] : null; }); if (!r) { results.push('(no dock for ' + n + ')'); return; }
  await page.screenshot({ path: S + n + '.png', clip: { x: Math.max(0, r[0] - 24), y: Math.max(0, r[1] - 24), width: r[2] + 48, height: r[3] + 48, scale: 1 } }); };
const click = label => page.evaluate(l => { const r = document.querySelector('aside[data-applykit-ui]').shadowRoot; const b = [...r.querySelectorAll('button')].find(x => x.innerText.trim().startsWith(l) || x.getAttribute('aria-label') === l); b?.click(); return Boolean(b); }, label);
const sent = () => page.evaluate(() => /Thank you for applying/.test(document.body.innerText));
const hash = () => page.evaluate(() => decodeURIComponent(location.hash.slice(1)));
const answers = [{ question: 'Why do you want to work at Northwind?', answer: 'Mock answer for the local fixture.' }];

// 1. Offer with several profiles: chips above "Fill as …"; one tap on a chip fills with that profile.
await page.goto("about:blank"); await page.goto("file://" + fixtures + "northwind-apply.html");
await inject(page, { ask: true, profiles: ['Alex Morgan', 'Backend Engineer-Alex Morgan', 'AI Engineer-Alex Morgan'], answers });
ok('offer shows Fill as + profile chips', await until(async () => /Ready to fill/.test((await D())?.text || '') && /Or fill with another profile/.test((await D()).text), 8000), (await D())?.text);
await shot('d1-offer');
const chip = await page.evaluate(() => { const r = document.querySelector('aside[data-applykit-ui]').shadowRoot; const b = [...r.querySelectorAll('section button')][0]; const t = b?.innerText; b?.click(); return t; });
const picked = await until(async () => (await page.evaluate(() => window.__msgs.some(m => m.type === 'application:fill-accepted'))) && /Filling|AI writing|left|Ready|done|filled/i.test((await D())?.text || ''), 8000);
ok('one tap on a profile chip starts filling with it', picked, chip + ' → ' + (await D())?.text);

// 2–4. Hands-free through a multi-page form, recorded every 100 ms: pill while working (its % matches the outline),
// "This page is done" with Continue counting down, the review, the 3 s countdown after it, then Submit.
const record = () => page.evaluate(() => { window.__rec = []; setInterval(() => { const r = document.querySelector('aside[data-applykit-ui]')?.shadowRoot, c = r?.querySelector('[data-card]'); if (!c) return;
  const p = r.querySelector('.dock-edge .p'); window.__rec.push({ t: c.innerText.replace(/\s+/g, ' ').trim(), w: Math.round(c.getBoundingClientRect().width), edge: p ? (p.classList.contains('run') ? 'run' : Math.round(100 - parseFloat(p.style.strokeDashoffset || '100'))) : null }); }, 100); });
await page.goto("about:blank"); await page.goto("file://" + fixtures + "northwind-steps.html");
await inject(page, { auto: true, answers }); await record();
ok('submits by itself at the end', await until(sent, 60000));
const rec = await page.evaluate(() => window.__rec);
const pills = rec.filter(x => /^(Filling|Reading the form|AI writing)/.test(x.t));
ok('brief work never makes the dock jump in size', pills.length && pills.every(x => x.w >= 590 || x.w <= 380), JSON.stringify(pills.slice(0, 2)));
const pct = rec.filter(x => /\d+%$/.test(x.t));
ok('every % shown matches the outline', pct.every(x => Number(x.t.match(/(\d+)%$/)[1]) === x.edge), pct.length + ' ' + JSON.stringify(pct.find(x => Number(x.t.match(/(\d+)%$/)[1]) !== x.edge) || ''));
ok('page done: Continue counts down', rec.some(x => /This page is done .*Continue \d$/.test(x.t)), JSON.stringify(rec.find(x => /page is done/.test(x.t))));
ok('review shows what the employer receives', rec.some(x => /receives/.test(x.t)));
ok('3 s countdown after the review', rec.some(x => /Sends when the count ends .*Submit \d$/.test(x.t)), JSON.stringify(rec.find(x => /count ends/.test(x.t))));
ok('dock never says page X of N', !rec.some(x => /\b\d+ of \d+\b/.test(x.t)), JSON.stringify(rec.find(x => /\b\d+ of \d+\b/.test(x.t)) || ''));

// 5. A long review: it scrolls itself; the speed control and pause work; touching during the countdown stops Submit.
await page.goto("about:blank"); await page.goto("file://" + fixtures + "northwind-long.html");
await inject(page, { auto: true, answers });
ok('long review opens', await until(async () => /receives/.test((await D())?.text || ''), 40000), (await D())?.text);
await wait(1300); await shot('d4-review');
const s1 = (await D()).scroll; await wait(700); const s2 = (await D()).scroll;
ok('the review scrolls by itself', s2[1] > 1 && s2[0] > s1[0], JSON.stringify([s1, s2]));
const e1 = (await D()).edge;
ok('outline follows the scroll', typeof e1 === 'number' && Math.abs(e1 - Math.round(100 * s2[0] / s2[1])) < 25, e1 + ' vs ' + JSON.stringify(s2));
await page.evaluate(() => { const s = document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('section dl'); s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true })); });
await wait(300); const pa = (await D()).scroll; await wait(1200); const pb = (await D()).scroll;
ok('touching the list pauses the scroll', /Paused/.test((await D()).text) && pa[0] === pb[0], JSON.stringify([pa, pb]) + ' ' + (await D()).text.slice(-80));
await shot('d5-paused');
await click('2×'); await click('Keep scrolling');
ok('▶ carries on to the countdown', await until(async () => /Sends when the count ends/.test((await D())?.text || ''), 30000), (await D())?.text.slice(-80));
await shot('d5-count');
await page.evaluate(() => { const s = document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('section dl'); s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true })); });
await wait(4500);
ok('touching during the countdown leaves Submit to the user', !(await sent()) && /Take your time/.test((await D()).text), (await D()).text.slice(-80));

// 6. Minimize: the dock becomes a capsule; tapping it opens it again.
await click('Minimize (Esc)'); await wait(700);
const mini = await D();
ok('minimize gives a small capsule', mini.mini && mini.w <= 250 && /Ready to submit/.test(mini.text), JSON.stringify(mini));
await shot('d6-capsule');
await page.evaluate(() => document.querySelector('aside[data-applykit-ui]').shadowRoot.querySelector('[data-card]').click()); await wait(700);
ok('tapping the capsule opens the dock', !(await D()).mini && /receives/.test((await D()).text), (await D()).text);

console.log(results.join('\n'));
console.log('space', task.spaceId);
