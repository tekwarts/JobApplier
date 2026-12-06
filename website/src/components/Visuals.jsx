// Product pictures for the story on the home page, with Sam Rivera, the practice candidate (same as the extension's
// onboarding): reading the résumé, writing the answers, switching profiles, the application history, and the
// hands-on Submit. Each plays when it scrolls into view.
import { useRef, useState } from 'react';
import { COUNT, Check, Dock, EMAIL, Picker, PROFILES, ProfileChip, Review, Sent, finalDock, useLoop, useTicks } from './Dock.jsx';
import { StoreButton } from './Layout.jsx';
import { Reveal, useInView } from './Reveal.jsx';

const ROWS = [['Name', 'Sam Rivera'], ['Email', EMAIL], ['Location', 'Chicago, Illinois'], ['Role', 'Operations Manager · Harbor Fresh'], ['Education', 'DePaul University · B.Com'], ['Skills', 'Lean Six Sigma, WMS, S&OP']];

export function ReadsVisual() {
  const ref = useRef(null), seen = useInView(ref, .3), n = useLoop(seen, 7000);
  return <div ref={ref} className={`vis vis-reads reveal${seen ? ' in' : ''}`} key={n}>
    <div className="paper"><b>Sam Rivera</b><i /><i className="w60" /><em /><i /><i className="w80" /><i /><em /><i className="w70" /><i /><span className="scan" /></div>
    <div className="rows">{ROWS.map(([k, v], i) => <div key={k} className="row" style={{ '--i': i }}><small>{k}</small><span>{v}</span></div>)}</div>
  </div>;
}

// The questions a profile can't answer get an answer written from the résumé and the job post. As in the real product,
// the page shows only the text; the dock's review sheet marks the answers its AI wrote.
const ESSAYS = [
  ['Why do you want to work at Northwind Labs?', 'Northwind is hiring someone to run fulfillment, and that is exactly what I do: at Harbor Fresh I lead a 45-person team serving 300+ stores and raised on-time delivery from 91% to 98.5%.'],
  ['Tell us about an improvement you led.', 'Orders at Harbor Fresh were too slow to pick. I redesigned our pick paths and led the Manhattan WMS rollout, cutting order cycle time 32% without adding headcount.'],
];
// As in the extension: while AI writes, each question sparkles ("AI writing…") and the dock says there's nothing to do.
const Spark = ({ className = '' }) => <svg className={className} viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1c.6 3.6 2.4 5.4 7 7-4.6 1.6-6.4 3.4-7 7-.6-3.6-2.4-5.4-7-7 4.6-1.6 6.4-3.4 7-7z" /></svg>;
export function WritesVisual() {
  const ref = useRef(null), seen = useInView(ref, .4), t = useTicks(seen, 34, 110, 50);
  // Each answer types itself over 7 ticks, one after the other; the AI step ends when both are in.
  const shown = ESSAYS.map(([q, a], i) => { const k = Math.max(0, Math.min(1, (t - 8 - i * 9) / 7)); return [q, a.slice(0, Math.round(a.length * k)), k < 1]; }), done = t >= 34, writing = seen && !done;
  return <div ref={ref} className="vis vis-writes">
    <p className="vis-co">Northwind Labs · Operations Manager, Fulfillment</p>
    {shown.map(([q, a, busy]) => <div key={q} className="sf sf-ai"><label>{q}</label>
      <div className={`sf-in big${writing && busy ? ' ai-on' : ''}`}><span>{a}</span>
        {writing && busy ? <><Spark className="ab-star s1" /><Spark className="ab-star s2" /><Spark className="ab-star s3" /><i className="sf-ai-tag"><Spark />AI writing…</i></> : null}</div></div>)}
    <Dock className="inline" glyph={done ? <Check /> : <span className="kd-glyph tw-ai-glyph" aria-hidden="true"><Spark /></span>}
      main={done ? 'Ready to submit' : `Writing ${ESSAYS.length} answers`} sub={done ? 'Operations Manager · Northwind Labs' : 'No interruptions. AI handles it for you.'} tone={done ? '' : 'ai'}
      sheet={done ? <Review company="Northwind Labs" rows={ESSAYS.map(([q, a]) => [q, a, true])} /> : null} />
  </div>;
}

// Profile switching: the visitor taps "Filling as" and picks the other profile; the fields from it change.
const BY = {
  ops: { resume: 'Sam-Rivera-Operations.pdf', headline: 'Operations Manager, 8 years', why: 'Running fulfillment for 300+ stores showed me where supply chains break. I want to fix them upstream.' },
  sc: { resume: 'Sam-Rivera-Supply-Chain.pdf', headline: 'Supply Chain Lead, S&OP and WMS', why: 'It grows the S&OP and WMS work I already lead for 300+ stores into owning the whole chain.' },
};
export function SwitchVisual() {
  const [who, setWho] = useState('ops'), [open, setOpen] = useState(false), [tried, setTried] = useState(false);
  const p = PROFILES.find(x => x.id === who), v = BY[who];
  return <Reveal className="vis vis-switch">
    <p className="vis-co">Harbor & Pine · Supply Chain Manager</p>
    <div className="switch-fields">
      <div className="sf sf-file"><label>Resume/CV</label><div className="sf-in"><span className="sf-pdf"><b>PDF</b>{v.resume}</span></div></div>
      <div className="sf"><label>Headline</label><div className="sf-in"><span>{v.headline}</span></div></div>
      <div className="sf sf-ai"><label>Why this role?</label><div className="sf-in"><span>{v.why}</span></div></div>
    </div>
    <Dock className="inline" glyph={<Check />} main="This page is done" sub="Supply Chain Manager · Harbor & Pine"
      chip={<ProfileChip profile={p} open={open} pulse={!tried} onClick={() => { setOpen(!open); setTried(true); }} />}
      sheet={open ? <Picker value={who} onPick={id => { setWho(id); setOpen(false); }} /> : null} />
    <p className="vis-hint">{tried ? 'Résumé, headline and answers follow the profile.' : <>Try it: tap <b>Filling as</b>.</>}</p>
  </Reveal>;
}

// History: every application JobFiller sends lands here, with its status.
const HISTORY = [
  ['Northwind Labs', 'Operations Manager, Fulfillment', 'Today', 'Submitted', true],
  ['Harbor & Pine', 'Supply Chain Manager', 'Yesterday', 'Interview'],
  ['Cobalt Freight', 'Operations Lead', 'Mon', 'Submitted'],
  ['Lakeshore Grocers', 'Distribution Center Manager', 'Nov 28', 'Offer'],
  ['Maple Transit', 'Fleet Operations Manager', 'Nov 26', 'Submitted'],
];
const PASTEL = [['#E6F6EE', '#12895A'], ['#EAF1FF', '#3366F0'], ['#FFF2E2', '#B25E0B'], ['#FDEBF3', '#B8326E'], ['#F1EEFF', '#5B3FC4']];
export function HistoryVisual() {
  const ref = useRef(null), seen = useInView(ref, .3), n = useLoop(seen, 7000);
  return <div ref={ref} key={n} className={`vis vis-history reveal${seen ? ' in' : ''}`}>
    <div className="hist-top"><div><b>This week</b><small>4 of 5 applications</small></div><span className="goal"><i style={{ width: '80%' }} /></span></div>
    <ul className="hist">{HISTORY.map(([co, job, day, status, fresh], i) => <li key={co} className={fresh ? 'fresh' : ''} style={{ '--i': i }}>
      <span className="logo" style={{ background: PASTEL[i][0], color: PASTEL[i][1] }}>{co[0]}</span>
      <span className="what"><b>{co}</b><small>{job}</small></span><span className="day">{day}</span>
      <span className={`pill ${status.toLowerCase()}`}>{status === 'Interview' ? 'Interviewing' : status}</span></li>)}</ul>
  </div>;
}

// "One more thing": Sam's application on its last page. When it scrolls into view the dock counts down and submits;
// the visitor can press Stop (then Submit is theirs) or Submit now.
const TRY_ROWS = [['Resume/CV', 'Sam-Rivera-Operations.pdf'], ['Full name', 'Sam Rivera'], ['Email', EMAIL], ['Phone', '+1 312 555 0187'], ['Current company', 'Harbor Fresh Distribution'],
  ['Are you legally authorized to work in the United States?', 'Yes'], ['Will you require sponsorship?', 'No'], ['Years of operations management experience', '8+ years'],
  ['Tell us about an improvement you led', 'I redesigned our pick paths and led the Manhattan WMS rollout, cutting order cycle time 32%.', true], ['Gender', 'Prefer not to say']];
export function TrySubmit() {
  const ref = useRef(null), seen = useInView(ref, .5), [stopped, setStopped] = useState(false), [now, setNow] = useState(false);
  const t = useTicks(seen && !stopped, COUNT + 8), sent = now || (!stopped && t >= COUNT + 4);
  const job = 'Operations Manager · Northwind Labs';
  const dock = sent ? { noBar: true, sheet: <Sent title={job} /> }
    : stopped ? { glyph: <Check />, main: 'Ready to submit', sub: 'Stopped. Submit is yours.', sheet: <Review company="Northwind Labs" profile={PROFILES[0]} button="Submit application" rows={TRY_ROWS} /> }
    : finalDock({ t, company: 'Northwind Labs', job, profile: PROFILES[0], rows: TRY_ROWS });
  return <div ref={ref} className={`try2${sent ? ' sent' : ''}`}>
    <div className="try-stage"><Dock {...dock} className="inline" /></div>
    <div className="try-ctl">{sent ? <><p>Sent. That’s the whole application.</p><StoreButton>Add JobFiller to Chrome</StoreButton></>
      : stopped ? <><p className="hint">You stopped it. Nothing was sent.</p><button type="button" className="submit" onClick={() => setNow(true)}>Submit application</button></>
      : <><p className="hint">It submits when the countdown ends. Changed your mind?</p><div className="try-btns"><button type="button" className="ghost" onClick={() => setStopped(true)}>Stop</button><button type="button" className="submit" onClick={() => setNow(true)}>Submit now</button></div></>}</div>
  </div>;
}
