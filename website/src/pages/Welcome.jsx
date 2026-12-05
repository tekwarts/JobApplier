// The onboarding page the extension opens right after it is installed (jobfiller.app/welcome?ext=<id>&v=<version>).
// It lives on the website so it can change without a Chrome Web Store release. It talks to the extension through
// externally_connectable (extension/manifest.json, background.js onMessageExternal): "site:ping" (installed? version,
// whether a profile of your own exists) and "site:open" (opens one of a few JobFiller pages). Nothing else is possible.
import { useEffect, useState } from 'react';
import { Page, StoreButton } from '../components/Layout.jsx';

const KEY = 'jobfiller:ext';
// The extension id comes in the link it opens; it's kept so a later visit (or a reload) can still reach the extension.
function extensionId() {
  const fromLink = new URLSearchParams(location.search).get('ext');
  if (fromLink && /^[a-p]{32}$/.test(fromLink)) { try { localStorage.setItem(KEY, fromLink); } catch {} return fromLink; }
  try { return localStorage.getItem(KEY) || ''; } catch { return ''; }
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

const SITES = ['Greenhouse', 'Lever', 'Workday', 'Ashby', 'iCIMS', 'SmartRecruiters', 'Workable', 'SuccessFactors', 'BambooHR'];
const Check = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" /></svg>;

function Step({ n, title, done, children }) {
  return <li className={`wl-step${done ? ' is-done' : ''}`}>
    <span className="num" aria-hidden="true">{done ? <Check /> : n}</span>
    <div><h2>{title}{done ? <span className="tag">Done</span> : null}</h2>{children}</div>
  </li>;
}

export function Welcome() {
  const [id] = useState(extensionId);
  const [ext, setExt] = useState(undefined); // undefined: checking · null: not reachable · { version, hasProfile }
  const [busy, setBusy] = useState(false), [hint, setHint] = useState('');
  const check = () => ask(id, { type: 'site:ping' }).then(r => setExt(r?.ok ? r : null));
  useEffect(() => {
    check();
    // Back from importing a résumé in JobFiller: tick the step.
    const again = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = async page => {
    setBusy(true); setHint('');
    const r = await ask(id, { type: 'site:open', page });
    setBusy(false);
    if (!r?.ok) setHint('Click the JobFiller icon in your browser’s toolbar, then “New profile”.');
  };
  const installed = Boolean(ext), hasProfile = Boolean(ext?.hasProfile);

  return <Page cta={!installed}><div className="wrap welcome">
    <header className="center">
      <p className="eyebrow">{installed ? `JobFiller ${ext.version} is installed` : ext === undefined && id ? 'Getting things ready…' : 'Welcome to JobFiller'}</p>
      <h1>Let’s get you applying faster.</h1>
      <p className="lede">Three minutes now, then every application fills itself: you only answer what JobFiller can’t, and you check everything before it’s sent.</p>
      {!id && ext !== undefined && !installed ? <div className="cta"><StoreButton /></div> : null}
    </header>

    <ol className="wl-steps">
      <Step n={1} title="Pin JobFiller to your toolbar">
        <p>Click the puzzle-piece icon at the top right of Chrome, then the pin next to <b>JobFiller</b>. It’s one click away from then on.</p>
      </Step>
      <Step n={2} title="Add your résumé" done={hasProfile}>
        <p>Drop your CV and JobFiller turns it into a profile in under a minute. Applying for different kinds of jobs? Make one profile for each; JobFiller asks which to use when you start an application.</p>
        <div className="wl-actions">
          {installed ? <button type="button" className="btn btn-primary" disabled={busy} onClick={() => open(hasProfile ? 'profiles' : 'profiles/new')}>{busy ? 'Opening…' : hasProfile ? 'See my profiles' : 'Add my résumé'}</button> : null}
          {hint || (!installed && ext !== undefined) ? <span className="wl-hint">{hint || 'Click the JobFiller icon in your browser’s toolbar, then “New profile”.'}</span> : null}
        </div>
      </Step>
      <Step n={3} title="Check what JobFiller fills in">
        <p>Right after the import, JobFiller walks you through your details and the questions almost every application asks: right to work, salary, notice period, work style. Each one already has an answer; change only what isn’t right for you.</p>
      </Step>
      <Step n={4} title="Open any job application">
        <p>JobFiller fills the form as the page loads, asks you only the questions it can’t answer, and shows you everything before it’s submitted.</p>
        <div className="chips left">{SITES.map(s => <span key={s}>{s}</span>)}<span>and most career sites</span></div>
      </Step>
    </ol>

    <p className="privacy-note center">Your profiles stay in your browser. Job-site passwords never leave this computer. <a href="/privacy.html">How JobFiller handles your data</a></p>
  </div></Page>;
}
