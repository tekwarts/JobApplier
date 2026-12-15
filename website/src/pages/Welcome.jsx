// The onboarding page the extension opens right after it is installed (jobfiller.app/welcome).
// Full screen and dark: only the one thing that matters right now is lit (a spotlight that moves with the step), with
// a small coach card beside it. One practice application with Sam Rivera (made up), then the visitor's own résumé:
//   0. welcome: one application together, about a minute, nothing is sent,
//   1. drag Sam's résumé into JobFiller's "New profile" box (the reading is only hinted at),
//   2. press Fill in the dock; the spotlight follows each field as it fills,
//   3. JobFiller AI writes the one open answer (prepared text, not a live AI call),
//   4. the dock reviews what will be sent and submits on its own (touching the page stops it),
//   5. your résumé: opens JobFiller's "New profile" (sign in → drop your CV → check it), then waits for the profile
//      to exist and ends on "You're ready": pin JobFiller, open any application.
// Everything here is the website's: it talks to the extension only through externally_connectable (background.js
// onMessageExternal): "site:ping" (installed? version, whether a profile of your own exists) and "site:open".
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StoreButton } from '../components/Layout.jsx';
import { EXTENSION_IDS } from '../config.js';
import { AiMark, Dock, PROFILES, ReviewSheet, Sent, StepButton, aiDock, fillingDock, offerDock, useTicks } from '../components/Dock.jsx';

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
  { id: 'phone', label: 'Phone', value: '+1 (555) 010-0000', req: true },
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

// The steps (dots at the top); each phase belongs to one.
const STEPS = ['Add a résumé', 'Fill the form', 'AI answers', 'Submit', 'Your résumé'];
const STEP_OF = { intro: -1, cv: 0, reading: 0, job: 1, filling: 1, writing: 2, ready: 3, stopped: 3, submitting: 3, sent: 3, yours: 4 };
const AUTO_SECONDS = 7, READ_SECONDS = AUTO_SECONDS - 3;

// What the coach card says in each phase. `step` is shown as "Step n of 4".
const COACH = {
  cv: { title: 'Drag the résumé into JobFiller', body: <>This practice uses <b>Sam Rivera</b>, a made-up candidate. Drag Sam’s résumé onto the drop box.</>, tip: 'No mouse? Just click the résumé.' },
  reading: { title: 'JobFiller AI reads it', body: 'Name, contact details, every job and every school become a profile. With your own résumé you check it once, right after.' },
  job: { title: <>Press <span className="ob-key">Fill as Operations</span></>, body: <>An application page, like the ones you’ll meet on Greenhouse, Ashby, Lever or Workday. JobFiller’s <b>dock</b> waits at the bottom, ready with Sam’s profile.</> },
  filling: { title: 'Watch it fill', body: 'Every field is typed into the site’s own form from the profile: the résumé file, contact details, yes/no questions, dropdowns.' },
  writing: { title: 'AI writes the open answers', body: <>“Why do you want to work at {COMPANY}?” isn’t in any résumé, so JobFiller AI writes it from Sam’s experience and the job post. Nothing to press.</>, tip: 'Every answer AI writes is marked AI, so you know what to read.' },
  ready: { title: 'Check it. Then it submits itself', body: <>The dock scrolls through everything {COMPANY} will receive, AI answers marked <AiMark />. <b>Do nothing</b> and JobFiller presses Submit.</>, tip: 'Touch the list or the page to stop. Then Submit is yours.' },
  stopped: { title: 'Stopped. Submit is yours', body: <>Nothing was sent. Press <b>Submit to {COMPANY}</b> when you’re happy.</> },
  submitting: { title: 'Submitting…', body: `JobFiller presses ${COMPANY}’s own Submit button, nothing else.` },
  sent: { title: 'Sent, and saved to your history', body: 'That’s a whole application. Next: the same, with your résumé.' },
};

// ── The spotlight ────────────────────────────────────────────────────────────────────────────────────────────────
// Where the element matching `selector` is on screen, followed every frame (the practice page scrolls and the dock
// changes size). Inside the practice page it is clipped to the page's visible area.
function useRect(selector) {
  const [rect, setRect] = useState(null);
  useEffect(() => {
    let raf = 0, last = '';
    const loop = () => {
      const el = selector ? document.querySelector(selector) : null; let next = null;
      if (el) {
        const b = el.getBoundingClientRect(), view = el.closest('.tw-view')?.getBoundingClientRect();
        let x1 = b.left, y1 = b.top, x2 = b.right, y2 = b.bottom;
        if (view) { x1 = Math.max(x1, view.left); y1 = Math.max(y1, view.top); x2 = Math.min(x2, view.right); y2 = Math.min(y2, view.bottom); }
        if (x2 - x1 > 2 && y2 - y1 > 2) next = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
      }
      const k = next ? [next.x, next.y, next.w, next.h].map(Math.round).join() : '';
      if (k !== last) { last = k; setRect(next); }
      raf = requestAnimationFrame(loop);
    };
    loop(); return () => cancelAnimationFrame(raf);
  }, [selector]);
  return rect;
}
// One element whose enormous shadow is the dark: the hole in the middle is the lit part. It never takes clicks.
// `pad` is the room around it (none for the centred cards, which are lit edge to edge).
function Spotlight({ rect, pad }) {
  const s = rect ? { left: rect.x - pad, top: rect.y - pad, width: rect.w + pad * 2, height: rect.h + pad * 2 }
    : { left: '50%', top: '50%', width: 0, height: 0 };
  return <div className="ob-spot" style={s} aria-hidden="true" />;
}

// The coach card sits beside the lit part: right, left, below, above; when none fits at full width it narrows into the
// wider side, else a corner. On a narrow screen it is a sheet at the top or bottom, away from the lit part.
const PAD = 10, NARROW = 250;
function place(rect, w, h) {
  const vw = innerWidth, vh = innerHeight, gap = 22, top0 = 76, m = 16;
  const clampY = y => Math.max(top0, Math.min(y, vh - h - m)), clampX = x => Math.max(m, Math.min(x, vw - w - m));
  if (!rect) return { left: clampX((vw - w) / 2), top: clampY((vh - h) / 2) };
  const r = { l: rect.x - PAD, t: rect.y - PAD, r: rect.x + rect.w + PAD, b: rect.y + rect.h + PAD };
  if (vw < 760) return r.t + (r.b - r.t) / 2 > vh / 2 ? { left: m, right: m, top: top0 } : { left: m, right: m, bottom: m };
  const midY = clampY((r.t + r.b) / 2 - h / 2), midX = clampX((r.l + r.r) / 2 - w / 2);
  if (vw - r.r - gap - m >= w) return { left: r.r + gap, top: midY };
  if (r.l - gap - m >= w) return { left: r.l - gap - w, top: midY };
  if (vh - r.b - gap - m >= h) return { left: midX, top: r.b + gap };
  if (r.t - gap - top0 >= h) return { left: midX, top: r.t - gap - h };
  const right = vw - r.r - gap - m, left = r.l - gap - m;
  if (Math.max(right, left) >= NARROW) return right >= left ? { left: r.r + gap, top: midY, width: right } : { left: m, top: midY, width: left };
  return { left: m, top: top0 };
}
function Coach({ rect, step, children }) {
  const card = useRef(null), [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    const el = card.current; if (!el) return;
    // Measure at full width (a narrowed card would stay narrow), then place.
    const go = () => { el.style.width = ''; setPos(place(rect, el.offsetWidth, el.offsetHeight)); }; go();
    addEventListener('resize', go); return () => removeEventListener('resize', go);
  }, [rect, children]);
  return <aside ref={card} className="ob-coach" style={pos || { visibility: 'hidden' }} aria-live="polite">
    {step >= 0 ? <span className="ob-step">Step {step + 1} of {STEPS.length - 1}</span> : null}
    {children}
  </aside>;
}

// ── Step 1: the résumé and JobFiller's "New profile" drop box ────────────────────────────────────────────────────
const Tick = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" /></svg>;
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
        <b>{over ? 'Drop it here' : 'Drop a CV (PDF)'}</b><small>JobFiller AI reads it into a profile.</small></>}
    </div>
    {note ? <p className="tw-note" role="status">{note}</p> : null}
  </div>;
}

// ── Steps 2–4: the Ashby page and the dock ───────────────────────────────────────────────────────────────────────
const Spark = ({ className = '' }) => <svg className={className} viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z" /></svg>;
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
  return <div className="ab" ref={viewRef}>
    <div className="ab-top"><span className="ab-logo" aria-hidden="true">LF</span><b>{COMPANY}</b></div>
    <div className="ab-head"><h3>{JOB}</h3><p>Operations · Chicago, IL · Full time · On-site</p><p className="ab-about">{ABOUT}</p>
      <div className="ab-tabs"><span>Overview</span><span className="on">Application</span></div></div>
    {phase === 'sent' ? <div className="ab-thanks" role="status"><span className="kd-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span><b>Application submitted</b><p>Thanks for applying to {COMPANY}. We’ll be in touch about next steps.</p></div>
      : <form className="ab-form" onSubmit={e => e.preventDefault()}>
        {FIELDS.map(f => <Field key={f.id} f={f} value={values[f.id]} active={active === f.id} ai={phase === 'writing' && f.kind === 'essay'} />)}
        <button type="button" className={`ab-submit${phase === 'ready' ? ' go' : ''}`} disabled={phase !== 'ready' && phase !== 'stopped'} onClick={onSubmit}>Submit Application</button>
      </form>}
    <p className="ab-foot">Powered by <b>Ashby</b> · Practice page, nothing is sent</p>
  </div>;
}
// The dock as it behaves on this page (drawn after ui/src/dock/Dock.jsx).
function TryDock({ phase, progress, current, answer, onFill, onSubmit, onStop, t }) {
  let d;
  if (phase === 'job') d = offerDock({ profile: SAM, onFill, onPick: onFill, sub: 'Fills this form with your profile' });
  else if (phase === 'filling') d = fillingDock({ p: progress, field: current });
  else if (phase === 'writing') d = aiDock(1);
  else if (phase === 'ready' || phase === 'stopped') {
    const rows = [...FIELDS.filter(f => f.id !== 'why').map(f => [f.label, f.value]), [FIELDS.at(-1).label, answer, true]];
    const stopped = phase === 'stopped', reading = !stopped && t < READ_SECONDS, label = `Submit to ${COMPANY}`;
    const sheet = <div onPointerDown={onStop}><ReviewSheet company={COMPANY} button="Submit Application" rows={rows} progress={stopped ? null : Math.min(1, Math.max(0, (t - .5) / (READ_SECONDS - .8)))} /></div>;
    d = { mode: 'sheet', sheetHead: true, avatar: true, sheet, p: stopped ? 1 : Math.min(1, t / READ_SECONDS) };
    if (stopped) Object.assign(d, { dot: 'check', main: 'Ready to submit', sub: 'Take your time. Nothing is sent until you press Submit.', right: <StepButton label={label} onClick={onSubmit} /> });
    else if (reading) Object.assign(d, { dot: 'pulse', main: `Check what ${COMPANY} receives`, sub: 'Scrolling through · touch the list to pause', right: <StepButton label={label} onClick={onSubmit} /> });
    else { const left = Math.max(0, (AUTO_SECONDS - t) / 3);
      Object.assign(d, { dot: 'check', main: 'Ready to submit', sub: 'Sends when the count ends · touch the list to stop', right: <StepButton label={label} left={left} secs={Math.max(1, Math.ceil(AUTO_SECONDS - t))} onClick={onSubmit} /> }); }
  }
  else if (phase === 'submitting') d = { mode: 'pill', dot: 'spin', run: true, main: `Submitting to ${COMPANY}…` };
  else if (phase === 'sent') d = { mode: 'done', tone: 'green', p: 1, sheet: <Sent title={`${JOB} · ${COMPANY}`} /> };
  else return null;
  return <Dock {...d} live className="tw-kd" />;
}

// ── The first and last cards ─────────────────────────────────────────────────────────────────────────────────────
function Intro({ ext, onStart, onSkip }) {
  return <div className="ob-card ob-intro" id="ob-lit">
    <img className="ob-logo" src="/icon.svg" alt="" width="56" height="56" />
    <p className="ob-eyebrow">{ext ? `JobFiller ${ext.version} is installed` : 'Welcome to JobFiller'}</p>
    <h1>Let’s apply to one job together.</h1>
    <p className="ob-lede">A practice application, about a minute. You’ll see JobFiller read a résumé, fill the form, and write the hard answer with AI. Nothing is sent.</p>
    <div className="ob-cta"><button type="button" className="btn btn-primary ob-go" onClick={onStart} autoFocus>Show me<span aria-hidden="true">→</span></button></div>
    <button type="button" className="ob-link" onClick={onSkip}>{ext?.hasProfile ? 'I’ve done this. Go to my résumé' : 'Skip the practice, import my résumé'}</button>
  </div>;
}

const IMPORT_STEPS = [
  ['Sign in with Google', 'One tap, free. It’s how JobFiller AI can read your résumé.'],
  ['Drop your résumé', 'PDF or Word. Every job, school and skill becomes a profile.'],
  ['Check it once', 'Jobs and dates, then every application fills itself.'],
];
function Yours({ ext, id, waiting, onOpen, onAgain }) {
  if (ext === undefined && id) return <div className="ob-card ob-final" id="ob-lit"><p className="ob-lede" role="status">Looking for JobFiller…</p></div>;
  if (!ext) return <div className="ob-card ob-final" id="ob-lit">
    <h2>Add JobFiller to Chrome</h2>
    <p className="ob-lede">Your résumé lives in JobFiller, in your browser. Add it, then come back to this page.</p>
    <div className="ob-cta"><StoreButton /><button type="button" className="btn btn-ghost" onClick={onAgain}>Practice again</button></div>
  </div>;
  if (ext.hasProfile) return <div className="ob-card ob-final ob-ready" id="ob-lit">
    <span className="ob-check" aria-hidden="true"><Tick /></span>
    <h2>You’re ready.</h2>
    <p className="ob-lede">Your résumé is in JobFiller. From now on, applying looks just like the practice.</p>
    <ol className="ob-list">
      <li><b>Pin JobFiller</b><span>Puzzle piece at the top right of Chrome, then the pin next to JobFiller.</span></li>
      <li><b>Open any job application</b><span>Greenhouse, Ashby, Lever, Workday and most career sites. The dock appears at the bottom.</span></li>
      <li><b>Press Fill</b><span>Check what it wrote, and it submits.</span></li>
    </ol>
    <div className="ob-cta"><button type="button" className="btn btn-ghost" onClick={() => onOpen('profiles')}>See my profile</button>
      <button type="button" className="ob-link" onClick={() => onOpen('profiles/new')}>Add another résumé</button></div>
  </div>;
  return <div className="ob-card ob-final" id="ob-lit">
    <p className="ob-eyebrow">Your turn</p>
    <h2>{waiting ? 'Finish in the JobFiller tab' : 'Now, your résumé.'}</h2>
    <p className="ob-lede">{waiting ? 'JobFiller opened in a new tab. Do these three things there, then come back. This page notices.' : 'About a minute in JobFiller, once. Then every application fills like the one you just saw.'}</p>
    <ol className="ob-list">{IMPORT_STEPS.map(([b, s]) => <li key={b}><b>{b}</b><span>{s}</span></li>)}</ol>
    <div className="ob-cta">
      {waiting ? <><span className="ob-wait" role="status"><i aria-hidden="true" />Waiting for your profile…</span>
          <button type="button" className="ob-link" onClick={() => onOpen('profiles/new')}>Open JobFiller again</button></>
        : <><button type="button" className="btn btn-primary ob-go" onClick={() => onOpen('profiles/new')} autoFocus>Import my résumé<span aria-hidden="true">→</span></button>
          <button type="button" className="ob-link" onClick={onAgain}>Practice again</button></>}
    </div>
  </div>;
}

// ── The page ─────────────────────────────────────────────────────────────────────────────────────────────────────
export function Welcome() {
  const [ids] = useState(candidateIds), [id, setId] = useState(ids[0] || '');
  const [ext, setExt] = useState(undefined); // undefined: checking · null: not reachable · { version, hasProfile }
  const [waiting, setWaiting] = useState(false), [hint, setHint] = useState('');
  useEffect(() => {
    const check = () => findExtension(ids).then(f => { if (f) setId(f.id); setExt(f ? f.r : null); });
    check();
    const again = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', again);
    // While the visitor imports in JobFiller's tab, look every few seconds too (some windows never hide this tab).
    const poll = waiting ? setInterval(again, 4000) : 0;
    return () => { document.removeEventListener('visibilitychange', again); clearInterval(poll); };
  }, [ids, waiting]);
  useEffect(() => { if (ext?.hasProfile) setWaiting(false); }, [ext?.hasProfile]);
  // The page is the screen: no page scroll behind the stage.
  useEffect(() => { document.documentElement.classList.add('ob-html'); return () => document.documentElement.classList.remove('ob-html'); }, []);

  const [phase, setPhase] = useState('intro'), [note, setNote] = useState('');
  const [values, setValues] = useState({}), [current, setCurrent] = useState(''), [active, setActive] = useState(''), [progress, setProgress] = useState(0);
  const [answer, setAnswer] = useState(''), [draftNo, setDraftNo] = useState(0);
  const run = useRef(0), view = useRef(null);
  const tick = useTicks(phase === 'ready', AUTO_SECONDS * 10, 100), t = tick / 10;
  useEffect(() => { if (phase === 'ready' && t >= AUTO_SECONDS) submit(); }, [t, phase]); // eslint-disable-line
  const live = n => run.current === n; // a later restart cancels whatever was still playing

  // Scroll the practice page so the field being filled sits in the upper part, clear of the dock.
  const reveal = fid => { const box = view.current?.parentElement, el = view.current?.querySelector(`[data-field="${fid}"]`); if (!box || !el) return;
    box.scrollTo({ top: Math.max(0, el.offsetTop - box.clientHeight * .25), behavior: still() ? 'auto' : 'smooth' }); };

  const addResume = async realFile => {
    if (phase !== 'cv') return;
    const n = ++run.current;
    setNote(realFile ? 'This practice uses Sam’s résumé. Yours comes right after.' : '');
    setPhase('reading'); await wait(2600); if (!live(n)) return;
    setNote(''); setPhase('job');
  };
  const typeInto = async (n, key, full, speed = 14) => {
    if (still()) { setValues(v => ({ ...v, [key]: full })); return; }
    for (let i = 1; i <= full.length; i += 3) { if (!live(n)) return; setValues(v => ({ ...v, [key]: full.slice(0, i) })); await wait(speed); }
    setValues(v => ({ ...v, [key]: full }));
  };
  const fill = async () => {
    if (phase !== 'job') return;
    const n = ++run.current, plain = FIELDS.filter(f => f.kind !== 'essay');
    setPhase('filling');
    for (let i = 0; i < plain.length; i++) {
      const f = plain[i]; if (!live(n)) return;
      setCurrent(f.label.length > 42 ? f.label.slice(0, 40) + '…' : f.label); setActive(f.id); reveal(f.id); await wait(240);
      if (!f.kind) await typeInto(n, f.id, f.value); else { await wait(200); setValues(v => ({ ...v, [f.id]: f.value })); }
      setProgress((i + 1) / FIELDS.length); await wait(300);
    }
    if (!live(n)) return;
    setActive('why'); reveal('why'); await write(n);
  };
  // The open question is written by AI right where it is, without stopping: type it into the page, then on to Submit.
  const write = async n => {
    const text = DRAFTS[draftNo % DRAFTS.length];
    setPhase('writing'); setAnswer(''); await wait(1600);
    if (!live(n)) return;
    if (still()) setValues(v => ({ ...v, why: text })); else for (let i = 1; i <= text.length; i += 4) { if (!live(n)) return; setValues(v => ({ ...v, why: text.slice(0, i) })); await wait(16); }
    setValues(v => ({ ...v, why: text })); setAnswer(text); setProgress(1); await wait(900);
    if (!live(n)) return;
    setActive(''); setPhase('ready');
  };
  const submit = async () => {
    if (phase !== 'ready' && phase !== 'stopped') return;
    const n = ++run.current;
    setPhase('submitting'); await wait(1400); if (!live(n)) return;
    setPhase('sent'); view.current?.parentElement?.scrollTo({ top: 0 }); await wait(3200); if (!live(n)) return;
    setPhase('yours');
  };
  const stop = () => { if (phase === 'ready') { run.current++; setPhase('stopped'); } };
  const again = () => { run.current++; setPhase('cv'); setValues({}); setCurrent(''); setActive(''); setProgress(0); setAnswer(''); setDraftNo(d => d + 1); setNote(''); setWaiting(false); };
  const toYours = () => { run.current++; setPhase('yours'); };
  const open = async page => {
    setHint('');
    const r = await ask(id, { type: 'site:open', page });
    if (!r?.ok) { setHint('Couldn’t open JobFiller from here. Click the JobFiller icon in Chrome’s toolbar, then “New profile”.'); return; }
    if (page === 'profiles/new' && !ext?.hasProfile) setWaiting(true);
  };

  // What is lit in each phase.
  const lit = phase === 'intro' || phase === 'yours' ? '#ob-lit'
    : phase === 'cv' || phase === 'reading' ? '.ob-desk'
    : phase === 'filling' || phase === 'writing' ? `.ob-browser [data-field="${active || 'cv'}"]`
    : '.ob-browser .dk-card';
  const rect = useRect(lit);
  const step = STEP_OF[phase], coach = COACH[phase], scene = phase === 'intro' || phase === 'yours' ? 'card' : phase === 'cv' || phase === 'reading' ? 'desk' : 'job';

  return <div className={`ob ob-s-${scene}`}>
    <header className="ob-top">
      <a className="ob-brand" href="/"><img src="/icon.svg" alt="" width="26" height="26" />JobFiller</a>
      <ol className="ob-dots" aria-label="Steps">{STEPS.map((s, i) => <li key={s} className={i < step ? 'is-done' : i === step ? 'is-now' : ''} aria-current={i === step ? 'step' : undefined}><i /><span>{s}</span></li>)}</ol>
      {phase !== 'yours' && phase !== 'intro' ? <button type="button" className="ob-skip" onClick={toYours}>Skip to my résumé</button> : <span className="ob-skip-gap" />}
    </header>

    <main className="ob-stage">
      {scene === 'card' ? <div className="ob-center">
          {phase === 'intro' ? <Intro ext={ext} onStart={() => setPhase('cv')} onSkip={toYours} />
            : <Yours ext={ext} id={id} waiting={waiting} onOpen={open} onAgain={again} />}
          {hint ? <p className="ob-hint" role="status">{hint}</p> : null}
        </div>
        : scene === 'desk' ? <div className="ob-center"><div className="ob-desk">
            <Paper onPick={() => addResume(false)} gone={phase === 'reading'} />
            <span className="tw-arrow" aria-hidden="true"><svg viewBox="0 0 48 24"><path d="M2 12h40M34 4l8 8-8 8" /></svg></span>
            <Drop phase={phase} onDrop={addResume} note={note} />
          </div></div>
        : <div className="browser ob-browser">
            <div className="browser-bar"><i /><i /><i /><span>jobs.ashbyhq.com/lumenfreight/4b1f9c2e/application</span></div>
            <div className="tw-view" onPointerDown={stop}><Ashby values={values} active={active} phase={phase} onSubmit={submit} viewRef={view} /></div>
            <TryDock phase={phase} progress={progress} current={current} answer={answer} onFill={fill} onSubmit={submit} onStop={stop} t={t} />
          </div>}
    </main>

    <Spotlight rect={rect} pad={scene === 'card' ? 0 : PAD} />
    {phase === 'yours' && ext?.hasProfile ? <div className="ob-pin" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M12 56C20 30 34 16 54 10M40 8l14 2-4 13" /></svg><span>Pin JobFiller up here</span></div> : null}
    {coach ? <Coach rect={rect} step={step}>
      <h2>{coach.title}</h2>
      <p>{coach.body}</p>
      {coach.tip ? <p className="ob-tip">{coach.tip}</p> : null}
    </Coach> : null}
  </div>;
}
