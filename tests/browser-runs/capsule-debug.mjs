const { inject, cap, out, fixtures } = await import("/Users/lixiong/Desktop/JobApplyAssistant/tests/browser-runs/capsule-lib.mjs");
const task = await taskSpace(296); const page = (await task.pages())[0];
await page.goto("file://" + fixtures + "northwind-apply.html");
await inject(page, { auto: true });
await page.waitForTimeout(6000);
console.log(JSON.stringify(await page.evaluate(() => { const i = __applyKitAutomatic.inspect(); return { capsule: i.capsule, review: i.review, res: i.resolutions }; }), null, 1));
