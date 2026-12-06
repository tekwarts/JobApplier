// About JobFiller (jobfiller.app/about): why it exists, what it stands for, how it makes money, how to reach the team.
// Claims about the product must stay true to the extension (privacy, AI rules, plans). The team uses code names.
import { PLANS } from '../config.js';
import { Page, StoreButton } from '../components/Layout.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { Team } from '../components/Team.jsx';

const PRINCIPLES = [
  ['Your data stays yours.', 'Your résumé is read on your computer. Without an account, nothing leaves your browser. No ads, nothing sold, and your data never trains AI models.'],
  ['You stay in control.', 'Before anything is sent, the dock shows exactly what the employer will receive. Automatic Submit counts down, and any click stops it.'],
  ['AI that shows its work.', 'Every answer AI writes is marked AI, so you know what to read. Questions about gender, race, disability, veterans, signatures and consent never go to AI.'],
  ['Free where it counts.', 'Autofill and submission are free and unlimited on every site, for everyone. You pay only if you want JobFiller’s AI to do more.'],
];

export function About() {
  return <Page>
    <section className="co-hero"><div className="wrap">
      <p className="kick">About JobFiller</p>
      <h1>Applying for a job should be about the job.</h1>
      <p className="lede">Not about typing the same résumé into a hundred forms. JobFiller does the typing, page after page, so your time goes into choosing where to apply and getting ready for the interview.</p>
    </div></section>

    <section className="co-story"><div className="wrap co-split">
      <Reveal className="co-h"><h2>Why we built it</h2></Reveal>
      <Reveal className="co-body">
        <p>Every application asks the same things in a different shape. Workday wants an account first. Greenhouse wants your dates one way, Lever another. Then come the questions no profile covers: “Why us?”, “Tell us about a time…”.</p>
        <p>JobFiller handles all of it. It reads your résumé once, fills every page of every form, writes the open questions from your résumé and the job post, and presses Submit only after you’ve seen what will be sent. Every application lands in one history, so you always know where you stand.</p>
      </Reveal>
    </div></section>

    <section className="co-values"><div className="wrap">
      <Reveal><h2>What we stand for</h2></Reveal>
      <div className="co-grid">{PRINCIPLES.map(([t, d], i) => <Reveal key={t} delay={i * 100} className="co-card"><h3>{t}</h3><p>{d}</p></Reveal>)}</div>
    </div></section>

    <section className="co-story"><div className="wrap co-split">
      <Reveal className="co-h"><h2>How we make money</h2></Reveal>
      <Reveal className="co-body">
        <p>One way: JobFiller Premium, ${PLANS.premium.month} a month, for people who want more AI (unlimited profiles and {PLANS.premium.aiResponses.toLocaleString('en-US')} AI responses a month). That’s the whole business. We don’t sell data and we don’t show ads, so our only job is to make JobFiller worth paying for.</p>
      </Reveal>
    </div></section>

    <section className="co-values" id="team"><div className="wrap">
      <Reveal><h2>Our team</h2>
        <p className="lede">Three people, three cities: Toronto, Vancouver and New York. From early morning in New York to late evening in Vancouver, someone is at a desk when a job site changes.</p></Reveal>
      <Team />
      <p className="co-more">A person reads every message. <a href="/contact">Write to us</a> with questions, bugs or a site JobFiller doesn’t fill well yet, or <a href="/contact?topic=privacy">about your data</a>. Want to join us? See <a href="/careers">Careers</a>.</p>
    </div></section>

    <section className="final"><div className="wrap center">
      <h2>See it for yourself.</h2>
      <div className="co-ctas"><StoreButton className="btn-lg">Add JobFiller to Chrome</StoreButton><a className="btn btn-ghost btn-lg" href="/welcome">Try a practice run</a></div>
    </div></section>
  </Page>;
}
