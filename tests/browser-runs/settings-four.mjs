// Run with: ego-browser nodejs < tests/browser-runs/settings-four.mjs
// The four-place settings app (Applications · Profiles · Answers · Settings) against a stubbed chrome API with mock
// data only: autosave of answers, learned-from tags, search, Settings switches/goal, the Profiles card view and import
// sheet, legacy links, and the Applications board (drag to change status, clean-up suggestion). Screenshots in light/dark.
const fs = await import("node:fs/promises");
const ext = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const day = n => { const d = new Date(Date.now() - n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const base = { firstName: "Alex", lastName: "Morgan", email: "alex.morgan.mock@example.com", phone: "+1 416 555 0100", city: "Toronto", state: "Ontario", country: "Canada", jobTitle: "Software Engineer", currentCompany: "Mock Corp", linkedin: "https://linkedin.com/in/alex-mock", workHistory: [], education: [] };
const store = {
  profiles: [{ ...base, id: "p1", name: "Backend Engineer-Alex Morgan" }, { ...base, id: "p2", name: "AI Engineer-Alex Morgan" }],
  applicationPreferences: { answers: [{ question: "Are you subject to a non-compete agreement?", answer: "No", learnedFrom: "Citi", savedAt: "2026-12-01T10:00:00Z", aliases: [] }] },
  weeklyGoal: 10,
  applications: [
    { id: "a1", company: "Mock Corp", jobTitle: "Senior Backend Engineer", status: "In progress", platform: "Greenhouse", startedAt: new Date(Date.now() - 864e5).toISOString(), url: "https://example.com/1" },
    { id: "a2", company: "Example Labs", jobTitle: "AI Engineer", status: "In progress", platform: "Lever", startedAt: new Date(Date.now() - 20 * 864e5).toISOString(), updatedAt: new Date(Date.now() - 20 * 864e5).toISOString(), url: "https://example.com/2" },
    { id: "a3", company: "Sample Inc", jobTitle: "Platform Engineer", status: "Submitted", appliedAt: day(1), platform: "Workday" },
    { id: "a4", company: "Demo Co", jobTitle: "Full Stack Engineer", status: "Interview", appliedAt: day(9), platform: "Ashby" },
    { id: "a5", company: "Test GmbH", jobTitle: "Software Engineer II", status: "Rejected", appliedAt: day(30) },
    { id: "a6", company: null, jobTitle: "reCAPTCHA", status: "In progress", startedAt: new Date().toISOString(), url: "https://www.google.com/recaptcha/api2/anchor" }]
};
const stub = `<script>window.__opened=[];window.__store=${JSON.stringify(store)};const L=[];window.confirm=()=>true;
const pick=k=>k==null?{...__store}:Object.fromEntries((Array.isArray(k)?k:typeof k==='string'?[k]:Object.keys(k)).filter(x=>x in __store).map(x=>[x,structuredClone(__store[x])]));
window.chrome={runtime:{id:'stub',getURL:p=>'chrome-extension://stub/'+p,getManifest:()=>({version:'2.0.0'}),sendMessage:async()=>({ok:true,result:{}})},
 storage:{local:{get:async k=>pick(k),set:async o=>{const ch={};for(const[k,v]of Object.entries(o)){ch[k]={oldValue:__store[k],newValue:v};__store[k]=structuredClone(v);}L.forEach(f=>f(ch,'local'));},remove:async k=>{for(const x of[].concat(k))delete __store[x];}},onChanged:{addListener:f=>L.push(f)}},
 permissions:{contains:async()=>false,getAll:async()=>({origins:[]}),request:async()=>true},tabs:{create:async o=>{__opened.push(o.url)}},commands:{getAll:async()=>[{name:'_execute_action',shortcut:'⌥⇧A'},{name:'fill-page',shortcut:'⌥⇧F'}]}};</script>`;
for (const f of ["options", "preferences", "applications"]) {
  const html = (await fs.readFile(ext + f + ".html", "utf8")).replace("<head>", `<head><base href="file://${ext}">` + stub);
  await fs.writeFile(out + `stub-${f}.html`, html);
}
const task = await taskSpace("applykit settings four", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
const go = async (f, hash) => { await page.goto("about:blank"); await page.goto(`file://${out}stub-${f}.html#${hash}`); await page.waitForTimeout(900); };
const S = () => page.evaluate(() => window.__store);
const ok = (cond, msg, extra) => console.log((cond ? "PASS " : "FAIL ") + msg + (extra !== undefined ? " " + JSON.stringify(extra) : ""));
const errors = []; page.on?.("pageerror", e => errors.push(String(e.message || e)));

// ── Answers ──
await go("preferences", "answers");
let r = await page.evaluate(() => ({ nav: [...document.querySelectorAll('.nav-item')].map(a => a.textContent.trim()), active: document.querySelector('.nav-item.active')?.textContent.trim(),
  topics: [...document.querySelectorAll('#topics .topic')].map(t => t.querySelector('strong').textContent), open: [...document.querySelectorAll('#topics .topic[open]')].map(t => t.dataset.topic),
  learned: [...document.querySelectorAll('.rule-tag.learned')].map(t => t.textContent) }));
ok(r.nav.join('|').replace(/\d+/g, '') === 'Applications|Profiles|Answers|Settings' && r.active === 'Answers', "sidebar has four places, Answers active", r.nav);
ok(r.topics.length === 9 && r.open.join() === "eligibility", "answers grouped in 9 topics, Eligibility open", r.topics);
ok(r.learned[0] === 'Learned from Citi', "saved answer shows where it was learned", r.learned);
await page.screenshot({ path: out + "four-answers-light.png" });
await page.fill('#answer-search', 'sponsor'); await page.waitForTimeout(200);
r = await page.evaluate(() => ({ topics: [...document.querySelectorAll('#topics .topic:not([hidden])')].map(t => t.dataset.topic), rows: [...document.querySelectorAll('#topics .pref-row:not([hidden]) label')].map(l => l.textContent), saved: !document.getElementById('saved-answers').hidden }));
ok(r.topics.join() === 'eligibility' && r.rows.length === 2 && !r.saved, "search “sponsor” finds the two sponsorship answers only", r.rows);
await page.screenshot({ path: out + "four-answers-search.png" });
await page.fill('#answer-search', ''); await page.waitForTimeout(150);
await page.evaluate(() => [...document.querySelectorAll('[aria-label="I need visa sponsorship now"] button')].find(b => b.textContent === 'No').click()); await page.waitForTimeout(900);
let st = await S();
ok(st.applicationPreferences.countries?.Canada?.requiresSponsorship === false, "tapping No saves right away (no Save button)", st.applicationPreferences.countries?.Canada?.requiresSponsorship);
ok(st.applicationPreferences.answers?.[0]?.learnedFrom === 'Citi', "saving keeps the learned-from tag", st.applicationPreferences.answers?.[0]);
await page.click('#topics .topic[data-topic="pay"] summary'); await page.fill('#pref-compensation-annualBaseSalary', '125000'); await page.waitForTimeout(1300);
st = await S(); ok(st.applicationPreferences.compensation?.annualBaseSalary === 125000, "typing a salary saves it", st.applicationPreferences.compensation?.annualBaseSalary);
await page.selectOption('#scope', 'p2'); await page.waitForTimeout(300);
r = await page.evaluate(() => ({ note: document.getElementById('scope-note').textContent, unset: [...document.querySelectorAll('.seg button')].at(2)?.textContent }));
ok(/Only for “AI Engineer”/.test(r.note) && r.unset === 'All profiles', "per-profile answers fall back to all profiles", r);

// ── Settings ──
await go("preferences", "settings");
r = await page.evaluate(() => ({ title: document.querySelector('.panel:not([hidden]) h1')?.textContent, active: document.querySelector('.nav-item.active')?.textContent.trim(), groups: [...document.querySelectorAll('.set-label')].map(x => x.textContent), kbd: [...document.querySelectorAll('kbd')].map(k => k.textContent) }));
ok(r.title === 'Settings' && r.active === 'Settings' && r.groups.join('|') === 'Filling|Job-site account|Weekly goal|Your data|Keyboard shortcuts', "Settings is one page of grouped rows", r.groups);
await page.screenshot({ path: out + "four-settings-light.png", fullPage: true });
await page.click('label.set-row:has(#auto-consent)'); await page.waitForTimeout(600);
st = await S(); ok(st.applicationPreferences.automatic?.autoConsent === false, "consent switch saves on tap", st.applicationPreferences.automatic);
await page.click('#goal-plus'); await page.waitForTimeout(200); st = await S();
ok(st.weeklyGoal === 11 && (await page.evaluate(() => document.getElementById('goal-value').textContent)) === '11', "weekly goal stepper", st.weeklyGoal);
await page.click('#clear-history'); await page.waitForTimeout(200); st = await S();
ok(Array.isArray(st.applications) && st.applications.length === 0, "clear history (after confirmation)");
await go("preferences", "automatic");
ok((await page.evaluate(() => document.querySelector('.panel:not([hidden])')?.dataset.panel)) === 'settings', "old #automatic link opens Settings");

// ── Profiles ──
await go("options", "profile:p1"); await page.waitForTimeout(600);
r = await page.evaluate(() => ({ viewing: document.getElementById('profile-form').classList.contains('viewing'), edit: document.getElementById('edit-toggle').textContent, items: [...document.querySelectorAll('#pf-switch option')].map(s => s.textContent), tile: !!document.getElementById('resume-tile'), sub: '' }));
ok(r.viewing && r.edit === 'Edit', "a saved profile opens as a card (read view)", r);
ok(r.items.join() === 'Backend Engineer,AI Engineer', "switch between profiles by role from the profile page", r.items);
await page.screenshot({ path: out + "four-profile-view-light.png" });
await page.click('#edit-toggle'); await page.waitForTimeout(200);
r = await page.evaluate(() => ({ viewing: document.getElementById('profile-form').classList.contains('viewing'), ro: document.getElementById('firstName').readOnly, btn: document.getElementById('edit-toggle').textContent }));
ok(!r.viewing && !r.ro && r.btn === 'Done', "Edit makes the card editable", r);
await page.click('#pf-back'); await page.waitForTimeout(300);
await page.click('#new-profile'); await page.waitForTimeout(500);
r = await page.evaluate(() => ({ open: document.getElementById('import-sheet').open, drop: !!document.querySelector('.import-drop'), copy: !document.getElementById('sheet-copy').hidden }));
ok(r.open && r.drop && r.copy, "New profile opens a sheet: resume, from scratch, or copy", r);
await page.screenshot({ path: out + "four-profile-sheet-light.png" });
await page.click('#sheet-copy'); await page.waitForTimeout(400);
r = await page.evaluate(() => ({ open: document.getElementById('import-sheet').open, name: document.getElementById('name').value, first: document.getElementById('firstName').value }));
ok(!r.open && /\(copy\)$/.test(r.name) && r.first === 'Alex', "Copy the current profile starts a new one from it", r);
await go("options", "import"); await page.waitForTimeout(600);
ok(await page.evaluate(() => document.getElementById('import-sheet').open), "old #import link opens the import sheet");
await go("options", "workday"); await page.waitForTimeout(600);
const href = await page.evaluate(() => location.href); ok(/preferences\.html#settings$/.test(href), "old #workday link moves to Settings", href);

// ── Applications ──
await go("applications", "applications"); await page.waitForTimeout(400);
r = await page.evaluate(() => ({ cols: [...document.querySelectorAll('.board-col')].map(c => c.querySelector('h2').textContent + ':' + c.querySelectorAll('.app-card').length), stats: [...document.querySelectorAll('.stat-tile .stat-label')].map(x => x.textContent), cleanup: document.getElementById('cleanup').hidden ? null : document.getElementById('cleanup').innerText.replace(/\s+/g, ' ') }));
ok(r.cols.join() === 'In progress:3,Applied:1,Interview:1,Offer:0,Closed:1', "board columns by stage", r.cols);
ok(r.stats.join('|') === 'Applied this week|Waiting to hear|Interviews', "three plain numbers", r.stats);
ok(/1 entry isn’t a job application/.test(r.cleanup || '') && /1 draft hasn’t been touched/.test(r.cleanup || ''), "clean-up suggestion finds the non-job and the old draft", r.cleanup);
await page.screenshot({ path: out + "four-apps-board-light.png" });
await page.evaluate(() => { const card = [...document.querySelectorAll('.app-card')].find(c => /Senior Backend/.test(c.textContent)), col = document.querySelector('.board-col[data-column="interview"]'), dt = new DataTransfer();
  card.dispatchEvent(new DragEvent('dragstart', { dataTransfer: dt, bubbles: true })); col.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true })); col.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); card.dispatchEvent(new DragEvent('dragend', { bubbles: true })); });
await page.waitForTimeout(400); st = await S();
const moved = st.applications.find(a => a.id === 'a1');
ok(moved.status === 'Interview' && moved.appliedAt, "dragging a card to Interview changes its status", { status: moved.status, appliedAt: moved.appliedAt });
await page.click('.cleanup-actions .primary'); await page.waitForTimeout(400); st = await S();
ok(!st.applications.some(a => a.jobTitle === 'reCAPTCHA') && st.applications.length === 5, "Remove non-jobs removes only the reCAPTCHA entry", st.applications.length);
await page.click('.view-seg [data-view="list"]'); await page.waitForTimeout(300);
r = await page.evaluate(() => ({ list: !document.getElementById('list-view').hidden, board: document.getElementById('board').hidden, rows: document.querySelectorAll('#rows tr').length }));
ok(r.list && r.board && r.rows === 5, "List view shows the table", r);
await page.click('.view-seg [data-view="board"]');

// Dark mode + overflow sweep
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
const shots = [["preferences", "answers"], ["preferences", "settings"], ["options", "profiles"], ["options", "profile:p1"], ["applications", "applications"]];
let overflow = [];
for (const [f, h] of shots) { await go(f, h); await page.waitForTimeout(400); await page.screenshot({ path: out + `four-${f}-${h}-dark.png` }); if (await page.evaluate(() => document.scrollingElement.scrollWidth > document.scrollingElement.clientWidth + 1)) overflow.push(f + '#' + h); }
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 760, height: 900, deviceScaleFactor: 1, mobile: false });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
for (const [f, h] of shots) { await go(f, h); if (await page.evaluate(() => document.scrollingElement.scrollWidth > document.scrollingElement.clientWidth + 1)) overflow.push('narrow ' + f + '#' + h); }
ok(!overflow.length, "no horizontal page scroll (light, dark, narrow)", overflow);
ok(!errors.length, "no page errors", errors.slice(0, 3));
await task.finish({ keep: [] });
