// jobfiller.app. One sentence, one product, one button. The hero is JobFiller on real-looking job sites (a carousel).
// The story: it reads your résumé, it writes the answers, one of you with many profiles, every application remembered,
// and — one more thing — it presses Submit too, after showing everything (the visitor watches, and can stop it). Then three statements,
// privacy, pricing, a short FAQ. Claims here must match the extension.
import { useState } from 'react';
import { PLANS } from '../config.js';
import { Page, StoreButton } from '../components/Layout.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { SiteCarousel } from '../components/SiteCarousel.jsx';
import { HistoryVisual, ReadsVisual, SwitchVisual, TrySubmit, WritesVisual } from '../components/Visuals.jsx';

const FAQ = [
  ['What counts as one application?', 'Every question JobFiller AI answers on one job application counts once, however many there are, across all of Workday’s steps. An application is never cut off halfway.'],
  ['What happens when the Sprint Pass ends?', 'You’re back on Free. Nothing renews and nothing is charged again. Your profiles, history and answers all stay.'],
  ['Does JobFiller submit applications for me?', 'Yes, if you let it. On the last page the dock shows everything the employer will receive and counts down. Click anywhere, or Stop, and the Submit button is yours. You can turn it off.'],
  ['Do I need an account?', `No. Everything works in your browser without one. A free Google sign-in adds backup, sync and ${PLANS.free.aiApps} applications a month answered by JobFiller AI.`],
  ['Can I keep more than one profile?', 'Yes. Keep one per kind of job, each with its own résumé. JobFiller picks the best match for each job, and you can switch from the dock in one tap.'],
  ['What does the AI see?', 'Only the questions your profile can’t answer, a trimmed copy of the job post, and your profile and résumé text. Demographic, signature and consent questions are never sent. JobFiller’s server keeps token counts, never the text.'],
  ['Does it tick consent boxes?', 'It ticks standard acknowledgements like “I certify this information is true”. Signatures, and consent to interview recording or biometric analysis, always wait for you.'],
];

// Three plans in one row. Pro defaults to yearly; the toggle shows monthly.
function Plans() {
  const [year, setYear] = useState(true);
  const plans = [
    { name: 'Free', price: '$0', per: 'forever', note: 'Everything you need to apply.', items: ['Autofill on every site, unlimited', 'Continues every page and submits for you', `${PLANS.free.aiApps} applications a month with JobFiller AI`, 'Unlimited AI with your own API key', `${PLANS.free.profiles} profiles`, 'Backup, sync and application history'] },
    { name: 'Pro', price: year ? `$${PLANS.pro.year / 12}` : `$${PLANS.pro.month}`, per: year ? `/month, billed $${PLANS.pro.year} a year` : '/month', note: 'For a steady search.', best: true,
      items: ['Everything in Free', `${PLANS.pro.aiApps} applications a month with JobFiller AI`, 'Unlimited profiles', 'JobFiller AI reads your résumé'] },
    { name: 'Sprint Pass', price: `$${PLANS.pass.price}`, per: `once, for ${PLANS.pass.days} days`, note: 'For an all-out month. Never renews.', items: ['Everything in Pro', `${PLANS.pass.aiApps} applications with JobFiller AI`, 'No subscription to cancel', 'Back to Free when it ends, everything kept'] },
  ];
  return <Reveal className="plans3" delay={120}>
    <div className="period" role="group" aria-label="Billing period">{[['Yearly', true], ['Monthly', false]].map(([l, v]) => <button key={l} type="button" aria-pressed={year === v} onClick={() => setYear(v)}>{l}{v ? <em>save 33%</em> : null}</button>)}</div>
    <div className="cards">{plans.map(p => <div key={p.name} className={`p3${p.best ? ' best' : ''}`}>
      {p.best ? <span className="tag3">Most popular</span> : null}
      <h3>{p.name}</h3><p className="p3-price">{p.price}<small> {p.per}</small></p><p className="p3-note">{p.note}</p>
      <ul>{p.items.map(x => <li key={x}>{x}</li>)}</ul>
      <StoreButton variant={p.best ? 'primary' : 'ghost'}>{p.name === 'Free' ? 'Add to Chrome' : 'Start free, upgrade in the app'}</StoreButton></div>)}</div>
    <p className="p3-foot">Upgrade from the Account page inside JobFiller. Every plan: hands-free filling you can stop anytime, your résumé read on your computer, and your data never sold.</p>
  </Reveal>;
}

function Faq() {
  const [open, setOpen] = useState(-1);
  return <div className="faq">{FAQ.map(([q, a], i) => <div key={q} className={`qa${open === i ? ' open' : ''}`}>
    <h3><button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{q}<span aria-hidden="true">+</span></button></h3>
    <div className="answer" hidden={open !== i}><p>{a}</p></div></div>)}</div>;
}

export function Home() {
  return <Page sections>
    <section className="hero2"><div className="wrap">
      <p className="kick">JobFiller for Chrome</p>
      <h1>Fill any job application.<br /><span>In seconds.</span></h1>
      <p className="lede">JobFiller reads your résumé once, then fills Workday, Greenhouse, Lever and every other application, answers included, page after page, all the way to Submit.</p>
      <div className="cta"><StoreButton className="btn-lg">Add to Chrome — it’s free</StoreButton><a className="more" href="#story">Watch it work ↓</a></div>
      <div className="stage-demo"><SiteCarousel /></div>
    </div></section>

    <section id="story" className="chapter"><div className="wrap split">
      <Reveal className="words"><p className="num">1</p><h2>It reads your résumé.</h2><p>Once, on your computer. Every job, every degree, every skill, ready for every application after.</p></Reveal>
      <ReadsVisual />
    </div></section>

    <section className="chapter alt"><div className="wrap split reverse">
      <Reveal className="words"><p className="num">2</p><h2>It writes the answers.</h2><p>“Why us?” “Tell us about a time…” Every question your profile can’t answer gets an answer written from your résumé and the job post. The dock marks each one AI, so you know what to read before you submit.</p></Reveal>
      <WritesVisual />
    </div></section>

    <section className="chapter"><div className="wrap split">
      <Reveal className="words"><p className="num">3</p><h2>One you.<br />Many profiles.</h2><p>Operations for one job, supply chain for the next, each with its own résumé. JobFiller picks the best match. Switch in one tap from the dock.</p></Reveal>
      <SwitchVisual />
    </div></section>

    <section className="chapter alt"><div className="wrap split reverse">
      <Reveal className="words"><p className="num">4</p><h2>Every application, remembered.</h2><p>Each one you send lands in your history: where, when, what you sent. Move it to Interviewing or Offer, and see your week at a glance.</p></Reveal>
      <HistoryVisual />
    </div></section>

    <section className="omt"><div className="wrap center">
      <Reveal><p className="kick">One more thing.</p><h2>It presses Submit, too.</h2><p className="lede">After showing you everything the employer will receive. Watch it on Sam’s practice application, or stop it.</p></Reveal>
      <TrySubmit />
    </div></section>

    <section className="trio"><div className="wrap">
      {[['Every field.', 'Contact details, work history, dropdowns, uploads, and the essays.'], ['Every site.', 'Workday to Greenhouse to a company’s own careers page.'], ['Every click.', 'Continue, Next, Submit. You see everything first, and one click stops it.']].map(([t, d], i) =>
        <Reveal key={t} delay={i * 120}><h3>{t}</h3><p>{d}</p></Reveal>)}
    </div></section>

    <section id="privacy" className="privacy2"><div className="wrap center">
      <Reveal><h2>Your résumé is read<br />on your computer.</h2>
        <p className="lede">No account needed. No ads, no tracking, never sold. Job-site passwords and API keys never leave your browser. Questions about gender, race, disability or veterans: “Prefer not to say”.</p></Reveal>
    </div></section>

    <section id="pricing" className="pricing2"><div className="wrap center">
      <Reveal><h2>Free. Really.</h2><p className="lede">Autofill on every site is free and unlimited, and so is AI with your own OpenAI, Gemini or Claude key. Pay only if you want JobFiller’s AI to do more.</p></Reveal>
      <Plans />
    </div></section>

    <section id="faq" className="tight"><div className="wrap"><Faq /></div></section>

    <section className="final"><div className="wrap center">
      <h2>Your next application<br />could take a minute.</h2>
      <StoreButton className="btn-lg">Add JobFiller to Chrome</StoreButton>
    </div></section>
  </Page>;
}
