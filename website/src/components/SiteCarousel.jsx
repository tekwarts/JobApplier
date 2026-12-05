// The hero: ApplyKit filling real-looking application pages (Workday, Greenhouse and Lever layouts, fictional employers,
// Sam Rivera the practice candidate) with the dock at the bottom, the way it looks in Chrome. Visitors move between them
// with ‹ › or the tabs, never automatically; the fourth card is every other site. Each page fills when it's shown.
import { useState } from 'react';
import { Check, Dock, PROFILES, ProfileChip, Ring, typed, useTicks } from './Dock.jsx';

const SAM = PROFILES[0];
const SITES = [
  { key: 'workday', name: 'Workday', url: 'northwind.wd3.myworkdayjobs.com/en-US/careers/job/apply', company: 'Northwind Labs', job: 'Operations Manager, Fulfillment',
    steps: ['My Information', 'My Experience', 'Application Questions', 'Voluntary Disclosures', 'Review'],
    fields: [
      { label: 'How Did You Hear About Us?', value: 'LinkedIn', kind: 'select', req: true },
      { label: 'Given Name(s)', value: 'Sam', req: true }, { label: 'Family Name', value: 'Rivera', req: true },
      { label: 'Email Address', value: 'sam.rivera@example.com', req: true },
      { label: 'Phone Device Type', value: 'Mobile', kind: 'select', req: true }, { label: 'Phone Number', value: '416 555 0187', req: true },
      { label: 'Country', value: 'Canada', kind: 'select', req: true },
    ],
    done: { main: 'Step 1 of 5 done', sub: 'My Information', button: { label: 'Save and Continue', short: 'Continue', kbd: true } } },
  { key: 'greenhouse', name: 'Greenhouse', url: 'job-boards.greenhouse.io/harborandpine/jobs/4821077', company: 'Harbor & Pine', job: 'Supply Chain Manager', meta: 'Toronto, Ontario, Canada',
    fields: [
      { label: 'First Name', value: 'Sam', req: true, half: true }, { label: 'Last Name', value: 'Rivera', req: true, half: true },
      { label: 'Email', value: 'sam.rivera@example.com', req: true },
      { label: 'Resume/CV', value: 'Sam-Rivera-Supply-Chain.pdf', kind: 'file', req: true },
      { label: 'LinkedIn Profile', value: 'linkedin.com/in/sam-rivera-ops' },
      { label: 'Why do you want to join Harbor & Pine?', value: 'Your push to cut food waste across 40 DCs is the work I do best: at Harbor Fresh I cut order cycle time 32% with new pick paths and a WMS rollout.', kind: 'ai', req: true },
      { label: 'Are you legally authorized to work in Canada?', value: 'Yes', kind: 'select', req: true },
    ],
    profile: 'sc', done: { main: 'Ready to submit', sub: 'Supply Chain Manager · Harbor & Pine', button: { label: 'Submit application', short: 'Submit' } } },
  { key: 'lever', name: 'Lever', url: 'jobs.lever.co/cobaltfreight/7c1e2f90/apply', company: 'Cobalt Freight', job: 'Operations Lead', meta: 'Toronto · Operations · Full-time',
    fields: [
      { label: 'Resume/CV', value: 'Sam-Rivera-Operations.pdf', kind: 'file', req: true },
      { label: 'Full name', value: 'Sam Rivera', req: true }, { label: 'Email', value: 'sam.rivera@example.com', req: true },
      { label: 'Phone', value: '+1 416 555 0187' }, { label: 'Current company', value: 'Harbor Fresh Distribution' },
      { label: 'What makes you a great fit for Cobalt Freight?', value: 'Eight years running fulfillment for 300+ stores. I led the move to a new WMS and Lean pick paths, cutting cycle time 32% while headcount stayed flat.', kind: 'ai' },
    ],
    done: { main: 'Ready to submit', sub: 'Operations Lead · Cobalt Freight', button: { label: 'Submit application', short: 'Submit' } } },
  { key: 'more', name: 'More', url: 'careers.any-company.com/apply' },
];
const MORE = ['iCIMS', 'SmartRecruiters', 'SuccessFactors', 'Taleo', 'Ashby', 'BambooHR', 'Workable', 'Jobvite', 'Oracle Cloud', 'Personio', 'Teamtailor', 'Recruitee', 'JazzHR', 'Breezy', 'UKG', 'Rippling'];

// Ticks: each field starts 5 apart; AI answers type quickly but are long.
const START = i => 4 + i * 5;
const speedOf = f => f.kind === 'ai' ? 9 : f.kind ? 99 : Math.max(2, Math.ceil(f.value.length / 4));
const endOf = f => START(f.length - 1) + Math.ceil(f[f.length - 1].value.length / speedOf(f[f.length - 1])) + 6;

function Field({ f, st, skin }) {
  const on = Boolean(st.text), cls = `sf sf-${f.kind || 'text'}${on ? ' on' : ''}${st.typing ? ' typing' : ''}${f.half ? ' half' : ''}`;
  const label = <label>{f.label}{f.req ? <i className="req"> *</i> : null}</label>;
  if (f.kind === 'file') return <div className={cls}>{label}<div className="sf-in">{on ? <span className="sf-pdf"><b>PDF</b>{f.value}</span> : <span className="sf-attach">{skin === 'lever' ? 'ATTACH RESUME/CV' : 'Attach'}</span>}</div></div>;
  if (f.kind === 'select') return <div className={cls}>{label}<div className="sf-in"><span>{on ? f.value : skin === 'workday' ? 'Select One' : 'Select…'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></div></div>;
  return <div className={cls}>{label}<div className="sf-in"><span>{st.text}</span>{f.kind === 'ai' && on ? <em className="ai">✦ AI</em> : null}</div></div>;
}

function SitePage({ site, active }) {
  const end = endOf(site.fields), t = useTicks(active, end);
  const states = site.fields.map((f, i) => typed(f.value, START(i), t, speedOf(f)));
  const filled = states.filter((s, i) => s.text === site.fields[i].value).length, done = t >= end;
  const profile = PROFILES.find(p => p.id === site.profile) || SAM;
  const dock = done ? { glyph: <Check />, ...site.done } : t < 3 ? { glyph: <Ring p={0} />, main: 'Filling…', sub: `${site.job} · ${site.company}` }
    : { glyph: <Ring p={filled / site.fields.length} />, main: `Filling · ${Math.round(filled / site.fields.length * 100)}%`, sub: `${site.job} · ${site.company}` };
  return <div className={`site site-${site.key}`}>
    {site.key === 'workday' ? <>
      <div className="wd-top"><b>{site.company}</b><span>Careers</span><i className="wd-av">SR</i></div>
      <div className="wd-body"><h3>{site.job}</h3>
        <ol className="wd-steps">{site.steps.map((s, i) => <li key={s} className={i === 0 ? 'on' : ''}><i />{s}</li>)}</ol>
        <h4>My Information</h4>
        <div className="sf-grid">{site.fields.map((f, i) => <Field key={f.label} f={f} st={states[i]} skin="workday" />)}</div></div>
    </> : site.key === 'greenhouse' ? <div className="gh-body">
      <div className="gh-logo">{site.company}</div><h3>{site.job}</h3><p className="gh-meta">{site.meta}</p>
      <h4>Apply for this job</h4><p className="gh-req"><i className="req">*</i> indicates a required field</p>
      <div className="sf-grid">{site.fields.map((f, i) => <Field key={f.label} f={f} st={states[i]} skin="greenhouse" />)}</div>
    </div> : <>
      <div className="lv-head"><div className="lv-logo">{site.company.split(' ').map(w => w[0]).join('')}</div><div><h3>{site.job}</h3><p>{site.meta}</p></div></div>
      <div className="lv-body"><h4>Submit your application</h4>
        <div className="sf-grid">{site.fields.map((f, i) => <Field key={f.label} f={f} st={states[i]} skin="lever" />)}</div></div>
    </>}
    <Dock {...dock} chip={<ProfileChip profile={profile} />} />
  </div>;
}

function More({ active }) {
  return <div className={`site site-more${active ? ' in' : ''}`}>
    <h3>More websites than you can imagine.</h3>
    <p>Every major applicant system, and the careers page a company built itself.</p>
    <div className="cloud">{MORE.map((n, i) => <span key={n} style={{ '--i': i }}>{n}</span>)}<span className="any" style={{ '--i': MORE.length }}>+ any job form</span></div>
  </div>;
}

export function SiteCarousel() {
  const [at, setAt] = useState(0), n = SITES.length, site = SITES[at];
  const go = d => setAt(x => (x + d + n) % n);
  return <div className="carousel" role="region" aria-roledescription="carousel" aria-label="ApplyKit on job sites"
    onKeyDown={e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }}>
    <div className="tabs" role="tablist" aria-label="Job sites">{SITES.map((s, i) => <button key={s.key} type="button" role="tab" aria-selected={i === at} className={i === at ? 'on' : ''} onClick={() => setAt(i)}>{s.name}</button>)}</div>
    <div className="frame-row">
      <button type="button" className="arrow prev" aria-label="Previous site" onClick={() => go(-1)}><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></svg></button>
      <div className="browser" aria-live="polite">
        <div className="browser-bar"><i /><i /><i /><span>{site.url}</span></div>
        <div className="viewport">{SITES.map((s, i) => <div key={s.key} className={`slide${i === at ? ' on' : ''}`} aria-hidden={i !== at} role="tabpanel" aria-label={s.key === 'more' ? 'More websites' : `${s.name}: ${s.job} at ${s.company}`}>
          {s.key === 'more' ? <More active={i === at} /> : <SitePage site={s} active={i === at} />}</div>)}</div>
      </div>
      <button type="button" className="arrow next" aria-label="Next site" onClick={() => go(1)}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg></button>
    </div>
    <p className="carousel-note">{at === n - 1 ? 'Workday, Greenhouse, Lever and every other site, with the same dock.' : `${site.name} · ${site.company} is a made-up employer. Sam Rivera is our practice candidate.`}</p>
  </div>;
}
