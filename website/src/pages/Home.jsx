// applykit.app. One sentence, one product, one button. The hero is ApplyKit on real-looking job sites (a carousel).
// The story: it reads your résumé, it writes the answers, one of you with many profiles, every application remembered,
// and — one more thing — you press Submit (the visitor does, on Sam's practice application). Then three statements,
// privacy, pricing, a short FAQ. Claims here must match the extension.
import { useState } from 'react';
import { PLANS } from '../config.js';
import { Page, StoreButton } from '../components/Layout.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { SiteCarousel } from '../components/SiteCarousel.jsx';
import { HistoryVisual, ReadsVisual, SwitchVisual, TrySubmit, WritesVisual } from '../components/Visuals.jsx';

const FAQ = [
  ['Does ApplyKit submit applications for me?', 'No. ApplyKit fills the form and writes the answers. You look it over and press Submit.'],
  ['Do I need an account?', `No. Everything works in your browser without one. A free Google sign-in adds backup, sync and ${PLANS.free} ApplyKit AI requests a month.`],
  ['Can I keep more than one profile?', 'Yes. Keep one per kind of job, each with its own résumé. ApplyKit picks the best match for each job, and you can switch from the dock in one tap.'],
  ['What does the AI see?', 'Only the questions your profile can’t answer, a trimmed copy of the job post, and your profile and résumé text. Demographic, signature and consent questions are never sent. ApplyKit’s server keeps token counts, never the text.'],
  ['Does it tick consent boxes?', 'It ticks standard acknowledgements like “I certify this information is true”. Signatures, and consent to interview recording or biometric analysis, always wait for you.'],
];

function Faq() {
  const [open, setOpen] = useState(-1);
  return <div className="faq">{FAQ.map(([q, a], i) => <div key={q} className={`qa${open === i ? ' open' : ''}`}>
    <h3><button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{q}<span aria-hidden="true">+</span></button></h3>
    <div className="answer" hidden={open !== i}><p>{a}</p></div></div>)}</div>;
}

export function Home() {
  return <Page sections>
    <section className="hero2"><div className="wrap">
      <p className="kick">ApplyKit for Chrome</p>
      <h1>Fill any job application.<br /><span>In seconds.</span></h1>
      <p className="lede">ApplyKit reads your résumé once, then fills Workday, Greenhouse, Lever and every other application, answers included. You just press Submit.</p>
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
      <Reveal className="words"><p className="num">3</p><h2>One you.<br />Many profiles.</h2><p>Operations for one job, supply chain for the next, each with its own résumé. ApplyKit picks the best match. Switch in one tap from the dock.</p></Reveal>
      <SwitchVisual />
    </div></section>

    <section className="chapter alt"><div className="wrap split reverse">
      <Reveal className="words"><p className="num">4</p><h2>Every application, remembered.</h2><p>Each one you send lands in your history: where, when, what you sent. Move it to Interviewing or Offer, and see your week at a glance.</p></Reveal>
      <HistoryVisual />
    </div></section>

    <section className="omt"><div className="wrap center">
      <Reveal><p className="kick">One more thing.</p><h2>You press Submit.</h2><p className="lede">Nothing is ever sent without you. Try it on Sam’s practice application.</p></Reveal>
      <TrySubmit />
    </div></section>

    <section className="trio"><div className="wrap">
      {[['Every field.', 'Contact details, work history, dropdowns, uploads, and the essays.'], ['Every site.', 'Workday to Greenhouse to a company’s own careers page.'], ['Only you submit.', 'You see what the employer receives. You press the button.']].map(([t, d], i) =>
        <Reveal key={t} delay={i * 120}><h3>{t}</h3><p>{d}</p></Reveal>)}
    </div></section>

    <section id="privacy" className="privacy2"><div className="wrap center">
      <Reveal><h2>Your résumé is read<br />on your computer.</h2>
        <p className="lede">No account needed. No ads, no tracking, never sold. Job-site passwords and API keys never leave your browser. Questions about gender, race, disability or veterans: “Prefer not to say”.</p></Reveal>
    </div></section>

    <section id="pricing" className="pricing2"><div className="wrap center">
      <Reveal><h2>Free. Really.</h2><p className="lede">Autofill is free and unlimited. AI answers are free with your own OpenAI, Gemini or Claude key, or {PLANS.free} a month with a free account.</p></Reveal>
      <Reveal className="pro" delay={120}><div><b>Pro</b><span>{PLANS.pro.toLocaleString()} ApplyKit AI requests a month, no key needed.</span></div><p className="price">${PLANS.proPrice}<small>/month</small></p></Reveal>
    </div></section>

    <section id="faq" className="tight"><div className="wrap"><Faq /></div></section>

    <section className="final"><div className="wrap center">
      <h2>Your next application<br />could take a minute.</h2>
      <StoreButton className="btn-lg">Add ApplyKit to Chrome</StoreButton>
    </div></section>
  </Page>;
}
