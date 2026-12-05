// One place for links and plan numbers. Keep these in step with extension/config.js and the server's
// FREE_AI_LIMIT / PRO_AI_LIMIT (docs/accounts-setup.md).
export const STORE_URL = 'https://chromewebstore.google.com/'; // the listing URL once it's live
export const SUPPORT = 'support@jobfiller.app';
export const PRIVACY = 'privacy@jobfiller.app';
// Keep in step with extension/plans.js and the server's FREE_AI_APPS / PRO_AI_APPS / PASS_AI_APPS.
// AI is counted per application: every question on one application counts once.
export const PLANS = {
  free: { aiApps: 15, profiles: 3 },
  pro: { aiApps: 150, month: 12, year: 96 },
  pass: { aiApps: 200, price: 24, days: 30 },
};
