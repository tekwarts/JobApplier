const fs = await import('node:fs/promises');
const task = await taskSpace(1);
const page = task.page('p1');
const scripts = await Promise.all(['rules.js', 'history-rules.js', 'adapters.js', 'form-engine.js'].map(file => fs.readFile('/Users/lixiong/Desktop/JobApplyAssistant/extension/' + file, 'utf8')));
console.log(await page.evaluate(source => {
  (0, eval)(source);
  const engine = globalThis.ApplyKitFormEngine;
  const sample = { firstName: 'Avery', lastName: 'Test', state: 'Ontario', email: 'avery@example.com', currentCompany: 'Sample', jobTitle: 'Engineer' };
  return [...document.querySelectorAll('input')].filter(el => el.type !== 'radio').map(el => ({
    type: el.type, name: el.name, label: engine.label(el),
    mapped: engine.fieldValue(el, sample, null, {}).key,
    ancestors: [el.parentElement, el.parentElement?.parentElement, el.parentElement?.parentElement?.parentElement].map(parent => parent?.outerHTML.slice(0, 900))
  }));
}, scripts.join('\n')));
await page.click('loc=css:input[role="combobox"] >> nth=0', { label: 'inspect province dropdown choices' });
console.log(await page.snapshot({ scope: 'full_page' }));
console.log(await page.evaluate(() => [...document.querySelectorAll('[role=option],[role=listbox]')].map(el => ({tag:el.tagName,role:el.getAttribute('role'),html:el.outerHTML.slice(0,1800)}))));
