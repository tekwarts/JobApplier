// One place for links and plan numbers. Keep these in step with extension/plans.js and the server's
// FREE_AI_RESPONSES / PREMIUM_AI_RESPONSES (docs/accounts-setup.md).
export const STORE_URL = 'https://chromewebstore.google.com/detail/jobfiller-autofill-job-ap/hdpahhemnneghejklmcdcbbgbkjbdimn';
// JobFiller's extension ids: the Chrome Web Store one, then the unpacked development build. The welcome page asks each
// whether it's installed (externally_connectable), so the extension can open a plain jobfiller.app/welcome.
export const EXTENSION_IDS = ['hdpahhemnneghejklmcdcbbgbkjbdimn', 'khapojhdjleopeoleapdokdocjngncom'];
export const SUPPORT = 'support@jobfiller.app';
export const PRIVACY = 'privacy@jobfiller.app';
// Autofill and submission are free for everyone. AI is JobFiller's own (no API key) and counted per AI response.
export const PLANS = {
  free: { aiResponses: 50, profiles: 2 },
  premium: { aiResponses: 2000, month: 5.99 },
};
