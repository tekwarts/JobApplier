// Shared by the JobFiller edge functions: CORS, JSON replies, the signed-in user and plan limits.
import { createClient } from 'jsr:@supabase/supabase-js@2';

export const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
// JobFiller AI allowances (keep in step with extension/plans.js and website/src/config.js). Applications per period
// (calendar month; a Sprint Pass's own 30 days), résumé reads per period on paid plans, and a per-application cap on
// requests so one application can't be stretched without end.
const n = (name: string, fallback: number) => Number(Deno.env.get(name) || fallback);
export const LIMITS = { free: n('FREE_AI_APPS', 15), pro: n('PRO_AI_APPS', 150), pass: n('PASS_AI_APPS', 200), cv: n('CV_READS', 30), perApp: n('AI_REQUESTS_PER_APP', 12) };
export const PASS_DAYS = n('PASS_DAYS', 30);

export const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

// The caller's Supabase user from the Authorization bearer token, or null.
export async function userOf(req: Request) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}
