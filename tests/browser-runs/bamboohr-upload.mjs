// Run with: ego-browser nodejs < tests/browser-runs/bamboohr-upload.mjs
// Synthetic replica of BambooHR's application file fields observed live (2026-12-01, oicr.bamboohr.com/careers/476):
// each <input type=file aria-label="file-input"> has no label; its purpose is a <p> caption before the widget
// ("Cover Letter", "Resume*") and a hidden companion input (coverLetterFileId / resumeFileId). Nothing leaves the page.
const fs = await import("node:fs/promises");
const root = "/Users/lixiong/Desktop/JobApplyAssistant/";
const names = ["rules", "history-rules", "adapters", "application-policy", "question-engine", "page-context", "form-engine", "upload-manager"];
const sources = await Promise.all(names.map(n => fs.readFile(root + "extension/" + n + ".js", "utf8")));
const entry = (await listTaskSpaces()).find(s => s.name === "applykit bamboohr upload fixture");
const task = entry ? await taskSpace(entry.id) : await taskSpace("applykit bamboohr upload fixture");
const page = task.page("p1");
const widget = (caption, required, hidden) => `<div><div data-fabric-component="Flex"><p data-fabric-component="BodyText">${caption}</p>
<div data-fabric-component="FileUpload"><div data-fabric-component="FileUploadInput"><div data-fabric-component="FileUploadToggle"><div data-fabric-component="Flex">
<button type="button"><span>Choose File${required ? '*' : ''}</span></button><div data-fabric-component="Flex"><p class="status">No file selected</p></div></div></div>
<input type="file" aria-label="file-input" tabindex="-1" ${required ? 'required' : ''} style="position:absolute;opacity:0;width:1px;height:1px"></div></div></div>
<input type="hidden" name="${hidden}" value=""></div>`;
await page.goto("data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><title>BambooHR fixture</title><form>
<label for=firstName>First Name *</label><input id=firstName name=firstName>${widget('Cover Letter', false, 'coverLetterFileId')}${widget('Resume*', true, 'resumeFileId')}</form>`));
const out = await page.evaluate(async (sources) => {
  for (const source of sources) (0, eval)(source);
  // BambooHR's widget: after a file is chosen it uploads, shows the filename and stores the file id.
  for (const input of document.querySelectorAll('input[type=file]')) input.addEventListener('change', () => {
    const box = input.closest('[data-fabric-component="FileUpload"]'); box.querySelector('.status').textContent = input.files[0].name + ' uploading';
    setTimeout(() => { box.querySelector('.status').textContent = input.files[0].name; box.closest('div[data-fabric-component="Flex"]').parentElement.querySelector('input[type=hidden]').value = '98765'; }, 500);
  });
  const all = [...document.querySelectorAll('input[type=file]')];
  const candidates = ApplyKitUpload.candidates().map(el => all.indexOf(el));
  const resume = { id: 'r', name: 'Alex_Morgan_Resume.pdf', type: 'application/pdf', size: 3, data: btoa('abc'), updatedAt: 0 };
  const result = await ApplyKitUpload.attach(resume, {}, {});
  return { candidates, status: result.status, coverLetterFiles: all[0].files.length, resumeFile: all[1].files[0]?.name, resumeFileId: document.querySelector('[name=resumeFileId]').value };
}, sources);
console.log(JSON.stringify(out));
const ok = out.candidates.join() === '1' && out.coverLetterFiles === 0 && out.resumeFile === 'Alex_Morgan_Resume.pdf' && ['attachment-confirmed', 'server-upload-completed'].includes(out.status);
console.log(ok ? 'PASS bamboohr resume upload' : 'FAIL bamboohr resume upload');
await task.finish({ keep: [] });
