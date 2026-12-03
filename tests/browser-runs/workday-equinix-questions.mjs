// Run with: ego-browser nodejs < tests/browser-runs/workday-equinix-questions.mjs
// Synthetic replica of Equinix's Workday questionnaire + voluntary disclosures (2026-12-02): rich-text question labels
// on listbox buttons (two label layouts), a numbered race checkbox group and a Military Status listbox.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/";
const names = ["rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "form-engine", "upload-manager", "default-profile"];
const sources = await Promise.all(names.map(n => fs.readFile(root + "extension/" + n + ".js", "utf8")));
const entry = (await listTaskSpaces()).find(s => s.name === "applykit workday equinix questions");
const task = entry ? await taskSpace(entry.id) : await taskSpace("applykit workday equinix questions", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = task.page("p1");
const q = {
  sponsor: "Will you require Equinix’s sponsorship now or in the future to continue or to extend your work authorization?",
  know: "Do you know anyone that currently works for Equinix?&nbsp; Note: The purpose of this question is to evaluate if there will be any conflicts of interest in relation to organizational and management reporting structure.",
  compete: "Do you have any agreements in place with your current or former employers that might impact your ability to come to work for Equinix? For example, any non-compete agreements?",
  gov: "Are you a current or former U.S. government employee who has or had oversight or other responsibility related to a U.S. government contract with Equinix or who otherwise participated personally in matters that affect Equinix's financial interests?",
};
const labelled = (id, text) => `<div data-automation-id="formField-${id}"><label for="${id}"><div data-automation-id="richText"><p>${text}</p></div><abbr title="required">*</abbr></label>
<button type="button" id="${id}" aria-haspopup="listbox" aria-label="${text.replace(/<[^>]+>|&nbsp;/g,' ')} Select One Required" data-options="Select One|Yes|No">Select One</button></div>`;
const legend = (id, text) => `<fieldset data-automation-id="formField-${id}"><legend><div data-automation-id="richText"><p><b>${text}</b></p></div><abbr>*</abbr></legend>
<button type="button" id="${id}" aria-haspopup="listbox" data-options="Select One|Yes|No">Select One</button></fieldset>`;
const race = ['Hispanic or Latino','White (Not Hispanic or Latino)','Black or African American (Not Hispanic or Latino)','Native Hawaiian or Other Pacific Islander (Not Hispanic or Latino)','Asian (Not Hispanic or Latino)','American Indian or Alaska Native (Not Hispanic or Latino)','Two or More Races (Not Hispanic or Latino)','I do not wish to Self-Identify'].map((t,i)=>`${i+1}. ${t} (United States of America)`);
await page.goto("data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><title>Equinix questions</title><div data-automation-id="applyFlowPage">
${labelled('primaryQuestionnaire--sponsor', q.sponsor)}
<div data-automation-id="formField-details"><label for="details">If the answer to the above question is Yes, please provide details regarding your expected future work authorization and/or sponsorship requirements.</label><textarea id="details"></textarea></div>
${legend('primaryQuestionnaire--know', q.know)}
${labelled('primaryQuestionnaire--compete', q.compete)}
${legend('primaryQuestionnaire--gov', q.gov)}
<fieldset data-automation-id="formField-ethnicityMulti"><legend><label>Please select your Race/Ethnicity:</label><abbr>*</abbr></legend><div>
${race.map((t,i)=>`<div data-automation-id="checkboxPanel"><input type="checkbox" id="race-${i}"><label for="race-${i}">${t}</label></div>`).join('')}</div></fieldset>
<div data-automation-id="formField-veteranStatus"><label for="veteranStatus">Please select your Military Status:<abbr>*</abbr></label>
<button type="button" id="veteranStatus" aria-haspopup="listbox" data-options="Select One|I am not a protected veteran|I identify as one or more of the classifications of protected veteran|I do not wish to Self-Identify">Select One</button></div>
<h2>Voluntary Self-Identification of Disability</h2>
<div data-automation-id="formField-name"><label for="disName">Name<abbr>*</abbr></label><input id="disName" type="text"></div>
<div data-automation-id="formField-employeeId"><label for="empId">Employee ID (if applicable)</label><input id="empId" type="text"></div>
<div data-automation-id="formField-dateSignedOn"><label for="selfIdentifiedDisabilityData--dateSignedOn">Date<abbr>*</abbr></label>
<div id="selfIdentifiedDisabilityData--dateSignedOn" role="group">${['Month','Day','Year'].map(k=>`<div data-automation-id="dateSection${k}"><input id="selfIdentifiedDisabilityData--dateSignedOn-dateSection${k}-input" data-automation-id="dateSection${k}-input" role="spinbutton" aria-label="${k}" type="text" value=""></div>`).join('/')}</div></div>
<fieldset data-automation-id="formField-disabilityStatus"><legend><label>Please check one of the boxes below:</label><abbr>*</abbr></legend><div>
${['Yes, I have a disability, or have had one in the past','No, I do not have a disability and have not had one in the past','I do not want to answer'].map((t,i)=>`<div data-automation-id="checkboxPanel"><input type="checkbox" id="dis-${i}"><label for="dis-${i}">${t}</label></div>`).join('')}</div></fieldset>
</div>`));
const out = await page.evaluate(async (sources) => {
  for (const source of sources) (0, eval)(source);
  for (const button of document.querySelectorAll('button[aria-haspopup=listbox]')) button.addEventListener('click', () => {
    document.querySelector('[role=listbox]')?.remove();
    const list = document.createElement('ul'); list.setAttribute('role', 'listbox');
    for (const name of button.dataset.options.split('|')) {
      const li = document.createElement('li'); li.setAttribute('role', 'option'); li.textContent = name;
      li.addEventListener('click', () => { button.textContent = name; button.value = name; list.remove(); button.setAttribute('aria-expanded', 'false'); });
      list.append(li);
    }
    document.body.append(list); button.setAttribute('aria-expanded', 'true');
  });
  const pageContext = ApplyKitPageContext.fromDocument(document, { hostname: 'equinix.wd1.myworkdayjobs.com', pathname: '/en-US/External/job/Redwood-City/Production-Engineer--AI-Platform_JR-164771-1/apply/applyManually', href: 'https://equinix.wd1.myworkdayjobs.com/x' });
  // Mock profile (Alex Morgan) with US facts: no sponsorship; optional demographics not disclosed.
  const profile = { ...ApplyKitDefaultProfile.profiles[1], applicationPreferences: { ...(ApplyKitDefaultProfile.profiles[1].applicationPreferences||{}), countries: { 'United States': { workAuthorized: true, requiresSponsorship: false, futureSponsorship: false } }, demographics: {} } };
  const context = { ...pageContext, preferences: ApplyKitPolicy.effective(ApplyKitPolicy.defaults(), profile) };
  const report = await ApplyKitFormEngine.fill(profile, null, { overwrite: false, addHistory: false, context }, {});
  const v = id => document.getElementById(id).textContent;
  return { country: pageContext.country, sponsor: v('primaryQuestionnaire--sponsor'), know: v('primaryQuestionnaire--know'), compete: v('primaryQuestionnaire--compete'), gov: v('primaryQuestionnaire--gov'), military: v('veteranStatus'),
    race: [...document.querySelectorAll('[id^=race-]')].filter(c => c.checked).map(c => c.labels[0].textContent), details: document.getElementById('details').value, date: ['Month','Day','Year'].map(k=>document.getElementById('selfIdentifiedDisabilityData--dateSignedOn-dateSection'+k+'-input').value).join('/'), disability: [...document.querySelectorAll('[id^=dis-]')].filter(c=>c.checked).map(c=>c.labels[0].textContent), disName: document.getElementById('disName').value, empId: document.getElementById('empId').value, today: (d=>[d.getMonth()+1,d.getDate(),d.getFullYear()].map(n=>String(n).padStart(2,'0')).join('/'))(new Date()), unmatched: report.unmatched };
}, sources);
console.log(JSON.stringify(out, null, 1));
const checks = [['country', out.country === 'United States'], ['sponsorship No', out.sponsor === 'No'], ['know anyone No', out.know === 'No'], ['non-compete No', out.compete === 'No'], ['government No', out.gov === 'No'],
  ['military non-disclosure', out.military === 'I do not wish to Self-Identify'], ['race non-disclosure only', out.race.length === 1 && /^8\./.test(out.race[0])], ['details left empty', out.details === ''], ['signature date is today', out.date === out.today], ['disability non-disclosure only', out.disability.length === 1 && out.disability[0] === 'I do not want to answer'], ['signature name filled', out.disName.length > 0], ['employee id left empty', out.empId === '']];
for (const [name, ok] of checks) console.log((ok ? 'PASS ' : 'FAIL ') + name);
await page.screenshot({ path: root + "tests/browser-runs/workday-equinix-questions.png" });
await task.finish({ keep: [] });
