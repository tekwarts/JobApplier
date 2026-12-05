// One place for links and plan numbers. Keep these in step with extension/plans.js and the server's
// FREE_AI_RESPONSES / PREMIUM_AI_RESPONSES (docs/accounts-setup.md).
export const STORE_URL = 'https://chromewebstore.google.com/'; // the listing URL once it's live
export const SUPPORT = 'support@jobfiller.app';
export const PRIVACY = 'privacy@jobfiller.app';
// Autofill and submission are free for everyone. AI is JobFiller's own (no API key) and counted per AI response.
export const PLANS = {
  free: { aiResponses: 50, profiles: 2 },
  premium: { aiResponses: 2000, month: 5.99 },
};
