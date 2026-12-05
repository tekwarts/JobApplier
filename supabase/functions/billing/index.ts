// Stripe Checkout and the Customer Portal. body: { action: 'checkout' } (Premium, a monthly subscription) or
// { action: 'portal' } (manage or cancel Premium, see receipts).
import Stripe from 'npm:stripe@17.7.0';
import { admin, cors, json, userOf } from '../_shared/common.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);
const SITE = Deno.env.get('SITE_URL') || 'https://jobfiller.app';
const PRICE = Deno.env.get('STRIPE_PRICE_PREMIUM_MONTH');

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const user = await userOf(req);
  if (!user) return json({ error: 'Sign in to JobFiller again.' }, 401);
  const { action } = await req.json().catch(() => ({}));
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
  if (account?.plan === 'pro') return json({ error: 'You are already on Premium.' }, 409);
  if (!PRICE) return json({ error: 'Premium is not available yet.' }, 503);
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription', customer, client_reference_id: user.id, allow_promotion_codes: true,
    line_items: [{ price: PRICE, quantity: 1 }], subscription_data: { metadata: { interval: 'month' } },
    success_url: `${SITE}/thanks.html?plan=premium`, cancel_url: `${SITE}/#pricing`,
  });
  return json({ url: session.url });
});
