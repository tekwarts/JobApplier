// The privacy policy the Chrome Web Store links to (https://jobfiller.app/privacy.html). Keep it true to the code:
// extension/account.js, extension/sync.js, supabase/functions/*. Have it reviewed before launch.
import { PRIVACY } from '../config.js';
import { Page } from '../components/Layout.jsx';

export function Privacy() {
  return <Page><div className="wrap"><article className="doc">
<h1>Privacy Policy</h1>
<p className="updated">Effective December 4, 2026</p>

<p>JobFiller is a Chrome extension that fills job applications from your résumé. It is built to keep your information on your own computer. This policy explains what JobFiller handles, where it goes, and the choices you have. “We” means the JobFiller team.</p>

<h2>The short version</h2>
<ul>
  <li>Without an account, everything stays in your browser. We receive nothing.</li>
  <li>An account is optional. If you sign in with Google, we store your name, email and profile photo, plus anything you choose to sync.</li>
  <li>We never sell your data, show ads, or use your data to train AI models.</li>
  <li>Job-site passwords never leave your browser.</li>
  <li>You can delete your account and all its cloud data from inside the extension at any time.</li>
</ul>

<h2>Information stored in your browser</h2>
<p>JobFiller keeps the following in your browser’s extension storage, on your computer:</p>
<ul>
  <li>Your profiles: contact details, work history, education, skills, and answers to common application questions.</li>
  <li>Your résumé files, and the text read from them. Résumés are read on your computer.</li>
  <li>Preferences, such as where you can work and how to answer demographic questions.</li>
  <li>Your application history: the company, job title, page address, date and status of each application.</li>
  <li>The email and password you save for job sites that require an account (such as Workday). These are sent only to those job sites, to sign you in.</li>
  <li>A log of AI requests (the questions, answers and token counts) so you can see what AI did.</li>
</ul>

<h2>Web pages JobFiller reads</h2>
<p>To fill a form, JobFiller reads the job application page you are on: its form fields, their labels and options, and the job description. It runs this way only on pages it recognises as job applications, or where you tap “Autofill anyway”. It does not read or record your browsing history. Pages are processed in your browser; page content is sent elsewhere only as described in “Recognising questions” and “AI answers” below.</p>
<h2>Recognising questions</h2>
<p>To recognise screening questions worded in new ways (for example a non-compete or sponsorship question), JobFiller sends the text of the application’s questions, as the employer wrote them, to our server, which compares them with known questions using Google Cloud’s Vertex AI. Only the question text is sent: never your profile, résumé or answers. This works whether or not you are signed in. Neither our server nor Google stores the questions; your browser keeps the results to avoid asking again.</p>

<h2>Your JobFiller account (optional)</h2>
<p>If you choose “Continue with Google”, we use Google Sign-In to create your account. We receive your Google account ID, name, email address and profile photo. We do not receive your Google password or access to your Gmail, Drive or other Google data.</p>
<p><b>Backup and sync.</b> While you are signed in with sync on (the default after sign-in, which you can turn off), JobFiller uploads your profiles, résumé files, saved answers, preferences and application history to your account, so you can use them on other computers. Job-site passwords and the AI request log are never synced.</p>

<h2>AI answers</h2>
<p>When a form asks something your profile doesn’t answer, JobFiller can draft an answer with an AI model. To do this it sends the questions, a trimmed copy of the job posting, and the profile and résumé text you are applying with. Questions about gender, race, ethnicity, sexual orientation, disability or veteran status, and consent or signature questions, are never sent to AI.</p>
<p><b>Consent boxes.</b> By default JobFiller ticks standard acknowledgements such as “I certify that this information is true”. Signatures, and consent to interview recording or biometric analysis, are always left for you.</p>
<ul>
  <li><b>JobFiller AI</b> (signed in) is the only AI JobFiller uses. Requests pass through our server (hosted on Google Cloud) to OpenAI’s API. Our server does not store the text of requests or answers. We keep only the date, model and token counts, to apply plan limits. OpenAI does not use API data to train its models; see OpenAI’s API data policy.</li>
</ul>

<h2>Payments</h2>
<p>Premium subscriptions are processed by Stripe. We never see or store your card details. We store your Stripe customer ID, your plan, and its renewal or end date.</p>

<h2>Service providers</h2>
<div className="table"><table>
  <tr><th>Provider</th><th>Purpose</th><th>Data</th></tr>
  <tr><td>Supabase</td><td>Account sign-in, database and file storage</td><td>Account details, synced data, résumé backups, AI token counts</td></tr>
  <tr><td>Google</td><td>Sign-in</td><td>Your Google account ID, name, email and photo</td></tr>
  <tr><td>Google Cloud</td><td>Our server (Cloud Run) and question recognition (Vertex AI)</td><td>Requests passing through; question text for recognition, not stored</td></tr>
  <tr><td>OpenAI</td><td>JobFiller AI answers and résumé reading</td><td>The request text described above, not stored by us</td></tr>
  <tr><td>Stripe</td><td>Payments</td><td>Billing details you give Stripe</td></tr>
</table></div>
<p>We do not share your information with anyone else, except where the law requires it.</p>

<h2>What we don’t do</h2>
<ul>
  <li>We don’t sell or rent your data, and we don’t share it with advertisers or data brokers.</li>
  <li>We don’t use analytics, tracking pixels or advertising SDKs, in the extension or on this website.</li>
  <li>Before JobFiller presses an employer’s Submit button, it shows you everything that will be sent and counts down. One click on the page, or Stop, keeps it from submitting. You can turn automatic Submit off.</li>
</ul>

<h2>Chrome Web Store Limited Use</h2>
<p>JobFiller’s use of information received from Chrome extension APIs and Google APIs adheres to the <a href="https://developer.chrome.com/docs/webstore/program-policies/limited-use" target="_blank" rel="noopener">Chrome Web Store User Data Policy</a>, including the Limited Use requirements. We use this information only to provide JobFiller’s features you use. We don’t transfer it except as needed for those features, for security, or to comply with the law, and we don’t use it for advertising, creditworthiness or lending decisions.</p>

<h2>Retention and deletion</h2>
<ul>
  <li><b>In your browser:</b> data stays until you delete it in JobFiller or remove the extension.</li>
  <li><b>Synced data:</b> kept while your account exists. Turn sync off and choose “Delete synced data” to remove it from our servers.</li>
  <li><b>Your account:</b> choose “Delete my JobFiller account” in the extension. This cancels any subscription and permanently deletes your account, synced data, résumé backups and usage records. Stripe keeps billing records as the law requires.</li>
</ul>

<h2>Security</h2>
<p>Data is encrypted in transit (HTTPS). Synced data is protected so only your signed-in account can read it. Data in your browser is protected by your computer’s user account; it is not separately encrypted, so keep your computer locked.</p>

<h2>Your rights</h2>
<p>You can access, correct, export or delete your information at any time, mostly from inside the extension. Depending on where you live (for example, under the GDPR, the UK GDPR, PIPEDA or the CCPA), you may have further rights. To use them, email us.</p>

<h2>Children</h2>
<p>JobFiller is not intended for anyone under 16, and we don’t knowingly collect their information.</p>

<h2>Changes</h2>
<p>If we change this policy, we will update the date above. If the changes are significant, we will also tell you in the extension.</p>

<h2>Contact</h2>
<p>Questions or requests: <a href={`mailto:${PRIVACY}`}>{PRIVACY}</a></p>
</article></div></Page>;
}
