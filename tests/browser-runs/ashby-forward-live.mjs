// Run with: ego-browser nodejs < tests/browser-runs/ashby-forward-live.mjs
// Live Ashby Forward Financing posting (2026-12-14): installed JobFiller (reloaded), mock profile living in Toronto,
// canned AI; Submit is blocked in the page. "Sponsorship now or in the future (Canada)" and "visa to travel to the US"
// must come from rules, not AI.
const lib = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/live-mock-lib.mjs");
const URL_ = "https://jobs.ashbyhq.com/Forward%20Financing/5fc0f971-c386-434c-92ab-d5c0e0a3ca5c/application";
const name = "jobfiller ashby forward";
const entry = (await listTaskSpaces()).find(s => s.name === name);
const task = entry ? (entry.ownership === "agentDelegatedToUser" ? await takeOverTaskSpace(entry.id) : await taskSpace(entry.id)) : await taskSpace(name, { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0] ?? await task.adopt((await task.tabs())[0].page);
await page.goto("chrome://extensions/");
console.log("reload:", await page.evaluate(() => new Promise(r => chrome.developerPrivate.reload("khapojhdjleopeoleapdokdocjngncom", { failQuietly: true }, () => r(chrome.runtime.lastError?.message || "ok")))));
await page.waitForTimeout(1500);
await lib.open(page, URL_);
const m = await lib.useMock(page, { ai: true, extra: { city: "Toronto", state: "Ontario", country: "Canada", workAuthorized: "Yes", requiresSponsorship: "No" } });
await page.waitForTimeout(25000);
for (let i = 0; i < 6; i++) { const d = await lib.dock(page); if (d.buttons.some(b => /^Fill/.test(b.label))) { await lib.press(page, /^Fill/); await page.waitForTimeout(30000); break; } await page.waitForTimeout(3000); }
const d = await lib.dock(page);
console.log("DOCK:", d.text.slice(0, 1200), "\nBUTTONS:", d.buttons.map(b => b.label).join(" | "));
const state = await page.evaluate(() => [...document.querySelectorAll('.ashby-application-form-field-entry, fieldset')].map(entry => {
  const label = entry.querySelector('label, legend')?.textContent?.trim().slice(0, 70);
  const inputs = [...entry.querySelectorAll('input:not([type=file]),textarea')];
  const pressed = [...entry.querySelectorAll('button')].filter(b => /active|selected|checked/i.test(b.className) || b.getAttribute('aria-pressed') === 'true').map(b => b.textContent.trim());
  const val = inputs.map(i => i.type === 'radio' || i.type === 'checkbox' ? (i.checked ? (i.labels?.[0]?.textContent || i.value || 'on').trim().slice(0, 20) : '') : i.value.slice(0, 50)).filter(Boolean).join(',');
  return `${label} => ${val || pressed.join(',') || '∅'}${entry.querySelector('[data-applykit-review]') ? '  [review]' : ''}`;
}));
console.log(state.join("\n"));
console.log("msgs:", await lib.evalExt(page, m.ctx, "JSON.stringify((window.__mockMsgs||[]).filter(x => /ai|classify/.test(JSON.stringify(x))).slice(0,10))"));
console.log("blocked:", await page.evaluate(() => sessionStorage.getItem('__blockedSubmit')));
await page.screenshot({ path: "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/b43e47c5-497a-4c64-8c0c-826b7cffe837/scratchpad/ashby-forward.png" });
console.log({ taskSpaceId: task.spaceId });
