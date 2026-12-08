// Admin page environments. Only public values: the Supabase URL, its publishable (anon) key, and the API address.
// The data itself is protected by the API: admin endpoints check the signed-in email against ADMIN_EMAILS.
export const ENVS = {
  dev: { label: 'Dev', supabaseUrl: "https://xxzqoidasnotqfcvyxrr.supabase.co", anonKey: "sb_publishable_3O5EJUfH6D1fS7fAch6ipQ_Xg12alWp", apiUrl: "https://jobfiller-api-dev-805151906531.us-east1.run.app" },
  prod: { label: 'Production', supabaseUrl: "https://bjurduokmkkedwpbbsch.supabase.co", anonKey: "sb_publishable_FshbrMXnXDoHw6YJdqOtyA_71z21PD3", apiUrl: "https://jobfiller-api-prod-805151906531.us-east1.run.app" },
};
