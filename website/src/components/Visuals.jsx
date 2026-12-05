// Small product pictures for the story on the home page, with Sam Rivera, the practice candidate (same as the
// extension's onboarding). Each animates once when it scrolls into view (Reveal).
import { useState } from 'react';
import { StoreButton } from './Layout.jsx';
import { Reveal } from './Reveal.jsx';

const ROWS = [['Name', 'Sam Rivera'], ['Email', 'sam.rivera@example.com'], ['Location', 'Toronto, Ontario'], ['Role', 'Operations Manager · Harbor Fresh'], ['Education', 'York University · B.Com'], ['Skills', 'Lean Six Sigma, WMS, S&OP']];

export function ReadsVisual() {
  return <Reveal className="vis vis-reads">
    <div className="paper"><b>Sam Rivera</b><i /><i className="w60" /><em /><i /><i className="w80" /><i /><em /><i className="w70" /><i /><span className="scan" /></div>
    <div className="rows">{ROWS.map(([k, v], i) => <div key={k} className="row" style={{ '--i': i }}><small>{k}</small><span>{v}</span></div>)}</div>
  </Reveal>;
}

export function AsksVisual() {
  return <Reveal className="vis vis-asks">
    <div className="mini-field"><label>Years of operations management experience</label><div className="mini-in"><span>8+ years</span></div></div>
    <div className="mini-dock">
      <small>1 question for you</small><b>Years of operations management experience?</b>
      <div className="opts"><span>2–4 years</span><span>5–7 years</span><span className="pick">8+ years</span></div>
    </div>
  </Reveal>;
}

// "One more thing": the visitor presses Submit on Sam's application, then is invited to do it with their own.
export function TrySubmit() {
  const [sent, setSent] = useState(false);
  return <div className={`try${sent ? ' sent' : ''}`}>
    <div className="review">
      <h4>What Northwind Labs will receive</h4>
      {[['Résumé', 'Sam-Rivera-Resume.pdf'], ['Name', 'Sam Rivera'], ['Employer', 'Harbor Fresh Distribution'], ['Experience', '8+ years'], ['Improvement', '✦ AI · I redesigned pick paths and rolled out a new WMS…']].map(([k, v]) =>
        <div key={k} className="row on"><small>{k}</small><span>{v}</span></div>)}
      <div className="bar"><span className="ok">✓</span><span className="st"><b>Ready to submit</b><small>Sam’s application · Operations Manager</small></span>
        <button type="button" className="submit" onClick={() => setSent(true)} disabled={sent}>Submit</button></div>
      <div className="done" aria-live="polite">{sent ? <><span className="check">✓</span><b>Application sent.</b><small>That took Sam about a minute.</small></> : null}</div>
    </div>
    <div className="after">{sent ? <><p>Now do it with your résumé.</p><StoreButton>Add ApplyKit to Chrome</StoreButton></> : <p className="hint">Go ahead. Press <b>Submit</b>.</p>}</div>
  </div>;
}
