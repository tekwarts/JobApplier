// Run with: ego-browser nodejs < tests/browser-runs/today.mjs
// Side panel home view ("Today"): weekly ring, Continue (unfinished applications) and Recently submitted, with mock data.
const fs = await import("node:fs/promises");
const ext = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const iso = h => new Date(Date.now() - h * 3600e3).toISOString();
const apps = [
  { company: 'Northwind', jobTitle: 'Senior Backend Engineer', platform: 'Greenhouse', status: 'In progress', startedAt: iso(2), url: 'https://example.com/northwind' },
  { company: 'Contoso', jobTitle: 'AI Engineer', platform: 'Workday', status: 'In progress', startedAt: iso(30), url: 'https://example.com/contoso' },
  { company: 'Fabrikam', jobTitle: 'Full Stack Engineer', platform: 'Lever', status: 'In progress', startedAt: iso(80), url: 'https://example.com/fabrikam' },
  { company: 'Tailspin', jobTitle: 'Platform Engineer', platform: 'Ashby', status: 'In progress', startedAt: iso(200), url: 'https://example.com/tailspin' },
  { company: 'Litware', jobTitle: 'ML Engineer', platform: 'Workday', status: 'Submitted', appliedAt: day(0), url: 'https://example.com/litware' },
  { company: 'Adatum', jobTitle: 'Software Engineer II', platform: 'Greenhouse', status: 'Interview', appliedAt: day(1), url: 'https://example.com/adatum' },
];
const store = { profiles: [{ id: 'm', name: 'Backend Engineer-Alex Morgan', firstName: 'Alex', lastName: 'Morgan', email: 'alex@example.com' }], selectedProfile: 'm', applications: apps, weeklyGoal: 10 };
const stub = `<script>try{localStorage.removeItem('applykit:view')}catch{};window.__opened=[];const store=${JSON.stringify(store)};window.chrome={runtime:{id:'stub',getURL:p=>'chrome-extension://stub/'+p,sendMessage:async()=>({ok:true,result:[]}),openOptionsPage(){}},
 storage:{local:{get:async k=>{const r={};for(const x of [k].flat())if(x in store)r[x]=store[x];return r;},set:async()=>{}},onChanged:{addListener(){}}},
 tabs:{query:async()=>[{id:1,url:'https://news.example.com/'}],sendMessage:async()=>null,create:async o=>__opened.push(o.url),onActivated:{addListener(){}},onUpdated:{addListener(){}}},permissions:{contains:async()=>true}};</script>`;
const html = (await fs.readFile(ext + "sidepanel.html", "utf8")).replace("<head>", `<head><base href="file://${ext}">` + stub);
await fs.writeFile(out + "today.html", html);
const existing = (await listTaskSpaces()).find(s => s.name === "applykit today");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit today", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 380, height: 900, deviceScaleFactor: 2, mobile: false });
for (const scheme of ["light", "dark"]) {
  await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
  await page.goto("file://" + out + "today.html"); await page.waitForTimeout(1600);
  const r = await page.evaluate(() => ({ today: !document.getElementById('today').hidden, hero: document.getElementById('hero').hidden, count: document.getElementById('today-count').textContent, title: document.getElementById('today-title').textContent,
    cont: [...document.querySelectorAll('#continue-list .txt b')].map(b => b.textContent), contCount: document.getElementById('continue-count').textContent, recent: [...document.querySelectorAll('#recent-list .txt b')].map(b => b.textContent),
    order: getComputedStyle(document.getElementById('today')).order, first: document.querySelector('.sp2-main > .sp2-card:not([hidden])')?.id }));
  await page.screenshot({ path: out + `today-${scheme}.png` });
  if (scheme === "light") {
    console.log((r.today && r.hero ? "PASS " : "FAIL ") + "home view shows Today and hides the idle status card " + JSON.stringify({ today: r.today, heroHidden: r.hero, first: r.first }));
    console.log((r.count === "2" && r.title === "2 of 10" ? "PASS " : "FAIL ") + `weekly ring counts this week's submissions (${r.count}, ${r.title})`);
    console.log((r.cont.join() === "Senior Backend Engineer,AI Engineer,Full Stack Engineer" && r.contCount === "4" ? "PASS " : "FAIL ") + "Continue shows the 3 newest of 4 unfinished applications " + JSON.stringify(r.cont));
    console.log((r.recent.join() === "ML Engineer,Software Engineer II" ? "PASS " : "FAIL ") + "Recently submitted shows the last 2");
    await page.click('#continue-list .sp2-row >> nth=0', { label: "continue application" }); await page.waitForTimeout(200);
    console.log(((await page.evaluate(() => window.__opened))[0] === "https://example.com/northwind" ? "PASS " : "FAIL ") + "tapping a row reopens that application");
  }
}
await task.finish({ keep: [] });
