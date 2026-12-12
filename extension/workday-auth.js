// Signs in to (or creates) the candidate account on a Workday careers site with the user's saved login.
// One sign-in and one create attempt per site per tab session, so a wrong password never triggers lockout.
(() => {
  const workdayHost = /(^|\.)myworkday(jobs|site)\.com$/i;
  const KEY = 'applykit:workday-auth';
  const shown = el => Boolean(el) && !el.disabled && el.getClientRects?.().length > 0 && !el.closest?.('[hidden],[aria-hidden="true"],[inert]');
  const find = (selector, root = document) => [...root.querySelectorAll(selector)].find(shown) || null;
  const auto = id => find(`[data-automation-id="${id}"]`);
  const text = el => el?.textContent?.replace(/\s+/g, ' ').trim() || '';
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  // "Verify your account" is not a wrong password: the login is right but the email link was never opened.
  // It must not lock this tab out, or the password is never filled again after the user verifies.
  const verifyNeeded = /verify your (?:email|account)|verification (?:email|link|required)|(?:account|email) (?:is )?not (?:yet )?verified|activate your account|confirm your (?:email|account)/i;
  const VERIFY = 'Workday needs this account verified first. Open the verification email from Workday (check spam, or use "Resend Account Verification" on this page), then reload this page and JobFiller will sign in again.';
  // After a verification prompt, one new sign-in attempt is allowed per page load (the user reloads after verifying).
  let retriedThisLoad = false;
  // Hard limits that a "success" never resets: sign-in submissions per tab, and one account creation per site for 30
  // days across tabs. Workday tenants that hide existing accounts accept a second Create Account silently, so
  // without this a site that wants email verification would loop sign in → create → sign in.
  const COUNT = 'applykit:workday-auth-count', CREATED = 'applykit:workday-created', MAX_SIGNINS = 4;
  function counts() { try { return JSON.parse(sessionStorage.getItem(COUNT) || '{}'); } catch { return {}; } }
  function bump(kind) { const c = counts(); c[kind] = (c[kind] || 0) + 1; try { sessionStorage.setItem(COUNT, JSON.stringify(c)); } catch {} return c[kind]; }
  function createdHere() { try { return Date.now() - Number(localStorage.getItem(CREATED) || 0) < 30 * 864e5; } catch { return false; } }
  function markCreated() { try { localStorage.setItem(CREATED, String(Date.now())); } catch {} }
  const CREATED_VERIFY = 'JobFiller created your Workday account on this site, but Workday won\'t sign it in yet. Open the "verify your account" email from Workday (check spam), then reload this page and JobFiller will sign in.';
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch { return {}; } }
  function save(state) { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch {} }

  function form() {
    const password = find('input[data-automation-id="password"]') || find('input[type="password"]:not([data-automation-id="verifyPassword"])');
    if (!password) return null;
    const scope = password.closest('[role="dialog"],form,[data-automation-id="signInContent"],[data-automation-id="createAccountContent"],main') || document;
    const email = find('input[data-automation-id="email"]', scope) || find('input[type="email"],input[autocomplete="email"],input[autocomplete="username"]', scope);
    if (!email) return null;
    const verify = find('input[data-automation-id="verifyPassword"]', scope);
    // Workday marks the real submit button aria-hidden and overlays it with a "click_filter" element.
    const id = verify ? 'createAccountSubmitButton' : 'signInSubmitButton', label = verify ? /^create account$/i : /^sign in$/i;
    const submit = [...scope.querySelectorAll(`[data-automation-id="${id}"]`)].find(b => b.getClientRects().length > 0)
      || [...scope.querySelectorAll('button')].find(b => shown(b) && label.test(text(b)));
    return { mode: verify ? 'create' : 'signin', scope, email, password, verify, submit, terms: find('input[data-automation-id="createAccountCheckbox"]', scope) };
  }
  // Newer tenants show Google/LinkedIn/"Sign in with email" first; the email form appears after that click.
  const emailEntry = () => auto('SignInWithEmailButton') || [...document.querySelectorAll('button')].find(b => shown(b) && /^sign in with email$/i.test(text(b))) || null;
  const active = () => workdayHost.test(location.hostname) && Boolean(form() || emailEntry());
  function error() {
    return [...document.querySelectorAll('[data-automation-id="errorMessage"],[data-automation-id="inputAlert"],[role="alert"]')].filter(shown).map(text).filter(Boolean).join(' ');
  }
  function setValue(el, value) {
    el.focus();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) setter.call(el, value); else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true }));
    el.blur();
  }
  // Workday overlays its buttons with a transparent "click_filter" element that receives the real click.
  function press(button) {
    const target = [...(button?.parentElement?.querySelectorAll(':scope > [data-automation-id="click_filter"]') || [])].find(shown) || button;
    if (!target) return false;
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, composed: true }));
    target.click();
    return true;
  }
  async function outcome(mode) {
    for (let i = 0; i < 40; i++) {
      await wait(250);
      const message = error(); if (message) return { error: message };
      const current = form(); if (!current) return { done: true };
      if (current.mode !== mode) return { switched: true };
    }
    return { error: 'Workday did not respond to the sign-in request.' };
  }
  async function attempt(current, login) {
    setValue(current.email, login.email);
    setValue(current.password, login.password);
    if (current.verify) setValue(current.verify, login.password);
    if (current.terms && !current.terms.checked) current.terms.click();
    await wait(300);
    if (!press(current.submit)) return { error: `JobFiller could not find Workday's ${current.mode === 'create' ? 'Create Account' : 'Sign In'} button.` };
    return outcome(current.mode);
  }
  // Returns a short status message for the floating panel, or '' when there was nothing to do.
  async function run(request, onStatus = () => {}) {
    if (!workdayHost.test(location.hostname)) return '';
    const state = load();
    if (state.stopped) return state.stopped;
    if (!form() && !emailEntry()) return '';
    const login = await request({ type: 'application:workday-credentials' });
    if (login?.reason === 'signin') return ''; // signed out of JobFiller: the dock asks to sign in instead
    if (!login?.password || !login.email) return 'Workday sign-in: save your Workday email and password in JobFiller → Profiles & resumes to sign in automatically.';
    if (!form()) {
      press(emailEntry());
      for (let i = 0; i < 20 && !form(); i++) await wait(250);
    }
    const current = form(); if (!current) return '';
    const retry = state.verify && !retriedThisLoad;
    if (current.mode === 'signin') {
      // After Create Account, Workday sends the new candidate to Sign In: that gets its own one attempt.
      const afterCreate = state.create && !state.signinAfterCreate;
      if (state.signin && !retry && !afterCreate) return state.verify ? VERIFY : 'JobFiller already tried signing in on this page. Sign in yourself; JobFiller fills the application after that.';
      if (counts().signin >= MAX_SIGNINS) { state.stopped = createdHere() ? CREATED_VERIFY : 'Workday sign-in didn\'t go through after several tries. Finish signing in yourself. JobFiller won\'t try again on this site in this tab.'; save(state); return state.stopped; }
      retriedThisLoad = true;
      state.signin = true; if (afterCreate) state.signinAfterCreate = true; save(state); onStatus('WORKDAY_SIGNING_IN');
      bump('signin');
      const result = await attempt(current, login);
      // Only failures are remembered: later sign-in pages (Apply Manually, after signing out) must fill again.
      if (result.done) { save({}); return ''; }
      if (result.switched) return '';
      if (verifyNeeded.test(result.error)) { state.verify = true; save(state); return VERIFY; }
      // An unknown login on this tenant usually means the account has not been created yet.
      const link = auto('createAccountLink') || [...document.querySelectorAll('button,a')].find(el => shown(el) && /^create account$/i.test(text(el)));
      // Already created on this site: the account is there but not usable yet (unverified), so creating again is pointless.
      if (createdHere()) { state.verify = true; save(state); return CREATED_VERIFY; }
      if (login.autoCreate && !state.create && link && /wrong|incorrect|invalid|not (?:found|recogni[sz]ed|exist)|doesn.t exist|no account/i.test(result.error)) { press(link); return ''; }
      state.stopped = `Workday sign-in failed: ${result.error} Finish signing in yourself. JobFiller won't try again on this site in this tab.`; save(state); return state.stopped;
    }
    if (state.create) return '';
    // One account creation per site: on a later Create Account page, sign in instead (or explain verification).
    if (createdHere() || counts().create >= 1) {
      const toSignIn = auto('signInLink') || [...document.querySelectorAll('button,a')].find(el => shown(el) && /^sign in$/i.test(text(el)) && el.getAttribute('aria-hidden') !== 'true');
      if (toSignIn && (state.toSignIn || 0) < 2 && (counts().signin || 0) < MAX_SIGNINS) { state.toSignIn = (state.toSignIn || 0) + 1; save(state); press(toSignIn); return ''; }
      state.stopped = CREATED_VERIFY; save(state); return state.stopped;
    }
    // Pages such as Apply Manually open on Create Account; an existing account should sign in instead.
    const signInFirst = auto('signInLink') || [...document.querySelectorAll('button,a')].find(el => shown(el) && /^sign in$/i.test(text(el)) && !el.closest('[data-automation-id="click_filter"]') && el.getAttribute('aria-hidden') !== 'true');
    if ((!state.signin || retry) && signInFirst && (state.toSignIn || 0) < 2) { state.toSignIn = (state.toSignIn || 0) + 1; save(state); press(signInFirst); return ''; }
    // The account exists but is unverified: creating it again would only fail with "already exists".
    if (state.verify) return VERIFY;
    if (!login.autoCreate) { state.stopped = 'Workday shows Create Account. Automatic account creation is off in JobFiller, so create it yourself.'; save(state); return state.stopped; }
    state.create = true; save(state); onStatus('WORKDAY_CREATING_ACCOUNT');
    // Marked before pressing: Workday often loads a new page right after Create Account, ending this script.
    bump('create'); markCreated();
    const result = await attempt(current, login);
    if (result.switched) return '';
    if (result.done) {
      save({ create: true });
      await wait(500);
      if (/verify your (?:email|account)|verification (?:email|link|code)|confirm your (?:email|account)/i.test(document.body.innerText || '')) return 'Workday account created. Check your email and open the verification link, then come back to this page.';
      return '';
    }
    const signIn = auto('signInLink') || [...document.querySelectorAll('button,a')].find(el => shown(el) && /^sign in$/i.test(text(el)));
    const exists = /already|exists|in use|registered/i.test(result.error);
    if (exists && !state.signin && signIn) { press(signIn); return ''; }
    if (exists) { state.stopped = 'Workday already has an account for this email, but it rejected the saved password. Sign in yourself or reset the password, then update it in JobFiller. JobFiller won\'t try again on this site in this tab.'; save(state); return state.stopped; }
    try { localStorage.removeItem(CREATED); } catch {}
    state.stopped = `Workday account creation failed: ${result.error} Fix it on the page (for example, a password that meets the site's rules). JobFiller won't try again on this site in this tab.`; save(state); return state.stopped;
  }
  function reset() { try { sessionStorage.removeItem(KEY); } catch {} }
  // Workday loads the next page right after a successful Sign In, so the attempt can't be confirmed on its own page and
  // its mark would stay for the tab: a later sign-in page (signed out, session expired) would then be skipped silently.
  // A Workday page with no sign-in form after an attempt that did not fail means it worked: forget the attempt. Failures
  // (stopped, verification needed) and the account-creation mark stay. Hard limits (counts) are untouched.
  function settle() {
    if (!workdayHost.test(location.hostname)) return;
    const state = load(); if (!state.signin || state.stopped || state.verify) return;
    if (form() || emailEntry()) return;
    save(state.create ? { create: true } : {});
  }
  // The user asked to create the account again: forget this site's creation and this tab's attempts (still capped).
  function forget() { try { sessionStorage.removeItem(KEY); sessionStorage.removeItem(COUNT); localStorage.removeItem(CREATED); } catch {} retriedThisLoad = false; }
  const api = { active, run, reset, forget, form, settle };
  globalThis.ApplyKitWorkdayAuth = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
