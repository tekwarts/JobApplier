// Run with: ego-browser nodejs < tests/browser-runs/workday-linkedin.mjs
// Synthetic Workday "My Experience": the Social Network URLs LinkedIn input must be filled even when the
// Work Experience section is not a labelled role=group (the history adapter used to claim its whole ancestor).
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/";
const names = ["rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "history-platforms", "form-engine", "upload-manager"];
const sources = await Promise.all(names.map(n => fs.readFile(root + "extension/" + n + ".js", "utf8")));
const task = await taskSpace("applykit workday linkedin fixture");
const page = task.page("p1");
const social = (grouped) => `${grouped ? '<div role="group" aria-labelledby="Social-Network-URLs-section">' : '<div>'}<h3 id="Social-Network-URLs-section">Social Network URLs</h3>
 <div data-automation-id="formField-linkedInAccount"><label for="socialNetworkAccounts--linkedInAccount">LinkedIn</label><div><input type="text" id="socialNetworkAccounts--linkedInAccount" name="linkedInAccount" data-automation-id="linkedinQuestion" aria-required="false"></div></div>
 <div data-automation-id="formField-facebookAccount"><label for="socialNetworkAccounts--facebookAccount">Facebook</label><div><input type="text" id="socialNetworkAccounts--facebookAccount" name="facebookAccount"></div></div>
</div>`;
const variants = {
 grouped: `<div data-automation-id="applyFlowPage"><h2>My Experience</h2>
<div role="group" aria-labelledby="Work-Experience-section"><h3 id="Work-Experience-section">Work Experience</h3><button data-automation-id="add-button" aria-label="Add Work Experience">Add</button></div>
<div role="group" aria-labelledby="Education-section"><h3 id="Education-section">Education</h3><button data-automation-id="add-button" aria-label="Add Education">Add</button></div>
<div role="group" aria-labelledby="Websites-section"><h3 id="Websites-section">Websites</h3><button data-automation-id="add-button" aria-label="Add Websites">Add</button></div>
${social(true)}</div>`,
 ungrouped: `<div data-automation-id="applyFlowPage"><h2>My Experience</h2><div>
<div><h3>Work Experience</h3><div><label for="workExperience-1--jobTitle">Job Title</label><input id="workExperience-1--jobTitle" type="text" value="Kept"></div><button data-automation-id="add-button" aria-label="Add Work Experience">Add</button></div>
${social(false)}</div></div>`,
};
const out = {};
for (const [name, html] of Object.entries(variants)) {
  await page.goto("data:text/html;charset=utf-8," + encodeURIComponent("<!doctype html><title>wd</title>" + html));
  out[name] = await page.evaluate(async (sources) => {
    for (const source of sources) (0, eval)(source);
    const el = document.getElementById('socialNetworkAccounts--linkedInAccount');
    const profile = { name: 'Mock — Alex Morgan', firstName: 'Alex', lastName: 'Morgan', email: 'alex.morgan.mock@example.com', jobTitle: 'Generic Title', linkedin: 'https://www.linkedin.com/in/alex-morgan-mock', workHistory: [], education: [] };
    const label = ApplyKitFormEngine.label?.(el);
    const report = await ApplyKitFormEngine.fill(profile, null, { addHistory: true }, {});
    return { panelTitle: document.getElementById('workExperience-1--jobTitle')?.value, label, classify: ApplyKitRules.classify(label || ''), value: el.value, filled: report.filled, unmatched: report.unmatched, notes: report.historyNotes };
  }, sources);
}
console.log(JSON.stringify(out, null, 1));
await task.finish({ keep: [] });
