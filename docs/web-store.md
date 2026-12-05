# Chrome Web Store submission

## Before uploading

- [ ] Finish `docs/accounts-setup.md`, or leave `extension/config.js` empty to ship local-only.
- [ ] Deploy the website (`website/`, see `docs/accounts-setup.md`) to its domain. The privacy policy URL must load.
- [ ] Run `npm test`, then `npm run build`.
- [ ] Bump `version` in `extension/manifest.json`.
- [ ] Zip the extension folder's contents (not the folder itself):
  ```sh
  cd extension && zip -r ../applykit-$(node -p "require('./manifest.json').version").zip . -x '*.DS_Store'
  ```
- [ ] Pay the $5 developer registration fee once at https://chrome.google.com/webstore/devconsole and verify the contact email.
- [ ] After the first upload, add `https://<new-id>.chromiumapp.org/auth` to Supabase's Redirect URLs. Then set `storeUrl` in `extension/config.js` and `STORE_URL` in `website/src/config.js`.

## Store listing

**Name:** JobFiller: Job Application Autofill

**Summary** (132 characters max, same as the manifest): Fill job applications on Workday, Greenhouse, Ashby, Lever and more from your résumé. AI answers. Every page, up to Submit.

**Category:** Productivity → Tools. **Language:** English.

**Description:**
```
Applying for jobs shouldn't mean retyping your résumé into every form.

JobFiller reads your résumé once, then fills job applications for you: contact details, full work history and education, dropdowns, screening questions, and your original résumé file. When a form asks something your profile doesn't cover, AI drafts an answer from your résumé and the job post, clearly marked so you can check it.

Hands-free: JobFiller continues through every page, then shows everything the employer will receive and submits after a short countdown. One click stops it; you can turn it off.

WORKS ON
Workday, Greenhouse, Ashby, Lever, iCIMS, SmartRecruiters, BambooHR, Workable, SuccessFactors, Phenom, Taleo, and most other application forms ("Autofill anyway").

FEATURES
• One-click fill, including multi-page Workday applications
• Creates and signs in to Workday candidate accounts for you
• AI answers for custom questions, marked "AI" for review
• Several résumé versions; picks the right one for each job
• Demographic questions default to "Prefer not to say"; signatures and consent to interview recording are always left to you
• Application history, tracked automatically

PRIVATE BY DEFAULT
No account needed: everything stays in your browser. Sign in with Google (optional) to back up and sync, and to get 15 applications a month answered by JobFiller AI, free. Job-site passwords and API keys never leave your browser. No ads, no tracking, never sold.

PRICING
Free: unlimited autofill on every site, unlimited AI with your own OpenAI / Gemini / Claude key, 15 applications a month with JobFiller AI, 3 profiles.
Pro ($12/month or $96/year): 150 applications a month with JobFiller AI, unlimited profiles and AI résumé reading.
Sprint Pass ($24 once, 30 days): everything in Pro with 200 applications. Never renews.
```

## Images

| Asset | Size | Suggestion |
|---|---|---|
| Store icon | 128×128 PNG | `extension/icons/icon128.png` |
| Screenshots (1–5) | 1280×800 | 1. The dock filling a Workday form. 2. The review sheet with AI marks. 3. Profiles. 4. Application history. 5. Onboarding. Use the mock profile, never real data. |
| Small promo tile | 440×280 | Logo with "Apply in minutes, not hours." |
| Marquee (optional) | 1400×560 | Hero from the website's home page |

## Privacy tab

**Single purpose:** Fill job application forms with the user's own profile and résumé, and help answer application questions.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Saves the user's profiles, résumés, answers, preferences and application history in the browser. |
| `activeTab` | Fills the current tab's application when the user clicks the toolbar button or presses the shortcut. |
| `scripting` | Injects the form-filling scripts into job application pages and their embedded application frames. |
| `webNavigation` | Finds every frame of an application page (many applications are embedded iframes) and follows single-page navigation between steps. |
| `sidePanel` | Shows fill progress in Chrome's side panel. |
| `identity` | Optional Google sign-in through `chrome.identity.launchWebAuthFlow`, for backup, sync and JobFiller AI. |
| Host permissions `https://*/*`, `http://*/*` | Job applications are hosted on thousands of company and applicant-tracking domains (myworkdayjobs.com, greenhouse.io, ashbyhq.com, icims.com and companies' own career sites) that can't be listed in advance. JobFiller fills only pages it recognises as job applications, or pages where the user chooses "Autofill anyway". It also contacts the AI provider the user picks and the JobFiller server. |

**Remote code:** No. All code ships in the package. Network calls return data (JSON) only.

**Data usage.** Tick these:
- **Personally identifiable information:** name, email, address, phone, employment and education history, which are stored locally and, when signed in, synced to the user's account.
- **Authentication information:** job-site passwords and API keys, stored locally only and never sent to JobFiller's servers.
- **Website content:** application form fields and job descriptions read to fill forms; trimmed job text is sent to AI only to answer questions.

Leave unticked:
- health information;
- financial and payment information (Stripe handles card details, never the extension);
- personal communications;
- location (beyond the address the user enters);
- web history (application history records only application pages the user filled);
- user activity.

Then tick all three certifications:
- not sold to third parties;
- not used for purposes unrelated to the single purpose;
- not used for creditworthiness or lending.

**Privacy policy URL:** `https://jobfiller.app/privacy.html`

## Review risks to avoid

- **Broad host permissions mean slower review.** The justification above explains why they are needed.
- **The listing must not claim more than the extension does.** Never say "auto-submit" or "apply to 100 jobs automatically"; JobFiller fills and the user submits.
- **Screenshots must not show real personal data.** Use the mock profile.
