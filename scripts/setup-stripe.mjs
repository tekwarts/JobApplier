#!/usr/bin/env node
// Creates (or finds) everything JobFiller needs in a Stripe account, then stores the IDs as Supabase function secrets.
// Safe to run again: prices are found by lookup key, the webhook by URL, the portal by its headline.
//
//   node scripts/setup-stripe.mjs --project <supabase-ref>                 # the Stripe CLI's active account (sandbox)
//   node scripts/setup-stripe.mjs --project <supabase-ref> --live --i-mean-live   # LIVE money: needs both flags
//
// Uses the Stripe CLI's login (`stripe login`, `stripe switch`) and the Supabase CLI's login. STRIPE_SECRET_KEY itself
// is not set here: paste the account's secret key in the Supabase dashboard (Edge Functions → Secrets), so it never
// passes through a terminal or chat.
import { execFileSync } from 'node:child_process';

const arg = n => process.argv.includes(n);
const val = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const project = val('--project'), live = arg('--live');
if (!/^[a-z0-9]{20}$/.test(project)) { console.error('Usage: node scripts/setup-stripe.mjs --project <supabase-ref> [--live --i-mean-live]'); process.exit(1); }
if (live && !arg('--i-mean-live')) { console.error('--live changes the LIVE Stripe account (real money). Add --i-mean-live to confirm.'); process.exit(1); }

const stripe = (...a) => {
  const out = execFileSync('stripe', [...a, ...(live ? ['--live'] : [])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return JSON.parse(out.slice(out.indexOf('{')));
};
const check = o => { if (o.livemode !== live) { console.error(`Stopped: expected livemode=${live}, Stripe returned ${o.livemode}.`); process.exit(1); } return o; };

const PLANS = [
  { key: 'jobfiller_premium_month', product: 'JobFiller Premium', amount: 599, interval: 'month', nickname: 'Premium monthly', secret: 'STRIPE_PRICE_PREMIUM_MONTH',
    description: '2,000 JobFiller AI responses a month and unlimited profiles. Autofill and submission stay free.' },
];
const EVENTS = ['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted'];
const hook = `https://${project}.supabase.co/functions/v1/stripe-webhook`;
console.log(`Stripe ${live ? 'LIVE' : 'test/sandbox'} → Supabase ${project}`);

// Prices (and their products)
const found = Object.fromEntries((stripe('prices', 'list', '--limit', '20', ...PLANS.flatMap(p => ['-d', `lookup_keys[]=${p.key}`])).data || []).map(p => [p.lookup_key, check(p)]));
const products = {}, secrets = {};
for (const p of PLANS) {
  let price = found[p.key];
  if (!price) {
    let product = products[p.product];
    if (!product) {
      const existing = stripe('products', 'search', '--query', `name:'${p.product}' AND active:'true'`).data?.[0];
      product = products[p.product] = existing ? check(existing).id : check(stripe('products', 'create', '--name', p.product, ...(p.description ? ['--description', p.description] : []))).id;
    }
    price = check(stripe('prices', 'create', '--product', product, '--unit-amount', String(p.amount), '--currency', 'usd', '--lookup-key', p.key, '--nickname', p.nickname,
      ...(p.interval ? ['-d', `recurring[interval]=${p.interval}`] : [])));
    console.log(`  + ${p.nickname}: ${price.id}`);
  } else console.log(`  ✓ ${p.nickname}: ${price.id}`);
  products[p.product] = price.product; secrets[p.secret] = price.id;
}

// Webhook
const hooks = stripe('webhook_endpoints', 'list', '--limit', '100').data || [];
let endpoint = hooks.find(h => h.url === hook);
if (!endpoint) {
  endpoint = check(stripe('webhook_endpoints', 'create', '--url', hook, '-d', 'description=JobFiller (Supabase ' + project + ')', ...EVENTS.flatMap(e => ['-d', `enabled_events[]=${e}`])));
  secrets.STRIPE_WEBHOOK_SECRET = endpoint.secret;
  console.log(`  + webhook ${endpoint.id}`);
} else {
  const missing = EVENTS.filter(e => !endpoint.enabled_events.includes(e) && !endpoint.enabled_events.includes('*'));
  if (missing.length) stripe('webhook_endpoints', 'update', endpoint.id, ...[...endpoint.enabled_events, ...missing].flatMap(e => ['-d', `enabled_events[]=${e}`]));
  console.log(`  ✓ webhook ${endpoint.id}${missing.length ? ` (added ${missing.join(', ')})` : ''} — its signing secret is already set`);
}

// Customer portal (cancel at period end, card, invoices)
const portals = stripe('billing_portal', 'configurations', 'list', '--limit', '20').data || [];
const portal = portals.find(c => c.is_default && c.features?.subscription_cancel?.enabled);
if (!portal) {
  const c = check(stripe('billing_portal', 'configurations', 'create',
    '-d', 'business_profile[headline]=JobFiller: manage your plan', '-d', 'business_profile[privacy_policy_url]=https://jobfiller.app/privacy', '-d', 'business_profile[terms_of_service_url]=https://jobfiller.app/terms',
    '-d', 'features[subscription_cancel][enabled]=true', '-d', 'features[subscription_cancel][mode]=at_period_end', '-d', 'features[payment_method_update][enabled]=true', '-d', 'features[invoice_history][enabled]=true',
    '-d', 'default_return_url=https://jobfiller.app/account'));
  console.log(`  + portal ${c.id}`);
} else if (portal.features?.subscription_update?.enabled) {
  // The old Pro monthly ↔ yearly switch has no Premium counterpart.
  stripe('billing_portal', 'configurations', 'update', portal.id, '-d', 'features[subscription_update][enabled]=false');
  console.log(`  ✓ customer portal (plan switching turned off)`);
} else console.log('  ✓ customer portal');

// Supabase secrets (values never printed)
execFileSync('supabase', ['secrets', 'set', `--remote=${project}`, '--yes', ...Object.entries(secrets).map(([k, v]) => `${k}=${v}`)], { stdio: ['ignore', 'ignore', 'inherit'] });
console.log(`✓ Set ${Object.keys(secrets).join(', ')} on ${project}. Remaining by hand: STRIPE_SECRET_KEY (dashboard → Edge Functions → Secrets).`);
