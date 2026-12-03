// Run with: ego-browser nodejs < tests/browser-runs/settings-pages-design.mjs
// Screenshots every settings page/section of the installed (reloaded) extension in light and dark, and checks for
// horizontal overflow. Read-only: nothing is clicked or saved.
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/702fe262-2cf8-4d19-9e1f-7490f019afb2/scratchpad/";
const ext = "chrome-extension://khapojhdjleopeoleapdokdocjngncom/";
const task = await taskSpace("applykit settings design", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.goto("chrome://extensions/?id=khapojhdjleopeoleapdokdocjngncom");
await page.evaluate(async () => { await chrome.developerPrivate.reload('khapojhdjleopeoleapdokdocjngncom', { failQuietly: true }); });
await page.waitForTimeout(2500);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
const pages = ["applications.html#applications", "options.html#profiles", "options.html#resumes", "preferences.html#answers", "preferences.html#settings"];
for (const scheme of ["light", "dark"]) {
  await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
  for (const p of pages) {
    await page.goto(ext + p); await page.waitForTimeout(1300);
    const r = await page.evaluate(() => ({ h: document.scrollingElement.scrollWidth > document.scrollingElement.clientWidth + 1, title: document.querySelector('.panel:not([hidden]) h1, .profile-hero h1')?.textContent?.trim()?.slice(0, 40) }));
    const name = p.replace(/\.html#/, '-');
    await page.screenshot({ path: out + `set-${scheme}-${name}.png` });
    console.log(`${r.h ? 'FAIL hscroll' : 'ok'} ${scheme} ${p} — ${r.title}`);
  }
}
await task.finish({ keep: [] });
