// applykit.app. One sentence, one product, one button. The story: it reads your résumé, it fills the application,
// it asks only what it must, and — one more thing — you press Submit (the visitor does, on Sam's practice
// application). Then three statements, privacy, pricing, a short FAQ. Claims here must match the extension.
import { useState } from 'react';
import { PLANS } from '../config.js';
import { HeroDemo } from '../components/HeroDemo.jsx';
import { Page, StoreButton } from '../components/Layout.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { AsksVisual, ReadsVisual, TrySubmit } from '../components/Visuals.jsx';

const PLATFORMS = ['Workday', 'Greenhouse', 'Lever', 'Ashby', 'iCIMS', 'SmartRecruiters', 'BambooHR', 'Workable', 'SuccessFactors', 'Taleo'];
const FAQ = [
  ['Does ApplyKit submit applications for me?', 'No. ApplyKit fills the form and asks you about anything it isn’t sure of. You press Submit.'],
  ['Do I need an account?', `No. Everything works in your browser without one. A free Google sign-in adds backup, sync and ${PLANS.free} ApplyKit AI requests a month.`],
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
      <p className="lede">ApplyKit reads your résumé once, then fills Workday, Greenhouse, Lever and every other application for you. You just press Submit.</p>
      <div className="cta"><StoreButton className="btn-lg">Add to Chrome — it’s free</StoreButton><a className="more" href="#story">Watch it work ↓</a></div>
      <div className="stage-demo"><HeroDemo /></div>
    </div></section>

    <section id="story" className="chapter"><div className="wrap split">
      <Reveal className="words"><p className="num">1</p><h2>It reads your résumé.</h2><p>Once, on your computer. Every job, every degree, every skill, ready for every application after.</p></Reveal>
      <ReadsVisual />
    </div></section>

    <section className="chapter alt"><div className="wrap center">
      <Reveal className="words"><p className="num">2</p><h2>It fills the application.</h2><p>Work history into repeating sections. Dropdowns. Your original PDF. Even the Workday account, created and signed in. Custom questions get a draft written from your résumé, marked ✦ AI.</p></Reveal>
      <Reveal className="sites" delay={150}>{PLATFORMS.map(p => <span key={p}>{p}</span>)}<span>+ any form</span></Reveal>
    </div></section>

    <section className="chapter"><div className="wrap split reverse">
      <Reveal className="words"><p className="num">3</p><h2>It asks only what it must.</h2><p>If it isn’t sure, it doesn’t guess. The question waits for you in the dock: one tap, straight into the form.</p></Reveal>
      <AsksVisual />
    </div></section>

    <section className="omt"><div className="wrap center">
      <Reveal><p className="kick">One more thing.</p><h2>You press Submit.</h2><p className="lede">Nothing is ever sent without you. Try it on Sam’s practice application.</p></Reveal>
      <TrySubmit />
    </div></section>

    <section className="trio"><div className="wrap">
      {[['Every field.', 'Contact details, history, dropdowns, uploads, screening questions.'], ['Every site.', 'Workday to Greenhouse to a company’s own careers page.'], ['Only you submit.', 'You see what the employer receives. You press the button.']].map(([t, d], i) =>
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
