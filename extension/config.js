// Where the optional ApplyKit account lives. With these empty, ApplyKit runs fully local: no sign-in, sync or hosted AI.
// Fill them from your Supabase project (Settings → API). The anon key is public by design; never put a service key here.
globalThis.ApplyKitConfig = {
  supabaseUrl: 'https://example-ref.supabase.co',      // https://<project-ref>.supabase.co
  supabaseAnonKey: 'preview-only',  // the "anon" / publishable key
  siteUrl: 'https://applykit.app',
  storeUrl: 'https://chromewebstore.google.com/',
  // Shown in the app and on the site; the server's FREE_AI_LIMIT / PRO_AI_LIMIT decide what is actually allowed.
  plans: { free: 30, pro: 1000, proPrice: '$9', proPeriod: 'month' },
};
if (typeof module !== 'undefined') module.exports = globalThis.ApplyKitConfig;
