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

const n = v => v.toLocaleString('en-US');
const FAQ = [
  ['What is an AI response?', 'Each time JobFiller AI writes answers for a page your profile doesn’t cover, or reads a résumé, that’s one response. Free includes ' + PLANS.free.aiResponses + ' a month; Premium includes ' + n(PLANS.premium.aiResponses) + '. Counts reset on the 1st.'],
  ['Do I need my own AI API key?', 'No. JobFiller uses its own AI for you. There’s nothing to set up and no key to paste.'],
  ['Does JobFiller submit applications for me?', 'Yes, if you let it, on every plan for free. On the last page the dock shows everything the employer will receive and counts down. Click anywhere, or Stop, and the Submit button is yours. You can turn it off.'],
  ['Do I need an account?', `Not for autofill: it works in your browser without one. A free Google sign-in adds backup, sync and ${PLANS.free.aiResponses} JobFiller AI responses a month.`],
  ['Can I keep more than one profile?', `Yes. Free keeps ${PLANS.free.profiles}; Premium has no limit. Keep one per kind of job, each with its own résumé. JobFiller picks the best match for each job, and you can switch from the dock in one tap.`],
  ['What does the AI see?', 'Only the questions your profile can’t answer, a trimmed copy of the job post, and your profile and résumé text. Demographic, signature and consent questions are never sent. JobFiller’s server keeps token counts, never the text.'],
  ['Does it tick consent boxes?', 'It ticks standard acknowledgements like “I certify this information is true”. Signatures, and consent to interview recording or biometric analysis, always wait for you.'],
];

// Two plans side by side. Autofill and submission are free on both.
function Plans() {
  const plans = [
    { name: 'Free', price: '$0', per: 'forever', note: 'Everything you need to apply.', items: ['Autofill on every site, unlimited', 'Continues every page and submits for you', `${PLANS.free.aiResponses} AI responses a month`, `${PLANS.free.profiles} profiles`, 'Backup, sync and application history'] },
    { name: 'Premium', price: `$${PLANS.premium.month}`, per: '/month', note: 'For a serious search.', best: true,
      items: ['Everything in Free', `${n(PLANS.premium.aiResponses)} AI responses a month`, 'Unlimited profiles', 'Cancel anytime'] },
  ];
  return <Reveal className="plans3 two" delay={120}>
    <div className="cards">{plans.map(p => <div key={p.name} className={`p3${p.best ? ' best' : ''}`}>
      {p.best ? <span className="tag3">Most popular</span> : null}
      <h3>{p.name}</h3><p className="p3-price">{p.price}<small> {p.per}</small></p><p className="p3-note">{p.note}</p>
      <ul>{p.items.map(x => <li key={x}>{x}</li>)}</ul>
      <StoreButton variant={p.best ? 'primary' : 'ghost'}>{p.name === 'Free' ? 'Add to Chrome' : 'Start free, upgrade in the app'}</StoreButton></div>)}</div>
    <p className="p3-foot">Upgrade from the Account page inside JobFiller. Every plan: autofill and submission free, hands-free filling you can stop anytime, your résumé read on your computer, and your data never sold.</p>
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
      <div className="cta"><StoreButton className="btn-lg">Add to Chrome — it’s free</StoreButton><a className="more" href="/welcome">Try a practice run →</a></div>
      <div className="stage-demo"><SiteCarousel /></div>
    </div></section>

    <section id="story" className="chapter"><div className="wrap split">
      <Reveal className="words"><p className="num">1</p><h2>It reads your résumé.</h2><p>Once, on your computer. Every job, every degree, every skill, ready for every application after.</p></Reveal>
      <ReadsVisual />
    </div></section>

    <section className="chapter alt"><div className="wrap split reverse">
      <Reveal className="words"><p className="num">2</p><h2>It writes the answers.</h2><p>“Why us?” “Tell us about a time…” Every question your profile can’t answer gets an answer written from your résumé and the job post, right on the page. No interruptions: nothing to press while AI writes. The dock marks each answer AI, so you know what to read before you submit.</p></Reveal>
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
      <p className="omt-try"><a href="/welcome">Or try the whole thing yourself, from résumé to history →</a></p>
      <TrySubmit />
    </div></section>

    <section className="trio"><div className="wrap">
      {[['Every field.', 'Contact details, work history, dropdowns, uploads, and the essays.'], ['Every site.', 'Workday to Greenhouse to a company’s own careers page.'], ['Every click.', 'Continue, Next, Submit. You see everything first, and one click stops it.']].map(([t, d], i) =>
        <Reveal key={t} delay={i * 120}><h3>{t}</h3><p>{d}</p></Reveal>)}
    </div></section>

    <section id="privacy" className="privacy2"><div className="wrap center">
      <Reveal><h2>Your résumé is read<br />on your computer.</h2>
        <p className="lede">Free account, one tap with Google. No ads, no tracking, never sold. Job-site passwords never leave your browser. Questions about gender, race, disability or veterans: “Prefer not to say”.</p></Reveal>
    </div></section>

    <section id="pricing" className="pricing2"><div className="wrap center">
      <Reveal><h2>Free. Really.</h2><p className="lede">Autofill and submission are free and unlimited on every site, for everyone. AI is built in, with no key to set up. Pay only if you want JobFiller’s AI to do more.</p></Reveal>
      <Plans />
    </div></section>

    <section id="faq" className="tight"><div className="wrap"><Faq /></div></section>

    <section className="final"><div className="wrap center">
      <h2>Your next application<br />could take a minute.</h2>
      <StoreButton className="btn-lg">Add JobFiller to Chrome</StoreButton>
    </div></section>
  </Page>;
}
