// Live-site testing with the INSTALLED JobFiller but the mock profile: before anything is filled, the extension's own
// runtime messaging (in its isolated world) is replaced so every request is answered locally with the mock profile
// (Alex Morgan); nothing reaches the background, the user's profiles or settings. Automatic Submit is off and the
// page's submit is blocked in the page itself. Never two JobFillers on one page.
const { createRequire } = await import("node:module");
const require = createRequire(import.meta.url);
const mock = require("/Users/lixiong/Desktop/JobApplyAssistant/extension/default-profile.js").profiles.find(p => p.id === "mock-alex-morgan");
export const BLOCK_SUBMIT = `
  const finalish = el => el && /^(?:submit|apply|send|finish)\\b/i.test((el.innerText || el.value || el.getAttribute('aria-label') || '').trim()) && !/continue|next|save|review/i.test(el.innerText || el.value || '');
  addEventListener('click', e => { const t = e.target.closest ? e.target.closest('button,input[type=submit],[role=button],a') : null; if (finalish(t)) { e.preventDefault(); e.stopImmediatePropagation(); sessionStorage.setItem('__blockedSubmit', (t.innerText || t.value || '').trim().slice(0, 40)); } }, true);
  addEventListener('submit', e => { if (!e.submitter || finalish(e.submitter)) { e.preventDefault(); e.stopImmediatePropagation(); sessionStorage.setItem('__blockedSubmit', 'form-submit ' + ((e.submitter && (e.submitter.innerText || e.submitter.value)) || '').trim().slice(0, 30)); } }, true);`;
export async function open(page, url) {
  await page.cdp("Page.enable");
  await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: BLOCK_SUBMIT });
  await page.goto(url, { timeout: 45000 });
}
// Finds the extension's isolated world and swaps its messaging for the mock.
// real: the background still decides (enabled / auto / ask / preferences: the user's real settings) but its profile and
// résumé are swapped for the mock; ai: AI answers come back as canned mock text after a short delay, like the service.
export async function useMock(page, { extra = {}, resume = true, real = false, ai = false } = {}) {
  await page.cdp("egoAutomated.disable").catch(() => {});
  await page.events().catch(() => {});
  await page.cdp("Runtime.enable");
  await new Promise(r => setTimeout(r, 400));
  const ev = await page.events();
  const ctx = ev.filter(e => e.method === "Runtime.executionContextCreated").map(e => e.params.context).find(c => c.auxData?.type === "isolated" && /JobFiller|ApplyKit/i.test(c.name || ''))
    || ev.filter(e => e.method === "Runtime.executionContextCreated").map(e => e.params.context).find(c => c.auxData?.type === "isolated");
  if (!ctx) throw Error("JobFiller's isolated world not found: " + ev.filter(e => e.method === "Runtime.executionContextCreated").map(e => e.params.context.name + '/' + e.params.context.auxData?.type).join(', '));
  const profile = { ...mock, ...extra };
  const fs = await import("node:fs");
  const pdf = resume ? fs.readFileSync("/Users/lixiong/Desktop/JobApplyAssistant/tests/fixtures/mock-resume.pdf").toString("base64") : null;
  const resumeObj = pdf ? { id: "mock-resume", name: "Alex_Morgan_Resume.pdf", type: "application/pdf", data: pdf, size: Math.round(pdf.length * 3 / 4) } : null;
  const src = `(() => {
    const profile = ${JSON.stringify(profile)}, resume = ${JSON.stringify(resumeObj)};
    const prefs = () => { const p = ApplyKitPolicy.effective(undefined, profile); p.automatic = { ...(p.automatic || {}), submitForMe: false }; return p; };
    window.__mockMsgs = [];
    const realSend = chrome.runtime.sendMessage.__real || chrome.runtime.sendMessage.bind(chrome.runtime);
    const REAL = ${real}, AI = ${ai}; let picked = false;
    const mocked = async m => { window.__mockMsgs.push(m.type);
      if (REAL && m.type === 'application:auto-profile') { const x = await realSend(m); if (!x?.ok || !x.result?.profile) return x;
        const pr = { ...x.result.preferences, automatic: { ...x.result.preferences.automatic } };
        window.__realSettings = { auto: x.result.auto, ask: x.result.ask, automatic: pr.automatic };
        // Like the background after a pick in this tab: no more asking which profile.
        return { ok: true, result: { ...x.result, profile, resume, preferences: pr, ...(picked ? { ask: false, choice: { reason: 'picked', detail: 'You chose it for this job' } } : {}) } }; }
      // Question classification carries only the employer's question text: the real background and API answer it.
      if (m.type === 'application:classify') return realSend(m);
      if (m.type === 'application:select-profile') { picked = true; return { ok: true, result: { selected: m.profileId } }; }
      if (AI && m.type === 'application:ai-answers') { await new Promise(r => setTimeout(r, 2500));
        return { ok: true, result: { provider: 'applykit', model: 'mock', answers: (m.questions || []).map(q => ({ id: q.id,
          answer: q.choices?.length || q.options?.length ? String((q.choices || q.options)[0]?.label || (q.choices || q.options)[0]) : 'Mock AI answer: I like building careful, useful software.' })) } }; }
      const r = m.type === 'application:auto-profile' ? { enabled: true, auto: false, ask: false, policy: { key: m.key, auto: false, accepts: 0, asked: true }, profile, preferences: prefs(), resume }
        : m.type === 'application:profiles' ? { profiles: [{ id: profile.id, name: profile.name, firstName: profile.firstName, lastName: profile.lastName }], selected: profile.id }
        : m.type === 'application:ai-answers' ? { answers: [], off: true }
        : m.type === 'application:site-credentials' ? {}
        : {};
      return { ok: true, result: r }; };
    mocked.__real = realSend; chrome.runtime.sendMessage = mocked;
    return 'mock on: ' + (typeof ApplyKitPolicy);
  })()`;
  const r = await page.cdp("Runtime.evaluate", { expression: src, contextId: ctx.id, returnByValue: true });
  return { ctx: ctx.id, name: ctx.name, result: r.result?.value || r.exceptionDetails?.text };
}
export async function evalExt(page, ctx, expression) { const r = await page.cdp("Runtime.evaluate", { expression, contextId: ctx, returnByValue: true, awaitPromise: true }); return r.result?.value ?? r.exceptionDetails?.exception?.description; }
// The dock's text and its clickable buttons (through the closed shadow root, via CDP).
export async function dock(page) {
  const doc = await page.cdp("DOM.getDocument", { depth: -1, pierce: true }); let text = ''; const buttons = [];
  const attr = n => { const a = {}; for (let i = 0; i < (n.attributes || []).length; i += 2) a[n.attributes[i]] = n.attributes[i + 1]; return a; };
  const own = n => { let s = ''; const w = x => { if (x.nodeType === 3) s += x.nodeValue; for (const c of x.children || []) w(c); }; w(n); return s.replace(/\s+/g, ' ').trim(); };
  const walk = (n, inDock) => { const d = inDock || (n.nodeName === 'ASIDE' && 'data-applykit-ui' in attr(n));
    if (d && n.nodeType === 3) text += n.nodeValue + ' ';
    if (d && n.nodeName === 'BUTTON') buttons.push({ id: n.backendNodeId, label: own(n) || attr(n)['aria-label'] || '' });
    for (const c of [...(n.children || []), ...(n.shadowRoots || []), ...(n.contentDocument ? [n.contentDocument] : [])]) walk(c, d); };
  walk(doc.root, false);
  return { text: text.replace(/\s+/g, ' ').trim(), buttons };
}
export async function press(page, match) {
  const { buttons } = await dock(page); const b = buttons.find(x => typeof match === 'string' ? x.label.startsWith(match) : match.test(x.label)); if (!b) return false;
  const { model } = await page.cdp("DOM.getBoxModel", { backendNodeId: b.id }); const q = model.content; const x = (q[0] + q[2]) / 2, y = (q[1] + q[5]) / 2;
  await page.mouse.click(x, y, { label: 'press ' + b.label.slice(0, 20) }); return true;
}
