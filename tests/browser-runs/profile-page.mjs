// Run with: ego-browser nodejs < tests/browser-runs/profile-page.mjs
// The profile as one page, against a stubbed chrome API with mock data only: sections + sticky index, Experience and
// Education timelines edited in a sheet, tokens, language scale, address, "To finish", import check bands, saving
// (newest first, moved facts kept) and the moved Yes/No facts and saved answers in Answers.
const fs = await import("node:fs/promises");
const ext = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const base = { firstName: "Alex", lastName: "Morgan", email: "alex.morgan.mock@example.com", phone: "+1 416 555 0100", address: "100 King St W", city: "Toronto", state: "Ontario", postalCode: "M5X 1A9", country: "Canada",
  jobTitle: "Senior Software Engineer", currentCompany: "Mock Corp", linkedin: "https://linkedin.com/in/alex-mock", technicalSkills: ["Python", "TypeScript", "AWS"],
  workHistory: [{ company: "Old Co", title: "Developer", location: "Ottawa, ON", startDate: "2015-01", endDate: "2018-02", description: "Built things" },
    { company: "Mock Corp", title: "Senior Software Engineer", location: "Toronto, ON", startDate: "2021-03", current: true, description: "• Led the payments rewrite\n• Cut latency 40%\n• Mentored 4 engineers\n• Ran on-call" },
    { company: "Mid Co", title: "Software Engineer", startDate: "2018-03", endDate: "2021-02" }],
  education: [{ school: "University of Toronto", degree: "BSc", fieldOfStudy: "Computer Science", startDate: "2011-09", endDate: "2015-05" }],
  languages: [{ language: "English", overall: "Fluent" }], workAuthorized: "Yes", customAnswers: [{ question: "Why this company?", answer: "Mock answer" }] };
const store = { profiles: [{ ...base, id: "p1", name: "Backend Engineer-Alex Morgan", previouslyEmployed: "No" }, { ...base, id: "p2", name: "AI Engineer-Alex Morgan", previouslyEmployed: "Yes", customAnswers: [] }], applicationPreferences: {} };
const stub = `<script>window.__store=${JSON.stringify(store)};const L=[];window.confirm=()=>true;
const pick=k=>k==null?{...__store}:Object.fromEntries((Array.isArray(k)?k:typeof k==='string'?[k]:Object.keys(k)).filter(x=>x in __store).map(x=>[x,structuredClone(__store[x])]));
window.chrome={runtime:{id:'stub',getURL:p=>'chrome-extension://stub/'+p,getManifest:()=>({version:'2'}),sendMessage:async()=>({ok:true,result:{}})},
 storage:{local:{get:async k=>pick(k),set:async o=>{const ch={};for(const[k,v]of Object.entries(o)){ch[k]={newValue:v};__store[k]=structuredClone(v);}L.forEach(f=>f(ch,'local'));},remove:async()=>{}},onChanged:{addListener:f=>L.push(f)}},
 permissions:{contains:async()=>false,getAll:async()=>({origins:[]}),request:async()=>true},tabs:{create:async()=>{}},commands:{getAll:async()=>[]}};</script>`;
for (const f of ["options", "preferences"]) await fs.writeFile(out + `pp-${f}.html`, (await fs.readFile(ext + f + ".html", "utf8")).replace("<head>", `<head><base href="file://${ext}">` + stub));
for (const s of await listTaskSpaces()) if (s.name === "applykit profile page") await (await taskSpace(s.id)).finish({ keep: [] });
const task = await taskSpace("applykit profile page", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
const go = async (f, hash) => { await page.goto("about:blank"); await page.goto(`file://${out}pp-${f}.html#${hash}`); await page.waitForTimeout(1200); };
const ok = (c, m, x) => console.log((c ? "PASS " : "FAIL ") + m + (x !== undefined ? " " + JSON.stringify(x) : ""));
const S = () => page.evaluate(() => window.__store);
const E = fn => page.evaluate(fn);

await go("options", "profile:p1");
let r = await E(() => ({ tabs: document.querySelectorAll('.subtabs, [data-subtab]').length, secs: [...document.querySelectorAll('.pf-sec .pf-h')].map(h => h.firstChild.textContent.trim()),
  index: [...document.querySelectorAll('.pf-index a')].map(a => a.textContent.trim()), viewing: document.getElementById('profile-form').classList.contains('viewing'),
  addr: document.getElementById('address-summary').textContent, addrVisible: document.getElementById('address-summary').getClientRects().length > 0 }));
ok(r.tabs === 0 && r.secs.join() === 'About,Experience,Education,Skills,Languages', "one page, five sections, no tabs", r.secs);
ok(r.index.join('|') === 'About|Experience3|Education1|Skills3|Languages1', "sticky index with counts", r.index);
ok(r.viewing && r.addrVisible && r.addr === '100 King St W\nToronto, Ontario M5X 1A9\nCanada', "address reads like an address in the card view", r.addr);
await page.screenshot({ path: out + "pp-top-light.png" });
r = await E(() => ({ titles: [...document.querySelectorAll('#work-timeline .tl-card strong')].map(s => s.childNodes[0].textContent), metas: [...document.querySelectorAll('#work-timeline .tl-meta')].map(m => m.textContent),
  bullets: [...document.querySelectorAll('#work-timeline .tl-card')][0].querySelectorAll('.tl-bullets li').length, more: document.querySelector('#work-timeline .tl-bullets .more')?.textContent,
  issue: [...document.querySelectorAll('#work-timeline .tl-issue')].map(i => i.textContent), total: document.getElementById('work-total').textContent, now: !!document.querySelector('#work-timeline .tl-now') }));
ok(r.titles.join('|') === 'Senior Software Engineer|Software Engineer|Developer' && r.now, "experience timeline, newest first, current marked", r.titles);
ok(/Mar 2021 – now · \d+ yr/.test(r.metas[0]) && /Jan 2015 – Feb 2018 · 3 yr 2 mo/.test(r.metas[2]), "dates and duration on each job", r.metas);
ok(r.bullets === 3 && r.more === '+2 more', "two bullets, then +2 more", r.more);
ok(r.issue.join() === 'Add a location', "a job missing a detail is flagged", r.issue);
ok(/^\d+(\.\d)? years of experience · 3 companies$/.test(r.total), "total experience summed without overlaps", r.total);
await E(() => document.getElementById('sec-experience').scrollIntoView()); await page.waitForTimeout(500);
await page.screenshot({ path: out + "pp-experience-light.png" });
ok(await E(() => document.querySelector('.pf-index a.active')?.dataset.sec) === 'experience', "index highlights the section in view");
// Edit an entry in the sheet
await E(() => [...document.querySelectorAll('#work-timeline .tl-card')][1].click()); await page.waitForTimeout(400);
r = await E(() => ({ open: document.getElementById('entry-sheet').open, title: document.querySelector('#entry-slot [data-key=title]')?.value, visible: document.querySelector('#entry-slot [data-key=title]')?.getClientRects().length > 0 }));
ok(r.open && r.title === 'Software Engineer' && r.visible, "tapping a job opens it in a sheet", r);
await page.screenshot({ path: out + "pp-sheet-light.png" });
await page.fill('#entry-slot [data-key=location]', 'Waterloo, ON'); await page.click('#entry-done'); await page.waitForTimeout(300);
r = await E(() => ({ open: document.getElementById('entry-sheet').open, issues: document.querySelectorAll('#work-timeline .tl-issue').length, meta: [...document.querySelectorAll('#work-timeline .tl-meta')][1].textContent, inStore: document.querySelectorAll('#work-history > fieldset').length }));
ok(!r.open && r.issues === 0 && /Waterloo, ON/.test(r.meta) && r.inStore === 3, "Done puts the edit on the timeline", r);
await page.click('#add-work'); await page.waitForTimeout(300);
ok(await E(() => document.getElementById('entry-sheet').open && !document.querySelector('#entry-slot [data-key=title]').value), "Add position opens an empty sheet");
await page.click('#entry-done'); await page.waitForTimeout(300);
ok(await E(() => document.querySelectorAll('#work-history > fieldset').length === 3 && document.querySelectorAll('#work-timeline .tl-card').length === 3), "an untouched new entry is discarded");
// Tokens
await E(() => document.getElementById('sec-skills').scrollIntoView());
await page.click('#skills-tokens .token-input'); await page.keyboard.type('Rust'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
r = await E(() => ({ tokens: [...document.querySelectorAll('#skills-tokens .token')].map(t => t.firstChild.textContent), area: document.getElementById('technicalSkills').value }));
ok(r.tokens.join() === 'Python,TypeScript,AWS,Rust' && r.area.split('\n').includes('Rust'), "skills are tokens; Enter adds one", r.tokens);
await E(() => document.querySelector('#skills-tokens .token-x').click()); await page.waitForTimeout(150);
ok(await E(() => !document.getElementById('technicalSkills').value.includes('Python')), "✕ removes a skill");
// Language scale
await E(() => [...document.querySelectorAll('.lang-scale button')].find(b => b.textContent === 'Native').click()); await page.waitForTimeout(150);
ok(await E(() => document.querySelector('[data-language-row] [data-key=overall]').value) === 'Native', "language level is a five-step scale");
await page.screenshot({ path: out + "pp-skills-light.png" });
// To finish
r = await E(() => [...document.querySelectorAll('.pf-todo-item')].map(b => b.textContent));
ok(r.includes('Write a short summary'), "To finish lists what is missing", r);
await E(() => [...document.querySelectorAll('.pf-todo-item')].find(b => b.textContent === 'Write a short summary').click()); await page.waitForTimeout(700);
ok(await E(() => document.activeElement?.id) === 'summary', "tapping an item jumps to the field");
await page.fill('#summary', 'Backend engineer who likes payments.');
// Save
await E(() => document.getElementById('profile-form').requestSubmit()); await page.waitForTimeout(500);
await E(() => { const d = document.getElementById('propagate'); if (d?.open) { d.returnValue = 'none'; d.close('none'); } }); await page.waitForTimeout(400);
let st = await S(); const p1 = st.profiles.find(p => p.id === 'p1');
ok(p1.workHistory.map(e => e.company).join() === 'Mock Corp,Mid Co,Old Co' && p1.workHistory[1].location === 'Waterloo, ON', "saved newest first with the sheet edit", p1.workHistory.map(e => e.company));
ok(p1.technicalSkills.join() === 'TypeScript,AWS,Rust' && p1.languages[0].overall === 'Native' && p1.summary, "skills, language level and summary saved", { skills: p1.technicalSkills, lang: p1.languages[0].overall });
ok(p1.previouslyEmployed === 'No' && p1.customAnswers?.[0]?.question === 'Why this company?', "moved facts and saved answers kept as stored", { pe: p1.previouslyEmployed, ca: p1.customAnswers });
// Import check bands
await E(() => showDraft({ ...structuredClone(window.__store.profiles[0]), id: undefined, name: 'Imported' }, [], { text: 'resume text' })); await page.waitForTimeout(300);
r = await E(() => [...document.querySelectorAll('.pf-check')].filter(b => !b.hidden).length);
ok(r === 3, "after an import, About, Experience and Education ask to be checked", r);
await E(() => document.querySelector('#sec-experience .pf-ok').click());
ok(await E(() => document.getElementById('historyConfirmed').checked && document.querySelector('#sec-experience .pf-check').hidden), "Looks right on Experience confirms the history");

// Answers: moved facts and saved answers
await go("preferences", "answers");
await E(() => document.querySelector('#topics .topic[data-topic="conflicts"]').open = true); await page.waitForTimeout(150);
r = await E(() => { const row = [...document.querySelectorAll('.pref-row')].find(x => /worked for the company before/.test(x.textContent)); return { differs: row.querySelector('.pref-differs')?.textContent, checked: row.querySelector('[aria-checked=true]')?.textContent || null }; });
ok(/Differs by profile/.test(r.differs || '') && r.checked === null, "Conflicts & history lives in Answers; mixed values are shown as such", r);
await page.screenshot({ path: out + "pp-answers-conflicts.png" });
await E(() => [...document.querySelectorAll('.pref-row')].find(x => /worked for the company before/.test(x.textContent)).querySelector('[data-value="No"]').click()); await page.waitForTimeout(900);
st = await S(); ok(st.profiles.every(p => p.previouslyEmployed === 'No'), "choosing No in All profiles sets every profile", st.profiles.map(p => p.previouslyEmployed));
await page.selectOption('#scope', 'p1'); await page.waitForTimeout(400);
r = await E(() => ({ custom: [...document.querySelectorAll('.rule')].filter(x => /Saved on this profile/.test(x.textContent)).map(x => x.querySelector('[data-rule-key=question]').value), inherit: document.querySelectorAll('.pref-inherit').length }));
ok(r.custom.join() === 'Why this company?' && r.inherit > 0, "a profile's own saved answers and inherited values show in Answers", r);
await E(() => { const row = [...document.querySelectorAll('.rule')].find(x => /Saved on this profile/.test(x.textContent)); const a = row.querySelector('[data-rule-key=answer]'); a.value = 'Edited answer'; a.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(1300);
st = await S(); ok(st.profiles.find(p => p.id === 'p1').customAnswers?.[0]?.answer === 'Edited answer', "editing it saves to that profile", st.profiles.find(p => p.id === 'p1').customAnswers);

// Dark + overflow
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
await go("options", "profile:p1"); await page.screenshot({ path: out + "pp-top-dark.png" });
await E(() => document.getElementById('sec-experience').scrollIntoView()); await page.waitForTimeout(300); await page.screenshot({ path: out + "pp-experience-dark.png" });
const over = [];
for (const w of [1280, 900, 640]) { await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: false }); await go("options", "profile:p1"); if (await E(() => document.scrollingElement.scrollWidth > document.scrollingElement.clientWidth + 1)) over.push(w); }
ok(!over.length, "no horizontal scroll at 1280, 900, 640", over);
await task.finish({ keep: [] });
