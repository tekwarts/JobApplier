// The hero's moving picture of ApplyKit: a job application fills field by field, one question waits in the dock and
// gets answered, then the dock is ready to submit. It loops. With reduced motion it shows the finished form.
import { useEffect, useState } from 'react';

const FIELDS = [
  { label: 'Full name', value: 'Sam Rivera' },
  { label: 'Email', value: 'sam.rivera@example.com' },
  { label: 'Most recent employer', value: 'Harbor Fresh Distribution · Operations Manager' },
  { label: 'Résumé', value: 'Sam-Rivera-Resume.pdf', file: true },
  { label: 'Tell us about an improvement you led', value: 'At Harbor Fresh I redesigned pick paths and rolled out a new WMS, cutting order cycle time 32% for 300+ stores.', ai: true, big: true },
];
const ASK = { label: 'Are you legally authorized to work in Canada?', options: ['Yes', 'No'], answer: 'Yes' };
// Timeline (in ticks of 120 ms): fill each field, ask, answer, ready, pause, restart.
const FILL = 7, TYPE = 1.2;

export function HeroDemo() {
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [t, setT] = useState(still ? 9999 : 0);
  useEffect(() => { if (still) return; const id = setInterval(() => setT(x => (x > 150 ? 0 : x + 1)), 120); return () => clearInterval(id); }, [still]);

  const shown = FIELDS.map((f, i) => {
    const start = 4 + i * FILL, chars = Math.max(0, Math.floor((t - start) * (f.big ? 9 : 4) * TYPE));
    return { ...f, text: t < start ? '' : f.value.slice(0, chars), active: t >= start && chars < f.value.length };
  });
  const filledAll = t >= 4 + FIELDS.length * FILL + 10;
  const asking = filledAll && t < 66 + 20, answered = t >= 66 + 20, ready = t >= 66 + 26;
  const count = shown.filter(f => f.text === f.value).length + (answered ? 1 : 0);

  return <div className="demo" role="img" aria-label="ApplyKit filling a job application and asking one question in its dock">
    <div className="demo-bar"><i /><i /><i /><span>careers.example.com/apply</span></div>
    <p className="demo-co">Northwind Labs</p>
    <h3>Operations Manager, Fulfillment</h3>
    {shown.map(f => <div key={f.label} className="demo-field"><label>{f.label}</label>
      <div className={`demo-in${f.big ? ' big' : ''}${f.active ? ' typing' : ''}${f.text ? ' on' : ''}`}>
        <span>{f.file && f.text ? '📄 ' : ''}{f.text}</span>{f.ai && f.text ? <em className="ai">✦ AI</em> : null}</div></div>)}
    <div className="demo-field"><label>{ASK.label}</label>
      <div className="demo-radios">{ASK.options.map(o => <span key={o} className={answered && o === ASK.answer ? 'on' : ''}><i />{o}</span>)}</div></div>

    <div className={`dock${asking ? ' asking' : ''}`} aria-hidden="true">
      {asking ? <div className="dock-q"><small>1 question for you</small><b>{ASK.label}</b>
        <div className="dock-opts">{ASK.options.map(o => <span key={o} className={o === ASK.answer && t > 66 + 14 ? 'press' : ''}>{o}</span>)}</div></div> : null}
      <div className="dock-row">
        <span className={`dot${ready ? ' ok' : asking ? ' warn' : ''}`}>{ready ? '✓' : ''}</span>
        <span className="dock-status"><b>{ready ? 'Ready to submit' : asking ? 'Almost done' : 'Filling…'}</b><small>{ready ? '6 fields · 1 AI answer' : `${count} of 6 fields`}</small></span>
        <span className={`go${ready ? '' : ' off'}`}>Submit</span>
      </div>
    </div>
  </div>;
}
