// Real page images of your résumé files, drawn with the bundled pdf.js. What you see is the file employers receive.
//   ApplyKitThumbs.first(fileId)   → data URL of page 1 (240px wide), cached in storage so the panel and the window share it
//   ApplyKitThumbs.pages(fileId)   → data URLs of every page (up to 4, 640px wide), for the résumé editor's preview
//   ApplyKitThumbs.img(fileId, cls)→ an <img> that fills in when ready; an honest "No file" tile when there is no PDF
(() => {
  const memo = new Map();
  let lib = null;
  async function pdfjs() {
    if (lib) return lib;
    const base = chrome.runtime.getURL('vendor/pdfjs/');
    lib = await import(base + 'pdf.mjs'); lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.mjs';
    return lib;
  }
  async function bytes(fileId) {
    const file = await ApplyKitResumeStore.get(fileId);
    if (!file?.data || !/\.pdf$/i.test(file.name || '')) return null;
    const raw = atob(file.data), out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  async function draw(fileId, width, maxPages) {
    const data = await bytes(fileId); if (!data) return [];
    const task = (await pdfjs()).getDocument({ data, isEvalSupported: false, enableXfa: false }), pdf = await task.promise;
    try {
      const urls = [];
      for (let n = 1; n <= Math.min(pdf.numPages, maxPages); n++) {
        const page = await pdf.getPage(n), base = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: width / base.width });
        const canvas = document.createElement('canvas'); canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
        urls.push(canvas.toDataURL('image/jpeg', 0.86));
      }
      return urls;
    } finally { task.destroy(); }
  }
  async function first(fileId) {
    if (!fileId) return null;
    const key = 'first:' + fileId;
    if (!memo.has(key)) memo.set(key, (async () => {
      const { thumbs = {} } = await chrome.storage.local.get('thumbs');
      if (thumbs[fileId]) return thumbs[fileId];
      const [url] = await draw(fileId, 240, 1).catch(() => []);
      if (url) { const now = (await chrome.storage.local.get('thumbs')).thumbs || {}; now[fileId] = url; await chrome.storage.local.set({ thumbs: now }); }
      return url || null;
    })());
    return memo.get(key);
  }
  function pages(fileId) {
    if (!fileId) return Promise.resolve([]);
    const key = 'pages:' + fileId;
    if (!memo.has(key)) memo.set(key, draw(fileId, 640, 4).catch(() => []));
    return memo.get(key);
  }
  // A page-shaped tile. While the image renders it shows a quiet placeholder; without a PDF it says so.
  function img(fileId, cls = '', alt = '') {
    const box = document.createElement('span'); box.className = 'thumb ' + cls + (fileId ? ' loading' : ' none');
    if (!fileId) { box.textContent = 'No file'; return box; }
    first(fileId).then(url => {
      box.classList.remove('loading');
      if (!url) { box.classList.add('none'); box.textContent = 'Not a PDF'; return; }
      const im = document.createElement('img'); im.src = url; im.alt = alt; im.decoding = 'async'; box.append(im);
    });
    return box;
  }
  globalThis.ApplyKitThumbs = { first, pages, img };
})();
