// Deletes the caller's account and everything JobFiller stored for it: synced data, résumé backups, usage, subscription.
import Stripe from 'npm:stripe@17.7.0';
import { admin, cors, json, userOf } from '../_shared/common.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const user = await userOf(req);
  if (!user) return json({ error: 'Sign in to JobFiller again.' }, 401);
  const { data: account } = await admin.from('accounts').select('stripe_subscription_id').eq('user_id', user.id).single();
  if (account?.stripe_subscription_id && Deno.env.get('STRIPE_SECRET_KEY')) {
    await new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!).subscriptions.cancel(account.stripe_subscription_id).catch(() => {});
  }
  const { data: files } = await admin.storage.from('resumes').list(user.id, { limit: 1000 });
  if (files?.length) await admin.storage.from('resumes').remove(files.map(f => `${user.id}/${f.name}`));
  // Rows in accounts, sync_items and ai_usage go with the user (on delete cascade).
  const { error } = await admin.auth.admin.deleteUser(user.id);
  return error ? json({ error: 'Could not delete the account. Try again.' }, 500) : json({ deleted: true });
});
