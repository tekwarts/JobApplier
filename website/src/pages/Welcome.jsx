// The onboarding page the extension opens right after it is installed (jobfiller.app/welcome).
// A hands-on practice run, one clear step at a time, with Sam Rivera (made up) instead of the visitor:
//   1. drag Sam's résumé into JobFiller (the reading is only hinted at: no extraction details here),
//   2. on a practice Ashby application, press Fill in the dock and watch the form fill,
//   3. watch JobFiller AI write the one open answer on its own (prepared text, not a live AI call): no stop, nothing to press,
//   4. review what will be sent while the dock counts down and submits on its own (Stop makes Submit yours),
//   5. the application history, with this practice application on top,
//   6. only then: import your own résumé, which opens JobFiller's "New profile" in the extension.
// The dock is drawn to match the real one (ui/src/dock/Dock.jsx). Nothing here is sent anywhere.
// It talks to the extension through externally_connectable (extension/manifest.json, background.js onMessageExternal):
// "site:ping" (installed? version, whether a profile of your own exists) and "site:open" (opens a JobFiller page).
import { useEffect, useRef, useState } from 'react';
import { Page, StoreButton } from '../components/Layout.jsx';
import { EXTENSION_IDS } from '../config.js';
import { AiMark, Check, Logo, PROFILES, ProfileChip, Review, Ring, Sent } from '../components/Dock.jsx';
import { useTicks } from '../components/Dock.jsx';

const KEY = 'jobfiller:ext';
// Which extension ids to ask: one from an older link (?ext=, then tidied out of the address bar), the one that answered
// last time, then JobFiller's known ids.
function candidateIds() {
  const params = new URLSearchParams(location.search), fromLink = params.get('ext');
  if (params.has('ext') || params.has('v')) { try { history.replaceState(null, '', location.pathname + location.hash); } catch {} }
  let saved = ''; try { saved = localStorage.getItem(KEY) || ''; } catch {}
  return [...new Set([fromLink, saved, ...EXTENSION_IDS].filter(x => x && /^[a-p]{32}$/.test(x)))];
}
async function findExtension(ids) {
  for (const id of ids) { const r = await ask(id, { type: 'site:ping' }); if (r?.ok) { try { localStorage.setItem(KEY, id); } catch {} return { id, r }; } }
  return null;
}
function ask(id, message) {
  return new Promise(resolve => {
    const runtime = globalThis.chrome?.runtime;
    if (!id || !runtime?.sendMessage) return resolve(null);
    const timer = setTimeout(() => resolve(null), 1500);
    try { runtime.sendMessage(id, message, reply => { void runtime.lastError; clearTimeout(timer); resolve(reply || null); }); }
    catch { clearTimeout(timer); resolve(null); }
  });
}
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, still() ? Math.min(ms, 60) : ms));

// ── The practice job: a made-up company on an Ashby-style application page ───────────────────────────────────────
const SAM = PROFILES[0];
const COMPANY = 'Lumen Freight', JOB = 'Operations Manager, Fulfillment';
const RESUME = 'Sam-Rivera-Resume.pdf';
const FIELDS = [
  { id: 'cv', label: 'Resume', value: RESUME, kind: 'file', req: true },
  { id: 'name', label: 'Name', value: 'Sam Rivera', req: true },
  { id: 'email', label: 'Email', value: 'sam.rivera@example.com', req: true },
  { id: 'phone', label: 'Phone', value: '+1 312 555 0187', req: true },
  { id: 'li', label: 'LinkedIn Profile', value: 'linkedin.com/in/sam-rivera-ops' },
  { id: 'loc', label: 'Current location', value: 'Chicago, Illinois, United States', req: true },
  { id: 'auth', label: 'Are you legally authorized to work in the United States?', value: 'Yes', kind: 'yesno', req: true },
  { id: 'spons', label: 'Will you now or in the future require visa sponsorship?', value: 'No', kind: 'yesno', req: true },
  { id: 'years', label: 'How many years of operations management experience do you have?', value: '7–10 years', kind: 'select', req: true },
  { id: 'why', label: `Why do you want to work at ${COMPANY}?`, kind: 'essay', req: true },
];
// The "AI" answers are written in advance; "Practice again" shows the next one.
const ABOUT = 'We deliver fresh groceries same-day to 200+ stores across the Midwest. You’ll run our Chicago fulfillment center: a 50-person team, Lean every day, and a WMS upgrade next year.';
const DRAFTS = [
  `${COMPANY} promises same-day delivery to 200+ grocers, and running a fulfillment center that keeps that promise is the work I know best. At Harbor Fresh Distribution I lead a 45-person fulfillment team, raised on-time delivery from 91% to 98.5% and cut order cycle time 32%. I know Manhattan WMS well, so I’d be ready to help lead your WMS upgrade from day one in Chicago.`,
  `I want to run a fulfillment center where speed matters every day, and ${COMPANY}’s same-day promise to 200+ grocers is exactly that. Since 2017 I’ve made warehouses faster with Lean: a Six Sigma program at Lakeshore Logistics that saves $380K a year, and a 32% cut in order cycle time at Harbor Fresh. I’d bring the same discipline to your Chicago team and its WMS upgrade.`,
];

// The steps the visitor sees at the top; each phase belongs to one.
const STEPS = ['Add a résumé', 'Fill the form', 'AI answers', 'Review & submit', 'History', 'Your turn'];
const STEP_OF = { cv: 0, reading: 0, job: 1, filling: 1, writing: 2, ready: 3, stopped: 3, submitting: 3, sent: 3, history: 4, yours: 5 };
const PRACTICE_STEPS = STEPS.length - 1;
const AUTO_SECONDS = 7;

// What the coach says in each phase. `act` names the thing to press (shown bold), `tip` is the small print.
const COACH = {
  cv: { title: 'Drag Sam’s résumé into JobFiller', body: 'This is a practice run with Sam Rivera, a made-up candidate. Drag the résumé on the left into the drop box.', tip: 'No mouse? Click the résumé instead.' },
  reading: { title: 'JobFiller AI is reading it', body: 'It turns the text of a CV into a profile: name, contact details, every job, every school. For your own CV you check those once, right after.' },
  job: { title: 'Now apply to a job', body: <>This is an Ashby application. JobFiller’s <b>dock</b> sits at the bottom of the page, ready with Sam’s profile. Press <b>Fill</b>.</> },
  filling: { title: 'Watch it fill', body: 'Every field, typed into the site’s own form from Sam’s profile: the résumé file, contact details, the yes/no questions and dropdowns.' },
  writing: { title: 'AI writes the hard part', body: <>“Why do you want to work at {COMPANY}?” isn’t in any profile, so JobFiller AI writes it from Sam’s résumé and the job post. <b>No interruptions:</b> nothing to press, it keeps going on its own.</>, tip: 'Every answer AI writes is marked AI before you submit, so you know what to read.' },
  ready: { title: 'Review, then it submits itself', body: <>The dock shows exactly what {COMPANY} will receive, with AI answers marked <AiMark />, and counts down. <b>Do nothing</b> and JobFiller presses Submit for you.</>, tip: 'Want to check first? Press Stop, or touch the page, and Submit waits for you.' },
  stopped: { title: 'Stopped. Submit is yours', body: <>Nothing was sent. Read through the list, then press <b>Submit application</b> when you’re happy.</> },
  submitting: { title: 'Submitting…', body: `JobFiller presses ${COMPANY}’s own Submit button, nothing else.` },
  sent: { title: 'Sent', body: 'And it’s saved to your application history, with everything that was sent.' },
  history: { title: 'Every application, remembered', body: <>{COMPANY} is already on top, with the résumé and every answer that was sent. Change a status when you hear back, and see your week at a glance.</>, tip: 'Your history stays in your browser; sign in to back it up and sync it.' },
};

const Tick = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" /></svg>;
function Stepper({ at }) {
  return <ol className="tw-steps" aria-label="Practice steps">{STEPS.map((s, i) => <li key={s} className={i < at ? 'is-done' : i === at ? 'is-now' : ''} aria-current={i === at ? 'step' : undefined}>
    <span className="n">{i < at ? <Tick /> : i + 1}</span><span className="t">{s}</span></li>)}</ol>;
}

// ── Step 1: the résumé and JobFiller's "New profile" drop box ────────────────────────────────────────────────────
function Paper({ onPick, gone }) {
  // A div, not a <button>: Chrome never starts a drag from a button. It still works as one (click, Enter, Space).
  const press = e => { if (!gone && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPick(); } };
  return <div role="button" tabIndex={gone ? -1 : 0} aria-disabled={gone} className={`tw-paper${gone ? ' gone' : ''}`} draggable={!gone} aria-label={`${RESUME}. Drag it into JobFiller, or press to add it`}
    onDragStart={e => { e.dataTransfer.setData('text/plain', 'jobfiller-sam'); e.dataTransfer.effectAllowed = 'copy'; const r = e.currentTarget.getBoundingClientRect(); e.dataTransfer.setDragImage(e.currentTarget, e.clientX - r.left, e.clientY - r.top); e.currentTarget.classList.add('dragging'); }}
    onDragEnd={e => e.currentTarget.classList.remove('dragging')} onClick={() => { if (!gone) onPick(); }} onKeyDown={press}>
    <span className="tw-file"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg>{RESUME}</span>
    <span className="tw-sheet" aria-hidden="true">
      <b className="nm">Sam Rivera</b><small>Operations Manager · Chicago, IL · sam.rivera@example.com</small>
      <i className="h">Experience</i>
      <b>Operations Manager</b><small>Harbor Fresh Distribution · 2021 – Present</small>
      <em>Lead a 45-person fulfillment team · Cut order cycle time 32% · On-time delivery 91% → 98.5%</em>
      <b>Operations Supervisor</b><small>Lakeshore Logistics · 2017 – 2021</small>
      <em>Lean Six Sigma program saving $380K a year · Inventory accuracy 99.6%</em>
      <i className="h">Education</i>
      <b>DePaul University</b><small>Bachelor of Commerce, Supply Chain Management · 2017</small>
      <i className="h">Skills</i><small>Lean Six Sigma · Manhattan WMS · S&amp;OP · Power BI</small>
    </span>
  </div>;
}
function Drop({ phase, onDrop, note }) {
  const [over, setOver] = useState(false), reading = phase === 'reading';
  return <div className="tw-dialog" role="group" aria-label="JobFiller · New profile">
    <div className="tw-dialog-h"><span className="tw-mini-logo" aria-hidden="true">J</span><b>New profile</b><span className="tw-x" aria-hidden="true">×</span></div>
    <div className={`tw-drop${over ? ' over' : ''}${reading ? ' busy' : ''}`}
      onDragOver={e => { if (reading) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); if (!reading) onDrop(e.dataTransfer?.files?.length > 0); }}>
      {reading ? <>
        <span className="tw-spark" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z" /></svg></span>
        <b role="status">JobFiller AI is reading {RESUME}…</b>
        <span className="tw-bar" aria-hidden="true"><i /></span>
        <ul className="tw-found" aria-label="Found so far">{['Sam Rivera · Chicago, IL', '2 jobs · since 2017', 'DePaul University', '4 skills'].map((x, i) => <li key={x} style={{ '--i': i }}><Tick />{x}</li>)}</ul></>
      : <><span className="tw-up" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M5 20h14" /></svg></span>
        <b>{over ? 'Drop it here' : 'Drop a CV (PDF)'}</b><small>JobFiller AI reads it into a profile.</small>
        <i className="kd-yours tw-here">Drag it here</i></>}
    </div>
    {note ? <p className="tw-note" role="status">{note}</p> : null}
  </div>;
}

// ── Steps 2–4: the Ashby page and the dock ───────────────────────────────────────────────────────────────────────
const Spark = ({ className = '', style }) => <svg className={className} style={style} viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z" /></svg>;
function Field({ f, value, active, ai }) {
  const id = 'tw-' + f.id, filled = value !== undefined && value !== '';
  return <div className={`ab-field${active ? ' active' : ''}`} data-field={f.id}>
    <label htmlFor={id}>{f.label}{f.req ? <span className="ab-req">*</span> : null}</label>
    {f.kind === 'file' ? <div className="ab-file">{filled ? <span className="ab-chip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg>{value}</span>
        : <><span className="ab-upl">Upload File</span><small>or drag and drop here</small></>}</div>
      : f.kind === 'yesno' ? <div className="ab-yn" role="radiogroup" aria-label={f.label}>{['Yes', 'No'].map(o => <span key={o} role="radio" aria-checked={value === o} className={value === o ? 'on' : ''}>{o}</span>)}</div>
      : f.kind === 'select' ? <div className={`ab-input ab-select${filled ? '' : ' ph'}`} id={id}>{filled ? value : 'Select…'}</div>
      : f.kind === 'essay' ? <div className={`ab-ai-wrap${ai ? ' on' : ''}`}>
        <textarea id={id} className="ab-input ab-area" readOnly value={value || ''} placeholder={ai ? '' : 'Type here…'} rows={5} aria-busy={ai || undefined} />
        {ai ? <><Spark className="ab-star s1" /><Spark className="ab-star s2" /><Spark className="ab-star s3" /><Spark className="ab-star s4" />
          {!value ? <span className="ab-ai-msg" role="status"><Spark />JobFiller AI is writing this answer…</span> : null}</> : null}</div>
      : <input id={id} className="ab-input" readOnly value={value || ''} placeholder={f.id === 'li' ? 'https://' : 'Type here…'} />}
  </div>;
}
function Ashby({ values, active, phase, onSubmit, viewRef }) {
  const writing = phase === 'writing';
  const done = phase === 'sent';
  return <div className="ab" ref={viewRef}>
    <div className="ab-top"><span className="ab-logo" aria-hidden="true">LF</span><b>{COMPANY}</b></div>
    <div className="ab-head"><h3>{JOB}</h3><p>Operations · Chicago, IL · Full time · On-site</p><p className="ab-about">{ABOUT}</p>
      <div className="ab-tabs"><span>Overview</span><span className="on">Application</span></div></div>
    {done ? <div className="ab-thanks" role="status"><Check /><b>Application submitted</b><p>Thanks for applying to {COMPANY}. We’ll be in touch about next steps.</p></div>
      : <form className="ab-form" onSubmit={e => { e.preventDefault(); }}>
        {FIELDS.map(f => <Field key={f.id} f={f} value={values[f.id]} active={active === f.id} ai={writing && f.kind === 'essay'} />)}
        <button type="button" className={`ab-submit${phase === 'ready' ? ' go' : ''}`} disabled={phase !== 'ready'} onClick={onSubmit}>Submit Application</button>
      </form>}
    <p className="ab-foot">Powered by <b>Ashby</b> · Practice page, nothing is sent</p>
  </div>;
}

const DockBtn = ({ label, short, tint, yours, onClick, disabled }) => <button type="button" aria-label={label} className={`kd-btn${tint ? ' tint' : ''}`} onClick={onClick} disabled={disabled}>
  <span className="full">{label}</span><span className="short">{short || label}</span>{yours ? <i className="kd-yours">Your turn</i> : null}</button>;

function TryDock({ phase, progress, current, answer, ai, onFill, onSubmit, onStop, t }) {
  let glyph = null, eyebrow = '', main = '', sub = '', tone = '', buttons = null, sheet = null, chip = <ProfileChip profile={SAM} />;
  if (phase === 'job') { glyph = <Logo />; main = 'Ready to fill'; sub = 'Fills this form with your profile'; buttons = <DockBtn label="Fill" yours onClick={onFill} />; }
  else if (phase === 'filling') { glyph = <Ring p={progress} />; eyebrow = 'Now filling'; main = current || 'Reading the form…'; }
  // AI at work: a sparkling glyph, and a line that says the user needn't do anything.
  else if (phase === 'writing') { glyph = <span className="kd-glyph tw-ai-glyph" aria-hidden="true"><Spark /></span>; eyebrow = 'JobFiller AI'; main = 'Writing “Why ' + COMPANY + '?”';
    sub = 'No interruptions. AI handles it for you.'; tone = 'ai'; }
  else if (phase === 'ready' || phase === 'stopped') {
    const rows = [...FIELDS.filter(f => f.id !== 'why').map(f => [f.label, f.value]), [FIELDS.at(-1).label, answer, ai]];
    if (phase === 'stopped') { glyph = <Check />; main = 'Ready to submit'; sub = 'Stopped. Submit is yours.'; tone = 'ok'; chip = null; buttons = <DockBtn label="Submit application" short="Submit" yours onClick={onSubmit} />;
      sheet = <Review company={COMPANY} profile={SAM} button="Submit Application" rows={rows} />; }
    else { const left = Math.max(1, Math.ceil(AUTO_SECONDS - t)); glyph = <Ring p={t / AUTO_SECONDS} />; main = `Submitting in ${left}s`; sub = 'Check what will be sent'; tone = 'ok'; chip = null;
      buttons = <><DockBtn label="Stop" tint onClick={onStop} /><DockBtn label="Submit now" short="Submit" onClick={onSubmit} /></>;
      sheet = <div onPointerDown={onStop}><Review company={COMPANY} profile={SAM} button="Submit Application" rows={rows} progress={Math.min(1, Math.max(0, (t - .8) / (AUTO_SECONDS - 2)))} /></div>; } }
  else if (phase === 'submitting') { glyph = <Ring p={1} />; main = 'Submitting…'; sub = 'Pressing the site’s own Submit button'; chip = null; }
  else if (phase === 'sent') return <div className="kd tw-kd"><div className="kd-sheet only"><Sent title={`${JOB} · ${COMPANY}`} /></div></div>;
  else return null;
  return <div className="kd tw-kd" role="region" aria-label="JobFiller dock">
    {sheet ? <div className="kd-sheet">{sheet}</div> : null}
    <div className="kd-bar">{glyph}<span className="kd-text">{eyebrow ? <small className="tw-eyebrow">{eyebrow}</small> : null}<b>{main}</b>{sub ? <small className={tone}>{sub}</small> : null}</span>{chip}{buttons}
      <svg className="kd-icon fold" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      <svg className="kd-icon more" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg></div>
    <span className="sr-only" aria-live="polite">{[main, sub].filter(Boolean).join('. ')}</span>
  </div>;
}

// ── Step 5: the application history ──────────────────────────────────────────────────────────────────────────────
const STATUSES = ['Submitted', 'Interviewing', 'Offer', 'Rejected'];
const EARLIER = [
  ['Harbor & Pine', 'Supply Chain Manager', 'Yesterday', 'Interviewing', ['#EAF1FF', '#3366F0']],
  ['Cobalt Freight', 'Operations Lead', 'Mon', 'Submitted', ['#FFF2E2', '#B25E0B']],
  ['Lakeshore Grocers', 'Distribution Center Manager', 'Nov 28', 'Offer', ['#FDEBF3', '#B8326E']],
  ['Maple Transit', 'Fleet Operations Manager', 'Nov 26', 'Submitted', ['#F1EEFF', '#5B3FC4']],
];
function HistoryBoard({ answer, ai, onNext }) {
  const [status, setStatus] = useState('Submitted'), [open, setOpen] = useState(0);
  const rows = [[COMPANY, JOB, 'Just now', status, ['#E6F6EE', '#12895A'], true], ...EARLIER];
  const count = s => rows.filter(r => r[3] === s).length;
  const sel = rows[open], sent = sel[5] ? [['Resume', RESUME], ...FIELDS.filter(f => f.id !== 'why' && f.id !== 'cv').map(f => [f.label, f.value]), [FIELDS.at(-1).label, answer, ai]] : null;
  return <div className="hb">
    <div className="hb-head"><div><b>Application history</b><small>Sam Rivera · every application JobFiller sent</small></div>
      <button type="button" className="btn btn-primary hb-next" onClick={onNext}>Next: your own résumé</button></div>
    <div className="hb-stats">
      <div className="hb-stat"><small>This week</small><b>5</b><span className="goal"><i style={{ width: '100%' }} /></span><em>Goal of 5 reached</em></div>
      {STATUSES.slice(0, 3).map(s => <div key={s} className="hb-stat"><small>{s}</small><b>{count(s)}</b></div>)}
    </div>
    <div className="hb-body">
      <ul className="hist hb-list">{rows.map(([co, job, day, st, [bg, fg], fresh], i) => <li key={co} className={`${fresh ? 'fresh' : ''}${open === i ? ' on' : ''}`} style={{ '--i': i }}>
        <button type="button" onClick={() => setOpen(i)} aria-pressed={open === i}><span className="logo" style={{ background: bg, color: fg }}>{co[0]}</span>
        <span className="what"><b>{co}</b><small>{job}</small></span><span className="day">{day}</span><span className={`pill ${st.toLowerCase()}`}>{st}</span></button></li>)}</ul>
      <aside className="hb-detail" aria-label="Application details">
        <b>{sel[0]}</b><small>{sel[1]} · {sel[2]}</small>
        {sel[5] ? <>
          <div className="hb-seg" role="radiogroup" aria-label="Status">{STATUSES.map(s => <button key={s} type="button" role="radio" aria-checked={status === s} className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>{s}</button>)}</div>
          <p className="hb-h">What was sent</p>
          <dl className="hb-sent">{sent.map(([k, v, isAi]) => <div key={k}><dt>{isAi ? <><AiMark /> </> : null}{k}</dt><dd>{v}</dd></div>)}</dl></>
          : <p className="hb-muted">Applied with the {sel[1].includes('Supply') ? 'Supply Chain' : 'Operations'} profile. Open the practice application to see a full record.</p>}
      </aside>
    </div>
  </div>;
}

// ── Step 6: your own résumé ──────────────────────────────────────────────────────────────────────────────────────
function Yours({ ext, id, onAgain }) {
  const [busy, setBusy] = useState(false), [hint, setHint] = useState('');
  const installed = Boolean(ext), hasProfile = Boolean(ext?.hasProfile);
  const open = async () => {
    setBusy(true); setHint('');
    const r = await ask(id, { type: 'site:open', page: 'profiles/new' });
    setBusy(false);
    if (!r?.ok) setHint('Click the JobFiller icon in your browser’s toolbar, then “New profile”.');
  };
  return <div className="tw-yours">
    <span className="tw-big-check" aria-hidden="true"><Tick /></span>
    <h2>That’s the whole job. Now do it as you.</h2>
    <p>Import your own résumé: JobFiller AI reads it into a profile, you check your jobs and dates once, and every application after that fills itself the way you just saw.</p>
    <div className="tw-yours-cta">
      {installed ? <button type="button" className="btn btn-primary" disabled={busy} onClick={open}>{busy ? 'Opening JobFiller…' : hasProfile ? 'Add another résumé' : 'Import my résumé'}</button>
        : ext === undefined && id ? <span className="wl-hint">Looking for JobFiller…</span> : <StoreButton />}
      <button type="button" className="btn btn-ghost" onClick={onAgain}>Practice again</button>
    </div>
    {hint ? <p className="wl-hint" role="status">{hint}</p> : null}
    <ul className="tw-after">
      <li><b>Pin JobFiller.</b> Puzzle-piece icon at the top right of Chrome, then the pin next to JobFiller.</li>
      <li><b>Open any job application.</b> Greenhouse, Ashby, Lever, Workday and most career sites. The dock appears at the bottom.</li>
      <li><b>Private by default.</b> Your profiles stay in your browser. <a href="/privacy.html">How JobFiller handles your data</a></li>
    </ul>
  </div>;
}

export function Welcome() {
  const [ids] = useState(candidateIds), [id, setId] = useState(ids[0] || '');
  const [ext, setExt] = useState(undefined); // undefined: checking · null: not reachable · { version, hasProfile }
  useEffect(() => {
    const check = () => findExtension(ids).then(f => { if (f) setId(f.id); setExt(f ? f.r : null); });
    check();
    const again = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, [ids]);

  const [phase, setPhase] = useState('cv'), [note, setNote] = useState('');
  const [values, setValues] = useState({}), [current, setCurrent] = useState(''), [progress, setProgress] = useState(0);
  const [answer, setAnswer] = useState(''), [ai, setAi] = useState(false), [draftNo, setDraftNo] = useState(0);
  const run = useRef(0), view = useRef(null), stage = useRef(null);
  // The automatic Submit: tenths of a second since the review opened; Stop (or touching the list) halts it.
  const tick = useTicks(phase === 'ready', AUTO_SECONDS * 10, 100), t = tick / 10;
  useEffect(() => { if (phase === 'ready' && t >= AUTO_SECONDS) submit(); }, [t, phase]); // eslint-disable-line
  const live = n => run.current === n; // a later restart cancels whatever was still playing

  // Scroll the practice page (inside the fake browser) so the field being filled is in view, above the dock.
  const reveal = fid => { const box = view.current?.parentElement, el = view.current?.querySelector(`[data-field="${fid}"]`); if (!box || !el) return;
    box.scrollTo({ top: Math.max(0, el.offsetTop - box.clientHeight * .3), behavior: still() ? 'auto' : 'smooth' }); };
  // Once the practice job opens, bring the whole fake browser (and its dock) into view.
  useEffect(() => { if (phase === 'job') (innerWidth > 920 ? stage.current?.querySelector('.tw-browser') : stage.current)?.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' }); }, [phase === 'job']); // eslint-disable-line

  const addResume = async (realFile) => {
    if (phase !== 'cv') return;
    const n = ++run.current;
    setNote(realFile ? 'In this practice JobFiller uses Sam’s résumé. You’ll add yours at the end.' : '');
    setPhase('reading'); await wait(2600); if (!live(n)) return;
    setNote(''); setPhase('job');
  };
  const typeInto = async (n, key, full, speed = 14) => {
    if (still()) { setValues(v => ({ ...v, [key]: full })); return; }
    for (let i = 1; i <= full.length; i += 3) { if (!live(n)) return; setValues(v => ({ ...v, [key]: full.slice(0, i) })); await wait(speed); }
    setValues(v => ({ ...v, [key]: full }));
  };
  const fill = async () => {
    const n = ++run.current, plain = FIELDS.filter(f => f.kind !== 'essay');
    setPhase('filling');
    for (let i = 0; i < plain.length; i++) {
      const f = plain[i]; if (!live(n)) return;
      setCurrent(f.label.length > 42 ? f.label.slice(0, 40) + '…' : f.label); reveal(f.id);
      if (!f.kind) await typeInto(n, f.id, f.value); else { await wait(260); setValues(v => ({ ...v, [f.id]: f.value })); }
      setProgress((i + 1) / FIELDS.length); await wait(320);
    }
    if (!live(n)) return;
    reveal('why'); await write(n);
  };
  // The open question is written by AI right where it is, without stopping: type it into the page, then on to Submit.
  const write = async n => {
    const text = DRAFTS[draftNo % DRAFTS.length];
    setPhase('writing'); setAnswer(''); setAi(true); await wait(1500);
    if (!live(n)) return;
    if (still()) setValues(v => ({ ...v, why: text })); else for (let i = 1; i <= text.length; i += 4) { if (!live(n)) return; setValues(v => ({ ...v, why: text.slice(0, i) })); await wait(14); }
    setValues(v => ({ ...v, why: text })); setAnswer(text); setProgress(1); await wait(700);
    if (!live(n)) return;
    setPhase('ready');
  };
  const submit = async () => {
    if (phase !== 'ready' && phase !== 'stopped') return;
    const n = ++run.current;
    setPhase('submitting'); await wait(1400); if (!live(n)) return;
    setPhase('sent'); view.current?.parentElement?.scrollTo({ top: 0 }); await wait(2400); if (!live(n)) return;
    setPhase('history');
  };
  const again = () => { run.current++; setPhase('cv'); setValues({}); setCurrent(''); setProgress(0); setAnswer(''); setAi(false); setDraftNo(d => d + 1); setNote(''); window.scrollTo({ top: 0 }); };
  const skip = () => { run.current++; setPhase('yours'); };
  const stop = () => { if (phase === 'ready') { run.current++; setPhase('stopped'); } };
  const toYours = () => { run.current++; setPhase('yours'); window.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' }); };

  const at = STEP_OF[phase], coach = COACH[phase];
  const installedLine = ext ? `JobFiller ${ext.version} is installed` : ext === undefined && id ? 'Getting things ready…' : 'Welcome to JobFiller';

  return <Page cta={!ext}><div className="wrap tw">
    <header className="tw-head">
      <p className="eyebrow">{installedLine}</p>
      <h1>{phase === 'yours' ? 'You just applied in under a minute.' : 'Try it once, with a practice job.'}</h1>
      {phase === 'yours' ? null : <p className="lede">Five short steps with a made-up candidate. Your own résumé comes after; nothing here is sent anywhere.</p>}
    </header>
    <Stepper at={at} />

    {phase === 'yours' ? <Yours ext={ext} id={id} onAgain={again} /> : <div className="tw-stage" ref={stage}>
      <aside className="tw-coach" aria-live="polite">
        <span className="tw-step-n">Step {at + 1} of {PRACTICE_STEPS}</span>
        <h2>{coach.title}</h2>
        <p>{coach.body}</p>
        {coach.tip ? <p className="tw-tip">{coach.tip}</p> : null}
        <button type="button" className="tw-skip" onClick={skip}>Skip the practice</button>
      </aside>
      <div className="tw-main">
        {phase === 'cv' || phase === 'reading' ? <div className="tw-desk">
            <Paper onPick={() => addResume(false)} gone={phase === 'reading'} />
            <span className="tw-arrow" aria-hidden="true"><svg viewBox="0 0 48 24"><path d="M2 12h40M34 4l8 8-8 8" /></svg></span>
            <Drop phase={phase} onDrop={addResume} note={note} />
          </div>
          : phase === 'history' ? <div className="browser tw-browser">
            <div className="browser-bar"><i /><i /><i /><span>JobFiller · Application history</span></div>
            <div className="tw-view"><HistoryBoard answer={answer} ai={ai} onNext={toYours} /></div></div>
          : <div className="browser tw-browser">
            <div className="browser-bar"><i /><i /><i /><span>jobs.ashbyhq.com/lumenfreight/4b1f9c2e-7a8d-4c51-9e36-0d2b5f81a7c4/application</span></div>
            <div className="tw-view" onPointerDown={stop}><Ashby values={values} active={phase === 'filling' ? FIELDS.find(f => current && f.label.startsWith(current.replace(/…$/, '')))?.id : ''}
              phase={phase} onSubmit={submit} viewRef={view} /></div>
            <TryDock phase={phase} progress={progress} current={current} answer={answer} ai={ai} onFill={fill} onSubmit={submit} onStop={stop} t={t} />
          </div>}
      </div>
    </div>}
  </div></Page>;
}
