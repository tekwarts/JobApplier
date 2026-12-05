// Product pictures for the story on the home page, with Sam Rivera, the practice candidate (same as the extension's
// onboarding): reading the résumé, writing the answers, switching profiles, the application history, and the
// hands-on Submit. Each plays when it scrolls into view.
import { useRef, useState } from 'react';
import { Check, Dock, EMAIL, Picker, PROFILES, ProfileChip, typed, useTicks } from './Dock.jsx';
import { StoreButton } from './Layout.jsx';
import { Reveal, useInView } from './Reveal.jsx';

const ROWS = [['Name', 'Sam Rivera'], ['Email', EMAIL], ['Location', 'Toronto, Ontario'], ['Role', 'Operations Manager · Harbor Fresh'], ['Education', 'York University · B.Com'], ['Skills', 'Lean Six Sigma, WMS, S&OP']];

export function ReadsVisual() {
  return <Reveal className="vis vis-reads">
    <div className="paper"><b>Sam Rivera</b><i /><i className="w60" /><em /><i /><i className="w80" /><i /><em /><i className="w70" /><i /><span className="scan" /></div>
    <div className="rows">{ROWS.map(([k, v], i) => <div key={k} className="row" style={{ '--i': i }}><small>{k}</small><span>{v}</span></div>)}</div>
  </Reveal>;
}

// The questions a profile can't answer get an answer written from the résumé and the job post, marked ✦ AI.
const ESSAYS = [
  ['Why do you want to work at Northwind Labs?', 'Northwind is scaling same-day fulfillment, and that is the problem I love: at Harbor Fresh I ran 300+ store replenishment and kept on-time delivery above 98%.'],
  ['Tell us about an improvement you led.', 'I redesigned pick paths and rolled out a new WMS, cutting order cycle time 32% without adding headcount.'],
];
export function WritesVisual() {
  const ref = useRef(null), seen = useInView(ref, .4);
  const end = 6 + ESSAYS.reduce((n, [, a]) => n + Math.ceil(a.length / 7) + 4, 0), t = useTicks(seen, end);
  let start = 4;
  const shown = ESSAYS.map(([q, a]) => { const s = typed(a, start, t, 7); start += Math.ceil(a.length / 7) + 4; return [q, s]; });
  const done = t >= end;
  return <div ref={ref} className="vis vis-writes">
    <p className="vis-co">Northwind Labs · Operations Manager, Fulfillment</p>
    {shown.map(([q, s]) => <div key={q} className={`sf sf-ai${s.text ? ' on' : ''}${s.typing ? ' typing' : ''}`}><label>{q}</label><div className="sf-in big"><span>{s.text}</span>{s.text ? <em className="ai">✦ AI</em> : null}</div></div>)}
    <Dock className="inline" glyph={done ? <Check /> : <span className="kd-glyph kd-logo">A</span>} main={done ? 'All filled' : 'Writing answers…'} sub={done ? '2 answers written from Sam’s résumé' : 'From Sam’s résumé and the job post'} tone={done ? 'ok' : ''} />
  </div>;
}

// Profile switching: the visitor taps "Filling as" and picks the other profile; the fields from it change.
const BY = {
  ops: { resume: 'Sam-Rivera-Operations.pdf', headline: 'Operations Manager, 8 years', why: 'I run fulfillment for 300+ stores and cut cycle time 32%.' },
  sc: { resume: 'Sam-Rivera-Supply-Chain.pdf', headline: 'Supply Chain Lead, S&OP and WMS', why: 'I plan S&OP for 300+ stores and led our WMS rollout.' },
};
export function SwitchVisual() {
  const [who, setWho] = useState('ops'), [open, setOpen] = useState(false), [tried, setTried] = useState(false);
  const p = PROFILES.find(x => x.id === who), v = BY[who];
  return <Reveal className="vis vis-switch">
    <p className="vis-co">Harbor & Pine · Supply Chain Manager</p>
    <div key={who} className="switch-fields">
      <div className="sf sf-file on flash"><label>Resume/CV</label><div className="sf-in"><span className="sf-pdf"><b>PDF</b>{v.resume}</span></div></div>
      <div className="sf on flash"><label>Headline</label><div className="sf-in"><span>{v.headline}</span></div></div>
      <div className="sf sf-ai on flash"><label>Why this role?</label><div className="sf-in"><span>{v.why}</span><em className="ai">✦ AI</em></div></div>
    </div>
    <Dock className="inline" glyph={<Check />} main="All filled" sub={`As Sam · ${p.label}`} tone="ok"
      chip={<ProfileChip profile={p} open={open} pulse={!tried} onClick={() => { setOpen(!open); setTried(true); }} />}
      sheet={open ? <Picker value={who} onPick={id => { setWho(id); setOpen(false); }} /> : null} />
    <p className="vis-hint">{tried ? 'Résumé, headline and answers follow the profile.' : <>Try it: tap <b>Filling as</b>.</>}</p>
  </Reveal>;
}

// History: every application ApplyKit sends lands here, with its status.
const HISTORY = [
  ['Northwind Labs', 'Operations Manager, Fulfillment', 'Today', 'Submitted', true],
  ['Harbor & Pine', 'Supply Chain Manager', 'Yesterday', 'Interview'],
  ['Cobalt Freight', 'Operations Lead', 'Mon', 'Submitted'],
  ['Lakeshore Grocers', 'Distribution Center Manager', 'Nov 28', 'Offer'],
  ['Maple Transit', 'Fleet Operations Manager', 'Nov 26', 'Submitted'],
];
const PASTEL = [['#E6F6EE', '#12895A'], ['#EAF1FF', '#3366F0'], ['#FFF2E2', '#B25E0B'], ['#FDEBF3', '#B8326E'], ['#F1EEFF', '#5B3FC4']];
export function HistoryVisual() {
  return <Reveal className="vis vis-history">
    <div className="hist-top"><div><b>This week</b><small>4 of 5 applications</small></div><span className="goal"><i style={{ width: '80%' }} /></span></div>
    <ul className="hist">{HISTORY.map(([co, job, day, status, fresh], i) => <li key={co} className={fresh ? 'fresh' : ''} style={{ '--i': i }}>
      <span className="logo" style={{ background: PASTEL[i][0], color: PASTEL[i][1] }}>{co[0]}</span>
      <span className="what"><b>{co}</b><small>{job}</small></span><span className="day">{day}</span>
      <span className={`pill ${status.toLowerCase()}`}>{status === 'Interview' ? 'Interviewing' : status}</span></li>)}</ul>
  </Reveal>;
}

// "One more thing": the visitor presses Submit on Sam's application; it's sent and lands in the history.
export function TrySubmit() {
  const [sent, setSent] = useState(false);
  return <div className={`try${sent ? ' sent' : ''}`}>
    <div className="review">
      <div className="review-h"><h4>What Northwind Labs will receive</h4><ProfileChip profile={PROFILES[0]} /></div>
      {[['Résumé', 'Sam-Rivera-Operations.pdf'], ['Name', 'Sam Rivera'], ['Employer', 'Harbor Fresh Distribution'], ['Authorized in Canada', 'Yes'], ['Improvement', '✦ AI · I redesigned pick paths and rolled out a new WMS…']].map(([k, v]) =>
        <div key={k} className="row on"><small>{k}</small><span>{v}</span></div>)}
      <div className="bar"><span className="ok">✓</span><span className="st"><b>Ready to submit</b><small>Operations Manager · Northwind Labs</small></span>
        <button type="button" className="submit" onClick={() => setSent(true)} disabled={sent}>Submit application</button></div>
      <div className="done" aria-live="polite">{sent ? <><span className="check">✓</span><b>Application sent.</b><small>Saved to your history · about a minute, start to finish.</small></> : null}</div>
    </div>
    <div className="after">{sent ? <><p>Now do it with your résumé.</p><StoreButton>Add ApplyKit to Chrome</StoreButton></> : <p className="hint">Go ahead. Press <b>Submit</b>.</p>}</div>
  </div>;
}
