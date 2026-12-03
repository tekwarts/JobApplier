// Run with: ego-browser nodejs < tests/browser-runs/workday-citi-questions.mjs
// Citi Workday "Application Questions 1 of 2" captured live 2026-12-02 (tests/research/workday-citi-questions.html):
// each question is a <fieldset><legend> rich-text label around a listbox button plus Workday's hidden helper input.
// Runs from a local file with the current extension code and the mock profile; nothing is sent to Citi.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/";
const names = ["rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "language-model", "history-platforms", "form-engine", "upload-manager", "default-profile"];
const sources = await Promise.all(names.map(n => fs.readFile(root + "extension/" + n + ".js", "utf8")));
const captured = (await fs.readFile(root + "tests/research/workday-citi-questions.html", "utf8")).replace(/<script[\s\S]*?<\/script>/gi, "");
const dir = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
await fs.writeFile(dir + "citi-questions.html", `<!doctype html><meta charset="utf-8"><title>Citi questions (captured)</title><body>${captured}</body>`);
const entry = (await listTaskSpaces()).find(s => s.name === "applykit citi fixture");
const task = entry ? await taskSpace(entry.id) : await taskSpace("applykit citi fixture", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0] || await task.newPage();
await page.goto("file://" + dir + "citi-questions.html");
await page.waitForTimeout(800);
const out = await page.evaluate(async (sources) => {
  for (const s of sources) (0, eval)(s);
  for (const button of document.querySelectorAll('button[aria-haspopup=listbox]')) { button.textContent = 'Select One'; button.addEventListener('click', () => {
    document.querySelector('[role=listbox].fixture')?.remove();
    const list = document.createElement('ul'); list.setAttribute('role', 'listbox'); list.className = 'fixture';
    for (const name of ['Select One', 'Yes', 'No']) { const li = document.createElement('li'); li.setAttribute('role', 'option'); li.textContent = name; li.onclick = () => { button.textContent = name; button.value = name; list.remove(); }; list.append(li); }
    document.body.append(list);
  }); }
  const profile = { ...ApplyKitDefaultProfile.profiles.find(p => p.id === 'mock-alex-morgan') };
  const context = { company: 'Citi', country: 'Canada', preferences: ApplyKitPolicy.effective(undefined, profile) };
  const report = await ApplyKitFormEngine.fill(profile, null, { addHistory: false, context }, {});
  return { answers: [...document.querySelectorAll('fieldset')].filter(f => f.querySelector('button[aria-haspopup=listbox]')).map(f => [(f.querySelector('legend')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60), f.querySelector('button[aria-haspopup=listbox]').textContent.trim()]), unmatched: report.unmatched.map(u => u.slice(0, 60)) };
}, sources);
console.log(JSON.stringify(out, null, 1));
const want = { 'Are you legally authorized': 'Yes', 'Do you have any relatives': 'No', 'Have you ever been employed by KPMG': 'No', 'To the best of your knowledge, are you a referral or relative of a current Senior Government': 'No', 'To the best of your knowledge, are you a referral of a current Senior Commercial': 'No', 'Will you, now or in the future, require sponsorship': 'No' };
for (const [start, value] of Object.entries(want)) { const a = out.answers.find(([q]) => q.startsWith(start.slice(0, 55))); console.log((a?.[1] === value ? 'PASS ' : 'FAIL ') + start.slice(0, 50) + ' → ' + (a?.[1] ?? 'missing')); }
await task.finish({ keep: [] });
