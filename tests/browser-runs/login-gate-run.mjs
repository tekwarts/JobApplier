// Live run for one job with the REAL installed JobFiller signed in as the test account (Michael Ley profile).
// Final Submit is blocked in the page (BLOCK_SUBMIT) and submitForMe is off. Usage: ego-browser nodejs < this, with
// globalThis-free config via env file /tmp path below (ego scripts do not get process.env).
const fs = await import("node:fs");
const L = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/live-mock-lib.mjs");
const cfg = JSON.parse(fs.readFileSync("/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/5bbb9a82-4928-49e2-a48f-fe7eb21da1a9/scratchpad/run.json", "utf8"));
const task = await taskSpace(cfg.space || 10);
const ext = task.page(cfg.ext || "p2");
// A fresh tab per job (injected blockers never pile up); the last job's tab label is kept in run-page.txt.
const LABEL = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/5bbb9a82-4928-49e2-a48f-fe7eb21da1a9/scratchpad/run-page.txt";
let page;
if (cfg.url) { for (const p of await task.pages()) if (p.label !== (cfg.ext || "p2")) await p.close().catch(() => {}); page = await task.newPage(); fs.writeFileSync(LABEL, page.label); }
else page = task.page(fs.readFileSync(LABEL, "utf8").trim());
// Final Submit stays blocked in the page; Workday's "Apply" on the posting is allowed (it only opens the application).
if (cfg.url) { await page.cdp("Page.enable"); await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: L.BLOCK_SUBMIT.replace('(?:submit|apply|send|finish)', '(?:submit|send|finish)').replace('continue|next|save|review', 'continue|next|save|review|profile') }); await page.goto(cfg.url, { timeout: 45000 }); }
const status = async () => ext.evaluate(async u => { const [t] = await chrome.tabs.query({ url: u.split('#')[0].replace(/\?.*$/, '') + '*' }); const tabs = t ? [t] : await chrome.tabs.query({ active: true });
  const all = await chrome.tabs.query({}); const tab = all.find(x => x.url === location.href) ? null : null;
  return null; }, cfg.url || '');
const deadline = Date.now() + (cfg.wait || 60000);
let last = '', same = 0, d;
while (Date.now() < deadline) {
  await page.waitForTimeout(3000);
  d = await L.dock(page).catch(() => ({ text: '', buttons: [] }));
  const key = d.text;
  if (key && key === last) { if (++same >= (cfg.stable || 3)) break; } else same = 0;
  last = key;
}
// Answer what the dock asks, like a user tapping (cfg.answers: [[/question/, 'Yes'], ...]; first choice otherwise).
for (let i = 0; i < (cfg.taps ?? 8); i++) {
  d = await L.dock(page); const n = /(\d+) left|(\d+) questions? for you|Check \d+ guess/.exec(d.text); if (!n) break;
  if (d.buttons.some(b => b.label === 'Answer')) { await L.press(page, 'Answer'); await page.waitForTimeout(800); d = await L.dock(page); }
  const rule = (cfg.answers || []).find(([q]) => new RegExp(q, 'i').test(d.text));
  // Only questions with a rule are answered; anything else is skipped, so the test never teaches the profile a made-up answer.
  const choice = rule ? d.buttons.find(b => /^\d(.+)/.test(b.label) && b.label.slice(1) === rule[1]) : null;
  if (choice) { await L.press(page, choice.label); console.log('tapped', choice.label, '←', d.text.slice(0, 70)); }
  else if (d.buttons.some(b => b.label === 'All look right')) { await L.press(page, 'All look right'); console.log('checks ok'); }
  else if (d.buttons.some(b => b.label === 'Skip')) { await L.press(page, 'Skip'); console.log('skipped:', d.text.slice(0, 90)); }
  else { console.log('no choice for:', d.text.slice(0, 120)); break; }
  await page.waitForTimeout(2500);
}
await page.waitForTimeout(3000); d = await L.dock(page);
const form = await page.evaluate(() => {
  const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const fields = [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),textarea,select')].filter(el => vis(el) || el.type === 'file');
  const lab = el => (el.labels?.[0]?.innerText || el.getAttribute('aria-label') || el.name || el.id || '').replace(/\s+/g, ' ').trim().slice(0, 45);
  const combo = el => { const c = el.closest('[class*="select__control"],[class*="-control"],[role=combobox]')?.parentElement; const v = c?.querySelector('[class*="single-value"],[class*="singleValue"],[class*="multi-value__label"]'); return v ? v.innerText : ''; };
  const val = el => el.getAttribute('role') === 'combobox' || /select__input/.test(el.className) ? (el.value || combo(el)) : el.type === 'file' ? [...(el.files || [])].map(f => f.name).join(',') : ['radio', 'checkbox'].includes(el.type) ? (el.checked ? 'checked' : '') : el.value;
  const rows = fields.map(el => [lab(el), String(val(el)).slice(0, 40)]);
  return { url: location.href, total: rows.length, filled: rows.filter(r => r[1]).length, empty: rows.filter(r => !r[1]).map(r => r[0]).slice(0, 25), sample: rows.filter(r => r[1]).slice(0, 14).map(r => r.join('=')), blocked: sessionStorage.getItem('__blockedSubmit') };
});
console.log(JSON.stringify({ dock: d.text.slice(0, 300), buttons: d.buttons.map(b => b.label), ...form }, null, 1));
if (cfg.shot) await page.screenshot({ path: cfg.shot });
