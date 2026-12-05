// Shared extension-origin storage. File operations do not depend on worker messaging.
(() => {
  const MAX_BYTES = 8 * 1024 * 1024;
  function validate(resume) {
    if (!resume || typeof resume.id !== 'string' || !resume.id || typeof resume.name !== 'string' || !/\.(pdf|docx?)$/i.test(resume.name) || typeof resume.data !== 'string' || !resume.data || resume.data.length > Math.ceil(MAX_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(resume.data) || !Number.isFinite(resume.size) || resume.size <= 0 || resume.size > MAX_BYTES) throw new Error('Choose a nonempty PDF, DOC, or DOCX up to 8 MB.');
  }
  function open() {
    return new Promise((resolve, reject) => {
      let settled = false;
      const req = indexedDB.open('applykit', 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames?.contains('resumes')) req.result.createObjectStore('resumes', { keyPath: 'id' }); };
      req.onblocked = () => { settled = true; reject(new Error('Resume storage is blocked by another JobFiller tab. Close other management tabs and retry.')); };
      req.onerror = () => reject(new Error(`Could not open local resume storage: ${req.error?.message || 'browser storage is unavailable'}`));
      req.onsuccess = () => { if (settled) req.result.close(); else { req.result.onversionchange = () => req.result.close(); resolve(req.result); } };
    });
  }
  async function transaction(mode, action) {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('resumes', mode); let request;
        tx.oncomplete = () => resolve(request?.result);
        tx.onerror = tx.onabort = () => reject(new Error(`Could not ${mode === 'readwrite' ? 'save changes to' : 'read'} the resume library: ${tx.error?.message || 'storage transaction failed'}`));
        try { request = action(tx.objectStore('resumes')); } catch (error) { reject(error); }
      });
    } finally { db.close(); }
  }
  const api = {
    async list() { return (await transaction('readonly', store => store.getAll())).map(({ data, ...meta }) => meta); },
    get(id) { return transaction('readonly', store => store.get(id)); },
    save(resume) { validate(resume); return transaction('readwrite', store => store.put(resume)); },
    remove(id) { return transaction('readwrite', store => store.delete(id)); }
  };
  globalThis.ApplyKitResumeStore = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
