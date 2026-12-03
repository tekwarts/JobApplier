// Run with: ego-browser nodejs < tests/browser-runs/workday-source-listbox.mjs
// Synthetic replica of Workday's "How Did You Hear About Us?" listbox button (GoodLife Fitness, 2026-12-01): a button
// with aria-haspopup=listbox opens role=option rows; the saved source "LinkedIn" is not listed, so "Social Network" is chosen.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/";
const names = ["rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "form-engine", "upload-manager"];
const sources = await Promise.all(names.map(n => fs.readFile(root + "extension/" + n + ".js", "utf8")));
const entry = (await listTaskSpaces()).find(s => s.name === "applykit workday source listbox");
const task = entry ? await taskSpace(entry.id) : await taskSpace("applykit workday source listbox", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = task.page("p1");
await page.goto("data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><title>Workday source</title><div data-automation-id="applyFlowPage">
<div data-automation-id="formField-source"><label for="source--source">How Did You Hear About Us?*</label>
<button type="button" id="source--source" aria-haspopup="listbox" aria-required="true" value="">Select One</button></div></div>`));
const out = await page.evaluate(async (sources) => {
  for (const source of sources) (0, eval)(source);
  const button = document.getElementById('source--source');
  button.addEventListener('click', () => {
    if (document.querySelector('[role=listbox]')) return;
    const list = document.createElement('ul'); list.setAttribute('role', 'listbox');
    for (const name of ['Select One', 'Email', 'Event', 'Other', 'Social Network', 'Website']) {
      const li = document.createElement('li'); li.setAttribute('role', 'option'); li.textContent = name;
      li.addEventListener('click', () => { button.textContent = name; button.value = name; list.remove(); button.setAttribute('aria-expanded', 'false'); });
      list.append(li);
    }
    document.body.append(list); button.setAttribute('aria-expanded', 'true');
  });
  const profile = {}, context = { country: 'Canada', preferences: ApplyKitPolicy.effective(ApplyKitPolicy.defaults(), profile) };
  const report = await ApplyKitFormEngine.fill(profile, null, { overwrite: false, addHistory: false, context }, {});
  return { chosen: button.textContent, filled: report.filled };
}, sources);
console.log(JSON.stringify(out));
console.log(out.chosen === 'Social Network' ? 'PASS LinkedIn source picks Social Network' : 'FAIL LinkedIn source picks Social Network');
await task.finish({ keep: [] });
