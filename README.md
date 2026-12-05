# JobFiller 5.0 (in progress)

## 5.0 is built with React + Tailwind

- **Source:** `ui/` (Vite + React 19 + Tailwind 3). Every control is a reusable component in `ui/src/components/` (TextField, Select, MultiSelect, ChipGroup, ChoiceField, Switch, SwitchField, Segmented, SearchField, Button, IconButton, Chip, Tile, Flag, Avatar, Card, List/Row, Toast); pages never use a bare browser field or dropdown.
- **Build:** `npm install` once, then `npm run build`. It writes `extension/app/` (the window and the side panel) and `extension/dock.js` (the dock on job pages, one classic script with its CSS adopted into a shadow root). Reload the unpacked extension after building.
- **Unchanged:** the form engine, content scripts and pure logic (`pipeline.js`, `fill-model.js`, `profile-match.js`, policy, résumé import) stay plain scripts, covered by `npm test`. `you.html` now redirects to `app/window.html`, so old links keep working.
- **The dock is always centred** at the bottom of the page (it no longer drags to the sides).
- Browser runs (mock data only): `tests/browser-runs/dock5.mjs`, `panel5.mjs`, `window6.mjs`.

## What's new: the dock does everything, and every form is light

- **The dock** (`capsule.js`) replaces the Capsule: a white card at the bottom of an application page.
  - It says **Filling as Alex · Backend Engineer** with an avatar. Tap it to pick another profile; each profile shows its country flag. No résumé file and no field counts are shown.
  - While filling it shows a progress ring and a percentage. Questions only you can answer open **one at a time in a sheet right above the bar**: dropdowns and radio groups become one-tap chips, short answers type in place, essays offer past answers, guesses ask "Looks right?". Back/Skip, progress dots, "Find on the page", and "Remember for … jobs".
  - The last step shows what will be sent and one **Submit application** button (a single click; JobFiller still presses only the site's own button). Then a Face ID–style ring and check, **"Successfully added to application history"**, and the dock slides down and disappears. Answers you typed wait in Answers → To review.
- **The side panel** shows filling progress only: the meter and every field with its source. Open it from the dock's ⋯ menu.
- **No dark mode.** Every page is light.
- **Forms:** white fields with a hairline border, a soft shadow and an accent ring on focus; each Profile row has a coloured icon tile; countries show SVG flags (`flags.js`), not emoji.
- Browser runs (mock data only): `tests/browser-runs/dock5.mjs`, `tests/browser-runs/window5.mjs`.

# JobFiller 4.0

## What's new in 4.0: "It just fills."

JobFiller is about one verb, so every screen now has one hero, one sentence and one button. All earlier features remain.

- **Fill panel (side panel).**
  - The job sits at the top in large type, with dots for the steps.
  - The résumé you're about to send is drawn as a sheet of paper on a stack. **‹ ›** (or the arrow keys) brings the next résumé forward, along with how well it fits ("Best match for this role", or **Why?** for reasons).
  - On a page that's already filled, nothing changes until you answer: *"Use Backend Engineer for this job? 1 field on the page can change: Current title. What you typed stays."* Before filling, the paper you leave showing is the one Fill uses.
  - One ring and one sentence say where things stand ("2 things need you."). Below them is only what needs you; **Show all N filled fields** reveals the rest, grouped by where each value came from.
  - One button at the bottom always does the next right thing: Fill with … · Review N items · Continue ⌘↩ · **Review and send**. Review and send shows what will be sent; one press clicks the employer's own button.
  - With no application open, the panel shows your résumés as a shelf of pages, plus Copy.
- **The window.**
  - Résumés is a gallery of pages.
  - **Which résumé fits?** is one Spotlight-style field that names the résumé JobFiller would send, and why.
  - **Compare** asks you to tap two pages, then shows them side by side with the differences highlighted.
  - The sidebar is quiet and monochrome; Applications is now History.
- **The Capsule is an island:** a black pill that looks the same on every site, in light and dark, and grows into its sheet.
- **Craft:** SF Pro, large titles, no borders, soft depth on paper, spring motion that respects Reduce Motion, true black in dark mode. Orange appears only where you're needed. The panel redraws only when something changes, so nothing flickers on its 2-second refresh.
- **New module and tests:** `fill-model.js` is a pure module (sources, fit and reasons, résumé diff, page impact, readiness) with `tests/fill-model.test.cjs`. The browser run is `tests/browser-runs/fill-panel4.mjs` (mock data only). The fill engine, content-script messages and stored data are unchanged.

# JobFiller 3.0

## What's new in 3.0: Now, Up next, and a pipeline

The redesign is specified in [docs/3.0-1-product.md](docs/3.0-1-product.md), [docs/3.0-2-ux.md](docs/3.0-2-ux.md) and [docs/3.0-3-engineering.md](docs/3.0-3-engineering.md). The fill engine and stored data are unchanged.

- **The side panel is one column, with no tabs.**
  - **Find** sits at the top (⌘K or /). It searches your details, résumé facts, saved answers and applications. Return copies a result or opens it.
  - **Now** shows this page's application: what needs you, which résumé, and auto-fill. When it's ready, Hold to Submit.
  - **Up next** is one ranked list: other tabs that need you, applications ready to send, follow-ups due (7 days without a reply: *Done* or *Snooze*), applications started but not sent (*Finish* or *Discard*), and answers to keep. Each row has one button, and every action can be undone.
  - **Pipeline** shows counts per stage and your weekly goal. Tap a stage to open the board on that column.
- **Applications is a board.** Columns are Started → Applied → Interviewing → Offer. Closed and withdrawn applications fold underneath. Move a card by dragging it, with ⌥← / ⌥→, or from its ⋯ menu. **List** keeps the dense table and CSV export.

# JobFiller 2.2

## What's new in 2.2: fewer clicks, one window

**One vocabulary, fewer surfaces (2.2.2).**
- The side panel has two tabs, **Today** and **Applications**. The gear opens the JobFiller window.
- **Today** shows tappable counts, a "Filling with" résumé menu, the per-site auto-fill switch, answers to review, follow-ups and quick copy. The Now card sits on top when the tab is an application.
- **Applications** in the panel uses the same filters (with counts), status menus and status labels as the window.
- **Status everywhere** is a progression: Started → Applied → Interview → Offer, with Closed and Withdrawn kept apart.
- **Capsule:** when another résumé fits the job better, the offer itself says "Fill with … · Fullstack Engineer ✦ Best match", and one Fill uses it. The ⋯ menu still lists the others.
- **Résumé editor** leads with the résumé: an icon, its editable name, Default, Duplicate and Delete. Section titles are in sentence case, and the address rows say "City · Province" and "Postal code · Country".
- **Application detail** shows a colored tile with the company's first letter, the status progression, and "What you sent" on one line.
- **Answers** show the question as the label and the answer as an editable field. The scope reads "All countries · only with Fullstack Engineer".

**You, reorganised (2.2.1).** Ten sidebar rows became six places:
- **Your card** opens **About you**: contact, where you can work, what you're looking for, private answers and all facts on one page.
- **Home** greets you and shows four counts you can tap (this week against your goal, waiting, interviews, answers to review), what needs you, your five most recent applications with status menus, and the résumé you're filling with.
- **Applications** has filters with counts and says "Started" for applications you haven't sent.
- **Résumés** shows your Story right under the list.
- **Answers** has two tabs, To review and Learned.
- **Settings** covers filling, sites, the job-site account, your data and keyboard shortcuts. Company sites are folded under "Other sites", where you can remove ones that were never job applications.
- Old links such as `#work`, `#private` and `#sites` open the right place. Embedded frames no longer count as filled sites.

- **Hold to Submit.** When nothing needs you, the Capsule shows the page's own button: **Save and Continue** on a step (tap, or ⌘↩), **Hold to Submit** on the last one. Hold for one second (or hold ⌘↩); letting go cancels. Keyboard and VoiceOver users press twice. Hovering shows what will be sent: role, résumé, answers, salary, private answers, and a warning when the salary differs from what you told the same company before. JobFiller only clicks the employer's own button, never `form.submit()`. If it can't find exactly one such button, it offers **Go to Submit ↓** instead. The side panel's Today card has the same button.
- **Steps.** On Workday-style flows the Capsule says "Step 2 of 5 · My Experience" and keeps going on steps with no fields (Review).
- **Past answers.** Essay questions in Review offer your two closest saved answers as one-tap starting points.
- **Toolbar badge.** Amber count of what needs you on the tab, a green ✓ when ready.
- **You is the only window.** Sidebar with macOS-style icon tiles (`icons.js`, `tiles.css`; our own glyphs, since SF Symbols are licensed for Apple platforms only), your card and search at the top. Picking a row swaps the content in place; nothing opens another page.
  - **Home** puts what needs you first, with the action on the row: answers to keep or discard, applications quiet for 14+ days (change the status right there), and the weekly goal.
  - **Applications** (was `applications.html`): status menu on every row, weekly goal, Add, Export CSV; each application opens in place with notes, what you sent, and Delete.
  - **Answers → All facts** (was the Settings/Answers page, `answer-bank.js`): every screening fact in nine groups, Yes · No · Ask me, saved as you change it.
  - **Sites & accounts** and **Data** absorbed the old Settings page: turned-off sites (add one by address), site access, job-site login, restore from an export, clear history, answer details for troubleshooting, and shortcuts.
  - `preferences.html`, `preferences.js`, `settings.js`, `applications.html` and `applications.js` are gone. `options.html` stays only as a test fixture; nothing links to it.

# JobFiller 2.1

## What's new in 2.1: "You review. We type."

JobFiller now has three surfaces:

- **The Capsule** (`capsule.js`): a 44pt pill at the bottom of an application page and the only thing JobFiller draws on a site. On a platform you haven't trusted yet it offers **Fill with <you> · <résumé>**: tap it or press ⌥⇧F. While filling it shows a progress ring. Afterwards it shows either **N things need you · Review** or **Looks complete. Submit when ready**.
  - **Review sheet:** grows out of the Capsule and lists only what needs a decision. *Needs you* rows are things JobFiller doesn't know: answer short ones inline, with "Remember for … jobs". *Check* rows are guesses such as a level-default salary or "your profile mentions Kafka": confirm or edit them. ⌥↓ / ⌥↑ walk the items.
  - **Field highlights:** drawn in an overlay. JobFiller never restyles the site.
  - **Placement:** the Capsule lifts above sticky footers and shrinks to a dot over the field you're typing in. You can drag it to the left, centre or right, and that position is remembered per site.
  - **⋯ menu:** Fill again, Attach résumé again, Fill as another profile, Answers & settings, and Pause on this site.
  - **After you submit:** the Capsule offers once to save the answers you typed. Long and private answers are off by default. If you skip, the answers wait in You → Answers.
  - **Turning on automatic filling:** after three fills on a platform, the Capsule asks whether to fill it automatically from then on.
- **The Companion** (side panel): **Today** shows this page's status, every open application tab, follow-ups and quick copy. **Applications** shows a weekly timeline, a 12-week trend and, for each application, exactly what you sent. **You** lets you pick the résumé version for this page, fill automatically on this site, and see answers to review.
- **You** (`you.html`, the options page): one System Settings-style page with these sections:
  - Overview
  - Résumés
  - Story
  - Where you can work (per country)
  - What you're looking for
  - Private by default
  - Answers (learned / to review)
  - Sites & accounts
  - Data

  Edits save in place, with Undo. **Résumés open inside You, in the same tab** (`resume-editor.js`, `you.html#resume/<id>`), the way a System Settings drill-down works:
  - **What's on the page:** the résumé's name, a default switch, Duplicate, and Delete (confirmed in the page), then the résumé file (Download / Replace / choose from library).
  - **Shared fields:** Contact, Address and Links are your shared story. Editing one updates every résumé that still had the same value.
  - **Per-résumé fields:** Headline, Summary, Experience, Education and Skills belong to this résumé only. Experience and Education rows expand in place to edit.
  - **Navigation:** Story rows open the matching entry, and browser Back works.
  - **Adding a résumé:** **Add** opens an in-page sheet: read a PDF on the device (`resume-import.js`, shared with onboarding), copy the default, or start blank.

  The full answer bank (`preferences.html`) and Applications are still separate pages; folding them in is the next step.

A new install opens **welcome.html**:

1. Drop a résumé. It's read on this device.
2. Confirm what was found. Amber rows are uncertain.
3. Choose where you can work without sponsorship.
4. Read the privacy promise.

Filling modes (You → Sites & accounts):

- **Trusted sites** (default): new platforms ask first.
- **Every site**: the old fully automatic behaviour.
- **Only when I tap**.

A paused site shows the Capsule's Paused state with Resume.

Browser checks for the redesign live in `tests/browser-runs/capsule*.mjs` (2.2: `capsule-polish.mjs`, with the multi-step fixture `tests/fixtures/northwind-steps.html`), `you-onewindow.mjs`, `companion-now.mjs`, `pages.mjs`, `welcome.mjs` and `you-resume.mjs`. They use local fixtures, a fictional résumé (`tests/fixtures/mock-resume.pdf`) and stubbed storage, and never touch real profiles. The older `pill.mjs`, `dock-*.mjs`, `today.mjs` and `sidepanel-card.mjs` exercised the 2.0 UI and no longer apply.

---


JobFiller is a local-first Manifest V3 Chrome extension. On an enabled application website it loads your selected profile, attaches the selected original PDF, waits for observable upload/parsing signals, fills recognized fields and screening questions, and highlights items requiring review. Final submission is always yours.

## Install or update

1. Open `chrome://extensions`, enable Developer mode, and load this project's **extension** folder. For an existing installation, click **Reload**.
2. Open JobFiller → **Manage profiles & resumes**. Import a PDF, review its extracted draft, correct it, and save. Select the profile and original PDF in the popup once.
3. Open **Automatic autofill preferences & answer bank**. Review the provided Canadian defaults and configure other facts such as compensation, disclosure, availability and technology experience.
4. Click **Enable automatic access on the seven core ATS sites** once. Alternatively, the popup's **Enable on this website** grants access to just the current hostname, including a custom employer domain. Chrome displays its permission prompt.
5. Reload an already-open application page once. Afterwards, opening an enabled application starts filling automatically. **No Autofill button click is required.** Review all fields and the site's attachment confirmation, then manually submit.

Use a current Chrome release. Existing profiles and original resume files are preserved. There is no backend, account, build step, or cloud service to start. An LLM API key is needed only for the optional AI extraction. The popup's manual Fill action remains an optional retry for previously supported workflows. It stops the automatic runner in that document to avoid competing fills.

## Popup and side panel

The toolbar popup shows the current site's status (filled fields, fields needing you, answered questions), the active profile and resume, and a one-click **Autofill this page**. Its panel icon opens the **side panel**, which stays beside the application: live progress for the current tab, a clickable **Needs your attention** list that scrolls to each field, a profile switcher, and searchable one-click copy of your details, work history, education and saved answers. The side panel requires Chrome 116 or later.

## Automatic workflow

The registered content script runs on granted HTTP(S) origins, including authorized frames. It detects application controls, loads the selected profile/file, uploads first, watches bounded upload state, scans and classifies questions, fills values through native setters and input/change events or accessible control interactions, then validates. Debounced mutation observation handles delayed fields, conditional questions, open shadow roots, and SPA updates. Each page is filled once: later passes only take new fields (conditional questions, the next step), a field whose answer did not stick is retried at most three times, and a value the site's own resume parser overwrote is corrected once. **Fill this page** starts a fresh pass. React dropdowns built on react-select (Greenhouse and others) ignore script-dispatched events, so a small bridge in the page's main world (`react-select-bridge.js`) selects the matching option through the component's own API, including async lists such as school, degree and city. Workday resume uploads are recognised from the widget's `resumeUpload` container and reported as completed only when Workday shows its upload-success marker. It does not navigate Next/Apply/Submit controls; advance multi-step forms yourself and newly displayed fields are processed.

A compact page panel reports company, title, platform, profile, filename, upload state, populated fields, answered questions, remaining required fields and failures. Enable debug details in preferences for question intent, source, confidence and resolution reasons. Unknown/invalid controls receive an amber outline. You can retry fields, retry/explicitly replace a resume, save your last manually entered answer after confirmation, open preferences, or disable the current site. The global automatic setting stops normal automatic filling.

Pre-existing values are preserved conservatively. Trusted user changes, including clearing an answer, are protected across rescans. Observable website resume-parser changes can be corrected from your confirmed profile. Attempts are bounded; failures in one field do not stop the remaining fields. Original file selection, filename confirmation and explicit server-completion signals are reported as distinct states. A File assignment alone is never reported as a completed server upload. Existing different attachments require an explicit replacement action.

## Applications dashboard

**Settings → Applications** (`applications.html`) tracks every job JobFiller fills. When an application page opens, JobFiller records the company, job title, job link (the posting URL, without the `/apply` steps), platform, location, profile and resume as **In progress**. When the site shows its confirmation ("Application submitted", "Thank you for applying", …), the entry becomes **Submitted** with today's date. Once an entry is submitted, it keeps the profile and resume that were actually sent. Tracking also works when you fill from the popup: on sites without automatic access, or with automatic filling off, that tab can report its application for two hours. A popup fill pauses automatic filling but keeps watching for the confirmation. A submission counts when the site shows its confirmation text, a platform success container (Ashby's counts even with a custom message), or a confirmation URL such as `/thanks` once the form is gone. Each job URL has a single entry.

The dashboard shows counts (applied, this week, in progress, interviews), a 12-week chart, and a searchable, sortable table with status and profile filters. You can change the status inline (In progress, Submitted, Interview, Offer, Rejected, Withdrawn), edit or delete entries, add jobs you applied to elsewhere, and export the filtered list to CSV. The data stays in `chrome.storage.local` on this device.

## Workday sign-in and account creation

JobFiller only runs on Workday sites it has been allowed to open. Under **Settings → Workday account**, choose **Allow all Workday sites** (`*.myworkdayjobs.com`, `*.myworkdaysite.com`). Otherwise sign-in works only on the companies you allowed one at a time. JobFiller handles tenants that first show **Sign in with email**, Workday's hidden submit buttons, and **Apply Manually** pages that open on Create Account (it tries Sign In first). It remembers only failed attempts, so signing out or applying again in the same tab still signs in.

Each company's Workday site has its own candidate login. Save one Workday email and password under **Profiles & resumes → Workday account**. If the email is blank, JobFiller uses the selected profile's email. When a Workday **Sign In** page opens, JobFiller signs in with those details. If Workday rejects the login and automatic account creation is on, JobFiller opens **Create Account**: it fills the email and both password fields, ticks the terms checkbox, and creates the account. A Create Account page that says the email already exists switches to Sign In.

JobFiller makes at most one sign-in and one create attempt per site in each tab, so a wrong password can't lock the account. After that it stops and explains what to do. **Fill this page** on the floating ball allows another try. When a site asks for email verification, JobFiller says so and waits. The login only goes to `*.myworkdayjobs.com` / `*.myworkdaysite.com` pages and is never included with profile data. It is stored unencrypted in this browser's local extension storage.

## Facts and answer policies

Defaults are Toronto, Ontario, ON, Canada, America/Toronto; Canadian Permanent Resident; authorized in Canada; no Canadian sponsorship now or in the future; no Canadian work-permit requirement. These facts are **not applied to US jobs, other countries, ambiguous country questions, or jobs whose jurisdiction cannot be identified**. Configure those countries separately. Citizenship is distinct from residency.

**Answers & facts defaults.** Global preferences ship with editable defaults: Toronto/Ontario/Canada, Canadian Permanent Resident with no sponsorship, CAD and negotiable compensation, open to relocation, onsite, hybrid, remote, commuting and up to 25% travel, overtime, on-call and weekends but no shift work, LinkedIn as the application source, no non-compete or clearance, 2 weeks' notice, full-time and contract but not part-time, willing to do background, drug and reference checks, 18 or older, and non-disclosure for optional self-identification. Salary figures, start date, driver's licence, criminal record and experience durations are never defaulted. Setting a field to “Not configured” and saving turns that default off.

Sex, gender, gender identity, sexual orientation and LGBTQ+ questions always resolve to an available semantic equivalent of “Prefer not to answer.” An identity is never selected automatically. If no matching non-disclosure option exists, the question stays unanswered. Other demographics, protected veteran status, veteran status, disability and pronouns default to `non-disclosure` (a matching “prefer not to answer” option, otherwise left for you) unless you configure your own answer. Consent/acknowledgement boxes (e.g. “Yes, I have read and consent to the above”) are ticked automatically while the preference **Automatically tick consent / acknowledgement boxes** is on (default); turn it off to keep every consent manual. Electronic signatures are always manual.

The deterministic question engine uses normalized text, synonyms, intent rules, negation checks, jurisdiction, employer context, answer options and confidence. Each resolution includes the original question, intent, answer, matched option, source, confidence, jurisdiction and review requirement. Unknown facts remain unanswered. Global and profile-specific answer banks support aliases and country/company scopes; more specific confirmed rules win, with conflicts requiring review. The mandatory non-disclosure policy wins over all saved identity answers.

Preferences include separate base salary, minimum, range, total compensation, hourly rate, currency and negotiability; relocation/work arrangement/travel; availability and screening willingness; and independent actual years for each technology. Skills listed on a resume do not imply professional years. General experience may use explicitly confirmed employment intervals without double-counting overlaps; unknown months prevent that calculation. Highest completed education excludes ongoing/future qualifications. Mark employment history confirmed/complete only after reviewing it; absence of a company is not assumed to mean you never worked there unless history is explicitly complete.

The bundled default profile ships profile-specific answers for common screening questions (sponsorship per country, relocation/work arrangement, travel up to a configured percentage, overtime/on-call/weekends, immediate start, background/drug/reference checks, 18+, non-disclosure for optional demographics, and per-technology years derived from dated roles). Salary, AI coding tools, driver's licence and criminal-record questions are intentionally left for manual review until you configure them. Edit them under Preferences → the profile scope.

Company facts and subsidiaries can be edited in the company-preferences JSON field. Keys use normalized employer names, for example `{"example company":{"aliases":["example subsidiary"],"previouslyApplied":false}}`. Referrals and family relationships are never inferred. Discovery-source detection recognizes observable LinkedIn/Indeed referrers and source parameters; opaque referral tokens do not establish an employee referral.

Form filling never uses an LLM. Saved confirmed open-ended answers can be filled. New motivation/project essays require manual writing; no fabricated draft is generated. Website content is treated as data.

## Resume extraction and storage

After extraction, regular fields the resume doesn't mention get editable defaults: years of experience (calculated from the work history), province from the city, Canada, Mobile phone, Negotiable salary, a 2-week notice period, authorized to work with no sponsorship (unless the resume says sponsorship is needed), and No for the conflict-of-interest questions. The review warnings list every defaulted field. Email, phone, street address, postal code and profile URLs are never invented. They stay blank and are listed separately.

PDF extraction now uses the bundled official **PDF.js 6.5.438**, with local worker, CMaps and standard fonts. It preserves page boundaries, original text items, coordinates, transforms, font names/styles, line positions and safe hyperlink annotations. Layout reconstruction joins fragmented text, normalizes Unicode/ligatures, retains right-aligned dates and separates sustained columns. Structured parsing detects sections, contact information, employment, education, descriptions, technologies, skills, summary, certifications, projects and languages. Embedded LinkedIn/GitHub URLs are read even when the visible text is only a label. Confidence and warnings remain available with the source.

Original resume bytes are stored in extension-origin IndexedDB (losslessly encoded for Chrome messaging). Extraction metadata, raw text, layout and initial structured output are retained with the file. Profiles and editable preferences use `chrome.storage.local`. Re-extraction creates a new unsaved draft, preserving existing manually corrected profiles. Review the extraction before saving. Multiple profile versions retain independent default PDFs and application preferences; selecting a different profile never silently recommends/switches to another one.

**Optional AI extraction.** Under **Import from resume → AI extraction**, choose a provider (Groq, Google Gemini, ChatGPT/OpenAI or Claude/Anthropic) and enter your own API key for it. Drafts then show **Extract with AI**, and you can turn it on for every import. JobFiller sends the on-device PDF text straight to that provider and asks for JSON in the provider's structured or JSON mode. The model infers the name and contact details, work experience, project experience, skills, years of experience, education and summary. Screening-question answers are never inferred by AI; they come from the defaults, the profile's answer fields, preferences and the answer bank. It checks the reply against a fixed profile schema: unknown fields are dropped, types are coerced, dates become `YYYY-MM`, and URLs become `https://`. Values the model leaves empty keep the on-device result. If the request fails, the on-device extraction is kept, and the draft stays unsaved until you review it. Only the extracted text is sent, never the PDF file. Keys are stored unencrypted in this browser's extension storage, one per provider. Chrome asks once for permission to contact the chosen provider. Default models (`llama-3.3-70b-versatile`, `gemini-2.5-flash`, `gpt-4.1-mini`, `claude-opus-5-5`) can be changed per provider.

Scanned/image-only PDFs report the missing text layer and retain the original file. Use a locally OCR-processed PDF, a DOCX export, or pasted text; **built-in OCR is not implemented**. Encrypted, malformed and oversized PDFs produce recovery errors. Imports are limited to 8 MB, 50 pages and bounded expanded text. DOCX/paste extraction remains available. Fonts, tables, unusual section structures and complex Canva/mixed-column layouts can still need manual correction. No parser can guarantee every PDF generator/layout.

## Verified scope and remaining limitations

Hostname detection is not certification of support. Adapters and shared controls exist for the listed mainstream ATS families; individual employers vary.

| Platforms | Evidence | Remaining verification |
| --- | --- | --- |
| Ashby | Supplied Forward Financing form inspected; sanitized DOM; segmented choices/system IDs/dropdowns exercised in fixtures | Actual employer server uploads deliberately not tested |
| Lever | Veeva, Gopuff, Wattpad/WEBTOON and Window Nation forms inspected | Full employer-specific workflows/server uploads |
| Greenhouse | OpenTable, Take-Two and Practice Better forms inspected; native upload/dropdown fixtures | ShipBob/AlphaSense full forms were not observable; employer-specific uploads |
| Workable | Fable application inspected read-only | End-to-end controlled/state/upload verification |
| Workday | Automation IDs and button-listbox/history fixtures | Authenticated representative live application flow; only a job-description page was accessible in research |
| SmartRecruiters | Job description/application link inspected | One-click application fields were not observable in this session |
| iCIMS, other P1/P2 systems, company-specific P3 systems | Host detection/shared generic handling | Representative live application testing remains outstanding; not claimed supported |

Native/hidden file inputs belonging to legitimate widgets are supported. Pure proprietary drag-and-drop widgets without accessible inputs, closed shadow DOM, inaccessible/cross-origin frames without grants, some bespoke date pickers/toggles, arbitrary history layouts, authentication and CAPTCHA remain manual. Native and accessible dropdowns, React-style portal menus, Select2, radios/segmented choices and explicit checkbox groups have shared handling. Their presence does not guarantee every framework's private state implementation. Custom control mismatches are left for review.

Reliable full automation across every platform in the requested P0–P3 list is **not yet verified**. An installed-extension end-to-end test in your ordinary Chrome profile is still needed; browser checks here execute the production engine with a mocked Chrome runtime on synthetic pages. No real employer received a test resume or application.

## Privacy and permissions

No telemetry, application-submission APIs, `form.submit()` or `requestSubmit()` are used. The only AI use is the optional AI extraction above, which runs only after you add a provider API key. No CAPTCHA, authentication or browser restriction is bypassed. The extension never clicks final submission or signs documents; it accepts consent/acknowledgement boxes only while the auto-consent preference is enabled. Employers can autosave populated values and upload selected files as part of their own normal form behavior.

Only your selected profile/PDF is passed to content scripts on explicitly enabled origins. The worker verifies sender identity, tab URL and current permissions. Chrome's mandatory permissions are storage, activeTab, scripting and webNavigation. HTTPS host access is optional and requested through your explicit setup action; declaring `https://*/*` as optional enables per-employer grants, without granting universal access automatically. Data is local and not encrypted. Keep original files/backups; uninstalling or clearing extension storage deletes local data.

## Development and evidence

```sh
npm test
npm run check
npm run dev
```

The Node suite covers profile/storage compatibility, worker authorization and auto registration, PDF bytes/layout/annotations, parser accuracy, semantic policies, country restrictions, histories, control fixtures, manual preservation and lifecycle safety. `npm run check` validates production scripts/assets. The optional local fixture server uses port 4173; local listening is blocked in this execution environment, so browser checks used isolated data-URL pages instead.

`tests/browser-runs/automatic.mjs` runs production automatic scripts on synthetic real DOM forms through ego-browser. Results are in `automatic-results.json`; `ats-results.json` records the native/custom control harness. The runtime broker is mocked there; these checks do not certify installation or employer upload servers. `tests/research/questions.json` contains timestamped read-only real-form observations with provenance, input types, observed options and classified intent. Missing conditional/menu information remains unknown. See [research notes](tests/research/README.md).

The PDF.js license and exact source integrity are recorded under `extension/vendor/pdfjs/`. No package install is needed for normal use or Node tests.
