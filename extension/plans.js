// JobFiller's plans and what each one includes. One place for the extension (background, window, onboarding); the
// server keeps the same numbers in its environment (FREE_AI_RESPONSES / PREMIUM_AI_RESPONSES, see
// docs/accounts-setup.md) and is what enforces the AI allowance. The website shows them from website/src/config.js.
//
// Free for everyone, on every plan: autofill, hands-free filling and submission (Continue on every page, Submit after
// the review), privacy defaults, history, export, backup and sync. Premium adds AI volume and unlimited profiles.
// AI is JobFiller's own (no API key needed); one AI response = one request JobFiller AI answers (a batch of questions
// on a page, or reading one résumé).
(() => {
  const PLANS = {
    free: { id: 'free', name: 'Free', aiResponses: 50, profiles: 2, aiResume: true },
    pro: { id: 'pro', name: 'Premium', aiResponses: 2000, profiles: Infinity, aiResume: true, price: { month: '$5.99' } },
  };
  // Builds without accounts (empty supabaseUrl) run fully local: every feature on, nothing to count.
  const LOCAL = { id: 'local', name: 'Local', aiResponses: 0, profiles: Infinity, aiResume: false };

  // The plan an account is on right now. A Sprint Pass bought before Premium existed counts as Premium until it ends.
  function planOf(account, now = Date.now()) {
    const id = account?.plan;
    if (id === 'pass') return account.passEnds && Date.parse(account.passEnds) > now ? 'pro' : 'free';
    return PLANS[id] ? id : 'free';
  }
  // What the user may do: { id, name, aiResponses, profiles, aiResume }.
  function entitlements(account, configured, now = Date.now()) {
    if (!configured) return { ...LOCAL };
    return { ...PLANS[planOf(account, now)] };
  }
  // Whether one more profile fits the plan. Profiles kept from before stay; only adding is limited.
  const canAddProfile = (ent, count) => count < ent.profiles;

  const api = { PLANS, LOCAL, planOf, entitlements, canAddProfile };
  globalThis.ApplyKitPlans = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
