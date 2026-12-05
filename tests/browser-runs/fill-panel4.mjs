// Run with: ego-browser nodejs < tests/browser-runs/fill-panel4.mjs (serve extension/ on 127.0.0.1:4173 first).
// JobFiller Fill panel and window, with stubbed Chrome APIs, the mock profile and the fictional mock-resume.pdf. Nothing is submitted.
const { seed, stub } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const fs = await import("node:fs/promises");
const out = globalThis.OUT || "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/854cfb25-6ede-4078-a5bc-1d56232ed2f0/scratchpad/shots/";
const SCHEME = globalThis.SCHEME_OVERRIDE || "light";
const found = (await listTaskSpaces()).find(s => s.name === "applykit fill panel");
const task = found ? await taskSpace(found.id) : await taskSpace("applykit fill panel");
const page = (await task.pages())[0];
await page.cdp("Network.enable", {}); await page.cdp("Network.setCacheDisabled", { cacheDisabled: true });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: SCHEME }, { name: "prefers-reduced-motion", value: "reduce" }] });

const st = seed();
const mock = st.profiles[0];
mock.resumeId = "f-mock";
const backend = { ...JSON.parse(JSON.stringify(mock)), id: "mock-backend", name: "Backend Engineer-Alex Morgan.pdf", jobTitle: "Backend Engineer", resumeId: "",
  summary: "Backend engineer building payment APIs in Go and Kafka.", technicalSkills: "Languages: Go, Java, SQL\nSystems: Kafka, PostgreSQL, gRPC, Kubernetes" };
backend.workHistory = backend.workHistory.map((w, i) => i === 0 ? { ...w, description: "Built the payments ledger API in Go; 40k rps." } : w);
st.profiles = [mock, backend, st.profiles[1]];
const answers = [
  { index: 0, label: "First name", value: "Alex", source: "From your profile" }, { index: 1, label: "Email", value: mock.email, source: "From your profile" },
  { index: 2, label: "Current title", value: mock.jobTitle, source: "From your resume" }, { index: 3, label: "Summary", value: String(mock.summary || '').slice(0, 80), source: "From your resume" },
  { index: 4, label: "Most recent employer", value: mock.workHistory[0].company, source: "From your work history" },
  { index: 5, label: "Authorized to work in Canada?", value: "Yes", source: "From your work authorization" }, { index: 6, label: "How did you hear about us?", value: "LinkedIn", source: "From a saved answer" },
  { index: 7, label: "Pronouns", value: "they/them", source: "Typed by you", rememberable: true }];
const base = { company: "Northwind Labs", jobTitle: "Senior Backend Engineer, Payments", platform: "Greenhouse", resume: "Alex_Morgan_Mock.pdf", upload: "attached",
  profile: { id: mock.id, name: mock.name }, choice: { reason: "default", detail: "Your default résumé" }, trust: { key: "Greenhouse", platform: "Greenhouse", auto: true }, url: "https://jobs.example-ats.com/northwind-labs/4821/apply" };
const STATES = {
  review: { ...base, kind: "review", filled: 8, step: { index: 1, total: 4, name: "My Experience" }, answers,
    items: [{ id: "n:salary", label: "Salary expectations (USD) *", level: "needs" }, { id: "n:notice", label: "Notice period", level: "needs" }, { id: "c:k8s", label: "Years with Kubernetes", level: "check", value: "4", provenance: "From your résumé" }] },
  final: { ...base, kind: "ready", filled: 18, answers, items: [], primary: { label: "Submit application", verb: "Submit", final: true },
    summary: { company: "Northwind Labs", rows: [["Role", "Senior Backend Engineer"], ["Résumé", "Backend Engineer · Alex_Morgan_Mock.pdf"], ["Salary", "CA$180,000"]], warn: "" } },
  offer: { ...base, kind: "offer", filled: 0, answers: [], items: [] },
};
const res = [], ok = (c, m, x) => res.push((c ? "PASS " : "FAIL ") + m + (x !== undefined ? " " + JSON.stringify(x).slice(0, 220) : ""));
const others = { 2: { kind: "review", company: "Fieldstone", jobTitle: "Staff Engineer", filled: 12, profile: { id: "mock-data" }, items: [{ id: "x", level: "needs", label: "Portfolio" }] } };
let scriptId = null;
async function open(url, statuses, w = 400) {
  if (scriptId) await page.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier: scriptId });
  ({ identifier: scriptId } = await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: stub(st, statuses) }));
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 2, mobile: false });
  await page.goto("about:blank"); await page.goto(url); await page.waitForTimeout(1400);
}
const sent = () => page.evaluate(() => (window.__sent || []).filter(m => m.type !== "applykit:auto-status").map(m => m.type));
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
const shot = async n => { await page.waitForTimeout(300); await page.screenshot({ path: out + SCHEME + "-6-" + n + ".png" }); };
// WCAG contrast of an element's text against the nearest opaque background.
const contrast = sel => page.evaluate(sel => {
  const el = document.querySelector(sel); if (!el) return 0;
  const rgb = c => (c.match(/[\d.]+/g) || []).map(Number);
  const lin = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  const L = ([r, g, b]) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
  let bg = null, n = el; while (n && !bg) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length >= 3 && (c[3] === undefined || c[3] > .9)) bg = c; n = n.parentElement; }
  bg ||= rgb(getComputedStyle(document.body).backgroundColor);
  const a = L(rgb(getComputedStyle(el).color)), b = L(bg); return Math.round(100 * (Math.max(a, b) + .05) / (Math.min(a, b) + .05)) / 100;
}, sel);

// 0. Put the fictional PDF in this origin's résumé store, so thumbnails are real pages.
await open("http://127.0.0.1:4173/sidepanel.html", {});
const pdf = (await fs.readFile("/Users/lixiong/Desktop/JobApplyAssistant/tests/fixtures/mock-resume.pdf")).toString("base64");
await page.evaluate(async ({ pdf }) => { await ApplyKitResumeStore.save({ id: "f-mock", name: "Alex_Morgan_Mock-Resume-2026.pdf", data: pdf, size: Math.round(pdf.length * .75), type: "application/pdf" }); }, { pdf });

// 1. Review state
await open("http://127.0.0.1:4173/sidepanel.html", { 1: STATES.review, ...others });
await page.waitForTimeout(1500);
ok(await page.evaluate(() => document.querySelector('.bar .where b')?.textContent === 'Northwind Labs' && /Senior Backend Engineer, Payments · Greenhouse/.test(document.querySelector('.bar .where span')?.textContent)), "bar: company, role · platform");
ok(await page.evaluate(() => document.querySelector('.steps span')?.textContent) === "Step 2 of 4 · My Experience", "steps as a progress bar with words");
ok(await page.evaluate(() => document.querySelector('.rname')?.textContent) === "Senior Data Engineer", "one name: the mock résumé reads 'Senior Data Engineer' (same as the window)");
ok(await page.evaluate(() => !!document.querySelector('.resume .thumb img')), "the real first page of the PDF is shown");
ok(await page.evaluate(() => /2026\.pdf$/.test(document.querySelector('.rfile')?.textContent)), "the file name keeps its end", await page.evaluate(() => document.querySelector('.rfile')?.textContent));
const sum = await page.evaluate(() => document.querySelector('.sum p')?.textContent), btn = await page.evaluate(() => document.querySelector('#foot .btn.big')?.textContent);
ok(sum === "8 filled · 2 need you · 1 to check" && btn === "Review 3 items", "summary and button use the same numbers", [sum, btn]);
ok(await page.evaluate(() => [...document.querySelectorAll('.sh')].every(e => getComputedStyle(e).textTransform === 'none')), "no uppercase labels");
ok(await page.evaluate(() => [...document.querySelectorAll('#page *')].every(e => !e.childElementCount && e.textContent.trim() ? parseFloat(getComputedStyle(e).fontSize) >= 12 : true)), "no text under 12px");
const c1 = await contrast('.rfile'), c2 = await contrast('.sh'), c3 = await contrast('.sum .needs');
ok(c1 >= 4.5 && c2 >= 4.5 && c3 >= 4.5, "secondary and attention text pass 4.5:1", [c1, c2, c3]);
ok(!(await overflow()), "no horizontal overflow at 400px");
await shot("1-review");
await page.evaluate(() => [...document.querySelectorAll('.ractions .link')].find(b => /Change/.test(b.textContent)).click()); await page.waitForTimeout(150);
const choices = await page.evaluate(() => [...document.querySelectorAll('.choice')].map(c => c.querySelector('.t b').textContent + '|' + c.querySelector('.t span').textContent));
ok(choices.length === 3 && /^Senior Data Engineer\|Filling now/.test(choices[0]) && /^Backend Engineer\|✦ Recommended/.test(choices[1]) && /^Data\/ML/.test(choices[2]), "Change… keeps your order and marks the recommended one", choices);
await page.evaluate(() => document.querySelectorAll('.choice')[1].click()); await page.waitForSelector(".switch");
const rows = await page.evaluate(() => [...document.querySelectorAll('.switch .tr')].map(r => [...r.children].map(c => c.textContent).join('|')));
ok(rows.some(r => r === "Current title|Senior Data Engineer|→|Backend Engineer") && rows.some(r => /^Résumé file\|/.test(r)), "switch shows before → after for each field", rows);
ok(/Your 1 typed answer stays\./.test(await page.evaluate(() => document.querySelector('.switch').innerText)), "says what you typed stays");
ok(!(await sent()).includes("applykit:use-profile"), "nothing switches before you confirm");
await shot("2-switch");
await page.evaluate(() => [...document.querySelectorAll('.switch .btn')].find(b => b.textContent === 'Switch').click()); await page.waitForTimeout(300);
ok((await sent()).includes("applykit:use-profile"), "Switch sends the switch to the page");
const toast = await page.evaluate(() => { const t = document.getElementById('toast'), r = t.getBoundingClientRect(); return { text: t.textContent, top: r.top, undo: !!t.querySelector('button') }; });
ok(/Switched to Backend Engineer/.test(toast.text) && toast.undo && toast.top < 120, "toast at the top, with Undo", toast);
await page.evaluate(() => document.querySelector('.disclose').click()); await page.waitForTimeout(100);
ok(await page.evaluate(() => document.querySelectorAll('.row.field').length === 8 && document.querySelector('.row.field small')?.textContent === 'from your resume'), "all fields: two columns, source as a quiet word");
ok(await page.evaluate(() => /Fieldstone/.test(document.getElementById('others').innerText)), "other open applications listed");
ok(await page.evaluate(() => document.querySelector('.group.row .k')?.textContent) === "Fill Greenhouse forms automatically", "setting wording");
await page.evaluate(() => document.querySelectorAll('.icon')[1].click()); await page.waitForTimeout(100);
ok(await page.evaluate(() => [...document.querySelectorAll('.menu button')].map(b => b.textContent).join('|')) === "Fill again|Attach résumé again|Résumés|History|Settings", "⋯ menu keeps Attach résumé again");
await page.keyboard.press("Escape");

// 2. Final step: the employer's words, armed after a moment
await open("http://127.0.0.1:4173/sidepanel.html", { 1: STATES.final });
ok(await page.evaluate(() => document.querySelector('#foot .btn.big')?.textContent) === "Review before you submit", "final step: Review before you submit");
await page.evaluate(() => document.querySelector('#foot .btn.big').click()); await page.waitForSelector(".confirm");
const armed = await page.evaluate(() => { const b = document.querySelector('.confirm .btn.big'); return { text: b.textContent, disabled: b.disabled }; });
ok(armed.text === "Submit application" && armed.disabled, "confirm uses the employer's words and isn't clickable yet", armed);
await page.evaluate(() => document.querySelector('.confirm .btn.big').click());
ok(!(await sent()).includes("applykit:press-primary"), "an immediate second click does nothing");
await page.waitForTimeout(700); await shot("3-confirm");
await page.evaluate(() => document.querySelector('.confirm .btn.big').click()); await page.waitForTimeout(200);
ok((await sent()).includes("applykit:press-primary"), "after a moment, it presses the employer's button (stubbed)");

// 3. Offer: Change… picks what Fill uses; idle
await open("http://127.0.0.1:4173/sidepanel.html", { 1: STATES.offer });
ok(await page.evaluate(() => document.querySelector('#foot .btn.big')?.textContent) === "Fill with Senior Data Engineer", "offer: Fill with …");
await page.evaluate(() => [...document.querySelectorAll('.ractions .link')].find(b => /Change/.test(b.textContent)).click());
await page.evaluate(() => document.querySelectorAll('.choice')[1].click()); await page.waitForTimeout(150);
ok(await page.evaluate(() => document.querySelector('#foot .btn.big')?.textContent === "Fill with Backend Engineer" && !document.querySelector('.switch')), "offer: picking a résumé changes what Fill uses");
await shot("4-offer");
await page.evaluate(() => document.querySelector('#foot .btn.big').click()); await page.waitForTimeout(300);
const s3 = await sent();
ok(s3.indexOf("applykit:use-profile") >= 0 && s3.indexOf("applykit:auto-fill") > s3.indexOf("applykit:use-profile"), "Fill switches, then fills", s3);
await open("http://127.0.0.1:4173/sidepanel.html", {});
ok(await page.evaluate(() => /This page isn't an application form\./.test(document.querySelector('.lead')?.textContent) && document.querySelectorAll('#page .group')[0].querySelectorAll('.row').length === 3 && document.getElementById('foot').hidden), "idle: one sentence, résumés, Copy");
ok(await page.evaluate(() => [...document.querySelectorAll('#page .row .t span')].some(s => /^Missing|Complete|Default/.test(s.textContent))), "idle rows say what's missing, not a percentage");
await shot("5-idle");
await page.evaluate(() => document.querySelector('.icon').click()); await page.waitForTimeout(100);
await page.keyboard.type("linkedin"); await page.waitForTimeout(150); await page.keyboard.press("Enter"); await page.waitForTimeout(200);
ok(await page.evaluate(() => /Copied|Couldn't copy/.test(document.getElementById('toast').textContent) && document.getElementById('q').placeholder === 'Copy a detail, answer or link…'), "search copies on Return and says so");

// 4. Window
await open("http://127.0.0.1:4173/you.html#resumes", {}, 1200); await page.waitForTimeout(1200);
ok(await page.evaluate(() => [...document.querySelectorAll('.side .tile')].every(t => getComputedStyle(t).display === 'none')), "sidebar is text-only");
ok(await page.evaluate(() => document.getElementById('nav-resumes').textContent) === "3", "sidebar count for résumés");
const names = () => page.evaluate(() => [...document.querySelectorAll('.rtable tbody .c-name a')].map(a => a.textContent));
ok((await names()).join('|') === "Senior Data Engineer|Backend Engineer|Data/ML", "table in your order, same names as the panel", await names());
ok(await page.evaluate(() => !!document.querySelector('.rtable tbody tr .thumb img')), "real first page in the table");
const sortBtn = () => page.evaluate(() => [...document.querySelectorAll('.rtable th .sort')].find(b => /Interviews/.test(b.textContent)).click());
await sortBtn(); await page.waitForTimeout(100);
ok(await page.evaluate(() => document.querySelector('.rtable th[aria-sort="descending"]')?.textContent.startsWith('Interviews')), "sortable by interviews");
await sortBtn(); await sortBtn(); await page.waitForTimeout(100);
ok((await names()).join('|') === "Senior Data Engineer|Backend Engineer|Data/ML", "third click goes back to your order");
await page.fill("#fit-q", "Senior Backend Engineer, Payments"); await page.press("#fit-q", "Enter"); await page.waitForTimeout(200);
ok(await page.evaluate(() => document.querySelector('.rtable tr.win .c-name a')?.textContent === 'Backend Engineer' && /JobFiller would send Backend Engineer/.test(document.querySelector('.fit-line')?.textContent)), "fit field marks the row that would be sent");
await page.evaluate(() => { const t = document.getElementById('fit-q'); t.value = "Senior Backend Engineer\nWe build payments in Go and Kafka on Kubernetes. PyTorch is a plus."; t.dispatchEvent(new Event('input')); });
await page.press("#fit-q", "Enter"); await page.waitForTimeout(200);
const kw = await page.evaluate(() => [...document.querySelectorAll('.rtable tr.win .kw span')].map(s => s.className + ':' + s.textContent));
ok(kw.includes('has:Go') && kw.includes('has:Kafka') && kw.includes('has:Kubernetes'), "a pasted description shows matched skills", kw);
await shot("6-resumes");
await page.evaluate(() => { document.querySelectorAll('.rtable .c-check input')[0].click(); });
await page.evaluate(() => { document.querySelectorAll('.rtable .c-check input')[1].click(); }); await page.waitForTimeout(100);
await page.evaluate(() => [...document.querySelectorAll('.rtools .btn')].find(b => b.textContent === 'Compare').click()); await page.waitForSelector(".cmp-row");
const cmp = await page.evaluate(() => [...document.querySelectorAll('.cmp-row')].map(r => r.className.replace('cmp-row ', '') + ':' + r.querySelector('.lab').textContent));
ok(cmp.some(x => x === 'chg:Headline') && cmp.some(x => /^chg:Skills/.test(x)) && !cmp.some(x => /^same/.test(x)), "compare shows only differences by default", cmp);
ok(await page.evaluate(() => { const m = [...document.querySelectorAll('.cmp-row mark.in')].map(x => x.textContent); return m.includes('Backend') && !m.some(t => t.length > 60); }), "only changed words are marked");
await shot("7-compare");
await page.evaluate(() => document.querySelector('.pane-title .sw').click()); await page.waitForTimeout(100);
ok(await page.evaluate(() => document.querySelectorAll('.cmp-row.same').length > 0), "toggle shows identical sections too");
await page.evaluate(() => { location.hash = '#resume/mock-backend'; }); await page.waitForTimeout(500);
ok(await page.evaluate(() => !!document.querySelector('.ed-preview') && document.getElementById('rf-name').placeholder === 'Backend Engineer'), "editor: live preview pane; the name field shows the name used everywhere");
await page.fill("#rf-name", "Payments Backend"); await page.press("#rf-name", "Tab"); await page.waitForTimeout(400);
await page.evaluate(() => { location.hash = '#resumes'; }); await page.waitForTimeout(400);
ok((await names()).includes("Payments Backend"), "a chosen name appears everywhere");
await page.evaluate(() => { location.hash = '#resume/mock-alex-morgan'; }); await page.waitForTimeout(2000);
ok(await page.evaluate(() => document.querySelectorAll('.ed-preview img').length >= 1), "editor preview renders the real PDF pages");
await shot("8-editor");
await page.evaluate(() => { location.hash = '#about'; }); await page.waitForTimeout(300);
ok(await page.evaluate(() => /Story, from Senior Data Engineer \(your default résumé\)/.test(document.getElementById('story').innerText) && / – /.test(document.getElementById('story').innerText)), "Story lives in Profile, with spaced en dashes");
await page.evaluate(() => { location.hash = '#history'; }); await page.waitForTimeout(300);
ok(await page.evaluate(() => /History/.test(document.querySelector('#applications h1')?.textContent || '') && !document.querySelector('#applications .board')), "History opens as a list");
await open("http://127.0.0.1:4173/you.html#resumes", {}, 390);
ok(!(await page.evaluate(() => document.body.scrollWidth > innerWidth + 1)), "window body fits a narrow window (table scrolls inside its card)");

console.log(res.join("\n"));
console.log({ fails: res.filter(r => r.startsWith("FAIL")).length, taskSpaceId: task.spaceId });
