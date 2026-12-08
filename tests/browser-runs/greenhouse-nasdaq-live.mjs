// Run with: ego-browser nodejs < tests/browser-runs/greenhouse-nasdaq-live.mjs
// Live Greenhouse Nasdaq posting (2026-12-07): installed JobFiller, real background settings, mock profile + résumé,
// canned AI; the final Submit is blocked in the page. Prints the dock and every field's value.
const lib = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/live-mock-lib.mjs");
const URL_ = "https://job-boards.greenhouse.io/nasdaq/jobs/4536337009";
const ext = (await listTaskSpaces()).find(s => s.name === "jobfiller extensions");
const name = "jobfiller greenhouse nasdaq";
const entry = (await listTaskSpaces()).find(s => s.name === name);
const task = entry ? (entry.ownership === "agentDelegatedToUser" ? await takeOverTaskSpace(entry.id) : await taskSpace(entry.id)) : await taskSpace(name, { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0] ?? await task.adopt((await task.tabs())[0].page);
// Reload the unpacked extension so the page runs the current code.
await page.goto("chrome://extensions/");
console.log("reload:", await page.evaluate(() => new Promise(r => chrome.developerPrivate.reload("khapojhdjleopeoleapdokdocjngncom", { failQuietly: true }, () => r(chrome.runtime.lastError?.message || "ok")))));
await page.waitForTimeout(1500);
await lib.open(page, URL_);
const m = await lib.useMock(page, { real: true, ai: true });
console.log("mock:", m);
await page.waitForTimeout(30000);
for (let i = 0; i < 6; i++) { const d = await lib.dock(page); if (d.buttons.some(b => /^Fill/.test(b.label))) { await lib.press(page, /^Fill/); await page.waitForTimeout(45000); break; } await page.waitForTimeout(3000); }
const d = await lib.dock(page);
console.log("DOCK:", d.text.slice(0, 1500), "\nBUTTONS:", d.buttons.map(b => b.label).join(" | "));
console.log("msgs:", await lib.evalExt(page, m.ctx, "JSON.stringify({msgs:window.__mockMsgs,settings:window.__realSettings})"));
const vals = await page.evaluate(() => [...document.querySelectorAll('input:not([type=hidden]), textarea, select')].map(el => {
  const lab = (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.innerText) || el.getAttribute('aria-label') || el.name || el.id;
  let v = el.type === 'file' ? (el.files?.[0]?.name || '') : ['radio','checkbox'].includes(el.type) ? (el.checked ? 'CHECKED' : '-') : el.value;
  if (el.getAttribute('role') === 'combobox' || el.classList.contains('select__input')) { const c = el.closest('.select__control, [class*=control]'); v = c?.innerText?.trim() || v; }
  return (lab || '').replace(/\s+/g, ' ').slice(0, 70) + ' = ' + String(v).replace(/\s+/g, ' ').slice(0, 80);
}));
console.log(vals.join("\n"));
console.log("resume area:", await page.evaluate(() => [...document.querySelectorAll(".file-upload, [class*=upload]")].map(e => e.innerText.replace(/\s+/g," ").slice(0,120)).join(" || ")));
console.log("intents:", await lib.evalExt(page, m.ctx, "new Promise(r => chrome.storage.local.get('intentCache', x => r(JSON.stringify(Object.entries(x.intentCache||{}).filter(([k,v]) => v).slice(0,20)))))"));
console.log("blocked:", await page.evaluate(() => sessionStorage.getItem('__blockedSubmit')));
await page.screenshot({ path: "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/dceb79a5-9389-4fd6-9a49-9c496eb49a7d/scratchpad/nasdaq1.png" });
console.log({ taskSpaceId: task.spaceId });
