// Reads a résumé file on this device and turns it into a stored résumé file plus a profile draft. Used by onboarding
// and by You → Résumés → Add, so both read files the same way. Nothing leaves the browser.
(() => {
  const TYPES = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  function check(file) {
    if (!file) throw new Error('Choose a file.');
    if (!/\.(pdf|doc|docx)$/i.test(file.name) || !file.size || file.size > 8 * 1024 * 1024) throw new Error('Choose a PDF, DOC or DOCX up to 8 MB.');
  }
  const base64 = file => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1]); r.onerror = () => reject(r.error); r.readAsDataURL(file); });
  // Stores the original file and returns its record (without parsing).
  async function store(file) {
    check(file);
    const resume = { id: crypto.randomUUID(), name: file.name, size: file.size, type: TYPES[file.name.split('.').pop().toLowerCase()], data: await base64(file), updatedAt: Date.now() };
    await ApplyKitClient.request({ type: 'resume:save', resume });
    return resume;
  }
  // Stores the file and reads it into a draft profile. Returns { resume, draft, warnings, unsure }.
  async function read(file) {
    check(file);
    const extraction = /\.pdf$/i.test(file.name) && globalThis.ApplyKitPDF ? await ApplyKitPDF.extractDocument(file) : { text: await ApplyKitResumeText.extract(file) };
    if (!String(extraction.text || '').trim()) throw new Error('This file has no readable text (it may be a scanned image). Export a text PDF and try again.');
    const parsed = ApplyKitResumeParser.parse(extraction.text, file.name);
    const filled = ApplyKitProfileModel.withImportDefaults(parsed.profile, extraction.text);
    const resume = { id: crypto.randomUUID(), name: file.name, size: file.size, type: TYPES[file.name.split('.').pop().toLowerCase()], data: await base64(file), updatedAt: Date.now(),
      extraction: { ...extraction, structured: parsed.profile, parseWarnings: parsed.warnings } };
    await ApplyKitClient.request({ type: 'resume:save', resume });
    const { sourceSections, fieldConfidence = {}, ...profile } = filled.profile;
    if (Array.isArray(profile.technicalSkills)) profile.technicalSkills = profile.technicalSkills.join(', ');
    const current = (profile.workHistory || [])[0];
    const draft = { ...profile, id: crypto.randomUUID(), name: current?.title || profile.jobTitle || 'My résumé', resumeId: resume.id, updatedAt: Date.now() };
    const unsure = [];
    if (!(fieldConfidence.firstName >= .9) || !draft.firstName) unsure.push('name');
    if (!draft.email) unsure.push('email');
    if (!draft.phone) unsure.push('phone');
    if (!(draft.workHistory || []).length || (draft.workHistory || []).some(w => !w.startDate)) unsure.push('experience');
    if (!(draft.education || []).length || (draft.education || []).some(e => !e.startDate && !e.endDate)) unsure.push('education');
    const warnings = [...parsed.warnings];
    if (filled.defaulted.length) warnings.push(`Not in the file, so defaults were filled in: ${filled.defaulted.join(', ')}.`);
    if (filled.missing.length) warnings.push(`Not in the file and left blank: ${filled.missing.join(', ')}.`);
    return { resume, draft, warnings, unsure };
  }
  async function download(id) {
    const stored = await ApplyKitClient.request({ type: 'resume:download', id });
    if (!stored) throw new Error('That file is no longer in your library.');
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(stored.data), c => c.charCodeAt(0))], { type: stored.type }));
    const a = document.createElement('a'); a.href = url; a.download = stored.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  globalThis.ApplyKitResumeImport = { read, store, download, check };
})();
