# Accounts, hosted AI and billing: setup

JobFiller runs fully local until `extension/config.js` has a Supabase URL and anon key. Then you get:

- Google sign-in,
- sync of profiles, résumés and answers,
- JobFiller AI (a hosted OpenAI model; users never need an API key),
- the Free and Premium plans through Stripe.

Total setup time is about 30 minutes.

## 1. Supabase project

1. Create a project at supabase.com. Note the **Project URL** and the **anon key** (Settings → API).
2. Install the CLI (`brew install supabase/tap/supabase`), then link the project and apply the schema:
   ```sh
   supabase link --project-ref <ref>
   supabase db push            # applies supabase/migrations/*
   ```
3. Set the server secrets:
   ```sh
   supabase secrets set OPENAI_API_KEY=sk-... SITE_URL=https://jobfiller.app \
     STRIPE_SECRET_KEY=sk_live_... STRIPE_WEBHOOK_SECRET=whsec_... \
     STRIPE_PRICE_PREMIUM_MONTH=price_... \
     FREE_AI_RESPONSES=50 PREMIUM_AI_RESPONSES=2000   # optional; these are the defaults
     # The model is always gpt-6-luna (set in code, not a secret)
   ```
4. Deploy the functions. `stripe-webhook` has JWT checking off in `supabase/config.toml`, because Stripe signs its own requests.
   ```sh
   supabase functions deploy ai billing delete-account stripe-webhook
   ```

## 2. Google sign-in

1. In Google Cloud Console, go to **APIs & Services → OAuth consent screen**. Set it to External, then add:
   - the app name JobFiller and the logo (`website/public/icon128.png`);
   - the support email;
   - the homepage `https://jobfiller.app`;
   - the privacy policy `https://jobfiller.app/privacy.html`;
   - the terms `https://jobfiller.app/terms.html`.

   Add only the scopes `openid`, `email` and `profile`. These scopes are non-sensitive, so only brand verification is needed.
2. Go to **Credentials → Create OAuth client ID → Web application**. Under **Authorized redirect URIs**, add `https://<ref>.supabase.co/auth/v1/callback`.
3. In Supabase, go to **Authentication → Providers → Google**, turn it on and paste the client ID and secret.
4. In Supabase, go to **Authentication → URL Configuration → Redirect URLs** and add one line per extension ID:
   - `https://khapojhdjleopeoleapdokdocjngncom.chromiumapp.org/auth` (the unpacked dev build on this Mac);
   - `https://<web-store-id>.chromiumapp.org/auth` (the published extension; its ID appears after your first upload).

## 3. Stripe

`node scripts/setup-stripe.mjs --project <ref>` does all of this in the Stripe CLI's active account; by hand:

1. Create a product **JobFiller Premium** with one recurring price: $5.99 a month (`STRIPE_PRICE_PREMIUM_MONTH`).
2. Go to **Developers → Webhooks → Add endpoint**:
   - URL: `https://<ref>.supabase.co/functions/v1/stripe-webhook`
   - Events: `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`

   Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
3. Go to **Settings → Billing → Customer portal** and turn on cancellations and payment-method updates.

### What each plan includes

| | Free | Premium ($5.99/month) |
|---|---|---|
| Autofill and submission, every site | Free, unlimited | Free, unlimited |
| JobFiller AI responses | 50 a month | 2,000 a month |
| Profiles | 2 (more made before stay) | Unlimited |
| Backup, sync, history, export | Yes | Yes |

One AI response = one request JobFiller AI answers: a batch of questions on one page, or reading one résumé. Counters
reset on the 1st of each month. Failed AI calls are refunded. Users never add an API key: all AI goes through JobFiller AI.
Accounts that bought the old Sprint Pass (plan `pass`) count as Premium until the pass ends; it is no longer sold.

If you change prices or limits, change them in three places: the server's environment above, `extension/plans.js`, and
`PLANS` in `website/src/config.js`. Run `supabase db push` for `supabase/migrations/20261206000000_premium.sql`.

## 4. The extension

Fill in `extension/config.js`:
- `supabaseUrl`
- `supabaseAnonKey`
- `siteUrl`
- `storeUrl`, once the listing is live

Also put the store URL in `website/src/config.js`. Then run `npm run build` and reload the extension. The JobFiller window shows **Sign in** at the top of the sidebar, and a fresh install opens onboarding with **Continue with Google**.

## 5. The website

`website/` is the product website: a separate React (Vite) project with its own `package.json`, never packaged with the extension.
```sh
cd website && npm install && npm run dev     # local preview
npm run build                                 # static files in website/dist
```
Deploy `website/dist` to any static host on your domain. On Vercel, Netlify or Cloudflare Pages, set the root directory to `website`, the build command to `npm run build` and the output to `dist`. Each URL is its own HTML file, so no rewrites are needed.

It needs the following pages:
- `/`
- `/privacy.html`, which the Web Store requires
- `/terms.html`
- `/thanks.html`, Stripe's success page
- `/account.html`, the billing portal's return page

## Data flow

| What | Where | Notes |
|---|---|---|
| Sign-in | `extension/account.js` | Runs `chrome.identity.launchWebAuthFlow` against Supabase `/auth/v1/authorize?provider=google` with PKCE, then `/auth/v1/token?grant_type=pkce`. Tokens are stored in `chrome.storage.local.authSession`, which only trusted contexts can read. |
| Sync | `extension/sync.js` | Writes to the `sync_items` table, one row per storage key, last writer wins. A device's first sync merges lists by `id`. Résumés go to the `resumes` bucket under `<uid>/<id>.json`. `workdayAccount`, `aiSettings` and `aiLog` are never synced. |
| JobFiller AI | `ai-extract.js` provider `applykit` → `functions/ai` | The only AI path. The function charges one response through `use_ai_response()`, which resets monthly and refunds if OpenAI fails. It stores token counts only. |
| Plans | `functions/billing`, `functions/stripe-webhook` | Checkout and the portal open in a new tab. The webhook sets `accounts.plan`. |
| Delete account | `functions/delete-account` | Cancels the subscription, removes the résumé files and deletes the auth user, which cascades to the rows. |
