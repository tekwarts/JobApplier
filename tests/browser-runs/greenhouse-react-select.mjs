// Run with: ego-browser nodejs < tests/browser-runs/greenhouse-react-select.mjs
// Synthetic replica of behaviour observed live on Greenhouse (2026-11-30, job-boards.greenhouse.io): react-select
// dropdowns that ignore untrusted (script-dispatched) events and can only be committed through the component API,
// an async-paginate degree list, and a page that must be filled once (no repeated passes over handled fields).
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
const names = ["react-select-bridge", "rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "language-model", "history-platforms", "form-engine", "upload-manager", "workday-auth", "application-tracker", "default-profile"];
const sources = await Promise.all(names.map(n => fs.readFile(root + n + ".js", "utf8")));
const boot = await fs.readFile(root + "auto-bootstrap.js", "utf8");
const task = await taskSpace("applykit greenhouse react-select fixture");
const page = task.page("p1");
const select = (id, label) => `<div class="select"><label id="${id}-label" for="${id}">${label}<span>*</span></label><div class="select-shell"><span id="react-select-${id}-live-region"></span><div class="select__control"><div class="select__value-container"><div class="select__placeholder">Select...</div><div class="select__single-value" hidden></div><input class="select__input" id="${id}" role="combobox" aria-expanded="false" aria-haspopup="true" type="text"></div></div></div></div>`;
const html = `<!doctype html><title>Synthetic Greenhouse</title><form class="application" id="application-form">
<label for="first_name">First Name*</label><input id="first_name" name="first_name" type="text">
<label for="last_name">Last Name*</label><input id="last_name" name="last_name" type="text">
<label for="email">Email*</label><input id="email" name="email" type="text">
${select("question_auth", "Are you legally authorized to work in Canada?")}
${select("degree--0", "Degree")}
<div id="later"></div><button type="submit">Submit application</button></form>`;
await page.goto("data:text/html;charset=utf-8," + encodeURIComponent(html));
const results = await page.evaluate(async ({ sources, boot }) => {
  window.submitted = 0; document.addEventListener("submit", e => { e.preventDefault(); submitted++; });
  // Fake react-select internals: only the component API (selectOption) commits a value; DOM events do nothing.
  function makeSelect(id, options, loader) {
    const el = document.getElementById(id), shell = el.closest(".select-shell");
    const single = shell.querySelector(".select__single-value"), placeholder = shell.querySelector(".select__placeholder");
    const instance = { props: { options: loader ? [] : options, value: null, isLoading: false }, selectOption(o) { this.props.value = o; single.textContent = o.label; single.hidden = false; placeholder.hidden = true; el.value = ""; }, onInputChange() {}, blurInput() {} };
    const loaderFiber = loader ? { memoizedProps: { loadOptions: async () => ({ options, hasMore: false }), additional: {} }, return: null } : null;
    el["__reactFiber$fixture"] = { stateNode: null, memoizedProps: {}, return: { stateNode: instance, memoizedProps: {}, return: loaderFiber } };
    return instance;
  }
  for (const s of sources) (0, eval)(s);
  const auth = makeSelect("question_auth", [{ label: "Yes" }, { label: "No" }]);
  const degree = makeSelect("degree--0", ["Associate's Degree", "Bachelor's Degree", "Master of Business Administration (M.B.A.)", "Master's Degree"].map(label => ({ label })), true);
  const profile = { ...ApplyKitDefaultProfile.profiles.find(p => p.id === "mock-alex-morgan") };
  const preferences = ApplyKitPolicy.effective(undefined, profile);
  window.__passes = [];
  const original = ApplyKitFormEngine.fill; ApplyKitFormEngine.fill = async (...a) => { const r = await original(...a); __passes.push({ filled: [...r.filled] }); return r; };
  window.chrome = { runtime: { id: "fixture", sendMessage: async m => ({ ok: true, result: m.type === "application:auto-profile" ? { enabled: true, profile, preferences, resume: null } : {} }), onMessage: { addListener() {}, removeListener() {} } } };
  (0, eval)(boot);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await wait(6000);
  const afterFirst = __passes.reduce((n, p) => n + p.filled.length, 0);
  // Unrelated DOM churn must not trigger refilling already handled fields.
  for (let i = 0; i < 5; i++) { document.body.append(Object.assign(document.createElement("div"), { textContent: "noise " + i })); await wait(400); }
  const afterNoise = __passes.reduce((n, p) => n + p.filled.length, 0);
  // A conditional question appears: it is filled once, and nothing else is refilled.
  later.innerHTML = '<label for="city">City*</label><input id="city" name="city" type="text">';
  await wait(3000);
  const filledNames = __passes.flatMap(p => p.filled);
  // Degree matching through the async list (the live page links this field to the profile's education entry).
  const degreeOk = await ApplyKitFormEngine.selectCombo(document.getElementById("degree--0"), "Master of Science", "degree", profile, {});
  return { auth: auth.props.value?.label, degree: degree.props.value?.label, degreeOk, first: first_name.value, afterFirst, afterNoise, city: document.getElementById("city").value, cityFills: filledNames.filter(n => /^City/.test(n)).length, firstNameFills: filledNames.filter(n => /^First Name/.test(n)).length, submitted };
}, { sources, boot });
const checks = {
  "react-select answer is committed through the component (Yes)": results.auth === "Yes",
  "async degree list: Master of Science → Master's Degree, not the M.B.A.": results.degreeOk === true && results.degree === "Master's Degree",
  "plain inputs still fill": results.first === "Alex",
  "unrelated DOM changes do not refill handled fields": results.afterNoise === results.afterFirst,
  "a new conditional field is filled exactly once": results.city === "Toronto" && results.cityFills === 1,
  "earlier fields are never filled twice": results.firstNameFills === 1,
  "nothing is submitted": results.submitted === 0,
};
for (const [name, pass] of Object.entries(checks)) console.log(pass ? "PASS" : "FAIL", name);
console.log(JSON.stringify(results));
await task.finish({ keep: [] });
