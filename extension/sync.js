// Cloud sync for signed-in users: profiles, answers, preferences and application history go to the JobFiller account
// (Supabase table sync_items, one row per storage key), résumé files to a private storage folder. Last writer wins per
// key; the very first sync on a device merges lists by id so nothing local or remote is lost. Job-site passwords,
// API keys, tokens and the AI log never leave this browser. Background worker only.
(() => {
  const KEYS = ['profiles', 'selectedProfile', 'applicationPreferences', 'pendingAnswers', 'applications', 'resumeSelections', 'weeklyGoal', 'profilePicks', 'fillTrust'];
  const BY_ID = new Set(['profiles', 'pendingAnswers', 'applications']);
  const store = () => chrome.storage.local;
  const A = () => globalThis.ApplyKitAccount;
  const applied = new Map(); // key → JSON just written from the server, so its change event is not pushed back
  const dirty = new Set();
  let timer = null, running = null;

  const empty = v => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
  // First sync on this device: lists of records are united by id (this device wins on the same id); anything else keeps
  // this device's value when it has one.
  function firstMerge(key, local, remote) {
    if (empty(local)) return remote;
    if (empty(remote)) return local;
    if (BY_ID.has(key) && Array.isArray(local) && Array.isArray(remote)) {
      const ids = new Set(local.map(x => x?.id).filter(Boolean));
      return [...local, ...remote.filter(x => !x?.id || !ids.has(x.id))];
    }
    return local;
  }
  async function enabled() {
    const { accountPrefs = {}, authSession } = await store().get(['accountPrefs', 'authSession']);
    return Boolean(authSession && A()?.configured() && accountPrefs.sync !== false);
  }
  async function meta(patch) {
    const { syncMeta = {} } = await store().get('syncMeta');
    if (!patch) return syncMeta;
    const next = { ...syncMeta, ...patch, stamps: { ...(syncMeta.stamps || {}), ...(patch.stamps || {}) } };
    await store().set({ syncMeta: next });
    return next;
  }
  async function writeLocal(values) {
    for (const [k, v] of Object.entries(values)) applied.set(k, JSON.stringify(v ?? null));
    await store().set(values);
  }
  async function push(keys, token) {
    const local = await store().get(keys), now = new Date().toISOString();
    const rows = keys.filter(k => local[k] !== undefined).map(k => ({ key: k, value: local[k], updated_at: now }));
    if (!rows.length) return;
    const saved = await A().api('/rest/v1/sync_items?on_conflict=user_id,key', { method: 'POST', token, body: rows, headers: { prefer: 'resolution=merge-duplicates,return=representation' } });
    await meta({ stamps: Object.fromEntries((saved || rows).map(r => [r.key, r.updated_at])) });
  }
  async function pull(token) {
    const m = await meta(), first = !m.stamps || !Object.keys(m.stamps).length;
    const heads = await A().api('/rest/v1/sync_items?select=key,updated_at', { token }) || [];
    const newer = heads.filter(h => KEYS.includes(h.key) && (first || !m.stamps[h.key] || h.updated_at > m.stamps[h.key])).map(h => h.key);
    if (newer.length) {
      const rows = await A().api(`/rest/v1/sync_items?select=key,value,updated_at&key=in.(${newer.join(',')})`, { token }) || [];
      const local = await store().get(newer), values = {};
      for (const r of rows) values[r.key] = first ? firstMerge(r.key, local[r.key], r.value) : r.value;
      await writeLocal(values);
      await meta({ stamps: Object.fromEntries(rows.map(r => [r.key, r.updated_at])) });
    }
    // First sync: send everything this device has, including the merged lists.
    if (first) await push(KEYS, token);
  }
  // Résumé files: upload the ones the account lacks, download the ones this device lacks.
  async function resumes(token) {
    const { account } = await store().get('account'), uid = account?.id; if (!uid) return;
    const remote = new Set(((await A().api('/storage/v1/object/list/resumes', { method: 'POST', token, body: { prefix: uid, limit: 1000 } })) || []).map(f => f.name.replace(/\.json$/, '')));
    const local = await ApplyKitResumeStore.list(), have = new Set(local.map(r => r.id)), { syncMeta: { deleted = [] } = {} } = await store().get('syncMeta');
    for (const r of local) if (!remote.has(r.id)) {
      const full = await ApplyKitResumeStore.get(r.id);
      await A().api(`/storage/v1/object/resumes/${uid}/${encodeURIComponent(r.id)}.json`, { method: 'POST', token, body: new Blob([JSON.stringify(full)], { type: 'application/json' }), headers: { 'x-upsert': 'true' } });
    }
    for (const id of remote) if (!have.has(id) && !deleted.includes(id)) {
      const file = await A().api(`/storage/v1/object/authenticated/resumes/${uid}/${encodeURIComponent(id)}.json`, { token });
      try { await ApplyKitResumeStore.save(typeof file === 'string' ? JSON.parse(file) : file); } catch {}
    }
  }
  // One full round: pull what's newer, push what changed here, then the files. Never runs twice at once.
  function now() {
    if (running) return running;
    running = (async () => {
      if (!await enabled()) return { off: true };
      const token = await A().token(); if (!token) return { off: true };
      try {
        await pull(token);
        if (dirty.size) { const keys = [...dirty]; dirty.clear(); await push(keys, token); }
        await resumes(token);
        await meta({ lastSync: Date.now(), error: '' });
        return { synced: true };
      } catch (error) { await meta({ error: error.message }); throw error; }
    })().finally(() => { running = null; });
    return running;
  }
  async function pushSoon() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!dirty.size || !await enabled()) return;
      const token = await A().token(); if (!token) return;
      const keys = [...dirty]; dirty.clear();
      try { await push(keys, token); await resumes(token); await meta({ lastSync: Date.now(), error: '' }); }
      catch (error) { keys.forEach(k => dirty.add(k)); await meta({ error: error.message }); }
    }, 3000);
  }
  function onChanged(changes, area) {
    if (area !== 'local') return;
    let any = false;
    for (const k of KEYS) if (changes[k]) {
      const json = JSON.stringify(changes[k].newValue ?? null);
      if (applied.get(k) === json) { applied.delete(k); continue; }
      dirty.add(k); any = true;
    }
    if (any) pushSoon();
  }
  async function forget(id) {
    const { account, syncMeta = {} } = await store().get(['account', 'syncMeta']);
    await store().set({ syncMeta: { ...syncMeta, deleted: [...new Set([...(syncMeta.deleted || []), id])].slice(-200) } });
    if (!account?.id || !await enabled()) return;
    const token = await A().token(); if (!token) return;
    await A().api('/storage/v1/object/resumes', { method: 'DELETE', token, body: { prefixes: [`${account.id}/${id}.json`] } }).catch(() => {});
  }
  // Removes everything synced to the account (the account itself stays).
  async function wipe() {
    const token = await A().token(), { account } = await store().get('account');
    if (!token || !account?.id) throw new Error('Sign in to JobFiller first.');
    await A().api(`/rest/v1/sync_items?user_id=eq.${account.id}`, { method: 'DELETE', token });
    const files = await A().api('/storage/v1/object/list/resumes', { method: 'POST', token, body: { prefix: account.id, limit: 1000 } }) || [];
    if (files.length) await A().api('/storage/v1/object/resumes', { method: 'DELETE', token, body: { prefixes: files.map(f => `${account.id}/${f.name}`) } });
    await store().set({ accountPrefs: { ...((await store().get('accountPrefs')).accountPrefs || {}), sync: false } });
    await store().remove('syncMeta');
    return { wiped: true };
  }

  const api = { KEYS, now, onChanged, forget, wipe, _: { firstMerge } };
  globalThis.ApplyKitSync = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
