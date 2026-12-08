// Run with: ego-browser nodejs < tests/browser-runs/adp-chartright-live.mjs
// Live ADP Workforce Now (Chartright, 2026-12-07) in the user's signed-in session: installed JobFiller with the mock
// profile; Next / Save / Submit are blocked in the page so nothing reaches the user's real ADP draft.
const lib = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/live-mock-lib.mjs");
const SP = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/dceb79a5-9389-4fd6-9a49-9c496eb49a7d/scratchpad/";
const URL_ = "https://workforcenow.adp.com/mascsr/applicant/mdf/recruitment/postLogin.html?cid=7ea870be-b6a1-44b8-ad4c-1e7250f907d6&ccId=19000101_000001&type=MP&lang=en_CA&jobId=615773&jobId=615773&requisitionId=9201323768113_4&params=jobId&OTP_login=true";
const BLOCK_STEPS = `(() => { if (window.__blockSteps) return; window.__blockSteps = 1;
  const stop = el => el && /^(?:next|continue|save|submit|apply|send|finish|review|save (?:and|&) (?:continue|exit)|withdraw|delete|remove)\\b/i.test((el.innerText || el.value || el.getAttribute('aria-label') || '').trim());
  for (const t of ['pointerdown','mousedown','click','pointerup','mouseup']) addEventListener(t, e => { const b = e.target.closest && e.target.closest('button,input[type=submit],[role=button],a'); if (stop(b)) { e.preventDefault(); e.stopImmediatePropagation(); sessionStorage.setItem('__blockedStep', (b.innerText || b.value || '').trim().slice(0, 40)); } }, true);
  addEventListener('submit', e => { e.preventDefault(); e.stopImmediatePropagation(); sessionStorage.setItem('__blockedStep', 'form-submit'); }, true); })()`;
const task = await taskSpace(26); const page = (await task.pages())[0];
const reloadExt = process.argv.includes('--no-reload') ? false : true;
await page.goto("chrome://extensions/");
await page.evaluate(() => new Promise(r => chrome.developerPrivate.reload("khapojhdjleopeoleapdokdocjngncom", { failQuietly: true }, () => r())));
await page.waitForTimeout(1500);
await page.cdp("Page.enable");
await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: lib.BLOCK_SUBMIT });
await page.goto(URL_, { timeout: 45000 });
await page.waitForSelector("text=COMPLETE YOUR APPLICATION", { timeout: 30000 });
const m = await lib.useMock(page, { real: true, ai: true });
console.log("mock:", m.result);
await page.evaluate(() => document.querySelector('[role=dialog] button[aria-label=Close], [role=dialog] .close')?.click());
await page.click("text=COMPLETE YOUR APPLICATION", { label: "open application form" });
await page.waitForTimeout(6000);
await page.evaluate(BLOCK_STEPS);
await page.waitForTimeout(20000);
for (let i = 0; i < 5; i++) { const d = await lib.dock(page); if (d.buttons.some(b => /^Fill/.test(b.label))) { await lib.press(page, /^Fill/); await page.waitForTimeout(40000); break; } await page.waitForTimeout(3000); }
const d = await lib.dock(page);
console.log("DOCK:", d.text.slice(0, 1200), "\nBUTTONS:", d.buttons.map(b => b.label.slice(0, 60)).join(" | "));
console.log("msgs:", await lib.evalExt(page, m.ctx, "JSON.stringify(window.__mockMsgs)"));
console.log(await page.evaluate(() => ({ url: location.href, blocked: sessionStorage.getItem('__blockedStep') || sessionStorage.getItem('__blockedSubmit'), fields: [...document.querySelectorAll('input:not([type=hidden]), textarea, select, [role=combobox]')].filter(e => e.offsetParent).map(el => {
  const lab = (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.innerText) || el.getAttribute('aria-label') || el.closest('[class*=field], .form-group')?.querySelector('label')?.innerText || el.name || el.id;
  const v = el.type === 'file' ? (el.files?.[0]?.name || '') : ['radio','checkbox'].includes(el.type) ? (el.checked ? 'CHECKED' : '-') : (el.value || el.innerText || '');
  return (lab || '').replace(/\s+/g, ' ').slice(0, 60) + ' = ' + String(v).replace(/\s+/g, ' ').slice(0, 60); }) })));
await page.screenshot({ path: SP + "adp2.png" });
