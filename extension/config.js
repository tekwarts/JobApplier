// Where the optional JobFiller account lives. With these empty, JobFiller runs fully local: no sign-in, sync or hosted AI.
// Fill them from your Supabase project (Settings → API). The anon key is public by design; never put a service key here.
globalThis.ApplyKitConfig = {
  supabaseUrl: 'https://example-ref.supabase.co',      // https://<project-ref>.supabase.co
  supabaseAnonKey: 'preview-only',  // the "anon" / publishable key
  siteUrl: 'https://jobfiller.app',
  storeUrl: 'https://chromewebstore.google.com/',
  // Plans and what they include: extension/plans.js (the server's FREE_AI_APPS… decide what is actually allowed).
};
if (typeof module !== 'undefined') module.exports = globalThis.ApplyKitConfig;
