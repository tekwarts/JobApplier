// Accounts: some job sites (Workday, SuccessFactors) make you create an account before you apply. JobFiller does it with
// one email and password, then signs you in next time. The login stays in this browser and only goes to those sites.
import { useState } from 'react';
import { Button, Card, Chip, Switch, TextField, Tile } from '../components/index.js';
import { profileOf } from './data.js';
import { PageTitle } from './bits.jsx';
import { SaveBar, useDraft } from './draft.jsx';

const strength = pw => { const s = (pw.length >= 12) + (pw.length >= 16) + /[A-Z]/.test(pw) + /\d/.test(pw) + /[^A-Za-z0-9]/.test(pw); return s >= 4 ? ['Strong', '#12895A', s] : s >= 2 ? ['Okay', '#B25E0B', s] : ['Weak', '#C2372E', s]; };
function suggest() {
  const W = ['Maple', 'Harbor', 'Quartz', 'Ember', 'Willow', 'Cobalt', 'Juniper', 'Signal', 'Lantern', 'Copper', 'Meadow', 'Tidal'], r = new Uint32Array(4); crypto.getRandomValues(r);
  return `${W[r[0] % W.length]}-${W[r[1] % W.length]}-${10 + r[2] % 89}-${W[r[3] % W.length]}!`;
}

export function Accounts({ S, toast }) {
  const acct = S.workdayAccount || {}, me = profileOf(S) || {}, [show, setShow] = useState(false), [pw, setPw] = useState(null);
  const persist = async (patch, msg) => { const before = (await chrome.storage.local.get('workdayAccount')).workdayAccount || null;
    await chrome.storage.local.set({ workdayAccount: { ...(before || {}), ...patch, updatedAt: Date.now() } }); toast(msg, () => chrome.storage.local.set({ workdayAccount: before })); };
  // Everything on this card waits for Save.
  const draft = useDraft(patch => persist(patch, 'password' in patch && acct.password ? 'Saved. Sites where you already have an account keep the old password.' : 'Login saved'));
  const saved = { email: acct.email || '', password: acct.password || '', autoCreate: acct.autoCreate !== false, enabled: acct.enabled !== false };
  const val = k => draft.val(k, saved[k]), stage = (k, v) => draft.stage(k, v, saved[k]);
  const password = pw ?? val('password') ?? '', [label, color, score] = strength(password);
  const toggle = (key, title, sub, icon, tone, on, msgOn, msgOff) => <div className="flex items-center gap-3.5 border-t border-[#F1F2F4] py-3">
    <Tile icon={icon} tone={tone} size={30} /><div className="min-w-0 flex-1"><b className="block text-sm font-medium">{title}</b><span className="text-[12.5px] text-ink-3">{sub}</span></div>
    <Switch checked={on} label={title} onChange={v => stage(key, v)} /></div>;
  return <div className="grid gap-5">
    <PageTitle title="Job-site logins" />
    <p className="-mt-3 mb-0 max-w-[720px] text-sm text-ink-3">Some job sites make you create an account before you can apply. JobFiller does it for you with one email and password, then signs you in next time.</p>
    <div className="max-w-[640px]">
      <Card tone="blue" icon="key" title="Your sign-in for job sites" action={<Chip tone="good" icon="lock">Stays in this browser</Chip>}>
        <div className="grid gap-3">
          <TextField label="Email" icon="mail" type="email" value={val('email')} hint={me.email ? `Empty: ${me.email}` : ''} validate={v => v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email, or leave it empty' : ''} onCommit={v => stage('email', v)} onChange={v => stage('email', v.trim())} />
          <div className="relative"><TextField label={acct.password && !draft.has('password') && pw === null ? 'Password (saved)' : 'Password'} icon="lock" type={show ? 'text' : 'password'} value={password} onChange={v => { setPw(v); if (v) stage('password', v); }}
              onCommit={v => { setPw(null); if (v) stage('password', v); }} />
            <span className="absolute right-2.5 top-[14px] flex gap-1">
              {!password ? <Button variant="quiet" size="sm" icon="spark" onClick={() => { setShow(true); stage('password', suggest()); }}>Suggest</Button> : null}
              {password ? <Button variant="quiet" size="sm" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</Button> : null}</span></div>
          {password ? <div className="flex items-center gap-2.5 px-1"><div className="h-1.5 flex-1 overflow-hidden rounded bg-[#ECEDEF]"><div className="h-1.5 rounded transition-all" style={{ width: `${Math.min(100, score * 20)}%`, background: color }} /></div>
            <span className="text-[12.5px] font-semibold" style={{ color }}>{label}</span></div> : null}
          <div>
            {toggle('autoCreate', 'Create accounts for me', 'When a site asks you to register before applying', 'plus', 'blue', val('autoCreate'))}
            {toggle('enabled', 'Sign me in automatically', 'On sites where you already have an account', 'send', 'green', val('enabled'))}</div>
          <SaveBar draft={draft} className="border-t border-[#F1F2F4] pt-3" />
          <p className="m-0 text-xs text-ink-3">Kept only in this browser and not encrypted. It is sent only to Workday, SuccessFactors and iCIMS pages, never with your profile. JobFiller tries each site once, so a wrong password never locks you out.</p>
          {acct.password ? <Button variant="danger" size="sm" icon="trash" className="justify-self-start" onClick={async () => { const before = acct; await chrome.storage.local.set({ workdayAccount: null }); setPw(null); draft.discard(); toast('Login removed', () => chrome.storage.local.set({ workdayAccount: before })); }}>Remove login</Button> : null}
        </div></Card></div>
  </div>;
}
