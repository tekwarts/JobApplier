// Careers (jobfiller.app/careers). Honest by design: list real roles only. With none open, it says so and gives a real
// way to get in touch (email), not a form that goes nowhere.
import { SUPPORT } from '../config.js';
import { Page } from '../components/Layout.jsx';
import { Reveal } from '../components/Reveal.jsx';

// Real open roles only: { title, team, where, about }. Empty shows "No open roles right now".
const ROLES = [];

const mail = `mailto:${SUPPORT}?subject=${encodeURIComponent('Careers at JobFiller')}`;

export function Careers() {
  return <Page>
    <section className="co-hero"><div className="wrap">
      <p className="kick">Careers</p>
      <h1>Help people spend less time applying.</h1>
      <p className="lede">JobFiller is a small, independent team building a better way to apply for jobs: careful with people’s data, honest about what AI writes, and free where it counts.</p>
    </div></section>

    <section className="co-story"><div className="wrap">
      <Reveal><h2 className="co-roles-h">Open roles</h2></Reveal>
      {ROLES.length ? <ul className="co-roles">{ROLES.map(r => <li key={r.title}><div><b>{r.title}</b><small>{r.team} · {r.where}</small><p>{r.about}</p></div>
        <a className="btn btn-primary" href={`mailto:${SUPPORT}?subject=${encodeURIComponent('Application: ' + r.title)}`}>Apply by email</a></li>)}</ul>
        : <Reveal className="co-none">
          <b>No open roles right now.</b>
          <p>When we hire, every role is posted here first. If you’d like to work on JobFiller one day, tell us what you’d want to build and where you’ve done something like it. A link to your work says more than a cover letter.</p>
          <a className="btn btn-primary" href={mail}>Email the team</a>
          <small>Goes to {SUPPORT}. We read every message.</small>
        </Reveal>}
    </div></section>

    <section className="co-values"><div className="wrap">
      <Reveal><h2>How we work</h2></Reveal>
      <div className="co-grid">{[
        ['Users first.', 'A change ships when it makes applying easier for real people on real job sites, and it’s tested on those sites.'],
        ['Privacy is the product.', 'Résumés are read on the user’s computer. New features keep it that way.'],
        ['Small and careful.', 'Fewer clicks, fewer settings, clear words. We would rather do one thing well than ten things halfway.'],
      ].map(([t, d], i) => <Reveal key={t} delay={i * 100} className="co-card"><h3>{t}</h3><p>{d}</p></Reveal>)}</div>
      <p className="co-more">More about us: <a href="/about">About JobFiller</a></p>
    </div></section>
  </Page>;
}
