// Run with: ego-browser nodejs < tests/browser-runs/dayforce-firstnational-live.mjs  (TaskSpace named "applykit dayforce firstnational" in the
// "Default" ego profile, which has no JobFiller). Injects the extension with a mock profile, no resume; never submits.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const names = ['react-select-bridge','rules','history-rules','adapters','application-policy','question-engine','page-context','language-model','history-platforms','form-engine','upload-manager','workday-auth','application-tracker','auto-bootstrap'];
const sources = await Promise.all(names.map(n => fs.readFile(root + n + ".js", "utf8")));
const entry = (await listTaskSpaces()).find(x => x.name === "applykit dayforce firstnational");
const task = await taskSpace(entry.id); const page = task.page("p1");
await page.goto("https://jobs.dayforcehcm.com/en-US/firstnational/candidateportal/jobs/27360/apply/manualApplication?applicationSource=Manual&t=" + Date.now(), { timeout: 60000 });
await page.waitForSelector('#jobPostingApplication_personalInfo_email', { timeout: 30000, state: 'attached' });
await page.waitForTimeout(2000);
await page.evaluate(async (sources) => {
  const mock = { id: 'mock', name: 'Mock — Alex Morgan', firstName: 'Alex', lastName: 'Morgan', email: 'alex.morgan.mock@example.com', phone: '416-555-0101', phoneType: 'Mobile',
    address: '100 King St W', city: 'Toronto', state: 'Ontario', country: 'Canada', postalCode: 'M5X 1A9', currentCompany: 'Mockingbird Labs', jobTitle: 'Software Engineer',
    linkedin: 'https://linkedin.com/in/alex-morgan-mock', workAuthorized: 'Yes', requiresSponsorship: 'No', previouslyEmployed: 'No', workHistory: [], education: [] };
  globalThis.__sent = [];
  globalThis.chrome = { runtime: { id: 'x', onMessage: { addListener() {}, removeListener() {} }, sendMessage: async m => {
    __sent.push(m.type);
    if (m.type === 'application:profiles') return { ok: true, result: { profiles: [{ id: mock.id, name: mock.name }], selected: mock.id } };
    if (m.type === 'application:auto-profile') return { ok: true, result: { enabled: true, profile: mock, resume: null, preferences: ApplyKitPolicy.effective(ApplyKitPolicy.defaults(), mock) } };
    return { ok: true, result: {} };
  } } };
  for (const s of sources) (0, eval)(s);
}, sources);
await page.waitForTimeout(25000);
console.log(await page.evaluate(() => {
  const E = ApplyKitFormEngine;
  return [...document.querySelectorAll('input:not([type=hidden]):not([type=file]),textarea')].filter(e => e.getClientRects().length && e.name !== 'g-recaptcha-response' && e.id !== 'lang-select').map(e => {
    const q = (E.label(e) || e.id).replace(/\s+/g, ' ').slice(0, 40);
    return `${q.padEnd(40)} => ${E.displayValue(e) || e.value || '∅'}${e.closest('[data-applykit-review]') || e.hasAttribute('data-applykit-review') ? '  [review]' : ''}`;
  }).join('\n');
}));
console.log('upload candidates', await page.evaluate(() => ApplyKitUpload.candidates().map(el => [...document.querySelectorAll('input[type=file]')].indexOf(el))));
await page.screenshot({ path: "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/8ef0b98a-2214-4053-ac2b-477b3c1ed34b/scratchpad/dayforce1.png" });
