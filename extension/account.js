// The optional JobFiller account: Google sign-in through Supabase Auth (PKCE via chrome.identity), the session's
// refresh, the plan and AI allowance, and calls to the JobFiller server. Runs in the background worker only; pages
// ask for it through account:* messages. Tokens live in chrome.storage.local `authSession` (trusted contexts only);
// the public part (name, email, avatar, plan) is mirrored to `account` for the UI.
(() => {
  const cfg = () => globalThis.ApplyKitConfig || {};
  const configured = () => Boolean(cfg().supabaseUrl && cfg().supabaseAnonKey);
  const store = () => globalThis.chrome?.storage?.local;
  const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  async function pkce() {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    return { verifier, challenge };
  }
  function authorizeUrl(redirect, challenge) {
    const url = new URL('/auth/v1/authorize', cfg().supabaseUrl);
    url.search = new URLSearchParams({ provider: 'google', redirect_to: redirect, code_challenge: challenge, code_challenge_method: 's256', prompt: 'select_account' });
    return url.href;
  }
  async function api(path, { method = 'GET', body, token, headers = {} } = {}) {
    let response;
    try { response = await fetch(new URL(path, cfg().supabaseUrl), { method, headers: { apikey: cfg().supabaseAnonKey, ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body !== undefined && !(body instanceof Blob) ? { 'content-type': 'application/json' } : {}), ...headers }, body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body) }); }
    catch { throw new Error('Could not reach JobFiller. Check your connection.'); }
    const text = await response.text(), data = (() => { try { return text ? JSON.parse(text) : null; } catch { return text; } })();
    if (!response.ok) { const error = new Error(data?.message || data?.error_description || data?.msg || data?.error || `JobFiller request failed (${response.status}).`); error.status = response.status; error.code = data?.error; throw error; }
    return data;
  }
  const publicOf = (session, account = {}) => ({
    id: session.user.id, email: session.user.email || '',
    name: session.user.user_metadata?.full_name || session.user.user_metadata?.name || '', avatar: session.user.user_metadata?.avatar_url || '',
    plan: account.plan || 'free', aiUsed: account.ai_used || 0, cvUsed: account.cv_used || 0, renews: account.plan_renews_at || '', interval: account.plan_interval || '',
    passEnds: account.pass_ends_at || '', checkedAt: Date.now(),
  });
  async function saveSession(raw) {
    const session = { access: raw.access_token, refresh: raw.refresh_token, expires: Date.now() + (Number(raw.expires_in) || 3600) * 1000, user: raw.user };
    const { account } = await store().get('account');
    await store().set({ authSession: session, account: { ...(account || {}), ...publicOf(session, account ? { plan: account.plan, ai_used: account.aiUsed, cv_used: account.cvUsed, plan_renews_at: account.renews, plan_interval: account.interval, pass_ends_at: account.passEnds } : {}) } });
    return session;
  }

  async function signIn() {
    if (!configured()) throw new Error('Accounts are not set up in this build of JobFiller.');
    const { verifier, challenge } = await pkce(), redirect = chrome.identity.getRedirectURL('auth');
    let back;
    try { back = await chrome.identity.launchWebAuthFlow({ url: authorizeUrl(redirect, challenge), interactive: true }); }
    catch (error) { throw new Error(/did not approve|canceled|cancelled|closed/i.test(error.message) ? 'Sign-in was cancelled.' : `Google sign-in failed: ${error.message}`); }
    const params = new URL(back).searchParams, code = params.get('code');
    if (!code) throw new Error(params.get('error_description') || 'Google sign-in did not finish.');
    const session = await saveSession(await api('/auth/v1/token?grant_type=pkce', { method: 'POST', body: { auth_code: code, code_verifier: verifier } }));
    await refreshAccount(session).catch(() => {});
    return state();
  }
  // A valid access token, refreshed a minute before it expires. Null when signed out or the refresh was revoked.
  async function token() {
    if (!configured()) return null;
    const { authSession: s } = await store().get('authSession');
    if (!s?.refresh) return null;
    if (s.expires - Date.now() > 60e3) return s.access;
    try { return (await saveSession(await api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } }))).access; }
    catch (error) { if (error.status === 400 || error.status === 401) await signOut(true); return null; }
  }
  async function refreshAccount() {
    const access = await token(); if (!access) return null;
    const [row] = await api('/rest/v1/accounts?select=plan,ai_used,cv_used,period_start,plan_renews_at,plan_interval,pass_ends_at', { token: access }) || [];
    const { authSession: s, account } = await store().get(['authSession', 'account']);
    // The server rolls periods over on the next AI request; show the fresh numbers already.
    const passOver = row?.plan === 'pass' && !(row.pass_ends_at && Date.parse(row.pass_ends_at) > Date.now());
    const monthOver = row && row.plan !== 'pass' && new Date(row.period_start) < new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const fresh = !row ? row : passOver ? { ...row, plan: 'free', pass_ends_at: null, ai_used: 0, cv_used: 0 } : monthOver ? { ...row, ai_used: 0, cv_used: 0 } : row;
    const next = { ...(account || {}), ...publicOf(s, fresh || {}) };
    await store().set({ account: next });
    return next;
  }
  async function signOut(local = false) {
    const { authSession: s } = await store().get('authSession');
    if (!local && s?.access) await api('/auth/v1/logout', { method: 'POST', token: s.access }).catch(() => {});
    await store().remove(['authSession', 'account', 'syncMeta']);
    return { signedOut: true };
  }
  async function state() {
    const { account, aiSettings = {} } = await store().get(['account', 'aiSettings']);
    const plan = globalThis.ApplyKitPlans?.entitlements(account, configured()) || null;
    return { configured: configured(), account: account || null, hostedAI: Boolean(account) && aiSettings.hosted !== false, plan };
  }
  async function call(fn, body) {
    const access = await token(); if (!access) throw new Error('Sign in to JobFiller first.');
    return api(`/functions/v1/${fn}`, { method: 'POST', token: access, body });
  }
  async function billing(action, { plan = 'pro', interval = 'month' } = {}) {
    const { url } = await call('billing', { action, plan, interval });
    await chrome.tabs.create({ url });
    return { opened: true };
  }
  async function remove() {
    await call('delete-account', {});
    await signOut(true);
    return { deleted: true };
  }
  // What the plan includes right now (extension/plans.js): Free, Pro or a running Sprint Pass; everything when this
  // build has no accounts.
  async function entitlements() {
    const { account } = await store().get('account');
    return globalThis.ApplyKitPlans.entitlements(account, configured());
  }
  // Settings that route ApplyKitAI through the hosted model, or null when the user has their own key, is signed out,
  // or (for résumé reads) is on the free plan.
  async function hostedSettings(ai = {}, task = 'answers') {
    const provider = task === 'cv' && ai.cvProvider ? ai.cvProvider : ai.provider;
    if (provider && String(ai.keys?.[provider] || '').trim()) return null;
    if (ai.hosted === false || ai.answerQuestions === false && task === 'answers') return null;
    if (task === 'cv' && !(await entitlements()).aiResume) return null;
    const access = await token(); if (!access) return null;
    return { provider: 'applykit', cvProvider: '', keys: { applykit: access }, models: {} };
  }

  const api_ = { configured, signIn, signOut, token, refreshAccount, state, entitlements, call, billing, remove, hostedSettings, api, _: { pkce, authorizeUrl, publicOf } };
  globalThis.ApplyKitAccount = api_;
  if (typeof module !== 'undefined') module.exports = api_;
})();
