// Sidebar shared by every settings page: four places with live counts, and "Filling as", the one profile control
// that matters while you apply. Switching it sets selectedProfile, which the side panel, the Pill and automatic
// filling all follow.
(() => {
  const $ = id => document.getElementById(id);
  const NOT_A_JOB = /^(?:recaptcha|hcaptcha|warmup page|are you still with us\??|session (?:expired|timeout)|(?:career opportunities: )?(?:create (?:an )?account|sign in|log in|login|register)|enter your information|verify (?:your )?(?:email|identity))$/i;
  const role = p => String(p?.name || 'Profile').replace(/\.(pdf|docx?)$/i, '').split(/\s*[-–—|·]\s*/)[0] || 'Profile';
  let toastTimer;
  function toast(text) {
    let box = $('nav-toast');
    if (!box) { box = document.createElement('div'); box.id = 'nav-toast'; box.className = 'nav-toast'; box.setAttribute('role', 'status'); document.body.append(box); }
    box.textContent = text; box.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => box.classList.remove('show'), 2200);
  }
  function count(id, n, label) { const b = $(id); if (!b) return; b.hidden = !n; b.textContent = n ? String(n) : ''; b.title = label; }
  async function render() {
    const { profiles = [], applications = [], selectedProfile } = await chrome.storage.local.get(['profiles', 'applications', 'selectedProfile']);
    count('nav-count-applications', applications.filter(a => a.status === 'In progress' && !NOT_A_JOB.test(String(a.jobTitle || '').trim())).length, 'Unfinished applications');
    count('nav-count-profiles', profiles.length, 'Profiles');
    const select = $('filling-as'), box = $('nav-filling');
    if (!select) return;
    box.hidden = !profiles.length;
    select.replaceChildren(...profiles.map(p => Object.assign(document.createElement('option'), { value: p.id, textContent: role(p), title: p.name || '' })));
    select.value = profiles.some(p => p.id === selectedProfile) ? selectedProfile : profiles[0]?.id || '';
  }
  async function choose(id) {
    const { profiles = [] } = await chrome.storage.local.get('profiles');
    const p = profiles.find(x => x.id === id); if (!p) return;
    await chrome.storage.local.set({ selectedProfile: id });
    toast(`Now filling as ${role(p)}`);
  }
  $('filling-as')?.addEventListener('change', e => choose(e.target.value));
  chrome.storage.onChanged?.addListener((changes, area) => { if (area === 'local' && (changes.profiles || changes.applications || changes.selectedProfile)) render().catch(() => {}); });
  render().catch(() => {});
  globalThis.ApplyKitNav = { choose, role, toast, render };
})();
