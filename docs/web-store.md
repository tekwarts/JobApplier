# Chrome Web Store submission

## Store item

Item ID **hdpahhemnneghejklmcdcbbgbkjbdimn** (publisher i-X), created 2026-12-05. Its sign-in redirect
`https://hdpahhemnneghejklmcdcbbgbkjbdimn.chromiumapp.org/**` is on the production Supabase project.

## Before uploading

Follow `docs/launch-checklist.md`: it sets up the production backend, then builds the upload with
`npm run package:prod` (tests, build, secret scan, zip in `dist/`).

## Store listing

**Name** (from the manifest, 75 max): JobFiller: Autofill Job Applications and Auto Submit

**Summary** (from the manifest, 132 max): Autofill any job application: Workday, Greenhouse, Lever, Ashby, iCIMS and thousands of career sites. AI drafts answers you approve.

**Category:** Productivity → Workflow & Planning. **Language:** English.

**Description:**
```
Stop retyping your résumé into every job application.

JobFiller fills applications for you, page by page, on Workday, Greenhouse, Lever, Ashby, iCIMS and thousands of company career sites. Add your résumé once. From then on, each form fills itself in seconds.

━━━━━━━━━━━━━━━━━━━━
✅ AUTOFILL
Contact details, work history, education, dropdowns, screening questions and your résumé file, on every page, including long multi-page Workday forms. JobFiller even creates and signs in to Workday candidate accounts for you.

✨ AI RESPONSES
"Why do you want to work here?" "Tell us about a project you're proud of." Questions your profile can't answer get a draft written from your résumé and the job post. Rewrite it with one click, edit it, or use it. Drafts are marked "AI" so nothing goes out unchecked.

🚀 AUTOMATIC SUBMIT
JobFiller moves through every step for you. On the last one it shows exactly what the employer will receive, then presses the site's own Submit button after a short countdown. Any click stops it, and you can turn it off.

📋 HISTORY TRACKING
Everything you send is saved automatically: company, role, date and exactly what you sent. Move each one from applied to interviewing to offer.

📊 DASHBOARD
Your search at a glance: a weekly goal, your response rate and your runway to an offer. Manage profiles, common answers and site logins in one place.
━━━━━━━━━━━━━━━━━━━━

ALSO
• One profile per kind of role, each with its own résumé. JobFiller suggests the best match and asks which to use.
• Common questions answered once: work authorization, sponsorship, notice period, salary, work style.
• Demographic questions default to "Prefer not to say". Signatures are always left to you.
• Try it first on a practice form with a sample candidate.

PRIVATE BY DEFAULT
Your data stays in your browser. Site passwords never leave your computer. No ads, no tracking, and nothing is ever sold. Sign in with Google to set up from your CV with AI, and to back up and sync between computers.

PRICING
Free: unlimited autofill and automatic submit, 2 profiles, 50 AI responses a month.
Premium, $5.99/month: 2,000 AI responses a month and unlimited profiles. Cancel anytime.

WORKS ON
Most application websites, including company career pages. On a form JobFiller hasn't seen before, press "Autofill anyway".
```

**Other fields:** Homepage URL `https://jobfiller.app` · Support URL `https://jobfiller.app` · Mature content: No.

## Images

Made by `docs/store/src/slides.html` (headless Chrome: `?n=1..5` at 1280×800, `?n=marquee` at 1400×560), mock data only.

| Asset | Size | File |
|---|---|---|
| Store icon | 128×128 | `extension/icons/icon128.png` |
| 1 · Autofill | 1280×800 | `docs/store/listing-1.png` |
| 2 · AI responses | 1280×800 | `docs/store/listing-2.png` |
| 3 · Automatic submit | 1280×800 | `docs/store/listing-3.png` |
| 4 · History tracking | 1280×800 | `docs/store/listing-4.png` |
| 5 · Dashboard | 1280×800 | `docs/store/listing-5.png` |
| Small promo tile | 440×280 | `docs/store/promo-tile-440x280.png` |
| Marquee | 1400×560 | `docs/store/marquee-1400x560.png` |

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
| Host permissions `https://*/*`, `http://*/*` | Job applications are hosted on thousands of company and applicant-tracking domains (myworkdayjobs.com, greenhouse.io, ashbyhq.com, icims.com and companies' own career sites) that can't be listed in advance. JobFiller fills only pages it recognises as job applications, or pages where the user chooses "Autofill anyway". It also contacts the JobFiller server (sign-in, sync and JobFiller AI). |

**Remote code:** No. All code ships in the package. Network calls return data (JSON) only.

**Data usage.** Tick these:
- **Personally identifiable information:** name, email, address, phone, employment and education history, which are stored locally and, when signed in, synced to the user's account.
- **Authentication information:** job-site passwords, stored locally only and never sent to JobFiller's servers.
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

- **Keyword spam (first submission rejected, "Yellow Argon").** Google's rules: name at most 5 supported sites in the description (put a longer list in a screenshot or behind a link), and don't repeat any word more than 5 times, even the main one ("job", "résumé", "application", "AI"). Check with: `tr -cs "A-Za-z'é" '\n' < desc.txt | tr A-Z a-z | sort | uniq -c | sort -rn | head`.

- **Broad host permissions mean slower review.** The justification above explains why they are needed.
- **The listing must describe Submit exactly as it works.** JobFiller submits only an application the user opened and filled, after showing everything and counting down; one click stops it, and it can be turned off. Never say "apply to 100 jobs automatically" or suggest it applies on its own.
- **Screenshots must not show real personal data.** Use the mock profile.
