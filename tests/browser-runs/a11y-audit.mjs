// Run with: ego-browser nodejs < tests/browser-runs/a11y-audit.mjs
// Accessibility audit of every extension page (light and dark) on the installed extension, read-only. Self-contained
// checks (no third-party script): WCAG AA text contrast against the composited backdrop, controls without an
// accessible name, images without alt, duplicate ids, and focusable elements whose focus is invisible.
const ext = "chrome-extension://khapojhdjleopeoleapdokdocjngncom/";
const PAGES = globalThis.__pages || ["sidepanel.html", "options.html#profiles", "options.html#import", "options.html#resumes", "options.html#workday", "preferences.html#automatic", "preferences.html#answers", "preferences.html#bank", "preferences.html#privacy", "applications.html"];
const existing = (await listTaskSpaces()).find(s => s.name === "applykit a11y");
const task = existing ? await taskSpace(existing.id) : await taskSpace("applykit a11y", { profileId: (await profiles()).find(p => p.isDefault)?.id });
const page = (await task.pages())[0];
await page.goto("chrome://extensions/?id=khapojhdjleopeoleapdokdocjngncom"); await page.evaluate(async () => { await chrome.developerPrivate.reload('khapojhdjleopeoleapdokdocjngncom', { failQuietly: true }); }); await page.waitForTimeout(2500);
const audit = () => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const blend = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  // Composite background colours up the tree (gradients/images are skipped: treated as their fallback colour).
  const backdrop = el => { const stack = []; for (let n = el; n; n = n.parentElement || n.getRootNode?.().host) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0) stack.push(c); if (c && c.a >= 1) break; }
    let base = matchMedia('(prefers-color-scheme: dark)').matches ? { r: 0, g: 0, b: 0, a: 1 } : { r: 255, g: 255, b: 255, a: 1 }; for (const c of stack.reverse()) base = blend(c, base); return base; };
  const visible = el => { const r = el.getClientRects(); if (!r.length) return false; const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > .05; };
  const issues = { contrast: [], unnamed: [], alt: [], dupId: [], focus: [] };
  const all = (root = document, out = []) => { out.push(...root.querySelectorAll('*')); for (const n of root.querySelectorAll('*')) if (n.shadowRoot) all(n.shadowRoot, out); return out; };
  const nodes = all();
  for (const el of nodes) {
    if (!visible(el)) continue;
    const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' ');
    if (own && !el.closest('svg,[aria-hidden="true"],.sp2-backdrop') && !(el.tagName === 'OPTION')) {
      const s = getComputedStyle(el), fg = parse(s.color); if (fg) {
        const bg = backdrop(el), color = blend(fg, bg), ratio = (Math.max(lum(color), lum(bg)) + .05) / (Math.min(lum(color), lum(bg)) + .05);
        const size = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 700, large = size >= 24 || bold && size >= 18.66;
        const disabled = el.closest('button:disabled, [disabled], [aria-disabled="true"]');
        if (!disabled && ratio < (large ? 3 : 4.5)) issues.contrast.push(`${ratio.toFixed(2)} "${own.slice(0, 32)}" ${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`);
      }
    }
    if (el.matches('button, [role=button], a[href], input:not([type=hidden]), select, textarea, [role=tab], [role=radio], [role=checkbox], [role=combobox]')) {
      const name = (el.getAttribute('aria-label') || el.getAttribute('title') || el.labels?.[0]?.textContent || (el.getAttribute('aria-labelledby') || '').split(' ').map(id => document.getElementById(id)?.textContent || '').join('') || el.textContent || el.placeholder || el.value || el.querySelector?.('img')?.alt || '').trim();
      if (!name) issues.unnamed.push(`${el.tagName.toLowerCase()}#${el.id || ''}.${String(el.className).split(' ')[0]}`);
      if (el.matches('button, a[href], input, select, textarea') && !el.disabled) { el.focus({ preventScroll: true }); if (document.activeElement === el || el.getRootNode().activeElement === el) { const s = getComputedStyle(el); const none = (s.outlineStyle === 'none' || parseFloat(s.outlineWidth) === 0) && !/0px 0px 0px [1-9]|rgba?\([^)]*\) 0px 0px 0px [2-9]/.test(s.boxShadow); if (none && !el.matches(':focus-visible') === false) issues.focus.push(`${el.tagName.toLowerCase()}#${el.id || ''}.${String(el.className).split(' ')[0]}`); } el.blur?.(); }
    }
    if (el.tagName === 'IMG' && !el.hasAttribute('alt')) issues.alt.push(el.src.slice(-40));
  }
  const ids = {}; for (const el of document.querySelectorAll('[id]')) ids[el.id] = (ids[el.id] || 0) + 1; issues.dupId = Object.entries(ids).filter(([, n]) => n > 1).map(([id, n]) => `${id}×${n}`);
  for (const k in issues) issues[k] = [...new Set(issues[k])];
  return issues;
};
const totals = {};
for (const scheme of ["light", "dark"]) {
  await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
  for (const p of PAGES) {
    await page.cdp("Emulation.setDeviceMetricsOverride", { width: p.startsWith("sidepanel") ? 380 : 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.goto(ext + p); await page.waitForTimeout(1400);
    const r = await page.evaluate(audit);
    const counts = Object.entries(r).filter(([, v]) => v.length).map(([k, v]) => `${k}:${v.length}`).join(' ') || 'clean';
    console.log(`\n[${scheme}] ${p}: ${counts}`);
    for (const [k, v] of Object.entries(r)) { totals[k] = (totals[k] || 0) + v.length; for (const x of v.slice(0, 6)) console.log(`   ${k} → ${x}`); }
  }
}
console.log('\nTOTAL', JSON.stringify(totals));
await task.finish({ keep: [] });
