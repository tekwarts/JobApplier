# Chrome Web Store submission

## Before uploading

Follow `docs/launch-checklist.md`: it sets up the production backend, then builds the upload with
`npm run package:prod` (tests, build, secret scan, zip in `dist/`).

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

All in `docs/store/`, made from the website and the extension with Sam Rivera, the practice candidate (no real data).

| Asset | Size | File |
|---|---|---|
| Store icon | 128×128 | `extension/icons/icon128.png` |
| Screenshot 1 | 1280×800 | `1-fills-every-page.png`: a Workday application, page done, going on to the next |
| Screenshot 2 | 1280×800 | `2-review-then-submit.png`: what the employer will receive, AI answer marked, countdown with Stop |
| Screenshot 3 | 1280×800 | `3-profiles.png`: switching profile from the dock |
| Screenshot 4 | 1280×800 | `4-history.png`: application history, runway to offer |
| Screenshot 5 | 1280×800 | `5-learn.png`: the first-run lesson |
| Small promo tile | 440×280 | `promo-tile-440x280.png` |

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

**Privacy policy URL:** `https://jobfiller.app/privacy`

## Review risks to avoid

- **Broad host permissions mean slower review.** The justification above explains why they are needed.
- **The listing must describe Submit exactly as it works.** JobFiller submits only an application the user opened and filled, after showing everything and counting down; one click stops it, and it can be turned off. Never say "apply to 100 jobs automatically" or suggest it applies on its own.
- **Screenshots must not show real personal data.** Use the mock profile.
