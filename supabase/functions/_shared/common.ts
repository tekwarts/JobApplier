// Shared by the ApplyKit edge functions: CORS, JSON replies, the signed-in user and plan limits.
import { createClient } from 'jsr:@supabase/supabase-js@2';

export const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
// Hosted AI requests per calendar month. A CV read costs 2, a page of questions 1.
export const LIMITS = { free: Number(Deno.env.get('FREE_AI_LIMIT') || 30), pro: Number(Deno.env.get('PRO_AI_LIMIT') || 1000) };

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
