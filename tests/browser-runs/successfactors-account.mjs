// Run with: ego-browser nodejs < tests/browser-runs/successfactors-account.mjs
// SAP SuccessFactors "Create an Account" (Munich Re, career55.sapsf.eu, captured 2026-12-02 into
// tests/research/sapsf-create-account.html). The captured form is written into a page on the real host so
// location.hostname matches, with the site's scripts replaced by stubs: the privacy dialog is fake and
// submitCreateAccount only records the values. Mock login and profile only; nothing is sent to the employer.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/";
const form = (await fs.readFile(root + "tests/research/sapsf-create-account.html", "utf8")).replace(/<script[\s\S]*?<\/script>/gi, "").replace(/ action="[^"]*"/, ' action="#"');
// The pages run from local files (the installed JobFiller never runs there); only this test copy accepts any host.
const source = (await fs.readFile(root + "extension/successfactors-auth.js", "utf8")).replace(/const sfHost = [^;]+;/, "const sfHost = /^$|.*/;");
const dir = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const entry = (await listTaskSpaces()).find(s => s.name === "applykit sapsf munich re");
const task = entry ? await taskSpace(entry.id) : await taskSpace("applykit sapsf munich re", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = task.page("p1");
const fixture = `<!doctype html><title>Create an Account</title><body>${form}<script>
  window.__events = [];
  window.checkforMandatory = () => {}; window.setField = () => {};
  window.validateAndOpenDpcsDialog = () => { __events.push('dialog'); const d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.innerHTML = '<h2>Data Privacy Statement</h2><p>Mock statement.</p><button type="button">Decline</button><button type="button">Accept</button>'; d.querySelectorAll('button')[1].onclick = () => { document.getElementById('fbclc_dpcsId').value = 'accepted'; d.remove(); __events.push('accepted'); }; document.body.append(d); };
  window.submitCreateAccount = () => { window.__submits = (window.__submits || 0) + 1; const v = n => document.querySelector('[name="' + n + '"]')?.value; window.__submitted = { email: v('fbclc_userName'), emailConf: v('fbclc_emailConf'), pwdMatch: v('fbclc_pwd') === v('fbclc_pwdConf') && !!v('fbclc_pwd'), first: v('fbclc_fName'), last: v('fbclc_lName'), country: v('fbclc_country'), visibility: document.querySelector('[name=fbclc_searPref]:checked')?.getAttribute('aria-label'), terms: v('fbclc_dpcsId'), notify: document.querySelector('[name=fbclc_emailEnabled]')?.checked }; return false; };
  document.addEventListener('submit', e => { e.preventDefault(); __events.push('form-submit-blocked'); }, true);
  for (const a of document.querySelectorAll('a')) { if (/sign in/i.test(a.textContent)) { a.setAttribute('href', '#'); a.addEventListener('click', e => { e.preventDefault(); __events.push('sign-in-link'); }); } }
</script></body>`;
// Phase 1: the real sign-in page (captured) rejects the saved login, as SuccessFactors does for an unknown account.
const signinForm = (await fs.readFile(root + "tests/research/sapsf-sign-in.html", "utf8")).replace(/<script[\s\S]*?<\/script>/gi, "").replace(/ action="[^"]*"/, ' action="#"');
const signinPage = `<!doctype html><title>Sign In</title><body><div class="round sysmsg error" id="msgContainer" style="display:none"></div>${signinForm}<script>
  window.__events = [];
  document.addEventListener('submit', e => { e.preventDefault(); __events.push('sign-in-submitted'); const m = document.getElementById('msgContainer'); m.style.display = 'block'; m.textContent = 'The username or password you entered is incorrect.'; }, true);
  for (const a of document.querySelectorAll('a')) if (/create an account/i.test(a.textContent)) { a.setAttribute('href', '#'); a.addEventListener('click', e => { e.preventDefault(); __events.push('create-link'); }); }
</script></body>`;
await fs.writeFile(dir + 'sf-signin.html', signinPage); await page.goto('file://' + dir + 'sf-signin.html');
await page.waitForSelector('input[name="password"]');
const phase1 = await page.evaluate(async (source) => {
  (0, eval)(source);
  sessionStorage.removeItem('applykit:sf-auth');
  sessionStorage.setItem('applykit:sf-auth', JSON.stringify({ triedSignIn: true }));   // arrived here from the registration page
  const request = async m => m.type === 'application:site-credentials' ? { email: 'alex.morgan.mock@example.com', password: 'MockPass#2026', autoCreate: true } : null;
  const active = ApplyKitSuccessFactorsAuth.active();
  const message = await ApplyKitSuccessFactorsAuth.run(request);
  return { active, message, events: __events, filledEmail: document.querySelector('input[name="username"]').value, state: sessionStorage.getItem('applykit:sf-auth') };
}, source);
console.log(JSON.stringify(phase1));
const carried = phase1.state;
// Phase 2: the registration page (reached through "Create an account").
await fs.writeFile(dir + 'sf-create.html', fixture); await page.goto('file://' + dir + 'sf-create.html');
await page.waitForSelector('input[name="fbclc_userName"]');
const out = await page.evaluate(async ([source, carried]) => {
  (0, eval)(source);
  const profile = { firstName: 'Alex', lastName: 'Morgan', country: 'Canada', email: 'alex.morgan.mock@example.com' };
  const request = async m => m.type === 'application:site-credentials' ? { email: 'alex.morgan.mock@example.com', password: 'MockPass#2026', autoCreate: true } : m.type === 'application:auto-profile' ? { profile, preferences: { automatic: { autoConsent: true }, employment: { talentPool: true }, location: { country: 'Canada' } } } : null;
  sessionStorage.setItem('applykit:sf-auth', carried);
  const active = ApplyKitSuccessFactorsAuth.active();
  const first = '';
  const second = await ApplyKitSuccessFactorsAuth.run(request);  // registers (sign-in already tried)
  const third = await ApplyKitSuccessFactorsAuth.run(request);   // never repeats
  return { active, first, second, third, events: __events, submitted: window.__submitted || null, submits: window.__submits || 0 };
}, [source, carried]);
console.log(JSON.stringify(out, null, 1));
const s = out.submitted || {};
const checks = [["sign-in page detected", phase1.active], ["signs in once with the saved email", phase1.filledEmail === "alex.morgan.mock@example.com" && phase1.events.filter(e => e === "sign-in-submitted").length === 1],
  ["rejected login → goes to Create an account", phase1.events.includes("create-link") && phase1.message === ""],
  ["registration page detected", out.active],
  ["emails filled and matching", s.email === "alex.morgan.mock@example.com" && s.emailConf === s.email], ["passwords filled and matching", s.pwdMatch === true],
  ["name filled", s.first === "Alex" && s.last === "Morgan"], ["country Canada", s.country === "CA"], ["visibility: worldwide (talent pool on)", /worldwide/.test(s.visibility || "")],
  ["privacy statement accepted via its dialog", s.terms === "accepted" && out.events.includes("accepted")], ["job alerts left off", s.notify === false],
  ["Create Account pressed exactly once (no retry after a failure)", out.submits === 1], ["a failure is reported, not retried", /did not respond/.test(out.third)]];
for (const [n, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + n);
await task.finish({ keep: [] });
