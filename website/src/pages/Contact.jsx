// Contact (jobfiller.app/contact): one form, sent by /api/contact (api/contact.js). The page never shows or contains
// the address messages go to. ?topic=careers (or privacy, bug, site, billing) preselects the topic.
import { useRef, useState } from 'react';
import { Page } from '../components/Layout.jsx';
import { TOPICS } from '../../api/contact.js';

const FROM_LINK = { careers: 'Careers', privacy: 'Privacy and my data', bug: 'Bug', site: 'A site JobFiller doesn’t fill well', billing: 'Billing', partnership: 'Partnership' };
const HINT = {
  'A site JobFiller doesn’t fill well': 'Paste the link to the application page, and tell us which fields went wrong.',
  Bug: 'What did you do, what happened, and what did you expect? The page link helps.',
  Careers: 'Tell us what you’d like to build and where you’ve done something like it. A link to your work says more than a cover letter.',
  'Privacy and my data': 'Ask anything about what JobFiller stores. To delete your account, you can also do it inside the extension.',
};

export function Contact() {
  const [topic, setTopic] = useState(() => FROM_LINK[new URLSearchParams(location.search).get('topic')] || 'Question');
  const [state, setState] = useState('idle'), [error, setError] = useState(''), opened = useRef(Date.now()), form = useRef(null);
  const send = async e => {
    e.preventDefault(); if (state === 'sending') return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setState('sending'); setError('');
    try {
      const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, topic, elapsed: Date.now() - opened.current }) });
      const reply = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(reply.error || 'Your message couldn’t be sent. Please try again in a minute.');
      setState('sent'); scrollTo({ top: 0, behavior: 'smooth' });
    } catch (x) { setError(x.message === 'Failed to fetch' ? 'You seem to be offline. Please try again.' : x.message); setState('idle'); }
  };
  return <Page>
    <section className="co-hero ct-hero"><div className="wrap">
      <p className="kick">Contact</p>
      <h1>Talk to the JobFiller team.</h1>
      <p className="lede">Questions, a site JobFiller doesn’t fill well, billing, privacy, or working with us. A person reads every message, and we reply by email.</p>
    </div></section>
    <section className="ct"><div className="wrap">
      {state === 'sent' ? <div className="ct-card ct-done" role="status">
        <span className="ct-tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
        <h2>Thanks, your message is on its way.</h2>
        <p>We’ll reply to the email address you gave.</p>
        <div className="ct-actions"><a className="btn btn-primary" href="/">Back to JobFiller</a><button type="button" className="btn btn-ghost" onClick={() => { setState('idle'); opened.current = Date.now(); }}>Send another</button></div>
      </div>
        : <form ref={form} className="ct-card" onSubmit={send} noValidate={false}>
          <div className="ct-row">
            <label className="ct-f"><span>Your name</span><input name="name" required maxLength={100} autoComplete="name" /></label>
            <label className="ct-f"><span>Email</span><input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="So we can reply" /></label>
          </div>
          <fieldset className="ct-f ct-topics"><legend>What’s it about?</legend>
            <div role="radiogroup" aria-label="Topic">{TOPICS.map(t => <button key={t} type="button" role="radio" aria-checked={topic === t} className={topic === t ? 'on' : ''} onClick={() => setTopic(t)}>{t}</button>)}</div>
          </fieldset>
          <label className="ct-f"><span>Message</span><textarea name="message" required minLength={10} maxLength={5000} rows={7} placeholder={HINT[topic] || 'How can we help?'} /></label>
          {/* For bots only: people never see or fill this. */}
          <label className="ct-hp" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          {error ? <p className="ct-err" role="alert">{error}</p> : null}
          <div className="ct-actions"><button type="submit" className="btn btn-primary" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send message'}</button>
            <small>We use your email only to reply. <a href="/privacy.html">Privacy</a></small></div>
        </form>}
    </div></section>
  </Page>;
}
