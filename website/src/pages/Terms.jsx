// Terms of service (https://jobfiller.app/terms.html). Have them reviewed before launch.
import { SUPPORT } from '../config.js';
import { Page } from '../components/Layout.jsx';

export function Terms() {
  return <Page><div className="wrap"><article className="doc">
<h1>Terms of Service</h1>
<p className="updated">Effective December 4, 2026</p>
<p>These terms cover your use of the JobFiller browser extension, website and optional account (together, “JobFiller”). By installing or using JobFiller you agree to them.</p>

<h2>What JobFiller does</h2>
<p>JobFiller fills job application forms with information you provide, and can draft answers with AI. It never submits an application unless you press a submit button. You are responsible for checking every application before you send it, including anything drafted by AI, and for making sure it is true and accurate.</p>

<h2>Your account</h2>
<p>An account is optional. If you create one, you are responsible for activity under it. You must be at least 16 years old. You may delete your account at any time from the extension.</p>

<h2>Acceptable use</h2>
<ul>
  <li>Use JobFiller only to apply for jobs on your own behalf, with information about yourself.</li>
  <li>Don’t use JobFiller to submit false information, to apply in bulk without review, or in ways that break a job site’s terms.</li>
  <li>Don’t misuse JobFiller AI: don’t resell it, use it for anything other than job applications, or try to get around plan limits.</li>
  <li>Don’t try to disrupt, reverse engineer or gain unauthorised access to our servers.</li>
</ul>

<h2>AI-generated content</h2>
<p>AI answers can be wrong or incomplete. They are drafts for you to review. JobFiller marks them so you can find them. You decide what you submit.</p>

<h2>Plans and payment</h2>
<p>JobFiller is free to use. The Pro plan is a monthly or yearly subscription billed through Stripe. It renews automatically until you cancel; you can cancel anytime under Manage billing, and keep Pro until the end of the paid period. The Sprint Pass is a single payment for 30 days of Pro features; it never renews and ends on its own. Plan limits (such as the number of applications answered by JobFiller AI) are shown in the extension. Except where the law requires otherwise, payments are non-refundable. We may change prices with at least 30 days’ notice; changes apply from your next billing period.</p>

<h2>Third-party sites and services</h2>
<p>JobFiller works on job sites run by other companies, and can use AI providers you choose. We don’t control those sites or services and aren’t responsible for them, their availability, or whether an employer receives or considers your application.</p>

<h2>Your content</h2>
<p>You own your résumé, profiles and answers. You give us permission to store and process them only as needed to provide JobFiller, as described in the <a href="/privacy.html">Privacy Policy</a>.</p>

<h2>Disclaimers</h2>
<p>JobFiller is provided “as is” and “as available”, without warranties of any kind, to the extent the law allows. We don’t guarantee that it will fill every form correctly, work on every site, or help you get a job.</p>

<h2>Limitation of liability</h2>
<p>To the extent the law allows, JobFiller and its team are not liable for indirect, incidental or consequential damages, or for lost opportunities, arising from your use of JobFiller. Our total liability is limited to the amount you paid us in the 12 months before the claim.</p>

<h2>Ending use</h2>
<p>You can stop using JobFiller at any time. We may suspend accounts that break these terms.</p>

<h2>Changes</h2>
<p>We may update these terms. If the changes are significant, we’ll tell you in the extension before they take effect. Continuing to use JobFiller after that means you accept them.</p>

<h2>Contact</h2>
<p><a href={`mailto:${SUPPORT}`}>{SUPPORT}</a></p>
</article></div></Page>;
}
