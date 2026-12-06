// Careers (jobfiller.app/careers): the open roles (src/roles.js). /careers#<role id> opens a role with its application
// form, which /api/apply emails to the team with the résumé attached.
import { useEffect, useRef, useState } from 'react';
import { Page } from '../components/Layout.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { ROLES, roleById } from '../roles.js';

const fromHash = () => roleById(decodeURIComponent(location.hash.slice(1)));
const MAX_FILE = 3 * 1024 * 1024;
const toBase64 = file => new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => fail(new Error('Your résumé couldn’t be read. Please attach it again.')); r.readAsDataURL(file); });

function Apply({ role }) {
  const [state, setState] = useState('idle'), [error, setError] = useState(''), [file, setFile] = useState(null), [over, setOver] = useState(false), opened = useRef(Date.now());
  const pick = f => { setError(''); if (!f) return; if (!/\.(pdf|docx?)$/i.test(f.name)) { setError('Please attach your résumé as a PDF or Word file.'); return; } if (f.size > MAX_FILE) { setError('Your résumé is over 3 MB. Please attach a smaller file.'); return; } setFile(f); };
  const send = async e => {
    e.preventDefault(); if (state === 'sending') return;
    if (!file) { setError('Please attach your résumé.'); return; }
    const data = Object.fromEntries(new FormData(e.currentTarget)); delete data.file;
    setState('sending'); setError('');
    try {
      const resume = { name: file.name, data: await toBase64(file) };
      const r = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, role: role.id, resume, elapsed: Date.now() - opened.current }) });
      const reply = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(reply.error || 'Your application couldn’t be sent. Please try again in a minute.');
      setState('sent');
    } catch (x) { setError(x.message === 'Failed to fetch' ? 'You seem to be offline. Please try again.' : x.message); setState('idle'); }
  };
  if (state === 'sent') return <div className="ct-card ct-done" role="status" id="apply">
    <span className="ct-tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
    <h2>Thanks for applying.</h2><p>Your application for {role.title} is with the team. We’ll reply to the email address you gave.</p>
    <div className="ct-actions"><a className="btn btn-ghost" href="/careers">See all roles</a></div></div>;
  return <form className="ct-card" id="apply" onSubmit={send}>
    <h2 className="jb-form-h">Apply for {role.title}</h2>
    <div className="ct-row">
      <label className="ct-f"><span>Full name</span><input name="name" required maxLength={100} autoComplete="name" /></label>
      <label className="ct-f"><span>Email</span><input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
    </div>
    <div className="ct-row">
      <label className="ct-f"><span>Where are you based? <em>(optional)</em></span><input name="location" maxLength={120} autoComplete="address-level2" placeholder="City, country" /></label>
      <label className="ct-f"><span>{role.id === 'ui-designer' ? 'Portfolio' : 'LinkedIn, GitHub or website'} <em>{role.id === 'ui-designer' ? '' : '(optional)'}</em></span>
        <input name="link" required={role.id === 'ui-designer'} maxLength={300} inputMode="url" placeholder={role.id === 'ui-designer' ? 'Link to your portfolio' : 'https://'} /></label>
    </div>
    <div className="ct-f"><span>Résumé</span>
      <label className={`jb-drop${over ? ' over' : ''}${file ? ' got' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); pick(e.dataTransfer?.files?.[0]); }}>
        <input name="file" type="file" accept=".pdf,.doc,.docx" className="ct-hp" onChange={e => { pick(e.target.files[0]); e.target.value = ''; }} />
        {file ? <><b className="jb-pdf">{file.name.split('.').pop().toUpperCase()}</b><span className="jb-name">{file.name}</span><small>Change</small></>
          : <><b>Drop your résumé here</b><small>or click to choose · PDF or Word, up to 3 MB</small></>}
      </label></div>
    <label className="ct-f"><span>Why JobFiller? <em>(optional)</em></span><textarea name="note" maxLength={4000} rows={5} placeholder="A few lines on what you’d like to build here, and something you’re proud of." /></label>
    <label className="ct-hp" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
    {error ? <p className="ct-err" role="alert">{error}</p> : null}
    <div className="ct-actions"><button type="submit" className="btn btn-primary" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Submit application'}</button>
      <small>Your details are used only for this application. <a href="/privacy.html">Privacy</a></small></div>
  </form>;
}

function Role({ role }) {
  return <section className="jb"><div className="wrap">
    <a className="jb-back" href="#">← All roles</a>
    <div className="jb-grid">
      <article className="jb-doc">
        <p className="kick">{role.team}</p>
        <h1>{role.title}</h1>
        <p className="jb-meta">{role.where} · {role.type}</p>
        <p className="jb-about">{role.about}</p>
        <h3>What you’ll do</h3><ul>{role.do.map(x => <li key={x}>{x}</li>)}</ul>
        <h3>What you’ll need</h3><ul>{role.need.map(x => <li key={x}>{x}</li>)}</ul>
        <h3>Nice to have</h3><ul>{role.nice.map(x => <li key={x}>{x}</li>)}</ul>
        <a className="btn btn-primary jb-jump" href="#apply" onClick={e => { e.preventDefault(); document.getElementById('apply')?.scrollIntoView({ behavior: 'smooth' }); }}>Apply now</a>
      </article>
      <Apply role={role} />
    </div>
  </div></section>;
}

export function Careers() {
  const [role, setRole] = useState(fromHash);
  useEffect(() => { const on = () => { setRole(fromHash()); scrollTo({ top: 0 }); }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  useEffect(() => { document.title = role ? `${role.title} · Careers · JobFiller` : 'Careers · JobFiller'; }, [role]);
  if (role) return <Page><Role role={role} /></Page>;
  return <Page>
    <section className="co-hero"><div className="wrap">
      <p className="kick">Careers</p>
      <h1>Help people spend less time applying.</h1>
      <p className="lede">JobFiller is a small, independent team building a better way to apply for jobs: careful with people’s data, honest about what AI writes, and free where it counts.</p>
    </div></section>

    <section className="co-story"><div className="wrap">
      <Reveal><h2 className="co-roles-h">Open roles</h2></Reveal>
      <ul className="co-roles">{ROLES.map(r => <li key={r.id}><a className="jb-card" href={`#${r.id}`}>
        <div><b>{r.title}</b><small>{r.team} · {r.where} · {r.type}</small><p>{r.about}</p></div>
        <span className="btn btn-primary">View role</span></a></li>)}</ul>
      <p className="co-more">Don’t see your role? <a href="/contact?topic=careers">Tell us what you’d build</a>.</p>
    </div></section>

    <section className="co-values"><div className="wrap">
      <Reveal><h2>How we work</h2></Reveal>
      <div className="co-grid">{[
        ['Users first.', 'A change ships when it makes applying easier for real people on real job sites, and it’s tested on those sites.'],
        ['Privacy is the product.', 'Résumés are read on the user’s computer. New features keep it that way.'],
        ['Small and careful.', 'Fewer clicks, fewer settings, clear words. We would rather do one thing well than ten things halfway.'],
      ].map(([t, d], i) => <Reveal key={t} delay={i * 100} className="co-card"><h3>{t}</h3><p>{d}</p></Reveal>)}</div>
      <p className="co-more">More about us: <a href="/about">Our team and philosophy</a></p>
    </div></section>
  </Page>;
}
