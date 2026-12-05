// Run with: ego-browser nodejs < tests/browser-runs/bamboohr-oicr-live.mjs  (TaskSpace in the "Default" ego profile, which has
// no JobFiller: create it with taskSpace(name, { profileId: "Default" }) and set the id below). Mock profile, no resume, never submits.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/extension/", S = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/8ef0b98a-2214-4053-ac2b-477b3c1ed34b/scratchpad/";
const names = ['rules','history-rules','adapters','application-policy','question-engine','page-context','language-model','history-platforms','form-engine','upload-manager','workday-auth','application-tracker','auto-bootstrap'];
const sources = await Promise.all(names.map(n => fs.readFile(root + n + ".js", "utf8")));
const task = await taskSpace(29); const page = task.page("p1");
await page.goto("https://oicr.bamboohr.com/careers/476", { timeout: 60000 });
await page.waitForSelector('text="Apply for This Job"', { timeout: 30000 });
await page.click('text="Apply for This Job"', { label: 'open application form' });
await page.waitForSelector('input[name=firstName]', { timeout: 30000, state: 'attached' });
await page.waitForTimeout(1500);
await page.evaluate(async (sources) => {
  const mock = { id: 'mock', name: 'Mock — Alex Morgan', firstName: 'Alex', lastName: 'Morgan', email: 'alex.morgan.mock@example.com', phone: '416-555-0101',
    city: 'Toronto', state: 'Ontario', country: 'Canada', currentCompany: 'Mockingbird Labs', jobTitle: 'Software Engineer',
    linkedin: 'https://www.linkedin.com/in/alex-morgan-mock', github: 'https://github.com/alex-morgan-mock', portfolio: '',
    workAuthorized: 'Yes', requiresSponsorship: 'No', previouslyEmployed: 'No', willingToRelocate: 'Yes', workLocation: 'Hybrid',
    technicalSkills: ['Python', 'TypeScript', 'LLM applications', 'RAG'], workHistory: [{ company: 'Mockingbird Labs', title: 'Software Engineer', startDate: '2021-03', current: true }], education: [], customAnswers: [] };
  const mock2 = { ...mock, id: 'mock2', name: 'Mock — Alex Morgan (ML)', currentCompany: 'Mock ML Co' };
  let selected = 'mock'; const profiles = [mock, mock2];
  globalThis.__sent = [];
  globalThis.chrome = { runtime: { id: 'x', onMessage: { addListener() {}, removeListener() {} }, sendMessage: async m => {
    __sent.push(m.type);
    if (m.type === 'application:profiles') return { ok: true, result: { profiles: profiles.map(({ id, name }) => ({ id, name })), selected } };
    if (m.type === 'application:select-profile') { selected = m.profileId; return { ok: true, result: { selected } }; }
    if (m.type === 'application:auto-profile') return { ok: true, result: { enabled: true, profile: profiles.find(p => p.id === selected), resume: null, preferences: ApplyKitPolicy.effective(ApplyKitPolicy.defaults(), profiles.find(p => p.id === selected)) } };
    return { ok: true, result: {} };
  } } };
  for (const s of sources) (0, eval)(s);
}, sources);
await page.waitForTimeout(12000);
const state = await page.evaluate(() => { const names = [...new Set([...document.querySelectorAll('input:not([type=hidden]),textarea')].filter(e => e.name !== 'g-recaptcha-response').map(e => e.name || e.id || e.type))];
  return names.map(n => { const els = [...document.querySelectorAll('input,textarea')].filter(e => (e.name || e.id || e.type) === n); const e = els[0];
    const q = ApplyKitFormEngine.questionFor(e) || n; const v = e.type === 'radio' ? els.filter(r => r.checked).map(r => ApplyKitFormEngine.label(r)).join(',') : e.type === 'file' ? [...e.files].map(f => f.name).join(',') : e.value;
    return `${q.slice(0, 70)} => ${v || '∅'}${els.some(x => x.closest('[data-applykit-review]') || x.hasAttribute('data-applykit-review')) ? '  [review]' : ''}`; }); });
const _unused = await page.evaluate(() => [...document.querySelectorAll('.never-match')].map(entry => {
  const label = entry.querySelector('label, legend')?.textContent?.trim().slice(0, 60);
  const inputs = [...entry.querySelectorAll('input:not([type=file]),textarea')];
  const pressed = [...entry.querySelectorAll('button')].filter(b => /active|selected|checked/i.test(b.className) || b.getAttribute('aria-pressed') === 'true').map(b => b.textContent.trim());
  const val = inputs.map(i => i.type === 'radio' || i.type === 'checkbox' ? (i.checked ? (i.labels?.[0]?.textContent || i.value || 'on').trim().slice(0, 20) : '') : i.value.slice(0, 50)).filter(Boolean).join(',');
  return `${label} => ${val || pressed.join(',') || '∅'}${entry.querySelector('[data-applykit-review]') ? '  [review]' : ''}`;
}));
console.log(state.join('\n'));
console.log('upload candidates', await page.evaluate(() => ApplyKitUpload.candidates().map(el => { const all = [...document.querySelectorAll('input[type=file]')]; return { index: all.indexOf(el), required: el.required, label: ApplyKitFormEngine.label(el), near: el.closest('[class*=field],[class*=Field]')?.textContent?.trim().slice(0, 60) }; })));
console.log('sent', [...new Set(await page.evaluate(() => __sent))]);
await page.screenshot({ path: S + "bamboo1.png" });
const vw = await page.evaluate(() => ({ w: document.documentElement.clientWidth, h: innerHeight }));
await page.mouse.click(vw.w - 16 - 28, Math.round(vw.h * .5) - 28, { label: 'open JobFiller sheet' });
await page.waitForTimeout(900); await page.screenshot({ path: S + "bamboo2.png" });
