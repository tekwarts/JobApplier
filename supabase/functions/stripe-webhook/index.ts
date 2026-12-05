// Keeps accounts.plan in step with Stripe. Deploy with --no-verify-jwt; Stripe signs each event.
// Pro: the subscription's status (monthly or yearly). Sprint Pass: a paid one-time Checkout adds PASS_DAYS days.
// When Pro ends while a Sprint Pass is still running, the account falls back to the pass, otherwise to Free.
import Stripe from 'npm:stripe@17.7.0';
import { PASS_DAYS, admin } from '../_shared/common.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);
const ACTIVE = new Set(['active', 'trialing', 'past_due']);

Deno.serve(async req => {
  let event: Stripe.Event;
  try { event = await stripe.webhooks.constructEventAsync(await req.text(), req.headers.get('stripe-signature') || '', Deno.env.get('STRIPE_WEBHOOK_SECRET')!); }
  catch { return new Response('Bad signature', { status: 400 }); }
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.mode === 'payment' && s.metadata?.kind === 'pass' && s.payment_status === 'paid' && s.customer) {
      const { error } = await admin.rpc('grant_pass', { customer: String(s.customer), days: PASS_DAYS });
      if (error) return new Response('Retry', { status: 500 });
    }
  }
  if (event.type.startsWith('customer.subscription.')) {
    // Events can arrive out of order ("created · incomplete" after "updated · active"), so read the subscription's
    // current state from Stripe instead of trusting the event's copy.
    const sent = event.data.object as Stripe.Subscription;
    const sub = await stripe.subscriptions.retrieve(sent.id).catch(() => sent);
    const pro = sub.status !== 'canceled' && ACTIVE.has(sub.status);
    const item = sub.items.data[0];
    const renews = item?.current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end;
    const { data: row } = await admin.from('accounts').select('pass_ends_at').eq('stripe_customer_id', String(sub.customer)).maybeSingle();
    const passLeft = row?.pass_ends_at && Date.parse(row.pass_ends_at) > Date.now();
    const { error } = await admin.from('accounts').update({
      plan: pro ? 'pro' : passLeft ? 'pass' : 'free', stripe_subscription_id: pro ? sub.id : null,
      plan_interval: pro ? (item?.price?.recurring?.interval === 'year' ? 'year' : 'month') : null,
      plan_renews_at: pro && renews ? new Date(renews * 1000).toISOString() : null,
    }).eq('stripe_customer_id', String(sub.customer));
    if (error) return new Response('Retry', { status: 500 });
  }
  return new Response('ok');
});
