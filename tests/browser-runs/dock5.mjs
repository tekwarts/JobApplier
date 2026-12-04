// Run with: ego-browser nodejs < tests/browser-runs/dock5.mjs
// The light Dock on a local fixture with the mock profile: offer → profile picker → fill → questions → submit → success → gone.
// Mock data only; the fixture's submit handler never leaves the page.
const { inject, out, fixtures } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/capsule-lib.mjs");
const found = (await listTaskSpaces()).find(s => s.name === "applykit dock");
const task = found ? await taskSpace(found.id) : await taskSpace("applykit dock", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
console.log("space", task.spaceId);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
await page.goto("file://" + fixtures + "northwind-apply.html"); await page.waitForTimeout(400);
await inject(page, { profiles: ["Backend Engineer-Alex Morgan.pdf", "Data Engineer-Alex Morgan.pdf"] });
const R = `document.querySelector('aside[data-applykit-ui]').shadowRoot`;
const dock = () => page.evaluate(new Function(`const r=${R};const c=r.querySelector('[data-card]'),s=r.querySelector('[data-card] section'),b=r.querySelector('[data-card] [role=group]');const t=e=>e?e.innerText.replace(/\\s+/g,' ').trim().slice(0,300):null;const box=c&&c.getBoundingClientRect();return {hidden:!c,bar:t(b),sheet:t(s),w:box?Math.round(box.width):0,centre:box?Math.round(box.left+box.width/2-document.documentElement.clientWidth/2):null}`));
const MAP = { '.pchip': 'button[aria-label^="Filling as"]', '.pick': '[role=radio]', '.btn': 'button', '.bar .btn': '[role=group] button', '.sheet .ch': 'section button', '.sheet .btn': 'section button', '.sheet .sugg': 'section button' };
const click = sel => page.evaluate(new Function(`const all=[...${R}.querySelectorAll(${JSON.stringify(MAP[sel.css] || sel.css)})];const t=${JSON.stringify(sel.text || '')};const el=t?(all.find(e=>e.textContent.trim()===t)||all.find(e=>e.textContent.includes(t))):all[0];if(!el)return false;el.click();return true;`));
const res = [], ok = (c, m, x) => res.push((c ? "PASS " : "FAIL ") + m + (x !== undefined ? " " + JSON.stringify(x).slice(0, 260) : ""));
await page.waitForTimeout(1500);
let d = await dock(); ok(/Ready to fill/.test(d.bar) && /Filling as/.test(d.bar) && !/fields/.test(d.bar) && Math.abs(d.centre) <= 1, "offer: centred, ready to fill, profile chip, no field count", d);
await page.screenshot({ path: out + "dock-1-offer.png" });
ok(await click({ css: ".pchip" }), "chip opens picker"); await page.waitForTimeout(300);
d = await dock(); ok(/Fill as which profile/.test(d.sheet || ""), "picker sheet", d.sheet);
await page.screenshot({ path: out + "dock-2-picker.png" });
ok(await click({ css: ".pick", text: "Data" }), "pick Data profile"); await page.waitForTimeout(300);
d = await dock(); ok(/Data/.test(d.bar) && !d.sheet, "offer now fills as Data", d.bar);
ok(await click({ css: ".btn", text: "Fill" }), "press Fill");
await page.waitForTimeout(700); d = await dock(); ok(/Filling|Almost|Question/.test(d.bar + d.sheet), "filling shows progress", d.bar);
await page.screenshot({ path: out + "dock-3-filling.png" });
await page.waitForFunction(new Function(`return ${R}.querySelector('[data-card] section')`), undefined, { timeout: 15000 }).catch(() => {});
d = await dock(); ok(/Question 1 of/i.test(d.sheet || ""), "review: first question in sheet above bar", d);
await page.screenshot({ path: out + "dock-4-question.png" });
await page.setInputFiles('#resume', '/Users/lixiong/Desktop/JobApplyAssistant/tests/fixtures/mock-resume.pdf'); await page.waitForTimeout(1500);
// Answer each question in turn from the dock.
for (let i = 0; i < 8; i++) {
  d = await dock(); if (!d.sheet || !/Question|Check our guess/i.test(d.sheet)) break;
  const kind = await page.evaluate(new Function(`const s=${R}.querySelector('[data-card] section');const txt=s.innerText;return s.querySelector('input')?'text':/Check our guess/i.test(txt)?'check':/past answer/i.test(txt)?'sugg':s.querySelector('[role=group] button')?'chips':'other'`));
  if (kind === 'text') { await page.evaluate(new Function(`${R}.querySelector('[data-card] section input').focus()`)); await page.keyboard.type('Mock answer ' + i); await click({ css: 'section button', text: 'Use' }); }
  else if (kind === 'chips') await page.evaluate(new Function(`${R}.querySelector('[data-card] section [role=group] button').click()`));
  else if (kind === 'check') await click({ css: ".sheet .ch", text: "Looks right" });
  else if (kind === 'sugg') await click({ css: ".sheet .sugg" });
  else { if (i === 0) await page.screenshot({ path: out + "dock-4b-other.png" }); await page.evaluate(() => { const t = document.getElementById('why'); if (t && !t.value) { t.value = 'Mock essay from the test.'; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); } }); await click({ css: ".sheet .btn", text: "Skip" }); }
  ok(true, "answered " + kind);
  await page.waitForTimeout(900);
}
await page.waitForTimeout(1500); d = await dock();
await page.screenshot({ path: out + "dock-5-after-questions.png" });
ok(/Ready to submit|Submit/.test(d.bar || ""), "ready to submit with single-click button", d);
const values = await page.evaluate(() => ({ kafka: document.getElementById('kafka').value, salary: document.getElementById('salary').value, first: document.getElementById('first_name').value }));
ok(values.first, "page filled", values);
if (/Submit/.test(d.bar || "")) {
  await click({ css: ".bar .btn", text: "Submit" });
  await page.waitForTimeout(400); d = await dock(); ok(/Submitting/.test(d.bar + d.sheet), "submitting state", d);
  await page.screenshot({ path: out + "dock-6-submitting.png" });
  await page.waitForFunction(new Function(`return /Successfully added/.test(${R}.querySelector('[data-card] section')?.innerText||'')`), undefined, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(1300); d = await dock(); ok(/Successfully added to application history/.test(d.sheet || ""), "success message", d);
  await page.screenshot({ path: out + "dock-7-success.png" });
  await page.waitForTimeout(3000); d = await dock(); ok(d.hidden, "dock slid away", d);
}
console.log(res.join("\n"));
