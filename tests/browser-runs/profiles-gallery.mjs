// Run with: ego-browser nodejs < tests/browser-runs/profiles-gallery.mjs
// Four-row sidebar with counts and "Filling as", the Profiles gallery (cards, usage, menu, new + unused resume cards),
// opening a profile with back + switcher, and the "Same in all / Only in" tags. Stubbed chrome API, mock data only.
const fs = await import("node:fs/promises");
const ext = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const base = { firstName: "Alex", lastName: "Morgan", email: "alex.morgan.mock@example.com", phone: "+1 416 555 0100", city: "Toronto", country: "Canada", jobTitle: "Software Engineer",
  education: [{ school: "University of Toronto", degree: "BSc", startDate: "2011-09", endDate: "2015-05" }], workHistory: [{ company: "Mock Corp", title: "Engineer", startDate: "2020-01", current: true }] };
const today = new Date().toISOString().slice(0, 10);
const store = {
  profiles: [{ ...base, id: "p1", name: "AI Engineer-Alex Morgan", summary: "AI things", technicalSkills: ["Python", "LLMs"] }, { ...base, id: "p2", name: "Backend Engineer-Alex Morgan", summary: "Backend things", technicalSkills: ["Java"] }, { ...base, id: "p3", name: "Fullstack Engineer-Alex Morgan", summary: "Web things", technicalSkills: ["React"] }],
  selectedProfile: "p1",
  applications: [{ id: "a1", profileId: "p1", status: "Submitted", appliedAt: today, jobTitle: "AI Engineer", company: "X" }, { id: "a2", profileId: "p1", status: "In progress", startedAt: new Date().toISOString(), jobTitle: "ML Engineer", company: "Y" }, { id: "a3", profileId: "p2", status: "In progress", startedAt: new Date().toISOString(), jobTitle: "reCAPTCHA" }]
};
const stub = `<script>window.__store=JSON.parse(sessionStorage.getItem('__pg')||'null')||${JSON.stringify(store)};const L=[];window.confirm=()=>true;
const pick=k=>k==null?{...__store}:Object.fromEntries((Array.isArray(k)?k:typeof k==='string'?[k]:Object.keys(k)).filter(x=>x in __store).map(x=>[x,structuredClone(__store[x])]));
window.chrome={runtime:{id:'stub',getURL:p=>'chrome-extension://stub/'+p,getManifest:()=>({version:'2'}),sendMessage:async()=>({ok:true,result:{}})},
 storage:{local:{get:async k=>pick(k),set:async o=>{const ch={};for(const[k,v]of Object.entries(o)){ch[k]={newValue:v};__store[k]=structuredClone(v);}sessionStorage.setItem('__pg',JSON.stringify(__store));L.forEach(f=>f(ch,'local'));},remove:async()=>{}},onChanged:{addListener:f=>L.push(f)}},
 permissions:{contains:async()=>false,getAll:async()=>({origins:[]}),request:async()=>true},tabs:{create:async()=>{}},commands:{getAll:async()=>[]}};</script>`;
for (const f of ["options", "applications"]) await fs.writeFile(out + `pg-${f}.html`, (await fs.readFile(ext + f + ".html", "utf8")).replace("<head>", `<head><base href="file://${ext}">` + stub));
for (const s of await listTaskSpaces()) if (s.name === "applykit gallery") await (await taskSpace(s.id)).finish({ keep: [] });
const task = await taskSpace("applykit gallery", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
const go = async (f, hash) => { await page.goto("about:blank"); await page.goto(`file://${out}pg-${f}.html#${hash}`); await page.waitForTimeout(1200); };
const ok = (c, m, x) => console.log((c ? "PASS " : "FAIL ") + m + (x !== undefined ? " " + JSON.stringify(x) : ""));
const E = fn => page.evaluate(fn), S = () => E(() => window.__store);

await go("options", "profiles");
let r = await E(() => ({ nav: [...document.querySelectorAll('.nav-item')].map(a => a.querySelector('span').textContent + (a.querySelector('.nav-count:not([hidden])')?.textContent ? ':' + a.querySelector('.nav-count').textContent : '')),
  lists: document.querySelectorAll('.nav .profile-item, .nav-profiles, .nav-sub').length, filling: document.getElementById('filling-as')?.selectedOptions[0]?.textContent, foot: !!document.querySelector('.nav-foot'),
  active: document.querySelector('.nav-item.active span')?.textContent }));
ok(r.nav.join('|') === 'Applications:1|Profiles:3|Answers|Settings' && !r.lists && !r.foot, "sidebar is four rows with counts (non-job pages not counted)", r.nav);
ok(r.filling === 'AI Engineer' && r.active === 'Profiles', "Filling as shows the active profile", r.filling);
r = await E(() => [...document.querySelectorAll('#profiles .g-card')].map(c => c.classList.contains('g-new') ? 'NEW' : (c.querySelector('strong')?.textContent + '|' + (c.querySelector('.g-use')?.textContent || '') + (c.classList.contains('filling') ? '|filling' : ''))));
ok(r[0] === 'AI Engineer|Used 2× · today|filling' && r[1] === 'Backend Engineer|Used 1× · today' && r[2] === 'Fullstack Engineer|Never used' && r[3] === 'NEW', "gallery cards show role, use and Filling as", r);
await page.screenshot({ path: out + "pg-gallery-light.png" });
// Fill as from a card menu
await E(() => { const card = [...document.querySelectorAll('#profiles .g-card')][2]; card.querySelector('summary').click(); }); await page.waitForTimeout(200);
await page.screenshot({ path: out + "pg-menu-light.png" });
await E(() => [...document.querySelectorAll('#profiles .g-card')][2].querySelector('.g-menu-list button').click()); await page.waitForTimeout(500);
let st = await S(); r = await E(() => ({ filling: document.getElementById('filling-as').selectedOptions[0]?.textContent, toast: document.getElementById('nav-toast')?.textContent, ring: [...document.querySelectorAll('#profiles .g-card.filling strong')].map(x => x.textContent) }));
ok(st.selectedProfile === 'p3' && r.filling === 'Fullstack Engineer' && r.toast === 'Now filling as Fullstack Engineer' && r.ring.join() === 'Fullstack Engineer', "“Fill as this profile” switches everywhere at once", r);
// Sidebar switcher
await page.selectOption('#filling-as', 'p2'); await page.waitForTimeout(400); st = await S();
ok(st.selectedProfile === 'p2', "Filling as switcher in the sidebar", st.selectedProfile);
// Keyboard between cards
await E(() => document.querySelector('#profiles .g-open').focus()); await page.keyboard.press('ArrowRight');
ok(await E(() => document.activeElement === [...document.querySelectorAll('#profiles .g-open')][1]), "arrow keys move between cards");
// Open a profile
await E(() => document.querySelector('#profiles .g-open').click()); await page.waitForTimeout(500);
r = await E(() => ({ panel: document.querySelector('.panel:not([hidden])')?.dataset.panel, hash: location.hash, switcher: document.getElementById('pf-switch').value, back: !!document.getElementById('pf-back'), active: document.querySelector('.nav-item.active span')?.textContent }));
ok(r.panel === 'profile' && r.hash === '#profile:p1' && r.switcher === 'p1' && r.back && r.active === 'Profiles', "a card opens its profile, with back and a switcher", r);
r = await E(() => Object.fromEntries([...document.querySelectorAll('[data-keys]')].filter(x => x.querySelector('.same-tag')).map(x => [x.firstChild.textContent.trim(), x.querySelector('.same-tag').textContent])));
ok(r.Name === 'Same in all 3 profiles' && r.Summary === 'Only in AI Engineer' && r['Technical skills'] === 'Only in AI Engineer' && /^Education/.test(Object.keys(r).find(k => k.startsWith('Education')) || ''), "shared parts say Same in all; differences say Only in", r);
await page.screenshot({ path: out + "pg-profile-light.png" });
await page.selectOption('#pf-switch', 'p2'); await page.waitForTimeout(500);
ok(await E(() => document.getElementById('hero-name').textContent === 'Alex Morgan' && location.hash === '#profile:p2' && document.getElementById('name').value === 'Backend Engineer-Alex Morgan'), "switcher jumps to another version");
await page.click('#pf-back'); await page.waitForTimeout(400);
ok(await E(() => document.querySelector('.panel:not([hidden])')?.dataset.panel) === 'profiles', "back returns to the gallery");
// Direct link + single-profile hint
await go("options", "profile:p3");
ok(await E(() => document.querySelector('.panel:not([hidden])')?.dataset.panel === 'profile' && document.getElementById('name').value.startsWith('Fullstack')), "#profile:ID opens that profile directly");
await E(async () => { await chrome.storage.local.set({ profiles: window.__store.profiles.slice(0, 1) }); }); await go("options", "profiles");
ok(await E(() => !document.getElementById('gallery-hint').hidden && document.querySelectorAll('#profiles .g-open').length === 1), "one profile: a hint to make another version");
// Delete from the menu (mock data)
await E(async () => { await chrome.storage.local.set({ profiles: [{ id: 'x1', name: 'One', firstName: 'A', lastName: 'B', email: 'a@b.c' }, { id: 'x2', name: 'Two', firstName: 'A', lastName: 'B', email: 'a@b.c' }], selectedProfile: 'x2' }); }); await go("options", "profiles");
await E(() => { const c = [...document.querySelectorAll('#profiles .g-card')][1]; c.querySelector('summary').click(); [...c.querySelectorAll('.g-menu-list button')].find(b => /Delete/.test(b.textContent)).click(); }); await page.waitForTimeout(500);
st = await S(); ok(st.profiles.map(p => p.id).join() === 'x1' && st.selectedProfile === 'x1', "deleting the Filling-as profile moves Filling as to another", st.selectedProfile);
// Other pages share the sidebar
await go("applications", "applications");
ok(await E(() => [...document.querySelectorAll('.nav-item')].length === 4 && !!document.getElementById('filling-as')), "the same sidebar on Applications");
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });

await page.goto("about:blank"); await fs.writeFile(out + "pg-options.html", (await fs.readFile(ext + "options.html", "utf8")).replace("<head>", `<head><base href="file://${ext}">` + stub));
await go("options", "profiles"); await page.screenshot({ path: out + "pg-gallery-dark.png" });
const over = []; for (const w of [1280, 900, 640]) { await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: false }); await go("options", "profiles"); if (await E(() => document.scrollingElement.scrollWidth > document.scrollingElement.clientWidth + 1)) over.push(w); }
ok(!over.length, "no horizontal scroll at 1280, 900, 640", over);
await task.finish({ keep: [] });
