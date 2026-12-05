// Run with: ego-browser nodejs < tests/live/live-audit.mjs
// Live audit on real job sites with the installed (reloaded) JobFiller in the default ego profile. It opens each
// application, waits for JobFiller to fill it, then records JobFiller's own status and every visible field's label and
// value. Nothing is clicked or submitted. Output: tests/live/live-audit.json (contains the user's own data; local only).
const fs = await import("node:fs/promises");
const ONLY = globalThis.__only || null;
const URLS = (ONLY ? ONLY : [
  "https://job-boards.greenhouse.io/opentable/jobs/8908244002",
  "https://job-boards.greenhouse.io/taketwo/jobs/8306166",
  "https://job-boards.greenhouse.io/practicebetter/jobs/5423969008",
  "https://job-boards.greenhouse.io/leagueinc/jobs/6275929004",
  "https://jobs.lever.co/veeva/b50030bc-06a2-4389-a4a3-8c381e0f6fe1/apply",
  "https://jobs.lever.co/wattpad/0757df26-6e2a-4669-b295-c60021eb5f2c/apply",
  "https://jobs.ashbyhq.com/Forward%20Financing/a5700e04-fe69-42c1-9632-de6b9a72cb18/application",
  "https://jobs.ashbyhq.com/thumbtack/eceb74c3-a09c-4d08-b8fe-303b28b85ceb/application",
  "https://apply.workable.com/fable-1/j/2535E7A852/apply/",
  "https://jobs.gem.com/blue-j/am9icG9zdDpck1ybKMakYW6HwhDLlyN_",
  "https://autodesk.eightfold.ai/careers/apply?pid=1443154749715",
]);
const prof = (await profiles()).find(p => p.isDefault)?.id;
const old = (await listTaskSpaces()).find(s => s.name === "applykit live audit");
const task = old ? await taskSpace(old.id) : await taskSpace("applykit live audit", { profileId: prof });
const pages = await task.pages();
const page = pages[0] || await task.newPage();
const ext = pages[1] || await task.newPage();
await ext.goto("chrome://extensions/?id=khapojhdjleopeoleapdokdocjngncom");
await ext.evaluate(async () => { await chrome.developerPrivate.reload('khapojhdjleopeoleapdokdocjngncom', { failQuietly: true }); });
await ext.waitForTimeout(2500);
await ext.goto("chrome-extension://khapojhdjleopeoleapdokdocjngncom/options.html#profiles"); await ext.waitForTimeout(800);
const results = [];
for (const url of URLS) {
  const row = { url };
  try {
    await page.goto(url, { timeout: 60000 });
    await page.waitForTimeout(24000);
    await page.dismissDialog().catch(() => {});
    row.title = await page.title();
    row.fields = await page.evaluate(() => {
      const all = (sel, root = document, out = []) => { out.push(...root.querySelectorAll(sel)); for (const el of root.querySelectorAll('*')) if (el.shadowRoot && !el.matches('aside[data-applykit-ui]')) all(sel, el.shadowRoot, out); return out; };
      const vis = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
      const label = el => (el.labels?.[0]?.textContent || el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') || '').split(' ').map(id => document.getElementById(id)?.textContent || '').join(' ') || el.closest('fieldset')?.querySelector('legend')?.textContent || el.closest('label')?.textContent || el.placeholder || el.name || el.id || '').replace(/\s+/g, ' ').trim().slice(0, 110);
      const value = el => {
        if (el.type === 'checkbox' || el.type === 'radio') return el.checked ? 'CHECKED' : '';
        if (el.getAttribute('role') === 'radio' || el.getAttribute('role') === 'checkbox') return el.getAttribute('aria-checked') === 'true' ? 'CHECKED' : '';
        if (el.tagName === 'SELECT') return el.value ? el.selectedOptions[0]?.text : '';
        if (el.tagName === 'BUTTON') return el.getAttribute('aria-pressed') === 'true' ? 'PRESSED' : (el.textContent || '').trim().slice(0, 60);
        const shown = el.closest('.select__control, .select-shell')?.querySelector('[class*="single-value"]')?.textContent;
        return (shown || el.value || '').trim().slice(0, 90);
      };
      return all('input:not([type=hidden]):not([type=file]):not([type=submit]):not([type=search]), textarea, select, [role=combobox], [role=radio], [role=checkbox], button[aria-pressed], button[aria-haspopup=listbox]').filter(vis)
        .map(el => ({ q: label(el), v: value(el), req: el.required || el.getAttribute('aria-required') === 'true', t: el.type || el.getAttribute('role') || el.tagName.toLowerCase() }));
    });
    row.status = await ext.evaluate(async target => {
      const [tab] = await chrome.tabs.query({ url: target.split('#')[0].replace(/\?.*$/, '') + '*' });
      const all = tab ? [tab] : (await chrome.tabs.query({})).filter(t => t.url && new URL(t.url).hostname === new URL(target).hostname);
      if (!all[0]) return { error: 'tab not found' };
      try { const s = await chrome.tabs.sendMessage(all[0].id, { type: 'applykit:auto-status' }); return s ? { phase: s.phase, filled: s.filled, kept: s.kept, resume: s.resume, questions: s.questions, review: (s.review || []).map(r => (r.required ? '*' : '') + r.label.slice(0, 80)), upload: s.upload, profile: s.profile?.name, country: s.country, company: s.company, jobTitle: s.jobTitle } : { error: 'no status (JobFiller not running here?)' }; }
      catch (e) { return { error: e.message }; }
    }, url);
  } catch (e) { row.error = e.message.slice(0, 200); }
  results.push(row);
  console.log(`\n=== ${row.title || ''} — ${url}`);
  console.log('status:', JSON.stringify(row.status || row.error));
  for (const f of row.fields || []) console.log(`  ${f.req ? '*' : ' '} [${f.t}] ${f.q} => ${f.v}`);
}
await fs.writeFile("/Users/lixiong/Desktop/JobApplyAssistant/tests/live/live-audit.json", JSON.stringify(results, null, 1));
