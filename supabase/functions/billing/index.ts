// Stripe Checkout (upgrade to Pro) and the Customer Portal (manage or cancel). body: { action: 'checkout' | 'portal' }.
import Stripe from 'npm:stripe@17.7.0';
import { admin, cors, json, userOf } from '../_shared/common.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);
const SITE = Deno.env.get('SITE_URL') || 'https://applykit.app';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const user = await userOf(req);
  if (!user) return json({ error: 'Sign in to ApplyKit again.' }, 401);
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
  if (account?.plan === 'pro') return json({ error: 'You are already on Pro.' }, 409);
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription', customer, client_reference_id: user.id, allow_promotion_codes: true,
    line_items: [{ price: Deno.env.get('STRIPE_PRICE_PRO')!, quantity: 1 }],
    success_url: `${SITE}/thanks.html`, cancel_url: `${SITE}/#pricing`,
  });
  return json({ url: session.url });
});
