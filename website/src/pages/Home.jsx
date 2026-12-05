// applykit.app: what ApplyKit is, how it works, privacy, pricing and FAQ. Claims here must match the extension.
import { useState } from 'react';
import { PLANS } from '../config.js';
import { HeroDemo } from '../components/HeroDemo.jsx';
import { Icon } from '../components/Icons.jsx';
import { Page, StoreButton } from '../components/Layout.jsx';

const PLATFORMS = ['Workday', 'Greenhouse', 'Ashby', 'Lever', 'iCIMS', 'SmartRecruiters', 'BambooHR', 'Workable', 'SuccessFactors', 'Phenom', 'Taleo'];
const STEPS = [
  ['Drop your résumé', 'ApplyKit reads it into a profile: contact details, every job, every degree, your skills. Then you try it on a practice application before a real one.'],
  ['Open any application', 'A small dock appears at the bottom and fills the form, including multi-page Workday flows, dropdowns and your résumé file.'],
  ['Answer what’s left, submit', 'Anything ApplyKit isn’t sure about waits for you in the dock. Tap an answer, look it over, and press Submit yourself.'],
];
const FEATURES = [
  ['history', 'Full work history and education', 'Every role and degree entered into repeating sections, with dates, locations and descriptions.'],
  ['spark', 'AI for custom questions', '“Why us?” and screening questions drafted from your résumé and the job post, marked ✦ AI so you check them.'],
  ['lock', 'Workday sign-in, done', 'Creates the candidate account and signs you in on each company’s Workday site, so you go straight to the form.'],
  ['file', 'Your real résumé file', 'Uploads your original PDF, and picks the right version when you keep a résumé per role.'],
  ['shield', 'Sensitive questions stay yours', 'Gender, race, disability and veteran questions default to “Prefer not to say”. Signatures and recording consent always wait for you.'],
  ['pulse', 'Application history', 'Every application tracked automatically: company, role, date and status, so you never lose count.'],
];
const FAQ = [
  ['Does ApplyKit submit applications for me?', 'No. ApplyKit fills the form and shows you anything it wasn’t sure about. You review the application and press Submit yourself.'],
  ['Do I need an account?', `No. ApplyKit works fully without one and keeps everything in your browser. A free Google sign-in adds backup and sync and ${PLANS.free} ApplyKit AI requests a month.`],
  ['Which job sites does it work on?', 'Workday, Greenhouse, Ashby, Lever, iCIMS, SmartRecruiters, BambooHR, Workable, SuccessFactors, Phenom, Taleo and more. On other sites, tap “Autofill anyway” and ApplyKit fills what it recognizes.'],
  ['What does the AI see?', 'Only the questions your profile can’t answer, a trimmed copy of the job post, and your profile and résumé text. Demographic, signature and consent questions are never sent. ApplyKit’s server forwards AI requests and keeps only token counts, never the text.'],
  ['Does it tick consent boxes?', 'It ticks standard acknowledgements such as “I certify this information is true”. Signatures, and consent to interview recording or biometric analysis, always wait for you.'],
  ['Can I use my own OpenAI, Gemini or Claude key?', 'Yes. Add it on the LLM API page; requests then go straight from your browser to that provider, with no limit from ApplyKit.'],
  ['How do I cancel Pro?', 'Open ApplyKit account in the extension and choose Manage billing. You keep Pro until the end of the period you paid for.'],
];

function Faq() {
  const [open, setOpen] = useState(0);
  return <div className="faq">{FAQ.map(([q, a], i) => <div key={q} className={`qa${open === i ? ' open' : ''}`}>
    <h3><button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{q}<span aria-hidden="true">+</span></button></h3>
    <div className="answer" hidden={open !== i}><p>{a}</p></div></div>)}</div>;
}

export function Home() {
  return <Page sections>
    <section className="hero"><div className="wrap">
      <div>
        <p className="eyebrow">Job application autofill for Chrome</p>
        <h1>Apply in minutes, <em>not hours.</em></h1>
        <p className="lede">ApplyKit fills every field from your résumé: work history, education, dropdowns and uploads. AI drafts the custom questions. You check it and press Submit.</p>
        <div className="cta"><StoreButton><Icon name="plus" size={18} />Add to Chrome, it’s free</StoreButton><a className="btn btn-ghost" href="#how">See how it works</a></div>
        <p className="note">Free. No account needed.</p>
      </div>
      <HeroDemo />
    </div></section>

    <div className="platforms"><div className="wrap">
      <p>Works on the job sites you actually apply through</p>
      <div className="chips">{PLATFORMS.map(p => <span key={p}>{p}</span>)}<span>+ any form</span></div>
    </div></div>

    <section id="how"><div className="wrap">
      <div className="center"><p className="eyebrow">How it works</p><h2>Set up once. Then every application is one click.</h2></div>
      <ol className="steps">{STEPS.map(([t, d], i) => <li key={t}><span className="num">{i + 1}</span><h3>{t}</h3><p>{d}</p></li>)}</ol>
    </div></section>

    <section id="features" className="features"><div className="wrap">
      <div className="center"><p className="eyebrow">Features</p><h2>The tedious parts, handled.</h2>
        <p className="lede">Built for the forms that waste the most time: the ones that make you retype your résumé.</p></div>
      <div className="grid">{FEATURES.map(([icon, t, d]) => <div key={t} className="feat"><div className="ic"><Icon name={icon} /></div><h3>{t}</h3><p>{d}</p></div>)}</div>
    </div></section>

    <section id="privacy" className="privacy"><div className="wrap"><div className="box">
      <div><p className="eyebrow light">Privacy</p><h2>Your data stays on your computer.</h2>
        <p className="lede">ApplyKit works without an account. Signing in is optional, and only adds backup, sync and AI answers.</p></div>
      <ul>{['Your résumé is read on your computer, not uploaded to read it.', 'Nothing is submitted until you press Submit.', 'Job-site passwords and API keys never leave your browser.', 'No ads, no tracking, and we never sell your data.', 'Delete your account and its cloud copy anytime.'].map(x => <li key={x}><Icon name="check" size={15} />{x}</li>)}</ul>
    </div></div></section>

    <section id="pricing"><div className="wrap">
      <div className="center"><p className="eyebrow">Pricing</p><h2>Free to fill. Pay only for more AI.</h2>
        <p className="lede">Autofill is free and unlimited. Bring your own OpenAI, Gemini or Claude key and AI is free too.</p></div>
      <div className="plans">
        <div className="plan"><h3>Free</h3><p className="price">$0</p><p className="for">For everyone</p>
          <ul>{['Unlimited autofill on every job site', `${PLANS.free} ApplyKit AI requests a month`, 'Unlimited AI with your own API key', 'Backup and sync with Google sign-in', 'Application history'].map(x => <li key={x}><Icon name="check" size={16} />{x}</li>)}</ul>
          <StoreButton variant="ghost">Add to Chrome</StoreButton></div>
        <div className="plan pro"><h3>Pro <span className="tag">For active job hunts</span></h3><p className="price">${PLANS.proPrice}<small> / month</small></p><p className="for">Cancel anytime</p>
          <ul>{['Everything in Free', `${PLANS.pro.toLocaleString()} ApplyKit AI requests a month`, 'No API key to set up'].map(x => <li key={x}><Icon name="check" size={16} />{x}</li>)}</ul>
          <StoreButton>Get ApplyKit</StoreButton></div>
      </div>
      <p className="center note">One AI request answers every question on a page. Upgrade inside the extension, under ApplyKit account.</p>
    </div></section>

    <section id="faq" className="tight"><div className="wrap">
      <div className="center"><p className="eyebrow">FAQ</p><h2>Questions, answered.</h2></div>
      <Faq />
    </div></section>

    <section className="final"><div className="wrap center">
      <h2>Your next application could take two minutes.</h2>
      <StoreButton className="btn-lg">Add ApplyKit to Chrome</StoreButton>
    </div></section>
  </Page>;
}
