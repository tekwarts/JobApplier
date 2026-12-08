// Where the optional JobFiller account lives. With these empty, JobFiller runs fully local: no sign-in, sync or hosted AI.
// Fill them from your Supabase project (Settings → API). The anon key is public by design; never put a service key here.
globalThis.ApplyKitConfig = {
  supabaseUrl: 'https://xxzqoidasnotqfcvyxrr.supabase.co',      // https://<project-ref>.supabase.co
  supabaseAnonKey: 'sb_publishable_3O5EJUfH6D1fS7fAch6ipQ_Xg12alWp',  // the "anon" / publishable key
  // The JobFiller API (FastAPI on Cloud Run). Empty: the older Supabase Edge Functions at supabaseUrl/functions/v1.
  apiUrl: 'https://jobfiller-api-dev-805151906531.us-east1.run.app',
  siteUrl: 'https://jobfiller.app',
  storeUrl: 'https://chromewebstore.google.com/',
  // Plans and what they include: extension/plans.js (the server's FREE_AI_APPS… decide what is actually allowed).
};
if (typeof module !== 'undefined') module.exports = globalThis.ApplyKitConfig;
