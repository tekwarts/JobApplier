// The hero: JobFiller on the three most common applicant systems, drawn after their real application pages
// (all five Workday steps, a Greenhouse job board, a Lever apply page; fictional employers, Sam Rivera the
// practice candidate) with the dock exactly as it behaves there: "Ready to fill" → Fill → filling → done. Like the real
// product, fields are filled in the site's own inputs with nothing painted on them; answers JobFiller's AI wrote are
// marked AI in the dock's review sheet. Visitors move between sites with ‹ › or the tabs, never automatically.
import { useEffect, useRef, useState } from 'react';
import { COUNT, Check, Dock, Logo, PROFILES, ProfileChip, Ring, finalDock, useTicks } from './Dock.jsx';

const OPS = PROFILES[0], CHAIN = PROFILES[1];
const WHY_HP = 'Your push to cut food waste across 40 distribution centers is the work I do best. At Harbor Fresh I cut order cycle time 32% with new pick paths and a WMS rollout.';
const WHY_CF = 'Eight years running fulfillment for 300+ stores. I led our move to a new WMS and Lean pick paths, cutting cycle time 32% with flat headcount.';
const SITES = [
  { key: 'workday', name: 'Workday', url: 'northwind.wd3.myworkdayjobs.com/en-US/careers/job/Chicago-IL/Operations-Manager--Fulfillment_R-10482/apply/applyManually', company: 'Northwind Labs', job: 'Operations Manager, Fulfillment', profile: OPS,
    pages: [
      { name: 'My Information', fields: [
        { id: 'hear', label: 'How Did You Hear About Us?', value: 'LinkedIn', kind: 'prompt', req: true },
        { id: 'prev', label: 'Have you previously worked for Northwind Labs?', value: 'No', kind: 'radio', options: ['Yes', 'No'], req: true },
        { id: 'country', label: 'Country', value: 'United States of America', kind: 'dropdown', req: true },
        { id: 'given', label: 'Given Name(s)', value: 'Sam', req: true, group: 'Legal Name' },
        { id: 'family', label: 'Family Name', value: 'Rivera', req: true },
        { id: 'city', label: 'City', value: 'Chicago', group: 'Address' },
        { id: 'email', label: 'Email Address', value: 'sam.rivera@example.com', group: 'Email' },
        { id: 'device', label: 'Phone Device Type', value: 'Mobile', kind: 'dropdown', req: true, group: 'Phone' },
        { id: 'phone', label: 'Phone Number', value: '312 555 0187', req: true } ] },
      { name: 'My Experience', fields: [
        { id: 'title', label: 'Job Title', value: 'Operations Manager', req: true, group: 'Work Experience 1' },
        { id: 'company', label: 'Company', value: 'Harbor Fresh Distribution', req: true },
        { id: 'loc', label: 'Location', value: 'Chicago, IL' },
        { id: 'current', label: 'I currently work here', value: true, kind: 'check' },
        { id: 'from', label: 'From', value: '06/2021', req: true, kind: 'date' },
        { id: 'desc', label: 'Role Description', value: 'Run fulfillment for 300+ stores across the Midwest. Led the WMS rollout and pick-path redesign that cut order cycle time 32%.', kind: 'area' },
        { id: 'school', label: 'School or University', value: 'DePaul University', req: true, group: 'Education 1' },
        { id: 'degree', label: 'Degree', value: 'Bachelor of Commerce', kind: 'dropdown', req: true },
        { id: 'cv', label: 'Upload a file (5MB max)', value: OPS.resume, kind: 'file', group: 'Resume/CV' } ] },
      { name: 'Application Questions', fields: [
        { id: 'auth', label: 'Are you legally authorized to work in the United States?', value: 'Yes', kind: 'dropdown', req: true },
        { id: 'spons', label: 'Will you now or in the future require sponsorship to work in the United States?', value: 'No', kind: 'dropdown', req: true },
        { id: 'years', label: 'How many years of operations management experience do you have?', value: '8+ years', kind: 'dropdown', req: true },
        { id: 'why', label: 'Why are you interested in this role at Northwind Labs?', value: 'Northwind is scaling same-day fulfillment, the work I do best. At Harbor Fresh I cut order cycle time 32% with new pick paths and a WMS rollout.', kind: 'area', ai: true, req: true } ] },
      { name: 'Voluntary Disclosures', fields: [
        { id: 'gender', label: 'Gender', value: 'I do not wish to answer', kind: 'dropdown' },
        { id: 'vm', label: 'Do you identify as a member of a visible minority?', value: 'I do not wish to answer', kind: 'dropdown' },
        { id: 'terms', label: 'I have read and consent to the Terms and Conditions', value: true, kind: 'check', req: true, group: 'Terms and Conditions' } ] },
      { name: 'Review', review: true },
    ] },
  { key: 'greenhouse', name: 'Greenhouse', url: 'job-boards.greenhouse.io/harborandpine/jobs/4821077', company: 'Harbor & Pine', job: 'Supply Chain Manager', loc: 'Chicago, Illinois', profile: CHAIN,
    fields: [
      { id: 'first', label: 'First Name', value: 'Sam', req: true }, { id: 'last', label: 'Last Name', value: 'Rivera', req: true },
      { id: 'email', label: 'Email', value: 'sam.rivera@example.com', req: true },
      { id: 'phone', label: 'Phone', value: '312 555 0187', kind: 'phone', req: true },
      { id: 'loc', label: 'Location (City)', value: 'Chicago, Illinois, United States', req: true },
      { id: 'cv', label: 'Resume/CV', value: CHAIN.resume, kind: 'file', req: true },
      { id: 'li', label: 'LinkedIn Profile', value: 'https://www.linkedin.com/in/sam-rivera-ops' },
      { id: 'auth', label: 'Are you legally authorized to work in the United States?', value: 'Yes', kind: 'select', req: true },
      { id: 'why', label: 'Why do you want to join Harbor & Pine?', value: WHY_HP, kind: 'textarea', ai: true, req: true },
    ] },
  { key: 'lever', name: 'Lever', url: 'jobs.lever.co/cobaltfreight/7c1e2f90-55d1-4b8e-a0c4-2f1d6e9b3a71/apply', company: 'Cobalt Freight', job: 'Operations Lead', loc: 'Chicago, Illinois', team: 'Operations / Full-Time / On-Site', profile: OPS,
    fields: [
      { id: 'cv', label: 'Resume/CV', value: OPS.resume, kind: 'file', req: true },
      { id: 'name', label: 'Full name', value: 'Sam Rivera', req: true }, { id: 'email', label: 'Email', value: 'sam.rivera@example.com', req: true },
      { id: 'phone', label: 'Phone', value: '+1 312 555 0187' }, { id: 'loc', label: 'Current location', value: 'Chicago, Illinois, United States', req: true },
      { id: 'co', label: 'Current company', value: 'Harbor Fresh Distribution' },
      { id: 'li', label: 'LinkedIn URL', value: 'https://www.linkedin.com/in/sam-rivera-ops', section: 'Links' },
      { id: 'add', label: 'Additional information', value: WHY_CF, kind: 'textarea', ai: true, section: 'Additional information' },
    ] },
  { key: 'more', name: 'More', url: 'careers.any-company.com/apply' },
];
const MORE = ['iCIMS', 'SmartRecruiters', 'SuccessFactors', 'Taleo', 'Ashby', 'BambooHR', 'Workable', 'Jobvite', 'Oracle Cloud', 'Personio', 'Teamtailor', 'Recruitee', 'JazzHR', 'Breezy', 'UKG', 'Rippling'];

// Timeline in ticks of 110 ms: the dock offers to fill, Fill is pressed, fields fill in page order (AI answers last,
// once written), then the dock shows what's next.
const PRESS = 9, FILL = 12, GAP = 3, WRITE = 9;
function timeline(fields) {
  const plain = fields.filter(f => !f.ai), at = {};
  plain.forEach((f, i) => { at[f.id] = FILL + i * GAP; });
  const writeFrom = FILL + plain.length * GAP;
  fields.filter(f => f.ai).forEach((f, i) => { at[f.id] = writeFrom + WRITE + i * GAP; });
  return { at, writeFrom, end: Math.max(...Object.values(at)) + 6 + COUNT + 30 };
}

const Chevron = () => <svg className="ic-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;
const Req = () => <abbr className="req" title="required">*</abbr>;

// JobFiller AI at work, as in the extension: the question being written sparkles ("AI writing…") until its answer
// lands. Drawn over the page (never inside the site's own markup), following the field as the page scrolls.
const SPARK = 'M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z';
const Spark = ({ className = '', style }) => <svg className={className} style={style} viewBox="0 0 16 16" aria-hidden="true"><path d={SPARK} /></svg>;
const AI_BOX = '[data-f="ID"] .wd-in, [data-f="ID"] .lv-area, [data-f="ID"].gh-box';
function AiGlow({ page, ids }) {
  const [boxes, setBoxes] = useState([]), key = ids.join(',');
  useEffect(() => {
    if (!ids.length) { setBoxes([]); return; }
    let frame = 0;
    const draw = () => {
      const box = page.current, site = box?.parentElement; if (!site) return;
      const o = site.getBoundingClientRect();
      setBoxes(ids.map(id => box.querySelector(AI_BOX.replaceAll('ID', id))).filter(Boolean).map(el => { const r = el.getBoundingClientRect(); return { l: r.left - o.left, t: r.top - o.top, w: r.width, h: r.height }; }));
      frame = requestAnimationFrame(draw);
    };
    draw(); return () => cancelAnimationFrame(frame);
  }, [key]); // eslint-disable-line
  return boxes.map((b, i) => <div key={i} className="ai-ov" aria-hidden="true" style={{ left: b.l - 4, top: b.t - 4, width: b.w + 8, height: b.h + 8 }}>
    <Spark className="ab-star s1" /><Spark className="ab-star s2" /><Spark className="ab-star s3" /><i className="sf-ai-tag"><Spark />AI writing…</i></div>);
}
const aiDock = (main) => ({ glyph: <span className="kd-glyph tw-ai-glyph" aria-hidden="true"><Spark /></span>, main, sub: 'No interruptions. AI handles it for you.', tone: 'ai' });

// Workday, every step: JobFiller fills a page, presses its "Save and Continue" itself after a moment, fills
// the next, up to Review, where Submit is left for you. Timeline in ticks, built once per site.
function workdayTimeline(pages) {
  const steps = []; let t = FILL;
  pages.forEach(pg => {
    if (pg.review) { steps.push({ start: t, at: {}, done: t + 3, press: Infinity }); return; }
    const at = {}; let k = t + 3;
    pg.fields.forEach(f => { at[f.id] = f.ai ? k + WRITE : k; k = at[f.id] + GAP; });
    const done = k + 2, press = done + 12;
    steps.push({ start: t, at, done, press }); t = press + 4;
  });
  return { steps, end: steps[steps.length - 1].done + COUNT + 30 };
}

function WorkdayField({ f, v }) {
  return <div className="wd-field"><label>{f.kind === 'check' ? null : <>{f.label}{f.req ? <Req /> : null}</>}</label>
    {f.kind === 'prompt' ? <div className="wd-in prompt">{v ? <span className="wd-pill"><b>×</b>{f.value}</span> : <span className="ph">Search</span>}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg></div>
      : f.kind === 'radio' ? <div className="wd-radios">{f.options.map(o => <span key={o} className={v && o === f.value ? 'on' : ''}><i />{o}</span>)}</div>
      : f.kind === 'dropdown' ? <div className="wd-in dd"><span className={v ? '' : 'ph'}>{v ? f.value : 'Select One'}</span><Chevron /></div>
      : f.kind === 'check' ? <span className={`wd-check${v ? ' on' : ''}`}><i />{f.label}{f.req ? <Req /> : null}</span>
      : f.kind === 'date' ? <div className="wd-in date"><span className={v ? '' : 'ph'}>{v ? f.value : 'MM/YYYY'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg></div>
      : f.kind === 'file' ? <div className={`wd-drop${v ? ' got' : ''}`}>{v ? <span className="wd-fileok"><b>PDF</b>{f.value}<em>Successfully Uploaded!</em></span> : <><span>Drop file here</span><span className="wd-btn">Select files</span></>}</div>
      : f.kind === 'area' ? <div className="wd-in area"><span>{v ? f.value : ''}</span></div>
      : <div className="wd-in"><span>{v ? f.value : ''}</span></div>}</div>;
}

function Workday({ site, step, on }) {
  const pg = site.pages[step]; let group = null;
  return <div className="wd">
    <header className="wd-head"><span className="wd-logo">NORTHWIND</span><b>Northwind Labs Careers</b>
      <span className="wd-util"><span>English</span><i>|</i><span>Settings</span><i>|</i><span>sam.rivera@example.com</span></span>
      <nav><span>Search for Jobs</span><span>Candidate Home</span></nav></header>
    <div className="wd-page"><div className="wd-card">
      <a className="wd-back">← Back to Job Posting</a>
      <h3 className="wd-job">{site.job}</h3>
      <ol className="wd-steps">{site.pages.map((p, i) => <li key={p.name} className={i < step ? 'past' : i === step ? 'on' : ''}><i>{i < step ? '✓' : ''}</i>{p.name}</li>)}</ol>
      <h4 className="wd-title">{pg.name}</h4>
      {pg.review ? <div className="wd-review">{site.pages.filter(p => !p.review).map(p => <section key={p.name}><h5 className="wd-group">{p.name}</h5>
          {p.fields.map(f => <div key={f.id} className="wd-rv"><small>{f.label}</small><span>{f.value === true ? 'Yes' : f.value}</span></div>)}</section>)}</div>
        : <><p className="wd-reqnote"><Req /> Indicates a required field</p>
          {pg.fields.map(f => { const head = f.group && f.group !== group ? (group = f.group) : null;
            return <div key={f.id} data-f={f.id}>{head ? <h5 className="wd-group">{head}</h5> : null}<WorkdayField f={f} v={on(f.id)} /></div>; })}</>}
    </div></div>
    <footer className="wd-foot"><span className="wd-btn">Back</span><span className={`wd-btn primary${pg.review ? ' final' : ''}`}>{pg.review ? 'Submit' : 'Save and Continue'}</span></footer>
  </div>;
}

function WorkdayPage({ site, active }) {
  const [{ steps, end }] = useState(() => workdayTimeline(site.pages)), t = useTicks(active, end, 110, 45);
  const step = Math.max(0, steps.findLastIndex(s => t >= s.start)), cur = steps[step], pg = site.pages[step];
  const on = id => t >= (cur.at[id] ?? Infinity), page = useRef(null);
  const fields = pg.fields || [], filled = fields.filter(f => on(f.id)).length;
  const latest = [...fields].reverse().find(f => on(f.id))?.id;
  useEffect(() => { const box = page.current; if (!box) return;
    const el = latest && box.querySelector(`[data-f="${latest}"]`);
    box.scrollTo({ top: el ? Math.max(0, el.offsetTop - 170) : 0, behavior: el ? 'smooth' : 'auto' }); }, [latest, step]);
  const job = `${site.job} · ${site.company}`, chip = <ProfileChip profile={site.profile} />;
  // Every line names the page ("Page 2 of 5"), so it's clear Workday is moving on, not stuck on one long page.
  const total = site.pages.length, next = site.pages[step + 1];
  const writing = t >= FILL && !pg.review && filled >= fields.filter(f => !f.ai).length ? fields.filter(f => f.ai && !on(f.id)).map(f => f.id) : [];
  let dock;
  if (t < FILL) dock = { glyph: <Logo />, main: 'Ready to fill', sub: job, chip, button: { label: 'Fill', press: t >= PRESS, cursor: t >= PRESS - 4 } };
  else if (pg.review) dock = finalDock({ t: t - cur.done, company: site.company, job, profile: site.profile,
    rows: site.pages.filter(p => !p.review).flatMap(p => p.fields.map(f => [f.label, f.value === true ? 'Yes' : f.value, f.ai])) });
  else if (writing.length) dock = { ...aiDock(`Page ${step + 1} of ${total} · Writing an answer`), chip };
  else if (t < cur.done) dock = { glyph: <Ring p={fields.length ? filled / fields.length : 0} />, main: t < cur.start + 3 ? `Opening page ${step + 1} of ${total}…` : `Page ${step + 1} of ${total} · Filling ${Math.round(filled / fields.length * 100)}%`,
    sub: fields.some(f => f.ai && !on(f.id)) && filled >= fields.filter(f => !f.ai).length ? 'Writing an answer from Sam’s résumé…' : pg.name, chip };
  else dock = { glyph: <Ring p={(t - cur.done) / (cur.press - cur.done)} />, main: `Page ${step + 1} of ${total} done`, sub: next ? `Next: page ${step + 2}, ${next.name}…` : 'Going on…', tone: 'ok', chip, button: { label: 'Stay here', tint: true } };
  return <div className="site site-workday">
    <div className="site-scroll" ref={page}><Workday site={site} step={step} on={on} /></div>
    <AiGlow page={page} ids={active ? writing : []} />
    {/* Which Workday page this is, always in view (the page's own step list scrolls away); it pops on each new page. */}
    {t >= FILL ? <div className="wd-pager" key={step} aria-live="polite"><b>Page {step + 1} of {total}</b><span>{pg.name}</span>
      <i className="dots" aria-hidden="true">{site.pages.map((p, i) => <i key={p.name} className={i < step ? 'past' : i === step ? 'on' : ''} />)}</i></div> : null}
    <Dock {...dock} className="lift" />
  </div>;
}

function Greenhouse({ site, on }) {
  return <div className="gh"><div className="gh-wrap">
    <div className="gh-logo">H&amp;P</div>
    <a className="gh-back">‹ Back to jobs</a>
    <div className="gh-top"><div><h3>{site.job}</h3><p className="gh-loc"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-5.3-6-10a6 6 0 0112 0c0 4.7-6 10-6 10z" /><circle cx="12" cy="11" r="2" /></svg>{site.loc}</p></div><span className="gh-apply">Apply</span></div>
    <hr />
    <h4>Apply for this job</h4><p className="gh-reqnote"><span className="req">*</span> indicates a required field</p>
    {site.fields.map(f => {
      const v = on(f.id);
      if (f.kind === 'file') return <div key={f.id} data-f={f.id} className="gh-file"><label>{f.label} <span className="req">*</span></label>
        {v ? <p className="gh-attached"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h8l4 4v16H6z" /></svg>{f.value}<b>×</b></p>
          : <div className="gh-btns">{['Attach', 'Dropbox', 'Google Drive', 'Enter manually'].map(b => <span key={b}>{b}</span>)}</div>}
        <small>Accepted file types: pdf, doc, docx, txt, rtf</small></div>;
      if (f.kind === 'phone') return <div key={f.id} data-f={f.id} className="gh-row"><div className="gh-box narrow"><label>Country<span className="req">*</span></label><div className="gh-val">{v ? '🇺🇸 +1' : ''}<span className="gh-tri">▼</span></div></div>
        <div className="gh-box"><label>{f.label}<span className="req">*</span></label><div className="gh-val">{v ? f.value : ''}</div></div></div>;
      return <div key={f.id} data-f={f.id} className={`gh-box${f.kind === 'textarea' ? ' area' : ''}`}><label>{f.label}{f.req ? <span className="req">*</span> : null}</label>
        <div className="gh-val"><span>{v ? f.value : f.kind === 'select' ? <span className="ph">Select...</span> : ''}</span>{f.kind === 'select' ? <span className="gh-tri">{v ? '×  ' : ''}▼</span> : null}</div></div>;
    })}
  </div></div>;
}

function Lever({ site, on }) {
  let last = null;
  return <div className="lv">
    <div className="lv-head"><div className="lv-wrap"><div className="lv-logo">cobalt<b>freight</b></div><h3>{site.job}</h3><p className="lv-loc">{site.loc}</p><p className="lv-team">{site.team}</p></div></div>
    <div className="lv-body"><div className="lv-wrap">
      {site.fields.map(f => {
        const v = on(f.id), s = f.section || last || 'Submit your application', head = s !== last ? s : null; last = s;
        return <div key={f.id} data-f={f.id}>{head ? <h4>{head}</h4> : null}
          {f.kind === 'textarea' ? <div className="lv-area">{v ? f.value : <span className="ph">Add a cover letter or anything else you want to share.</span>}</div>
            : <div className="lv-row"><label>{f.label}{f.req ? <span className="req">✱</span> : null}</label>
              {f.kind === 'file' ? <div className="lv-file"><span className="lv-attach"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 6l-7.5 7.5a2 2 0 002.8 2.8L19 8.6a4 4 0 00-5.7-5.7L5.6 10.6a6 6 0 008.5 8.5L20 13" /></svg>{v ? f.value : 'Attach resume/CV'}</span>{v ? <span className="lv-ok">✓</span> : null}</div>
                : <div className="lv-in">{v ? f.value : ''}</div>}</div>}</div>;
      })}
    </div></div>
  </div>;
}

function SitePage({ site, active }) {
  const [{ at, writeFrom, end }] = useState(() => timeline(site.fields)), t = useTicks(active, end, 110, 45);
  const last = Math.max(...Object.values(at)) + 6, on = id => t >= at[id], done = t >= last, page = useRef(null);
  const filled = site.fields.filter(f => on(f.id)).length, total = site.fields.length;
  // Like a real page, it scrolls to keep the field being filled in view; back to the top when it starts again.
  const latest = [...site.fields].reverse().find(f => on(f.id))?.id;
  useEffect(() => {
    const box = page.current; if (!box) return;
    if (!latest) { box.scrollTo({ top: 0 }); return; }
    const el = box.querySelector(`[data-f="${latest}"]`); if (el) box.scrollTo({ top: Math.max(0, el.offsetTop - 170), behavior: 'smooth' });
  }, [latest]);
  const job = `${site.job} · ${site.company}`;
  const writing = t >= writeFrom && t >= FILL ? site.fields.filter(f => f.ai && !on(f.id)).map(f => f.id) : [];
  let dock;
  if (t < FILL) dock = { glyph: <Logo />, main: 'Ready to fill', sub: job, chip: <ProfileChip profile={site.profile} />, button: { label: 'Fill', press: t >= PRESS, cursor: t >= PRESS - 4 } };
  else if (writing.length) dock = { ...aiDock('Writing an answer'), chip: <ProfileChip profile={site.profile} /> };
  else if (!done) dock = { glyph: <Ring p={filled / total} />, main: `Filling · ${Math.round(filled / total * 100)}%`, sub: t >= writeFrom && site.fields.some(f => f.ai && !on(f.id)) ? 'Writing an answer from Sam’s résumé…' : job, chip: <ProfileChip profile={site.profile} /> };
  else dock = finalDock({ t: t - last, company: site.company, job, profile: site.profile, rows: site.fields.map(f => [f.label, f.value, f.ai]) });
  const Skin = { greenhouse: Greenhouse, lever: Lever }[site.key];
  return <div className={`site site-${site.key}`}>
    <div className="site-scroll" ref={page}><Skin site={site} on={on} /></div>
    <AiGlow page={page} ids={active ? writing : []} />
    <Dock {...dock} />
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
  return <div className="carousel" role="region" aria-roledescription="carousel" aria-label="JobFiller on job sites"
    onKeyDown={e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }}>
    <div className="tabs" role="tablist" aria-label="Job sites">{SITES.map((s, i) => <button key={s.key} type="button" role="tab" aria-selected={i === at} className={i === at ? 'on' : ''} onClick={() => setAt(i)}>{s.name}</button>)}</div>
    <div className="frame-row">
      <button type="button" className="arrow prev" aria-label="Previous site" onClick={() => go(-1)}><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></svg></button>
      <div className="browser">
        <div className="browser-bar"><i /><i /><i /><span>{site.url}</span></div>
        <div className="viewport">{SITES.map((s, i) => <div key={s.key} className={`slide${i === at ? ' on' : ''}`} aria-hidden={i !== at} role="tabpanel" aria-label={s.key === 'more' ? 'More websites' : `${s.name}: ${s.job} at ${s.company}`}>
          {s.key === 'more' ? <More active={i === at} /> : s.key === 'workday' ? <WorkdayPage site={s} active={i === at} /> : <SitePage site={s} active={i === at} />}</div>)}</div>
      </div>
      <button type="button" className="arrow next" aria-label="Next site" onClick={() => go(1)}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg></button>
    </div>
    <p className="carousel-note">{at === n - 1 ? 'Workday, Greenhouse, Lever and every other site, with the same dock.' : (site.key === 'workday' ? 'All five Workday steps, filled and continued by themselves, then the review and Submit. One click anywhere stops it. ' : 'Filled, reviewed, submitted. One click anywhere stops it. ') + `Drawn after a real ${site.name} application page. ${site.company} is a made-up employer; Sam Rivera is our practice candidate.`}</p>
  </div>;
}
