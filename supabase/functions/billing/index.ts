// Stripe Checkout and the Customer Portal. body: { action: 'checkout', plan: 'pro', interval: 'month' | 'year' }
// (a subscription), { action: 'checkout', plan: 'pass' } (the Sprint Pass: one payment, 30 days, never renews), or
// { action: 'portal' } (manage or cancel Pro, see receipts).
import Stripe from 'npm:stripe@17.7.0';
import { admin, cors, json, userOf } from '../_shared/common.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);
const SITE = Deno.env.get('SITE_URL') || 'https://jobfiller.app';
const PRICES = {
  month: Deno.env.get('STRIPE_PRICE_PRO_MONTH') || Deno.env.get('STRIPE_PRICE_PRO'),
  year: Deno.env.get('STRIPE_PRICE_PRO_YEAR'),
  pass: Deno.env.get('STRIPE_PRICE_PASS'),
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const user = await userOf(req);
  if (!user) return json({ error: 'Sign in to JobFiller again.' }, 401);
  const { action, plan = 'pro', interval = 'month' } = await req.json().catch(() => ({}));
  const { data: account } = await admin.from('accounts').select('*').eq('user_id', user.id).single();
  let customer = account?.stripe_customer_id;
  if (!customer) {
    customer = (await stripe.customers.create({ email: user.email, metadata: { user_id: user.id } })).id;
    await admin.from('accounts').update({ stripe_customer_id: customer }).eq('user_id', user.id);
  }
  if (action === 'portal') {
    const session = await stripe.billingPortal.sessions.create({ customer, return_url: `${SITE}/account.html` });
    return json({ url: session.url });
  }
  if (account?.plan === 'pro') return json({ error: 'You are already on Pro.' }, 409);
  if (plan === 'pass') {
    if (!PRICES.pass) return json({ error: 'The Sprint Pass is not available yet.' }, 503);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment', customer, client_reference_id: user.id, allow_promotion_codes: true,
      line_items: [{ price: PRICES.pass, quantity: 1 }], metadata: { kind: 'pass' }, payment_intent_data: { metadata: { kind: 'pass' } },
      success_url: `${SITE}/thanks.html?plan=pass`, cancel_url: `${SITE}/#pricing`,
    });
    return json({ url: session.url });
  }
  const price = interval === 'year' ? PRICES.year : PRICES.month;
  if (!price) return json({ error: 'That plan is not available yet.' }, 503);
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription', customer, client_reference_id: user.id, allow_promotion_codes: true,
    line_items: [{ price, quantity: 1 }], subscription_data: { metadata: { interval } },
    success_url: `${SITE}/thanks.html?plan=pro`, cancel_url: `${SITE}/#pricing`,
  });
  return json({ url: session.url });
});
