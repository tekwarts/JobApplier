// Keeps accounts.plan in step with the Stripe subscription. Deploy with --no-verify-jwt; Stripe signs each event.
import Stripe from 'npm:stripe@17.7.0';
import { admin } from '../_shared/common.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);
const ACTIVE = new Set(['active', 'trialing', 'past_due']);

Deno.serve(async req => {
  let event: Stripe.Event;
  try { event = await stripe.webhooks.constructEventAsync(await req.text(), req.headers.get('stripe-signature') || '', Deno.env.get('STRIPE_WEBHOOK_SECRET')!); }
  catch { return new Response('Bad signature', { status: 400 }); }
  if (event.type.startsWith('customer.subscription.')) {
    const sub = event.data.object as Stripe.Subscription;
    const pro = event.type !== 'customer.subscription.deleted' && ACTIVE.has(sub.status);
    const renews = sub.items.data[0]?.current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end;
    await admin.from('accounts').update({
      plan: pro ? 'pro' : 'free', stripe_subscription_id: pro ? sub.id : null,
      plan_renews_at: pro && renews ? new Date(renews * 1000).toISOString() : null,
    }).eq('stripe_customer_id', String(sub.customer));
  }
  return new Response('ok');
});
