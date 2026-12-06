// About JobFiller (jobfiller.app/about): why it exists, what it stands for, how it makes money, how to reach the team.
// Every claim here must stay true to the extension (privacy, AI rules, plans); no invented people, numbers or offices.
import { PLANS, PRIVACY, SUPPORT } from '../config.js';
import { Page, StoreButton } from '../components/Layout.jsx';
import { Reveal } from '../components/Reveal.jsx';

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

    <section className="co-story alt"><div className="wrap co-split">
      <Reveal className="co-h"><h2>The team</h2></Reveal>
      <Reveal className="co-body">
        <p>JobFiller is made by a small, independent team. We build for the people who use it, and we test every change on real job sites.</p>
        <p>We read every message. Write to <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a> with questions, bugs or a site JobFiller doesn’t fill well yet, and to <a href={`mailto:${PRIVACY}`}>{PRIVACY}</a> about your data. Want to work with us? See <a href="/careers">Careers</a>.</p>
      </Reveal>
    </div></section>

    <section className="final"><div className="wrap center">
      <h2>See it for yourself.</h2>
      <div className="co-ctas"><StoreButton className="btn-lg">Add JobFiller to Chrome</StoreButton><a className="btn btn-ghost btn-lg" href="/welcome">Try a practice run</a></div>
    </div></section>
  </Page>;
}
