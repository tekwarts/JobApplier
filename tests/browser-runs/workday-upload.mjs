// Run with: ego-browser nodejs < tests/browser-runs/workday-upload.mjs
// Synthetic replica of Workday markup observed live (2026-11-30, Openlane "Autofill with Resume" and "My Information"):
// an unlabelled file input inside data-automation-id="resumeUpload" that Workday replaces with a success item after a
// "file.pdf loading" live-region announcement, and a Phone Device Type listbox button that shares a group with the
// Country Phone Code chip. Production scripts run against it; nothing leaves the data: page.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/";
const names = ["rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "form-engine", "upload-manager"];
const sources = await Promise.all(names.map(n => fs.readFile(root + "extension/" + n + ".js", "utf8")));
const task = await taskSpace("applykit workday upload fixture");
const page = task.page("p1");
const html = `<!doctype html><title>Workday fixture</title><div data-automation-id="applyFlowPage">
<div data-automation-id="formField-"><div data-automation-id="resumeUpload"><div data-automation-id="file-upload-drop-zone">Drop file here<span>or</span><button data-automation-id="select-files">Select file</button>
<input data-automation-id="file-upload-input-ref" type="file"></div><div role="alert" id="live"></div></div></div>
<div role="group" data-automation-id="phoneNumber">
 <div data-automation-id="formField-countryPhoneCode"><label for="cc">Country Phone Code</label><div data-automation-id="selectedItem">Canada (+1)</div></div>
 <div data-automation-id="formField-phoneType"><label for="phoneNumber--phoneType">Phone Device Type*</label><button aria-haspopup="listbox" type="button" value="" name="phoneType" id="phoneNumber--phoneType">Select One</button></div>
</div></div>`;
await page.goto("data:text/html;charset=utf-8," + encodeURIComponent(html));
const results = await page.evaluate(async (sources) => {
  for (const source of sources) (0, eval)(source);
  const out = {};
  // Workday's widget: announce loading, then replace the drop zone (and its input) with a success item.
  const input = document.querySelector("input[type=file]");
  input.addEventListener("change", () => {
    const name = input.files[0].name; live.textContent = name + " loading";
    setTimeout(() => {
      document.querySelector('[data-automation-id="file-upload-drop-zone"]').outerHTML =
        `<div data-automation-id="file-upload-item"><div data-automation-id="file-upload-item-name">${name}</div><div data-automation-id="file-upload-successful">Successfully Uploaded!</div></div>`;
      live.textContent = name + " successfully uploaded";
    }, 600);
  });
  out.candidates = ApplyKitUpload.candidates().length;
  const statuses = [];
  const resume = { id: "r", name: "Fixture_Resume.pdf", type: "application/pdf", size: 3, data: btoa("abc"), updatedAt: 0 };
  out.upload = (await ApplyKitUpload.attach(resume, {}, { onStatus: s => statuses.push(s.status) })).status;
  out.statuses = [...new Set(statuses)];
  const button = document.getElementById("phoneNumber--phoneType");
  out.phoneTypeEmpty = ApplyKitFormEngine.displayValue(button) === "";
  return out;
}, sources);
const checks = {
  "unlabelled Workday resume input is recognised from its resumeUpload ancestor": results.candidates === 1,
  "progress announcement is not an upload failure; Workday success marker is server completion": results.upload === "server-upload-completed" && !results.statuses.includes("upload-failed"),
  "Phone Device Type showing Select One is empty even beside the Country Phone Code chip": results.phoneTypeEmpty,
};
for (const [name, pass] of Object.entries(checks)) console.log(pass ? "PASS" : "FAIL", name);
console.log(JSON.stringify(results));
await task.finish({ keep: [] });
