// Our team (jobfiller.app/about): the team first, then what we believe about job seeking and about the product, and
// why JobFiller exists. Claims about the product must stay true to the extension (privacy, AI rules, plans). The team
// uses code names.
import { Page, StoreButton } from '../components/Layout.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { Team } from '../components/Team.jsx';

const JOB_SEEKING = [
  ['You’re not a number.', 'Applying widely is how most people find the right job. Hours of retyping the same résumé shouldn’t be the price of that.'],
  ['Your time belongs to the parts that matter.', 'Choosing where to apply, reaching out to people, getting ready for the interview. Not copying dates into dropdowns.'],
  ['Every application deserves your best answers.', 'A thoughtful draft from your own story beats a blank box at 1 a.m. or an answer pasted from the last job.'],
  ['Rejection is part of it. Losing track shouldn’t be.', 'Knowing where you applied, what you sent and what came back keeps a long search calm.'],
];
const PRODUCT = [
  ['Do the work, then step aside.', 'JobFiller fills every page; you make the decisions. Nothing is sent until you’ve seen it, and one click stops anything.'],
  ['AI should sound like you, and say when it’s AI.', 'Answers come from your résumé and the job post, and each one is marked AI. Questions about gender, race, disability, veterans, signatures and consent never go to AI.'],
  ['Private by default.', 'Your résumé is read on your computer. Without an account nothing leaves your browser. No ads, nothing sold, and your data never trains AI models.'],
  ['Fewer clicks, fewer settings.', 'The best tool gets out of the way. If something needs a manual, we make it simpler instead.'],
  ['Free where it counts.', 'Autofill and submission are free and unlimited on every site, for everyone.'],
];
const Beliefs = ({ title, items }) => <Reveal className="ph-col"><h3>{title}</h3>
  <ol className="ph-list">{items.map(([t, d], i) => <li key={t}><span className="ph-n">{String(i + 1).padStart(2, '0')}</span><div><b>{t}</b><p>{d}</p></div></li>)}</ol></Reveal>;

export function About() {
  return <Page>
    <section className="co-hero tm-hero" id="team"><div className="wrap">
      <p className="kick">Our team</p>
      <h1>The people behind JobFiller.</h1>
      <p className="lede">Four people, three cities: Toronto, Vancouver and New York. From early morning in New York to late evening in Vancouver, someone is at a desk when a job site changes.</p>
      <Team />
    </div></section>

    <section className="co-values ph"><div className="wrap">
      <Reveal><h2>Our philosophy</h2>
        <p className="lede">Applying for a job should be about the job, not about typing the same résumé into a hundred forms. Here’s what we believe, and how it shapes JobFiller.</p></Reveal>
      <div className="ph-grid"><Beliefs title="On job seeking" items={JOB_SEEKING} /><Beliefs title="On the product" items={PRODUCT} /></div>
    </div></section>

    <section className="co-story"><div className="wrap co-split">
      <Reveal className="co-h"><h2>Why we built it</h2></Reveal>
      <Reveal className="co-body">
        <p>Every application asks the same things in a different shape. Workday wants an account first. Greenhouse wants your dates one way, Lever another. Then come the questions no profile covers: “Why us?”, “Tell us about a time…”.</p>
        <p>JobFiller handles all of it. It reads your résumé once, fills every page of every form, writes the open questions from your résumé and the job post, and presses Submit only after you’ve seen what will be sent. Every application lands in one history, so you always know where you stand.</p>
        <p>A person reads every message. <a href="/contact">Write to us</a> with questions, bugs or a site JobFiller doesn’t fill well yet, or <a href="/contact?topic=privacy">about your data</a>. Want to join us? See <a href="/careers">Careers</a>.</p>
      </Reveal>
    </div></section>

    <section className="final"><div className="wrap center">
      <h2>See it for yourself.</h2>
      <div className="co-ctas"><StoreButton className="btn-lg">Add JobFiller to Chrome</StoreButton><a className="btn btn-ghost btn-lg" href="/welcome">Try a practice run</a></div>
    </div></section>
  </Page>;
}
