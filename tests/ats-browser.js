(async () => {
  const results = [], fixture = document.getElementById('fixture');
  const profile = { firstName: 'Avery', lastName: 'Chen', email: 'avery@example.com', country: 'Canada', state: 'Ontario' };
  function assert(condition, message) { if (!condition) throw new Error(message); }
  async function check(name, html, fn) {
    fixture.innerHTML = html; // Static test fixtures only; no user data is interpreted as HTML.
    for (const node of document.querySelectorAll('[data-test-portal]')) node.remove();
    try { await fn(); results.push({ name, pass: true }); } catch (error) { results.push({ name, pass: false, error: error.message }); }
    document.getElementById('results').textContent = JSON.stringify(results, null, 2);
  }
  await check('Greenhouse field IDs and original file attachment', '<form><label>First name<input id="first_name"></label><label>Email<input type="email" id="email"></label><label>Resume<input type="file" id="resume" accept=".pdf" hidden></label><label>Cover letter<input type="file" id="cover_letter"></label><button type="submit">Submit application</button></form>', async () => {
    let submitted = false; fixture.querySelector('form').onsubmit = e => { e.preventDefault(); submitted = true; };
    await ApplyKitFormEngine.fill(profile, { name: 'chosen.pdf', type: 'application/pdf', data: btoa('%PDF-test'), size: 9 });
    assert(document.getElementById('first_name').value === 'Avery', 'First name missing');
    assert(await document.getElementById('resume').files[0].text() === '%PDF-test', 'Resume bytes changed');
    assert(document.getElementById('cover_letter').files.length === 0 && !submitted, 'Unexpected cover letter or submission');
  });
  await check('Ashby opaque fields with system names', '<form><input id="opaque1" name="_systemfield_name"><input id="opaque2" name="_systemfield_email"></form>', async () => {
    await ApplyKitFormEngine.fill(profile, null); assert(document.getElementById('opaque1').value === 'Avery Chen', 'Full name missing'); assert(document.getElementById('opaque2').value === profile.email, 'Email missing');
  });
  await check('React-style searchable portal dropdown commits selection', '<form><label for="country">Country</label><div class="select__control"><span class="select__single-value"></span><input id="country" role="combobox" aria-controls="country-options"></div></form>', async () => {
    const input = document.getElementById('country'), portal = document.createElement('div'); portal.id = 'country-options'; portal.role = 'listbox'; portal.dataset.testPortal = 'true'; document.body.append(portal); let committed = false;
    const open = () => { portal.replaceChildren(); for (const value of ['Canada', 'United States']) { const option = document.createElement('div'); option.role = 'option'; option.textContent = value; option.onclick = () => { committed = true; fixture.querySelector('.select__single-value').textContent = value; input.value = ''; portal.replaceChildren(); }; portal.append(option); } };
    input.onclick = open; input.oninput = open;
    await ApplyKitFormEngine.fill(profile, null); assert(committed && fixture.querySelector('.select__single-value').textContent === 'Canada', 'Only search text was set; option was not committed');
  });
  await check('Workday-style button listbox', '<form><label for="country">Country</label><button type="button" id="country" role="combobox" aria-haspopup="listbox" aria-controls="workday-options">Select One</button></form>', async () => {
    const button = document.getElementById('country'), portal = document.createElement('div'); portal.id = 'workday-options'; portal.role = 'listbox'; portal.dataset.testPortal = 'true'; document.body.append(portal);
    button.onclick = () => { const option = document.createElement('div'); option.role = 'option'; option.textContent = 'Canada'; option.onclick = () => { button.textContent = 'Canada'; portal.replaceChildren(); }; portal.append(option); };
    await ApplyKitFormEngine.fill(profile, null); assert(button.textContent === 'Canada', 'Button dropdown was not selected');
  });
  await check('Saved radio answers; consent remains manual', '<form><fieldset><legend>Do you need visa sponsorship?</legend><label><input type="radio" name="sponsor" value="Yes">Yes</label><label><input type="radio" name="sponsor" value="No">No</label></fieldset><label><input id="consent" type="checkbox">I agree to the terms</label></form>', async () => {
    await ApplyKitFormEngine.fill({ ...profile, customAnswers: [{ question: 'Do you need visa sponsorship?', answer: 'No' }] }, null);
    assert(fixture.querySelector('input[value="No"]').checked, 'Saved No answer was not selected'); assert(!document.getElementById('consent').checked, 'Consent was checked');
  });
  await check('Add history rows without submitting', '<form><section><h2>Work experience</h2><div id="rows"></div><button id="add-work" type="button">Add work experience</button></section><button type="submit">Submit</button></form>', async () => {
    let submitted = false; fixture.querySelector('form').onsubmit = e => { e.preventDefault(); submitted = true; };
    document.getElementById('add-work').onclick = () => { const row = document.createElement('fieldset'); row.innerHTML = '<legend>Work experience</legend><label>Company<input name="company"></label><label>Job title<input name="title"></label><label>Start date<input type="month" name="start"></label>'; document.getElementById('rows').append(row); };
    await ApplyKitFormEngine.fill({ ...profile, workHistory: [{ company: 'Northstar', title: 'Engineer', startDate: '2023-01' }, { company: 'Maple', title: 'Developer', startDate: '2020-06' }] }, null);
    assert(fixture.querySelectorAll('input[name="company"]').length === 2, 'History rows were not created'); assert(fixture.querySelectorAll('input[name="company"]')[1].value === 'Maple', 'Second entry missing'); assert(!submitted, 'Application submitted');
  });
  window.testResults = results;
  document.title = results.every(r => r.pass) ? 'PASS — JobFiller browser checks' : 'FAIL — JobFiller browser checks';
})();
