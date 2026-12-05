// ApplyKit's plans and what each one includes. One place for the extension (background, window, onboarding); the
// server keeps the same numbers in its environment (FREE_AI_APPS…, see docs/accounts-setup.md) and is what enforces
// the AI allowance. The website shows them from website/src/config.js.
//
// Never on a paid plan: autofill (it runs in the browser), "you press Submit", privacy defaults, history and export,
// backup and sync, and AI with your own API key. Paid plans add hosted AI volume, more profiles, AI résumé reading
// and Workday's "fill every step".
(() => {
  const PLANS = {
    free: { id: 'free', name: 'Free', aiApps: 15, profiles: 3, aiResume: false, everyStep: false },
    pro: { id: 'pro', name: 'Pro', aiApps: 150, profiles: Infinity, aiResume: true, everyStep: true, price: { month: '$12', year: '$96', yearPerMonth: '$8' } },
    pass: { id: 'pass', name: 'Sprint Pass', aiApps: 200, profiles: Infinity, aiResume: true, everyStep: true, price: '$24', days: 30 },
  };
  // Builds without accounts (empty supabaseUrl) run fully local: every feature on, nothing to count.
  const LOCAL = { id: 'local', name: 'Local', aiApps: 0, profiles: Infinity, aiResume: true, everyStep: true };

  // The plan an account is on right now: a Sprint Pass past its end date is Free again.
  function planOf(account, now = Date.now()) {
    const id = account?.plan;
    if (id === 'pass' && !(account.passEnds && Date.parse(account.passEnds) > now)) return 'free';
    return PLANS[id] ? id : 'free';
  }
  // What the user may do: { id, name, aiApps, profiles, aiResume, everyStep }.
  function entitlements(account, configured, now = Date.now()) {
    if (!configured) return { ...LOCAL };
    return { ...PLANS[planOf(account, now)] };
  }
  // Whether one more profile fits the plan. Profiles kept from before stay; only adding is limited.
  const canAddProfile = (ent, count) => count < ent.profiles;

  // The key one application is counted under: a hash of its page address (origin and path; Workday's multi-step
  // flow keeps one key for all its steps). Only the hash reaches the server, never the address.
  async function appKey(url) {
    let u; try { u = new URL(url); } catch { return ''; }
    const path = u.pathname.replace(/\/(apply|application)(\/.*)?$/i, '/$1').replace(/\/+$/, '').toLowerCase();
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(u.origin.toLowerCase() + path)));
    return [...bytes.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  const api = { PLANS, LOCAL, planOf, entitlements, canAddProfile, appKey };
  globalThis.ApplyKitPlans = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
