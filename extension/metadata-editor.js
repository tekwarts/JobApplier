(() => {
  const el = id => document.getElementById(id);
  const list = value => String(value || '').split('\n').map(s=>s.trim()).filter(Boolean);
  globalThis.ApplyKitMetadataEditor = {
    render(profile) {
      el('summary').value = profile.summary || '';
      for (const name of ['technicalSkills','certifications']) el(name).value = (profile[name] || []).join('\n');
      el('projectsText').value = profile.projectsText ?? (profile.projects || []).map(p => [p.name,p.description,...(p.urls || [])].filter(Boolean).join('\n')).join('\n\n');
      el('historyConfirmed').checked = profile.historyConfirmed === true;
      el('historyComplete').checked = profile.historyComplete === true;
    },
    read() {
      return {summary:el('summary').value.trim(),technicalSkills:list(el('technicalSkills').value),certifications:list(el('certifications').value),projectsText:el('projectsText').value.trim(),historyConfirmed:el('historyConfirmed').checked,historyComplete:el('historyComplete').checked};
    }
  };
})();
