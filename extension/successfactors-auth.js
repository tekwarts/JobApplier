// Signs in to (or creates) the candidate account on an SAP SuccessFactors career site (career*.sapsf.com/.eu) with the
// saved job-site login. Mirrors workday-auth.js: one sign-in and one create attempt per site per tab session, so a
// wrong password never triggers a lockout, and every failure is reported instead of retried.
(() => {
  const sfHost = /(^|\.)(?:sapsf\.(?:com|eu|cn)|successfactors\.(?:com|eu))$/i;
  const KEY = 'applykit:sf-auth';
  const shown = el => Boolean(el) && !el.disabled && el.getClientRects?.().length > 0 && !el.closest?.('[hidden],[aria-hidden="true"],[inert]');
  const find = (selector, root = document) => [...root.querySelectorAll(selector)].find(shown) || null;
  const text = el => el?.textContent?.replace(/\s+/g, ' ').trim() || '';
  const norm = value => String(value ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch { return {}; } }
  function save(state) { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch {} }
  // Step log for diagnosing a site's flow (this tab's session only; never the password).
  function note(step) { try { const log = JSON.parse(sessionStorage.getItem(KEY + ':log') || '[]'); log.push(new Date().toISOString().slice(11, 19) + ' ' + step); sessionStorage.setItem(KEY + ':log', JSON.stringify(log.slice(-40))); } catch {} }

  function form() {
    const create = find('input[name="fbclc_userName"]');
    if (create) {
      const scope = create.closest('form') || document, q = name => find(`[name="${name}"]`, scope);
      return { mode: 'create', scope, email: create, emailConf: q('fbclc_emailConf'), password: q('fbclc_pwd'), passwordConf: q('fbclc_pwdConf'),
        first: q('fbclc_fName'), last: q('fbclc_lName'), country: q('fbclc_country'), visibility: [...scope.querySelectorAll('input[type="radio"][name="fbclc_searPref"]')].filter(shown),
        terms: find('#dataPrivacyId, a[aria-label^="Terms of Use"]', scope), accepted: scope.querySelector('#fbclc_dpcsId, [name="fbclc_dpcsId"]'),
        submit: q('fbclc_createAccountButton') || [...scope.querySelectorAll('button,input[type="submit"]')].find(b => shown(b) && /^create account$/i.test(text(b) || b.value)) };
    }
    const password = find('input[type="password"][name="password"], input[type="password"]#password');
    const email = password && find('input[name="username"], input#username', password.closest('form') || document);
    if (!password || !email) return null;
    const scope = password.closest('form') || document;
    return { mode: 'signin', scope, email, password,
      submit: [...scope.querySelectorAll('button,input[type="submit"]')].find(b => shown(b) && /^sign in$/i.test(text(b) || b.value)) };
  }
  // Signed-in pages of the site (no login form) mean the earlier sign-in or registration worked: start fresh next time.
  function active() {
    if (!sfHost.test(location.hostname)) return false;
    if (form()) return true;
    const state = load();
    if (Object.keys(state).length) { note('signed in (no login form on this page) → cleared'); save({}); }
    return false;
  }
  // The page SuccessFactors shows right after "Sign Out" is not a request to sign straight back in.
  let signedOutNoted = false;
  const signedOutLanding = () => /[?&]showLogOutMsg=true\b/i.test(location.search);
  // Field errors appear as alerts or as text beside the form ("The email address or password is incorrect").
  function error(scope = document) {
    // SuccessFactors' own boxes: .sysmsg.error / #uiErrorMsg / #dynamicErrorMessages / .rcmValidationMsgArea (field errors).
    const nodes = [...document.querySelectorAll('[role="alert"], .sysmsg.error, #uiErrorMsg, #dynamicErrorMessages, .rcmValidationMsgArea, #signIn_EmailError, #signIn_PasswordError, .sfMessageError, .errorMessage, [class*="errorMessage"], [class*="error-message"], #errorMsg, .global-error')].filter(shown);
    return nodes.map(text).filter(t => t && t.length < 400).join(' ');
  }
  function setValue(el, value) {
    if (!el) return;
    el.focus?.();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) setter.call(el, value); else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new FocusEvent('blur')); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  }
  function selectCountry(select, country) {
    if (!select || !country || select.value) return Boolean(select?.value);
    const want = norm(country), aliases = { 'united states': ['united states', 'usa', 'united states of america', 'us'], 'united kingdom': ['united kingdom', 'uk', 'great britain'] }[want] || [want];
    const option = [...select.options].find(o => aliases.includes(norm(o.text)) || aliases.includes(norm(o.value)));
    if (!option) return false;
    select.value = option.value; select.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  // The data-privacy statement opens in a dialog whose Accept button records consent in a hidden field.
  async function acceptTerms(current) {
    if (!current.terms || current.accepted?.value) return true;
    current.terms.click();
    for (let i = 0; i < 24; i++) {
      await wait(250);
      const dialogs = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], dialog[open], .sfDialogBox, [class*="dialog"], [class*="Dialog"]')].filter(shown);
      const button = dialogs.flatMap(d => [...d.querySelectorAll('button, input[type="button"], input[type="submit"], a[role="button"]')])
        .find(b => shown(b) && /^(?:i )?(?:accept|agree)(?: (?:and|&) (?:continue|close))?$/i.test(text(b) || b.value || ''));
      if (button) { button.click(); await wait(400); return !current.accepted || Boolean(current.accepted.value) || !shown(button); }
    }
    return false;
  }
  async function outcome(mode) {
    for (let i = 0; i < 40; i++) {
      await wait(250);
      const message = error(); if (message) return { error: message };
      const current = form(); if (!current || current.mode !== mode) return { done: true };
    }
    return { error: 'The site did not respond.' };
  }
  const signInLink = () => [...document.querySelectorAll('a,button')].find(el => shown(el) && /^(?:please )?sign in$/i.test(text(el)));
  // Opens the other form (sign in ⇄ create) and waits for it. Loading a new page ends this script; until then no other
  // run may act on the old form (it would give up or fill the wrong one).
  async function goTo(link, mode) { link.click(); for (let i = 0; i < 32; i++) { await wait(250); const now = form(); if (now && now.mode === mode) return true; } return false; }
  const createLink = () => [...document.querySelectorAll('a,button')].find(el => shown(el) && /^(?:create (?:an )?account|register|new user)/i.test(text(el)));

  async function run(request, onStatus = () => {}) {
    if (!sfHost.test(location.hostname)) return '';
    const state = load();
    if (state.stopped) return state.stopped;
    const current = form(); if (!current) return '';
    if (!(current.mode === 'signin' && signedOutLanding() && !state.signin)) note(`run on ${current.mode} page; state ${JSON.stringify(state)}`);
    const login = await request({ type: 'application:site-credentials' });
    if (login?.reason === 'signin') return ''; // signed out of JobFiller: the dock asks to sign in instead
    if (!login?.password || !login.email) return 'SuccessFactors sign-in: save your job-site email and password in JobFiller → Profiles & resumes → Job-site account to sign in or register automatically.';

    if (current.mode === 'signin') {
      if (signedOutLanding() && !state.signin) { if (!signedOutNoted) { signedOutNoted = true; note('signed-out page: not signing back in'); } return ''; }
      // A server-side reload after a failed sign-in shows the form again with the error: report it once, never retry.
      if (state.signin) {
        // SuccessFactors reloads the page after a failed sign-in. Still on the sign-in form after JobFiller's one attempt
        // means the login was not accepted: with auto-create on, an unknown account is created next (once).
        const message = error() || 'The site did not accept the saved email and password.';
        if (login.autoCreate && !state.createSubmitted && !state.createTried && createLink() && !/locked|too many|disabled|suspended/i.test(message)) { state.createTried = true; state.create = false; save(state); note('sign-in page again (' + message + ') → Create an account'); await goTo(createLink(), 'create'); return ''; }
        state.stopped = `SuccessFactors sign-in failed: ${message} Finish signing in yourself. JobFiller won't try again on this site in this tab.`; save(state); return state.stopped; }
      state.signin = true; save(state); onStatus('WORKDAY_SIGNING_IN');
      setValue(current.email, login.email); setValue(current.password, login.password);
      await wait(250);
      if (!current.submit) { state.stopped = 'JobFiller filled your login but could not find the Sign In button. Click it yourself.'; save(state); return state.stopped; }
      note('sign-in submitted'); current.submit.click();
      const result = await outcome('signin'); note('sign-in result: ' + JSON.stringify(result));
      if (result.done) { save({ ...load(), signedIn: true }); return ''; }
      const unknown = /incorrect|invalid|not (?:found|recogni[sz]ed|registered|exist)|doesn.t exist|no account|unknown/i.test(result.error);
      if (login.autoCreate && !state.createSubmitted && !state.createTried && unknown && createLink()) { state.createTried = true; state.create = false; save(state); note('sign-in rejected → Create an account'); await goTo(createLink(), 'create'); return ''; }
      state.stopped = `SuccessFactors sign-in failed: ${result.error} Finish signing in yourself. JobFiller won't try again on this site in this tab.`; save(state); return state.stopped;
    }

    if (state.create) return '';
    // The registration page may open for someone who already has an account here: try signing in first.
    if (!state.signin && !state.triedSignIn && signInLink()) {
      state.triedSignIn = true; save(state); note('registration page → Please sign in first');
      // Filling the registration form while the sign-in page loads would mark it done, and the account would never be
      // created after a rejected sign-in. Only a site that stays here gets it filled.
      if (await goTo(signInLink(), 'signin')) return '';
      note('still on the registration page → filling it');
    }
    const current2 = form(); if (!current2 || current2.mode !== 'create') return '';
    Object.assign(current, current2);
    const selection = await request({ type: 'application:auto-profile' }).catch(() => null);
    const profile = selection?.profile || {}, preferences = selection?.preferences || {};
    state.create = true; save(state); onStatus('WORKDAY_CREATING_ACCOUNT'); note('filling the registration form');
    setValue(current.email, login.email); setValue(current.emailConf, login.email);
    setValue(current.password, login.password); setValue(current.passwordConf, login.password);
    if (current.first && !current.first.value) setValue(current.first, profile.firstName || '');
    if (current.last && !current.last.value) setValue(current.last, profile.lastName || '');
    selectCountry(current.country, profile.country || preferences.location?.country);
    // Profile visibility follows the talent-pool preference: wider consideration when it is on.
    if (current.visibility.length && !current.visibility.some(r => r.checked)) {
      const wide = preferences.employment?.talentPool !== false;
      const pick = current.visibility.find(r => wide ? /worldwide|all/i.test(r.getAttribute('aria-label') || r.value) : /only this|specific/i.test(r.getAttribute('aria-label') || ''));
      pick?.click();
    }
    const notes = [];
    if (current.terms && !current.accepted?.value) {
      if (preferences.automatic?.autoConsent === true) { if (!await acceptTerms(current)) notes.push('accept the data privacy statement'); }
      else notes.push('read and accept the data privacy statement');
    }
    if (!login.autoCreate || notes.length) {
      state.stopped = `SuccessFactors account form filled${notes.length ? ': ' + notes.join(', ') + ',' : '.'} then click Create Account.${!login.autoCreate ? ' (Automatic account creation is off in JobFiller.)' : ''}`;
      save(state); return state.stopped;
    }
    await wait(300);
    if (!current.submit) { state.stopped = 'JobFiller filled the account form but could not find Create Account. Click it yourself.'; save(state); return state.stopped; }
    state.createSubmitted = true; save(state); note('Create Account clicked'); current.submit.click();
    const result = await outcome('create'); note('create result: ' + JSON.stringify(result));
    if (result.done) { save({ created: true }); return /verify|activation|confirm your/i.test(document.body.innerText || '') ? 'SuccessFactors account created. Open the confirmation email if the site asks, then continue.' : ''; }
    const exists = /already|exists|in use|registered/i.test(result.error);
    state.stopped = exists ? 'This site already has an account for your email, but the saved password was not accepted. Sign in or reset the password yourself.'
      : `SuccessFactors account creation failed: ${result.error} Fix it on the page (for example, a password that meets the site's rules). JobFiller won't try again on this site in this tab.`;
    save(state); return state.stopped;
  }
  function reset() { try { sessionStorage.removeItem(KEY); } catch {} }
  const api = { active, run, reset, form };
  globalThis.ApplyKitSuccessFactorsAuth = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
