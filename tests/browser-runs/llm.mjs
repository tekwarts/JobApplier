// Run with: ego-browser nodejs < tests/browser-runs/llm.mjs (serve extension/ on 127.0.0.1:4173 first). Mock data, fake keys only.
// LLM API page: provider cards, saving a key makes it the reader, model chips, Test reports the provider's answer.
const { seed, stub } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/pages-lib.mjs");
const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/46b3b66c-90f2-4d01-a446-05fd9a2c8c3a/scratchpad/shots/";
const task = await taskSpace("applykit llm", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
const st = seed();
await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: "window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message)));" + stub(st, {}) });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://127.0.0.1:4173/app/window.html#llm"); await page.waitForTimeout(1500);
await page.evaluate(() => { const kill = () => document.querySelectorAll("[data-applykit-ui]").forEach(n => n.remove()); kill(); new MutationObserver(kill).observe(document.documentElement, { childList: true, subtree: true }); });
const res = [], ok = (c, m, x) => res.push((c ? "PASS " : "FAIL ") + m + (x !== undefined ? " " + JSON.stringify(x).slice(0, 240) : ""));
const nav = await page.evaluate(() => [...document.querySelectorAll("nav[aria-label=JobFiller] > a")].map(a => a.textContent.trim()));
ok(nav.join("|") === "Profiles2|Common Q&A|Learned Q&A2|Accounts|LLM API|Application history7", "Sidebar has LLM API before the gap", nav);
ok(await page.evaluate(() => ["ChatGPT", "Gemini", "Claude"].every(n => document.querySelector(`section[aria-label=${n}]`)) && !window.__errs.length), "Three provider cards");
await page.screenshot({ path: out + "llm-empty.png" });
await page.fill("section[aria-label=Claude] input[type=password]", "sk-ant-fake-test-key"); await page.press("section[aria-label=Claude] input[type=password]", "Enter"); await page.waitForTimeout(500);
ok(await page.evaluate(() => window.__state.aiSettings?.provider === "claude" && /Claude reads your CVs/.test(document.querySelector("main").innerText)), "Saving the first key makes Claude the reader");
await page.click("section[aria-label=Claude] button:has-text(\"claude-sonnet-5-5\")"); await page.waitForTimeout(400);
ok(await page.evaluate(() => window.__state.aiSettings?.models?.claude === "claude-sonnet-5-5"), "Model chip picks Sonnet");
await page.click("section[aria-label=Claude] button:has-text(\"Test\")");
await page.waitForFunction(() => !/Asking Claude/.test(document.querySelector("section[aria-label=Claude] [role=status]")?.textContent || "Asking Claude"), undefined, { timeout: 30000 }).catch(() => {});
const msg = await page.evaluate(() => document.querySelector("section[aria-label=Claude] [role=status]")?.textContent);
ok(/rejected the API key|401/.test(msg || ""), "Test with a fake key reports the rejection", msg);
await page.screenshot({ path: out + "llm-claude.png" });
await page.goto("http://127.0.0.1:4173/app/window.html#profiles/new"); await page.waitForTimeout(1200);
ok(await page.evaluate(() => /Claude reads it with your API key/.test(document.querySelector("dialog")?.innerText || "")), "New profile dialog says Claude will read the CV");
console.log(res.join("\n"));
await task.finish({ keep: [] });
