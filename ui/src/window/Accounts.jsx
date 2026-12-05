// Accounts: some job sites (Workday, SuccessFactors) make you create an account before you apply. JobFiller does it with
// one email and password, then signs you in next time. The login stays in this browser and only goes to those sites.
import { useState } from 'react';
import { Button, Card, Chip, Grid, Icon, IconButton, Switch, TextField, Tile, span } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { PL, prettyDay, profileOf } from './data.js';
import { Logo } from './History.jsx';
import { PageTitle } from './bits.jsx';

const NEEDS_ACCOUNT = ['Workday', 'SuccessFactors'];
const PLATFORMS = ['Greenhouse', 'Lever', 'Ashby', 'Workday', 'SuccessFactors', 'SmartRecruiters', 'Workable', 'BambooHR', 'Taleo', 'Jobvite', 'Teamtailor', 'Recruitee', 'Rippling', 'Dayforce', 'ADP'];
const strength = pw => { const s = (pw.length >= 12) + (pw.length >= 16) + /[A-Z]/.test(pw) + /\d/.test(pw) + /[^A-Za-z0-9]/.test(pw); return s >= 4 ? ['Strong', '#12895A', s] : s >= 2 ? ['Okay', '#B25E0B', s] : ['Weak', '#C2372E', s]; };
function suggest() {
  const W = ['Maple', 'Harbor', 'Quartz', 'Ember', 'Willow', 'Cobalt', 'Juniper', 'Signal', 'Lantern', 'Copper', 'Meadow', 'Tidal'], r = new Uint32Array(4); crypto.getRandomValues(r);
  return `${W[r[0] % W.length]}-${W[r[1] % W.length]}-${10 + r[2] % 89}-${W[r[3] % W.length]}!`;
}

export function Accounts({ S, toast }) {
  const acct = S.workdayAccount || {}, me = profileOf(S) || {}, [show, setShow] = useState(false), [pw, setPw] = useState(null);
  const persist = async (patch, msg) => { const before = (await chrome.storage.local.get('workdayAccount')).workdayAccount || null;
    await chrome.storage.local.set({ workdayAccount: { ...(before || {}), ...patch, updatedAt: Date.now() } }); toast(msg, () => chrome.storage.local.set({ workdayAccount: before })); };
  const password = pw ?? acct.password ?? '', [label, color, score] = strength(password);
  const sites = S.applications.filter(a => NEEDS_ACCOUNT.includes(a.platform)).reduce((m, a) => { const k = a.company || a.platform; if (!m.has(k)) m.set(k, { company: k, platform: a.platform, at: a.appliedAt || a.startedAt, n: 0, status: a.status }); m.get(k).n++; return m; }, new Map());
  const toggle = (key, title, sub, icon, tone, on, msgOn, msgOff) => <div className="flex items-center gap-3.5 border-t border-[#F1F2F4] py-3">
    <Tile icon={icon} tone={tone} size={30} /><div className="min-w-0 flex-1"><b className="block text-sm font-medium">{title}</b><span className="text-[12.5px] text-ink-3">{sub}</span></div>
    <Switch checked={on} label={title} onChange={v => persist({ [key]: v }, v ? msgOn : msgOff)} /></div>;
  return <div className="grid gap-5">
    <PageTitle title="Job-site logins" />
    <p className="-mt-3 mb-0 max-w-[720px] text-sm text-ink-3">Some job sites make you create an account before you can apply. JobFiller does it for you with one email and password, then signs you in next time.</p>
    <div className="grid items-start gap-[18px] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <Card tone="blue" icon="key" title="Your sign-in for job sites" action={<Chip tone="good" icon="lock">Stays in this browser</Chip>}>
        <div className="grid gap-3">
          <TextField label="Email" icon="mail" type="email" value={acct.email || ''} hint={me.email ? `Empty: ${me.email}` : ''} validate={v => v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email, or leave it empty' : ''} onCommit={v => persist({ email: v }, 'Email saved')} />
          <div className="relative"><TextField label={acct.password && pw === null ? 'Password (saved)' : 'Password'} icon="lock" type={show ? 'text' : 'password'} value={password} onChange={setPw}
              onCommit={v => { setPw(null); if (v && v !== acct.password) persist({ password: v }, acct.password ? 'Password changed. Sites where you already have an account keep the old one.' : 'Password saved'); }} />
            <span className="absolute right-2.5 top-[14px] flex gap-1">
              {!password ? <Button variant="quiet" size="sm" icon="spark" onClick={() => { const v = suggest(); setShow(true); persist({ password: v }, 'Strong password saved. JobFiller uses it for new accounts.'); }}>Suggest</Button> : null}
              {password ? <Button variant="quiet" size="sm" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</Button> : null}</span></div>
          {password ? <div className="flex items-center gap-2.5 px-1"><div className="h-1.5 flex-1 overflow-hidden rounded bg-[#ECEDEF]"><div className="h-1.5 rounded transition-all" style={{ width: `${Math.min(100, score * 20)}%`, background: color }} /></div>
            <span className="text-[12.5px] font-semibold" style={{ color }}>{label}</span></div> : null}
          <div>
            {toggle('autoCreate', 'Create accounts for me', 'When a site asks you to register before applying', 'plus', 'blue', acct.autoCreate !== false, 'Creates accounts when needed', 'You create accounts yourself')}
            {toggle('enabled', 'Sign me in automatically', 'On sites where you already have an account', 'send', 'green', acct.enabled !== false, 'Signs you in', 'You sign in yourself')}</div>
          <p className="m-0 text-xs text-ink-3">Kept only in this browser and not encrypted. It is sent only to Workday and SuccessFactors pages, never with your profile. JobFiller tries each site once, so a wrong password never locks you out.</p>
          {acct.password ? <Button variant="danger" size="sm" icon="trash" className="justify-self-start" onClick={async () => { const before = acct; await chrome.storage.local.set({ workdayAccount: null }); setPw(null); toast('Login removed', () => chrome.storage.local.set({ workdayAccount: before })); }}>Remove login</Button> : null}
        </div></Card>
      <Card tone="green" icon="building" title="Sites with an account" action={<span className="text-[12.5px] text-ink-4">{sites.size}</span>}>
        {sites.size ? <div>{[...sites.values()].map(x => <div key={x.company} className="flex items-center gap-3 border-t border-[#F1F2F4] py-3 first:border-t-0">
          <Logo name={x.company} size={34} /><div className="min-w-0 flex-1"><b className="block truncate text-sm">{x.company}</b><span className="text-xs text-ink-3">{[x.platform, x.n > 1 ? `${x.n} applications` : '1 application', prettyDay(x.at)].filter(Boolean).join(' · ')}</span></div>
          <Chip tone={x.status === 'In progress' ? 'warn' : 'good'}>{x.status === 'In progress' ? 'Started' : PL().label(x.status)}</Chip></div>)}</div>
          : <p className="m-0 py-6 text-center text-[13.5px] text-ink-3">No accounts yet. Workday and SuccessFactors sites you apply to appear here.</p>}</Card></div>
    <Card tone="violet" icon="globe" title="Works on these job sites automatically" action={<span className="text-[12.5px] text-ink-4">Nothing to switch on</span>}>
      <div className="grid grid-cols-5 gap-2.5 max-lg:grid-cols-3">{PLATFORMS.map(n => <div key={n} className="flex items-center gap-2.5 rounded-[14px] bg-[#FCFCFD] px-3 py-2.5 text-[13.5px] font-medium shadow-[0_0_0_1px_#EEF0F3]">
        <Logo name={n} size={28} /><span className="min-w-0 flex-1 truncate">{n}</span>{NEEDS_ACCOUNT.includes(n) ? <span title="Needs an account"><Icon name="key" size={14} className="text-ink-3" /></span> : null}</div>)}</div>
      <p className={cx('mb-0 mt-3 flex items-center gap-1.5 text-[12.5px] text-ink-3')}><Icon name="key" size={13} />These sites ask for an account; JobFiller uses your sign-in above. Any other site with a normal application form works too.</p></Card>
  </div>;
}
