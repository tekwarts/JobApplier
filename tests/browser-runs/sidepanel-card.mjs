// Run with: ego-browser nodejs < tests/browser-runs/sidepanel-card.mjs
// Loads the real side panel page with a stubbed chrome.* API and the mock profile (plus a generated photo), then
// checks the profile card: photo, name, contact/address/link rows, copy buttons, resume picker.
const fs = await import("node:fs/promises");
const ext = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const stub = `<script>
(() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 256, 256); grad.addColorStop(0, '#f6a15b'); grad.addColorStop(1, '#5b5cf6'); g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 100, 46, 0, 7); g.fill(); g.beginPath(); g.ellipse(128, 236, 86, 70, 0, 0, 7); g.fill();
  const profile = { id: 'mock-alex-morgan', name: 'Mock — Alex Morgan', firstName: 'Alex', lastName: 'Morgan', jobTitle: 'Software Engineer', email: 'alex.morgan.mock@example.com', phone: '+1 416-555-0142', address: '100 Mock Street', address2: 'Unit 5', city: 'Toronto', state: 'Ontario', postalCode: 'M5V 0A1', country: 'Canada', linkedin: 'https://www.linkedin.com/in/alex-morgan-mock', github: 'https://github.com/alex-morgan-mock', portfolio: '', photo: c.toDataURL('image/jpeg', .88), resumeId: 'r1' };
  const store = { profiles: [profile, { id: 'p2', name: 'Backend Engineer-Alex Morgan-Canada PR.pdf', firstName: 'Alex', lastName: 'Morgan', email: 'b@example.com' }, { id: 'p3', name: 'AI Engineer-Alex Morgan', firstName: 'Alex', lastName: 'Morgan' }, { id: 'p4', name: 'Fullstack Engineer-Alex Morgan', firstName: 'Alex', lastName: 'Morgan' }], selectedProfile: profile.id, resumeSelections: {} };
  profile.jobTitle = 'Software Engineer'; profile.yearsOfExperience = '5'; profile.workHistory = [{ title: 'Software Engineer', company: 'Mock Co', location: 'Toronto, ON', startDate: '2021-03', current: true, description: 'Built things.' }, { title: 'Developer', company: 'Example Inc', location: 'Toronto, ON', startDate: '2019-01', endDate: '2021-02', description: 'Shipped features.' }, { title: 'Intern', company: 'Sample Labs', startDate: '2018-05', endDate: '2018-08', description: 'Learned.' }];
  const review = Array.from({ length: 12 }, (_, i) => ({ index: i, label: ['Are you legally authorized to work in Canada?', 'Expected salary (CAD)', 'Why do you want to work here?', 'Cover letter', 'Notice period'][i % 5] + (i > 4 ? ' (' + (i + 1) + ')' : ''), required: i % 3 !== 2 }));
  const status = { filled: 18, review, questions: 9, ready: true, phase: 'Ready for your review — you submit.', platform: 'Greenhouse', country: 'Canada', company: 'mock corp', jobTitle: 'Senior Backend Engineer, Platform', resume: 'Mock Resume Alex.pdf', kept: 3, upload: 'manual-upload-required', answers: [{ index: 0, label: 'Are you legally authorized to work in Canada?', value: 'Yes', source: 'From your work authorization', rememberable: true }, { index: 1, label: 'Email', value: 'alex.morgan.mock@example.com', source: 'From your profile', rememberable: false }, { index: 2, label: 'Why us?', value: 'Typed answer', source: 'Typed by you', rememberable: true }] };
  window.__copied = []; navigator.clipboard.writeText = async t => { __copied.push(t); }; navigator.clipboard.write = async items => { __copied.push('image:' + Object.keys(items[0].types || {}).join() + (items[0].types || []).join()); };
  window.ClipboardItem = window.ClipboardItem || function (o) { this.types = Object.keys(o); };
  window.chrome = { runtime: { id: 'stub', sendMessage: async m => m.type === 'resume:list' ? { ok: true, result: [{ id: 'r1', name: 'Mock Resume Alex.pdf' }, { id: 'r2', name: 'Mock Resume Short.pdf' }] } : { ok: true, result: {} }, openOptionsPage() {}, lastError: null },
    storage: { local: { get: async keys => { const r = {}; for (const k of [keys].flat()) if (k in store) r[k] = store[k]; return r; }, set: async v => Object.assign(store, v) }, onChanged: { addListener() {} } },
    tabs: { query: async () => [{ id: 1, url: 'https://job-boards.greenhouse.io/mock/jobs/1' }], sendMessage: async (id, m) => { (window.__sent ||= []).push(m); return m?.type === 'applykit:auto-status' ? status : ['applykit:use-profile', 'applykit:reattach', 'applykit:remember-answer', 'applykit:focus-answer'].includes(m?.type) ? { ok: true } : null; }, onActivated: { addListener() {} }, onUpdated: { addListener() {} } },
    permissions: { contains: async () => true, request: async () => true } };
})();
</script>`;
let html = await fs.readFile(ext + "sidepanel.html", "utf8");
html = html.replace("<head>", `<head><base href="file://${ext}">` + stub);
await fs.writeFile(out + "sidepanel-harness.html", html);
const existing = (await listTaskSpaces()).find(s => s.name === "applykit sidepanel card");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit sidepanel card", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 380, height: 1100, deviceScaleFactor: 2, mobile: false });
await page.goto("file://" + out + "sidepanel-harness.html");
await page.waitForSelector("#hero", { timeout: 10000 }); await page.waitForTimeout(900);
await page.evaluate(async () => { const pdf = btoa('%PDF-1.4 mock'); try { await ApplyKitResumeStore.save({ id: 'r1', name: 'Mock Resume Alex.pdf', type: 'application/pdf', data: pdf, size: atob(pdf).length, updatedAt: Date.now() }); } catch (e) { window.__seedError = String(e); } });
await page.reload(); await page.waitForSelector("#hero", { timeout: 10000 }); await page.waitForTimeout(900); await page.waitForTimeout(400);
await page.click('[data-view="you"]', { label: "You view" }); await page.waitForTimeout(300);
await page.click('button[aria-label="Copy Email"]', { label: "copy email" });
await page.click('button[aria-label="Copy Address"]', { label: "copy address" });
await page.click('button[aria-label="Copy LinkedIn"]', { label: "copy linkedin" });
await page.click('#copy-photo', { label: "copy photo" });
await page.click('[data-view="now"]', { label: "Now view" }); await page.waitForTimeout(300);
await page.waitForTimeout(400);
const r = await page.evaluate(() => ({ name: document.getElementById('profile-name').textContent, photo: getComputedStyle(document.getElementById('avatar')).backgroundImage.slice(0, 30), rows: [...document.querySelectorAll('.sp2-copy')].map(x => x.title + ': ' + x.querySelector('.v').textContent), chips: [...document.querySelectorAll('.sp2-chip')].map(c => c.textContent + (c.getAttribute('aria-checked') === 'true' ? '*' : '')), reviewShown: document.querySelectorAll('#review li').length, reviewPager: !document.getElementById('review-pager').hidden, manageTop: Boolean(document.querySelector('.sp2-bar #manage')), copied: __copied, resume: document.getElementById('resume').selectedOptions[0]?.textContent, seedError: window.__seedError }));
console.log(JSON.stringify(r, null, 1));
const checks = [["name shown", r.name === "Alex Morgan"], ["photo shown", /data:image\/jpeg/.test(r.photo)], ["contact chips: email, phone, address, LinkedIn, GitHub", r.rows.length === 5],
  ["copy email", r.copied.includes("alex.morgan.mock@example.com")], ["copy full address", r.copied.includes("100 Mock Street, Unit 5, Toronto, Ontario, M5V 0A1, Canada")],
  ["copy full LinkedIn URL", r.copied.includes("https://www.linkedin.com/in/alex-morgan-mock")], ["copy photo as image", r.copied.some(c => /^image:.*png/.test(c))], ["resume picker shows profile resume", r.resume === "Mock Resume Alex.pdf"], ["profiles button in the top bar", r.manageTop], ["4 profile chips, current one marked", r.chips.length === 4 && r.chips[0].endsWith("*")], ["needs-you list paged (5 shown, pager on)", r.reviewShown === 5 && r.reviewPager]];
for (const [n, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + n);
await page.screenshot({ path: out + "sidepanel-card.png" });
const ctx = await page.evaluate(() => ({ view: document.getElementById('main').dataset.view, meVisible: document.querySelector('.sp2-me').getClientRects().length > 0, heroVisible: document.getElementById('hero').getClientRects().length > 0,
  suggest: document.getElementById('suggest').hidden ? null : document.getElementById('suggest-name').textContent, next: document.getElementById('next-field').hidden ? null : document.getElementById('next-count').textContent,
  answered: [...document.querySelectorAll('#answered .src')].map(x => x.textContent) }));
console.log((ctx.view === 'now' && ctx.heroVisible && !ctx.meVisible ? "PASS " : "FAIL ") + "Now view leads with the application; your card lives under You " + JSON.stringify({ view: ctx.view, hero: ctx.heroVisible, me: ctx.meVisible }));
console.log((ctx.answered.join('|') === 'From your work authorization|From your profile|Typed by you' ? "PASS " : "FAIL ") + "Answered shows where each answer came from " + JSON.stringify(ctx.answered));
await page.click('#answered li:first-child .acts button:last-child', { label: "always use this" }); await page.waitForTimeout(300);
console.log((await page.evaluate(() => window.__sent.some(m => m.type === 'applykit:remember-answer' && m.index === 0) && document.querySelector('#answered li:first-child .acts button:last-child').textContent === 'Saved') ? "PASS " : "FAIL ") + "Always saves that answer for next time");
console.log((ctx.suggest === "Backend Engineer profile" ? "PASS " : "FAIL ") + "best-match suggestion for a backend job");
console.log((ctx.next === "1 of 12" ? "PASS " : "FAIL ") + "Next field starts at 1 of 12");
await page.click('#next-field', { label: "next field" }); await page.click('#next-field', { label: "next field" });
const walk = await page.evaluate(() => ({ count: document.getElementById('next-count').textContent, sent: window.__sent.filter(m => m.type === 'applykit:focus-review').map(m => m.index) }));
console.log((walk.count === "3 of 12" && walk.sent.join() === "0,1" ? "PASS " : "FAIL ") + "Next field walks the fields in order " + JSON.stringify(walk));
await page.click('#suggest-use', { label: "use suggested profile" }); await page.waitForTimeout(300);
const used = await page.evaluate(() => window.__sent.find(m => m.type === 'applykit:use-profile')?.profileId);
console.log((used === "p2" ? "PASS " : "FAIL ") + "Use asks the page to fill with the Backend profile (" + used + ")");
await page.screenshot({ path: out + "sidepanel-context.png" });
await page.click('[data-view="history"]', { label: "History view" }); await page.waitForTimeout(500);
const hist = await page.evaluate(() => ({ visible: document.getElementById('history').getClientRects().length > 0, heroHidden: document.getElementById('hero').getClientRects().length === 0, text: document.getElementById('history-body').innerText.slice(0, 80) }));
console.log((hist.visible && hist.heroHidden ? "PASS " : "FAIL ") + "History view shows the timeline only " + JSON.stringify(hist));
await page.screenshot({ path: out + "sidepanel-history.png" });
await page.click('[data-view="now"]', { label: "Now view" }); await page.waitForTimeout(300);
await page.click('#review-pager button[aria-label="Next page"]', { label: "next page" });
const p2 = await page.evaluate(() => [...document.querySelectorAll('#review .n')].map(n => n.textContent).join(','));
console.log((p2 === "6,7,8,9,10" ? "PASS " : "FAIL ") + "page turn shows items 6-10 (" + p2 + ")");
await page.click('[data-view="you"]', { label: "You view" }); await page.waitForTimeout(300);
await page.click('[data-tab="experience"]', { label: "experience tab" });
const exp = await page.evaluate(() => ({ groups: document.querySelectorAll('#tab-experience .sp2-group').length, pager: !document.getElementById('list-pager').hidden }));
console.log((exp.groups === 2 && exp.pager ? "PASS " : "FAIL ") + "experience paged (2 of 3 jobs per page) " + JSON.stringify(exp));
await page.evaluate(() => window.scrollTo(0, 0));
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
await page.waitForTimeout(300);
await page.screenshot({ path: out + "sidepanel-dark.png" });
await page.evaluate(() => window.scrollTo(0, 99999)); await page.waitForTimeout(200);
await page.screenshot({ path: out + "sidepanel-dark-bottom.png" });
// Overflow audit at several side-panel widths, light and dark: no horizontal scroll, nothing outside its card
// (rails and scroll containers clip on purpose and are skipped).
for (const scheme of ["light", "dark"]) for (const width of [300, 380, 460]) {
  await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
  await page.cdp("Emulation.setDeviceMetricsOverride", { width, height: 1100, deviceScaleFactor: 2, mobile: false });
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(400);
  const audit = await page.evaluate(() => {
    const doc = document.scrollingElement, bad = [];
    for (const card of document.querySelectorAll('.sp2-card, .sp2-bar')) {
      const c = card.getBoundingClientRect();
      for (const n of card.querySelectorAll('*')) {
        if (n.closest('.sp2-scroll') && n !== n.closest('.sp2-scroll')) continue;
        if (!n.getClientRects().length || getComputedStyle(n).position === 'fixed') continue;
        const r = n.getBoundingClientRect();
        if (r.width && (r.right > c.right + 1 || r.left < c.left - 1)) bad.push((n.className?.baseVal ?? n.className ?? n.tagName) + ' ' + Math.round(r.left) + '-' + Math.round(r.right) + ' in ' + Math.round(c.left) + '-' + Math.round(c.right));
      }
    }
    return { hscroll: doc.scrollWidth > doc.clientWidth + 1, bad: [...new Set(bad)].slice(0, 6), rails: [...document.querySelectorAll('.sp2-rail')].map(r => r.id + ':' + (r.hasAttribute('data-right') ? 'more→' : '') + (r.hasAttribute('data-left') ? '←' : '')) };
  });
  console.log((!audit.hscroll && !audit.bad.length ? "PASS " : "FAIL ") + `no overflow at ${width}px ${scheme} ` + JSON.stringify(audit));
  await page.screenshot({ path: out + `sp-${scheme}-${width}.png` });
}
await task.finish({ keep: [] });
