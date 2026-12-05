# JobFiller launch checklist

Two environments, kept apart so test money and real money never mix:

| | Development (now) | Production (launch) |
|---|---|---|
| Supabase project | `jobfiller-dev` · `xxzqoidasnotqfcvyxrr` | `jobfiller` · new project |
| Stripe | sandbox **JobFiller Dev** `acct_1UjM3hPc45ToNOpz` (test cards only) | live account **JobFiller** `acct_1UjKPFBMHYrlyHbY` |
| Extension build | `npm run package` (uses `extension/config.js`) | `npm run package:prod` (uses `deploy/prod.json`) |
| Website | https://jobfiller.app (Vercel project `jobfiller`) | same |

Secrets (Stripe secret key, OpenAI key, Google client secret, database password) are never typed into a terminal or
chat: paste them in the Supabase / Google dashboards. The database password lives only in macOS Keychain.

## Development — done

- [x] Website on Vercel at jobfiller.app, `www` redirects to the bare domain.
- [x] Supabase `jobfiller-dev`: migrations, four functions (ai, billing, stripe-webhook, delete-account), sign-in redirect URLs.
- [x] Google sign-in (Google Cloud project **JobFiller**, consent screen in Testing).
- [x] Stripe sandbox: prices, webhook, customer portal (`node scripts/setup-stripe.mjs --project xxzqoidasnotqfcvyxrr`).
- [x] Tested end to end: Google sign-in → Upgrade → test card → Pro shown in the extension → Manage billing.
- [x] Store images in `docs/store/`, listing text in `docs/web-store.md`.
- [x] Packaging: `npm run package` builds, tests, scans for secrets and zips to `dist/`.

## Development — to do

- [ ] **OPENAI_API_KEY** — Supabase → `jobfiller-dev` → Edge Functions → Secrets → add `OPENAI_API_KEY`
      (https://supabase.com/dashboard/project/xxzqoidasnotqfcvyxrr/functions/secrets). Optional: `OPENAI_MODEL` to use a
      model other than `chatgpt-6-luna`. Then test: in the extension, signed in, read a résumé with JobFiller AI.
- [ ] Run `node scripts/setup-stripe.mjs --project xxzqoidasnotqfcvyxrr` (creates the $5.99 Premium price, sets
      `STRIPE_PRICE_PREMIUM_MONTH`), `supabase db push` and `supabase functions deploy ai billing stripe-webhook`.
- [ ] Test buying and cancelling Premium in the sandbox.

## Production — in this order

1. **Supabase project** `jobfiller` (Pro plan recommended for no pausing and daily backups):
   ```sh
   supabase projects create jobfiller --org-id kzbfqqhfxjspjanlcueq --region us-east-1 --db-password "<from Keychain>"
   supabase link --project-ref <prod-ref>
   supabase db push --remote
   supabase functions deploy ai billing stripe-webhook delete-account --use-api
   supabase secrets set SITE_URL=https://jobfiller.app
   ```
   Then link back to dev: `supabase link --project-ref xxzqoidasnotqfcvyxrr`.
2. **Google:** in the same Google client, add the redirect URI `https://<prod-ref>.supabase.co/auth/v1/callback`.
   Paste the client ID and secret in the prod project (Authentication → Providers → Google).
   Branding: homepage `https://jobfiller.app`, privacy `https://jobfiller.app/privacy`, terms `https://jobfiller.app/terms`,
   authorized domain `jobfiller.app`. Audience → **Publish app** (basic scopes only: no Google review needed).
3. **Stripe live** (real money; asks for confirmation):
   ```sh
   stripe switch acct_1UjKPFBMHYrlyHbY --live
   node scripts/setup-stripe.mjs --project <prod-ref> --live --i-mean-live
   stripe switch acct_1UjM3hPc45ToNOpz        # back to the sandbox
   ```
   Paste the live secret key (`sk_live_…`, or a restricted key) in the prod project as `STRIPE_SECRET_KEY`.
   Finish Stripe's business verification so payouts work.
4. **OpenAI:** a production key with a monthly spend limit, as `OPENAI_API_KEY` in the prod project.
5. **Extension build:** copy `deploy/prod.json.example` to `deploy/prod.json` with the prod URL and publishable key
   (Supabase → Settings → API keys), then `npm run package:prod` → `dist/jobfiller-<version>-prod.zip`.
6. **Chrome Web Store:** https://chrome.google.com/webstore/devconsole → pay the one-time $5 fee → New item → upload the
   zip → fill the listing, images and Privacy tab from `docs/web-store.md` → submit for review.
7. **After the item ID exists** (shown in the dashboard right after upload):
   - add `https://<item-id>.chromiumapp.org/**` to the prod project's redirect URLs (Authentication → URL Configuration);
   - set `storeUrl` in `deploy/prod.json` and `STORE_URL` in `website/src/config.js` to the listing, redeploy the website
     (`cd website && vercel deploy --prod`), rebuild the zip and upload it as an update if review hasn't finished.
8. **After approval:** sign in with a non-test Google account, buy Pro with a real card, refund yourself in Stripe,
   cancel. Watch the Supabase function logs for errors in the first days.
