// The window's data: everything in chrome.storage.local, re-read on every change, and the saves with Undo.
// Shared facts (where you can work, what you're looking for, privacy) are written once for every résumé version.
import { useEffect, useState } from 'react';

export const KEYS = ['profiles', 'selectedProfile', 'applicationPreferences', 'applications', 'pendingAnswers', 'fillTrust', 'workdayAccount', 'resumeSelections', 'weeklyGoal', 'aiSettings', 'aiLog', 'account', 'accountPrefs', 'syncMeta'];
export const PM = () => globalThis.ApplyKitProfileMatch, FM = () => globalThis.ApplyKitFillModel, PL = () => globalThis.ApplyKitPipeline, POL = () => globalThis.ApplyKitPolicy;
export const role = p => PM()?.label ? PM().label(p) : String(p?.displayName || p?.name || 'Résumé');
const clone = v => JSON.parse(JSON.stringify(v ?? null));
export const get = keys => chrome.storage.local.get(keys);
export const put = obj => chrome.storage.local.set(obj);

export function useData() {
  const [S, setS] = useState(null), [files, setFiles] = useState([]);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const g = await get(KEYS);
      const next = { profiles: g.profiles || [], selectedProfile: g.selectedProfile || '', applicationPreferences: g.applicationPreferences, applications: g.applications || [], pendingAnswers: g.pendingAnswers || [],
        fillTrust: g.fillTrust || {}, workdayAccount: g.workdayAccount || null, resumeSelections: g.resumeSelections || {}, weeklyGoal: g.weeklyGoal, aiSettings: g.aiSettings || {}, aiLog: g.aiLog || [], account: g.account || null, accountPrefs: g.accountPrefs || {}, syncMeta: g.syncMeta || {} };
      let list = []; try { list = await globalThis.ApplyKitClient.request({ type: 'resume:list' }); } catch {}
      if (alive) { setS(next); setFiles(list || []); }
    };
    load();
    const on = (c, area) => { if (area === 'local' && KEYS.some(k => c[k])) load(); };
    chrome.storage.onChanged.addListener(on);
    return () => { alive = false; chrome.storage.onChanged.removeListener(on); };
  }, []);
  return { S, files };
}
// Applications can't go without these: each is marked required, and a profile can't be saved or confirmed while one is empty.
export const REQUIRED = { firstName: 'First name', lastName: 'Last name', phone: 'Phone', city: 'City', address: 'Street address', postalCode: 'Postal code' };
export const missingRequired = p => Object.keys(REQUIRED).filter(k => !String(p?.[k] ?? '').trim());
export const profileOf = S => S.profiles.find(p => p.id === S.selectedProfile) || S.profiles[0] || null;
export const prefsOf = S => POL().effective(S.applicationPreferences, profileOf(S) || {});
export const fileFor = (S, files, p) => { const id = S.resumeSelections?.[p.id] ?? p.resumeId; return files.find(r => r.id === id) || null; };

// Technology names contain dots ("Node.js"), so their paths are split explicitly.
const parts = path => path.startsWith('technicalExperience.') && path.endsWith('.years') ? ['technicalExperience', path.slice(20, -6), 'years'] : path.split('.');
export const pathGet = (o, path) => parts(path).reduce((x, k) => x?.[k], o);
function pathSet(o, path, value) { const ks = parts(path); let c = o; for (const k of ks.slice(0, -1)) c = c[k] = c[k] && typeof c[k] === 'object' ? c[k] : {}; if (value === undefined) delete c[ks.at(-1)]; else c[ks.at(-1)] = value; }

const LEGACY = { 'availability.noticePeriod': 'noticePeriod', 'compensation.expectedRange': 'expectedSalary', 'employment.professionalYears': 'yearsOfExperience', 'employment.willingToRelocate': 'willingToRelocate' };
// Every action takes the toast so its Undo can restore exactly what was there.
export const actions = toast => ({
  async saveShared(changes, label) {
    const before = await get(['applicationPreferences', 'profiles']);
    const global = clone(before.applicationPreferences || POL().defaults()), profiles = clone(before.profiles || []);
    for (const [path, value] of Object.entries(changes)) {
      pathSet(global, path, value);
      for (const p of profiles) {
        if (p.applicationPreferences && pathGet(p.applicationPreferences, path) !== undefined) pathSet(p.applicationPreferences, path, undefined);
        // Older profiles keep a few of these facts as their own fields, which would win over the common answer.
        const legacy = LEGACY[path] || (/^countries\.(.+)\.(workAuthorized|requiresSponsorship)$/.exec(path)?.[1] === p.country ? /\.(\w+)$/.exec(path)[1] : '');
        if (legacy && legacy in p) delete p[legacy];
      }
    }
      await put({ applicationPreferences: global, profiles });
    toast(label, () => put({ applicationPreferences: before.applicationPreferences ?? POL().defaults(), profiles: before.profiles || [] }));
  },
  // Contact facts update every résumé that still had the old value (a résumé with its own value keeps it).
  async saveContact(key, value, label, old) {
    const { profiles = [] } = await get('profiles'), before = clone(profiles); let n = 0;
    for (const p of profiles) if (String(p[key] ?? '') === String(old ?? '') && String(p[key] ?? '') !== value) { p[key] = value; p.updatedAt = Date.now(); n++; }
    if (!n) return;
    await put({ profiles }); toast(`${label} saved${n > 1 ? ` in ${n} résumés` : ''}`, () => put({ profiles: before }));
  },
  async saveProfiles(patch, label) {
    const { profiles = [] } = await get('profiles'), before = clone(profiles);
    for (const p of profiles) { for (const [k, v] of Object.entries(patch)) { if (v === '') delete p[k]; else p[k] = v; } p.updatedAt = Date.now(); }
    await put({ profiles }); toast(label, () => put({ profiles: before }));
  },
  // One résumé; shared keys also update the other résumés that held the same value.
  async saveProfile(id, patch, message, { shared = false } = {}) {
    const before = (await get('profiles')).profiles || [], profiles = clone(before), me = profiles.find(x => x.id === id); if (!me) return;
    const spread = new Set();
    for (const [key, value] of Object.entries(patch)) {
      const old = me[key];
      if (shared) for (const o of profiles) if (o.id !== me.id && String(o[key] ?? '') === String(old ?? '') && String(old ?? '') !== String(value ?? '')) { o[key] = value; o.updatedAt = Date.now(); spread.add(o.id); }
      me[key] = value;
    }
    me.updatedAt = Date.now();
    await put({ profiles }); toast(message + (spread.size ? ` in ${spread.size + 1} résumés` : ''), () => put({ profiles: before }));
  },
  // Change any profiles with a function; returns what was there before so a caller can offer Undo.
  async writeProfiles(change, message) {
    const { profiles = [] } = await get('profiles'), before = clone(profiles), next = clone(profiles);
    change(next); await put({ profiles: next }); if (message) toast(message, () => put({ profiles: before }));
    return before;
  },
  // Answers: a common answer is used on every application; a learned one came from an application you answered.
  async addCommon(question, answer) {
    const before = await get('applicationPreferences'), g = clone(before.applicationPreferences || {});
    g.answers = [...(g.answers || []).filter(r => r.question !== question), { question, answer, common: true, savedAt: new Date().toISOString() }];
    await put({ applicationPreferences: g }); toast('Question added', () => put({ applicationPreferences: before.applicationPreferences }));
  },
  async makeCommon(a) {
    const before = await get(['applicationPreferences', 'profiles']), g = clone(before.applicationPreferences || {}), profiles = clone(before.profiles || []);
    const same = r => r.question === a.question && (r.country || '') === (a.country || '') && r.answer === a.answer;
    if (a.owner === 'global') g.answers = (g.answers || []).map(r => same(r) ? { ...r, common: true } : r);
    else { const p = profiles.find(x => x.id === a.owner); if (p?.applicationPreferences) p.applicationPreferences.answers = (p.applicationPreferences.answers || []).filter(r => !same(r));
      g.answers = [...(g.answers || []).filter(r => r.question !== a.question), { question: a.question, answer: a.answer, ...(a.country ? { country: a.country } : {}), common: true, learnedFrom: a.learnedFrom || '', savedAt: new Date().toISOString() }]; }
    await put({ applicationPreferences: g, profiles }); toast('Moved to Common Q&A. Used on every application now.', () => put({ applicationPreferences: before.applicationPreferences, profiles: before.profiles }));
  },
  async setDefault(p) { const { selectedProfile: before } = await get('selectedProfile'); await put({ selectedProfile: p.id }); toast(`${role(p)} is now the default`, () => put({ selectedProfile: before })); },
  async moveProfile(id, d) {
    const { profiles = [] } = await get('profiles'), i = profiles.findIndex(p => p.id === id), j = i + d; if (i < 0 || j < 0 || j >= profiles.length) return;
    const next = [...profiles]; [next[i], next[j]] = [next[j], next[i]];
    await put({ profiles: next }); toast(`Moved ${role(profiles[i])} ${d < 0 ? 'earlier' : 'later'}`, () => put({ profiles }));
  },
  async addProfile(p) {
    const { profiles = [], selectedProfile } = await get(['profiles', 'selectedProfile']);
    const names = new Set(profiles.map(x => x.name)); let name = p.name || 'New résumé', n = 2; while (names.has(name)) name = `${p.name || 'New résumé'} ${n++}`;
    await put({ profiles: [...profiles, { ...p, name }], ...(selectedProfile && profiles.some(x => x.id === selectedProfile) ? {} : { selectedProfile: p.id }) });
    toast(`Added ${name}`, () => put({ profiles, selectedProfile })); return p.id;
  },
  async removeProfile(id) {
    const { profiles = [], selectedProfile } = await get(['profiles', 'selectedProfile']), p = profiles.find(x => x.id === id), next = profiles.filter(x => x.id !== id);
    await put({ profiles: next, ...(selectedProfile === id ? { selectedProfile: next[0]?.id || '' } : {}) });
    toast(`Deleted ${role(p)}`, () => put({ profiles, selectedProfile }));
  },
  async resolvePending(a, keep) {
    const { pendingAnswers = [], profiles = [], selectedProfile } = await get(['pendingAnswers', 'profiles', 'selectedProfile']), beforeProfiles = clone(profiles);
    const next = pendingAnswers.filter(p => p.id !== a.id);
    if (keep) {
      const target = profiles.find(p => p.id === a.profileId) || profiles.find(p => p.id === selectedProfile);
      if (target) { const ap = target.applicationPreferences ||= {}; ap.answers = [...(ap.answers || []).filter(r => !(r.question === a.question && (r.country || '') === (a.country || ''))), { question: a.question, answer: a.answer, ...(a.country ? { country: a.country } : {}), learnedFrom: a.learnedFrom || '', savedAt: new Date().toISOString() }].slice(-100); }
      await put({ pendingAnswers: next, profiles });
    } else await put({ pendingAnswers: next });
    toast(keep ? 'Kept. JobFiller fills it next time.' : 'Discarded', () => put(keep ? { pendingAnswers, profiles: beforeProfiles } : { pendingAnswers }));
  },
  async editAnswer(a, value) {
    const v = String(value || '').trim(); if (!v || v === a.answer) return;
    const before = await get(['applicationPreferences', 'profiles']);
    const same = r => r.question === a.question && (r.country || '') === (a.country || '') && r.answer === a.answer;
    const fix = list => (list || []).map(r => same(r) ? { ...r, answer: v, savedAt: new Date().toISOString() } : r);
    if (a.owner === 'global') { const g = clone(before.applicationPreferences || {}); g.answers = fix(g.answers); await put({ applicationPreferences: g }); }
    else { const profiles = clone(before.profiles || []); const p = profiles.find(x => x.id === a.owner); if (p?.applicationPreferences) p.applicationPreferences.answers = fix(p.applicationPreferences.answers); await put({ profiles }); }
    toast('Answer updated', () => put({ applicationPreferences: before.applicationPreferences, profiles: before.profiles }));
  },
  async forget(a) {
    const before = await get(['applicationPreferences', 'profiles']);
    const same = r => r.question === a.question && (r.country || '') === (a.country || '') && r.answer === a.answer;
    if (a.owner === 'global') { const g = clone(before.applicationPreferences || {}); g.answers = (g.answers || []).filter(r => !same(r)); await put({ applicationPreferences: g }); }
    else { const profiles = clone(before.profiles || []); const p = profiles.find(x => x.id === a.owner); if (p?.applicationPreferences) p.applicationPreferences.answers = (p.applicationPreferences.answers || []).filter(r => !same(r)); await put({ profiles }); }
    toast('Forgot that answer', () => put({ applicationPreferences: before.applicationPreferences, profiles: before.profiles }));
  },
  async writeApps(change, message) { const { applications = [] } = await get('applications'); await put({ applications: change(applications) }); if (message) toast(message, () => put({ applications })); },
  async updateApp(id, change, message) {
    const { applications = [] } = await get('applications'), before = clone(applications), e = applications.find(x => x.id === id); if (!e) return;
    change(e); e.updatedAt = new Date().toISOString();
    await put({ applications: applications.filter(x => !x._delete) }); if (message) toast(message, () => put({ applications: before }));
  },
});
// What the window teaches the dock: answers learned across every résumé version.
export function learned(S) {
  const out = [];
  for (const a of S.applicationPreferences?.answers || []) out.push({ ...a, owner: 'global' });
  for (const p of S.profiles) for (const a of p.applicationPreferences?.answers || []) out.push({ ...a, owner: p.id, ownerName: role(p) });
  return out.sort((a, b) => String(b.savedAt || '').localeCompare(String(a.savedAt || '')));
}
export const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const prettyDay = d => { if (!d) return ''; const x = new Date(String(d).slice(0, 10) + 'T12:00:00'); return isNaN(x) ? '' : x.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: x.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
export const monthYear = v => { const m = /^(\d{4})(?:-(\d{2}))?/.exec(v || ''); return m ? (m[2] ? new Date(+m[1], +m[2] - 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : m[1]) : ''; };
export const range = e => [monthYear(e.startDate), e.current ? 'now' : monthYear(e.endDate)].filter(Boolean).join(' – ');
