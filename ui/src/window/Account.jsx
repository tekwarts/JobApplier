// Your ApplyKit account (optional): Google sign-in, the plan and its ApplyKit AI allowance, cloud sync, and deleting
// it all. The background worker holds the session (extension/account.js, extension/sync.js); this page only sends
// account:* requests and shows chrome.storage.local `account`, `accountPrefs` and `syncMeta`.
import { useEffect, useState } from 'react';
import { Button, Card, Chip, Icon, Switch, Tile } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { prettyDay } from './data.js';
import { Dialog, PageTitle } from './bits.jsx';

const ask = message => globalThis.ApplyKitClient.request(message);
const CFG = () => globalThis.ApplyKitConfig || {};
export const accountsOn = () => Boolean(CFG().supabaseUrl && CFG().supabaseAnonKey);
const ago = t => { if (!t) return 'Not yet'; const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'Just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : prettyDay(new Date(t).toISOString()); };

export function GoogleButton({ onClick, busy, className = '' }) {
  return <button type="button" onClick={onClick} disabled={busy} className={cx('inline-flex h-11 items-center justify-center gap-3 rounded-xl border border-[#DADCE0] bg-white px-5 text-[14.5px] font-semibold text-[#1F1F1F] transition hover:bg-[#F8F9FA] active:scale-[.98] disabled:opacity-60', className)}>
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>
    {busy ? 'Opening Google…' : 'Continue with Google'}</button>;
}

function SignedOut({ toast }) {
  const [busy, setBusy] = useState(false);
  const signIn = async () => { setBusy(true); try { await ask({ type: 'account:sign-in' }); toast('Signed in. Your data is syncing.'); } catch (e) { toast(e.message); } finally { setBusy(false); } };
  const P = globalThis.ApplyKitPlans?.PLANS || {};
  const perks = [['spark', 'AI answers without an API key', `${P.free?.aiApps} applications a month with ApplyKit AI, free. ${P.pro?.aiApps} on Pro.`],
    ['upload', 'Back up and sync', 'Profiles, résumés, answers and history, on every computer you sign in on.'],
    ['lock', 'Still private', 'Job-site passwords and API keys never leave this browser.']];
  return <section className="grid max-w-[640px] gap-6 rounded-[26px] bg-white p-8 shadow-card max-sm:p-5">
    <div className="grid gap-2"><h2 className="m-0 text-[22px] font-bold tracking-[-.015em]">Sign in to ApplyKit</h2>
      <p className="m-0 text-sm text-ink-3">Optional. ApplyKit fills applications without an account; signing in adds these.</p></div>
    <ul className="m-0 grid list-none gap-4 p-0">{perks.map(([icon, title, sub]) => <li key={title} className="flex gap-3.5"><Tile icon={icon} tone="blue" size={34} />
      <div><b className="block text-[14.5px] font-semibold">{title}</b><span className="text-[13px] text-ink-3">{sub}</span></div></li>)}</ul>
    <GoogleButton onClick={signIn} busy={busy} className="justify-self-start" />
    <p className="m-0 text-[12px] text-ink-4">By continuing you agree to the <a className="text-accent" href={`${CFG().siteUrl}/terms.html`} target="_blank" rel="noopener">Terms</a> and <a className="text-accent" href={`${CFG().siteUrl}/privacy.html`} target="_blank" rel="noopener">Privacy Policy</a>.</p>
  </section>;
}

// The plan card: what this plan includes, its ApplyKit AI allowance (counted per application), the switches for
// ApplyKit AI and Workday's "fill every step", and the way up: Pro (monthly or yearly) or a Sprint Pass.
const PL = () => globalThis.ApplyKitPlans;
export const entOf = S => PL()?.entitlements(S.account, accountsOn()) || { id: 'local', profiles: Infinity, aiResume: true, everyStep: true };
function Offer({ busy, bill, pass }) {
  const [year, setYear] = useState(true), P = PL().PLANS;
  return <div className="grid gap-3">
    <div className="grid gap-3 rounded-2xl bg-accent-wash p-4">
      <div className="flex flex-wrap items-center gap-3"><div className="min-w-0 flex-1"><b className="block text-[15px]">Pro</b>
        <span className="text-[12.5px] text-ink-2">{year ? `${P.pro.price.year} a year (${P.pro.price.yearPerMonth}/month)` : `${P.pro.price.month} a month`} · cancel anytime</span></div>
        <div role="group" aria-label="Billing period" className="flex rounded-full bg-white p-0.5 text-[12.5px] font-semibold shadow-field">
          {[['Yearly', true], ['Monthly', false]].map(([l, v]) => <button key={l} type="button" aria-pressed={year === v} onClick={() => setYear(v)} className={cx('rounded-full px-3 py-1', year === v ? 'bg-accent text-white' : 'text-ink-2')}>{l}</button>)}</div></div>
      <ul className="m-0 grid list-none gap-1.5 p-0 text-[13px] text-ink-2">{[`${P.pro.aiApps} applications with ApplyKit AI a month`, 'Unlimited profiles', 'ApplyKit AI reads your résumé', 'Fills every Workday step for you, up to Review'].map(x =>
        <li key={x} className="flex items-center gap-2"><Icon name="check" size={13} className="text-accent" />{x}</li>)}</ul>
      <Button icon="zap" className="justify-self-start" disabled={!!busy} onClick={() => bill('checkout', { plan: 'pro', interval: year ? 'year' : 'month' })}>{busy === 'pro' ? 'Opening…' : 'Upgrade to Pro'}</Button></div>
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-tint p-4"><div className="min-w-0 flex-1"><b className="block text-[14.5px]">{pass ? 'Add 30 days' : 'Sprint Pass'} · {P.pass.price}</b>
      <span className="text-[12.5px] text-ink-2">Everything in Pro for {P.pass.days} days, {P.pass.aiApps} AI applications. One payment, never renews.</span></div>
      <Button variant="outline" disabled={!!busy} onClick={() => bill('checkout', { plan: 'pass' })}>{busy === 'pass' ? 'Opening…' : pass ? 'Add 30 days' : 'Get the pass'}</Button></div>
  </div>;
}
function Plan({ S, toast }) {
  const a = S.account, ent = entOf(S), paid = ent.id === 'pro' || ent.id === 'pass', limit = ent.aiApps, used = Math.min(a.aiUsed || 0, limit), ai = S.aiSettings || {};
  const own = Boolean(ai.provider && String(ai.keys?.[ai.provider] || '').trim()), prefs = S.accountPrefs || {};
  const [busy, setBusy] = useState('');
  const bill = async (action, opts = {}) => { setBusy(opts.plan || action); try { await ask({ type: 'account:billing', action, ...opts }); } catch (e) { toast(e.message); } finally { setBusy(''); } };
  const hosted = v => chrome.storage.local.set({ aiSettings: { ...ai, hosted: v } }).then(() => toast(v ? 'ApplyKit AI answers when you have no API key' : 'ApplyKit AI is off'));
  const every = v => chrome.storage.local.set({ accountPrefs: { ...prefs, everyStep: v } }).then(() => toast(v ? 'ApplyKit goes on through Workday steps by itself' : 'You press Continue on each Workday step'));
  const status = ent.id === 'pro' ? <Chip tone="good" icon="check">{a.renews ? `Renews ${prettyDay(a.renews)}` : 'Active'}{a.interval === 'year' ? ' · yearly' : a.interval === 'month' ? ' · monthly' : ''}</Chip>
    : ent.id === 'pass' ? <Chip tone="good" icon="clock">Ends {prettyDay(a.passEnds)}</Chip> : null;
  return <Card tone={paid ? 'green' : 'blue'} icon="spark" title={ent.id === 'pro' ? 'ApplyKit Pro' : ent.id === 'pass' ? 'Sprint Pass' : 'Free plan'} action={status}>
    <div className="grid gap-4">
      <div className="grid gap-2"><div className="flex items-baseline justify-between text-sm"><span className="text-ink-2">Applications with ApplyKit AI {ent.id === 'pass' ? 'on this pass' : 'this month'}</span><b className="tabular-nums">{used} / {limit}</b></div>
        <div className="h-2 overflow-hidden rounded-full bg-[#ECEDEF]"><div className={cx('h-2 rounded-full transition-all', used >= limit ? 'bg-bad' : used >= limit * .8 ? 'bg-warn-dot' : 'bg-accent')} style={{ width: `${limit ? Math.max(2, used / limit * 100) : 0}%` }} /></div>
        <span className="text-[12.5px] text-ink-3">{own ? 'You use your own API key: free and unlimited, nothing is counted.' : `Every question on one application counts once, however many there are. ${ent.id === 'pass' ? 'Lasts until the pass ends.' : 'Resets on the 1st.'}`}</span></div>
      <ul className="m-0 grid list-none gap-1.5 p-0 text-[13px]">
        {[['Autofill on every site', true, 'Unlimited, on every plan'], ['Profiles', true, Number.isFinite(ent.profiles) ? `Up to ${ent.profiles} (${S.profiles.length} used)` : 'Unlimited'],
          ['ApplyKit AI reads your résumé', ent.aiResume, ent.aiResume ? 'Included' : 'Pro and Sprint Pass. The built-in reader is free.'],
          ['Fills every Workday step', ent.everyStep, ent.everyStep ? 'Up to Review; Submit is yours' : 'Pro and Sprint Pass'],
          ['Backup, sync and history', true, 'Every plan']].map(([t, on, d]) =>
          <li key={t} className="flex items-start gap-2"><Icon name={on ? 'check' : 'lock'} size={13} className={cx('mt-1', on ? 'text-good' : 'text-ink-4')} /><span><b className="font-medium">{t}</b> <span className="text-ink-3">· {d}</span></span></li>)}</ul>
      <div className="grid gap-3 border-t border-[#F1F2F4] pt-3">
        <div className="flex items-center gap-3"><div className="min-w-0 flex-1"><b className="block text-sm font-medium">Answer with ApplyKit AI</b><span className="text-[12.5px] text-ink-3">When you have no API key of your own</span></div>
          <Switch checked={ai.hosted !== false} label="Answer with ApplyKit AI" onChange={hosted} /></div>
        {ent.everyStep ? <div className="flex items-center gap-3"><div className="min-w-0 flex-1"><b className="block text-sm font-medium">Fill every Workday step</b><span className="text-[12.5px] text-ink-3">ApplyKit presses Continue for you, never Submit</span></div>
          <Switch checked={prefs.everyStep !== false} label="Fill every Workday step" onChange={every} /></div> : null}</div>
      {ent.id === 'pro' ? <Button variant="tint" icon="settings" className="justify-self-start" disabled={!!busy} onClick={() => bill('portal')}>{busy ? 'Opening…' : 'Manage billing'}</Button>
        : <Offer busy={busy} bill={bill} pass={ent.id === 'pass'} />}
    </div></Card>;
}

function Sync({ S, toast }) {
  const on = S.accountPrefs?.sync !== false, m = S.syncMeta || {}, [busy, setBusy] = useState(false), [wipe, setWipe] = useState(false);
  const toggle = async v => { await chrome.storage.local.set({ accountPrefs: { ...S.accountPrefs, sync: v } }); toast(v ? 'Sync is on' : 'Sync is off. Your cloud copy stays until you delete it.'); if (v) ask({ type: 'account:sync' }).catch(e => toast(e.message)); };
  const now = async () => { setBusy(true); try { await ask({ type: 'account:sync' }); toast('Synced'); } catch (e) { toast(e.message); } finally { setBusy(false); } };
  const doWipe = async () => { setWipe(false); try { await ask({ type: 'account:wipe-sync' }); toast('Your synced data was deleted from ApplyKit’s servers. This computer keeps its copy.'); } catch (e) { toast(e.message); } };
  return <Card tone="blue" icon="upload" title="Backup & sync" action={<Switch checked={on} label="Sync" onChange={toggle} />}>
    <div className="grid gap-3 text-sm">
      <p className="m-0 text-ink-2">Profiles, résumés, Q&A answers, preferences and application history.</p>
      <p className="m-0 flex items-center gap-2 text-[12.5px] text-ink-3"><Icon name="lock" size={13} />Job-site passwords and API keys stay on this computer.</p>
      {on ? <div className={cx('flex items-center gap-2 rounded-xl px-3 py-2 text-[13px]', m.error ? 'bg-bad-wash text-bad' : 'bg-tint text-ink-2')}>
        <Icon name={m.error ? 'help' : 'check'} size={14} /><span className="flex-1">{m.error ? `Last sync failed: ${m.error}` : `Last synced: ${ago(m.lastSync)}`}</span>
        <Button variant="quiet" size="sm" disabled={busy} onClick={now}>{busy ? 'Syncing…' : 'Sync now'}</Button></div> : null}
      <Button variant="quiet" size="sm" className="justify-self-start" onClick={() => setWipe(true)}>Delete synced data…</Button>
    </div>
    <Dialog open={wipe} onClose={() => setWipe(false)} title="Delete synced data?">
      <p className="m-0 text-sm text-ink-2">Removes your profiles, résumés and answers from ApplyKit’s servers and turns sync off. This computer keeps its copy.</p>
      <div className="flex justify-end gap-2"><Button variant="tint" onClick={() => setWipe(false)}>Cancel</Button><Button variant="danger" onClick={doWipe}>Delete</Button></div></Dialog>
  </Card>;
}

export function Account({ S, toast }) {
  const a = S.account, [del, setDel] = useState(false);
  // Fresh plan usage and a sync round whenever this page opens.
  useEffect(() => { if (a && accountsOn()) ask({ type: 'account:refresh' }).catch(() => {}); }, [Boolean(a)]);
  const out = async () => { await ask({ type: 'account:sign-out' }); toast('Signed out. Everything on this computer stays.'); };
  const remove = async () => { setDel(false); try { await ask({ type: 'account:delete' }); toast('Your ApplyKit account and its cloud data were deleted.'); } catch (e) { toast(e.message); } };
  return <div className="grid gap-5">
    <PageTitle title="ApplyKit account" />
    {!accountsOn() ? <p className="m-0 max-w-[640px] rounded-2xl bg-white p-5 text-sm text-ink-3 shadow-card">This copy of ApplyKit runs without accounts. Everything stays on this computer.</p>
      : !a ? <SignedOut toast={toast} />
      : <>
        <section className="flex flex-wrap items-center gap-4 rounded-[22px] bg-white p-[18px] shadow-card">
          {a.avatar ? <img src={a.avatar} alt="" referrerPolicy="no-referrer" className="h-12 w-12 rounded-full" /> : <Tile icon="user" tone="blue" size={48} round />}
          <div className="min-w-0 flex-1"><b className="block truncate text-[16px] font-semibold">{a.name || a.email}</b><span className="block truncate text-[13px] text-ink-3">{a.email} · Google</span></div>
          <Button variant="tint" onClick={out}>Sign out</Button></section>
        <div className="grid items-start gap-[18px] lg:grid-cols-2"><Plan S={S} toast={toast} /><Sync S={S} toast={toast} /></div>
        <button type="button" onClick={() => setDel(true)} className="justify-self-start text-[13px] text-bad hover:underline">Delete my ApplyKit account…</button>
        <Dialog open={del} onClose={() => setDel(false)} title="Delete your ApplyKit account?">
          <p className="m-0 text-sm text-ink-2">Cancels any subscription and permanently deletes your account and everything synced to it. Profiles on this computer stay.</p>
          <div className="flex justify-end gap-2"><Button variant="tint" onClick={() => setDel(false)}>Cancel</Button><Button variant="danger" onClick={remove}>Delete account</Button></div></Dialog>
      </>}
  </div>;
}
