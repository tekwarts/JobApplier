// Your JobFiller account (optional): Google sign-in, the plan and its JobFiller AI allowance, cloud sync, and deleting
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
  const perks = [['spark', 'JobFiller AI, built in', `${P.free?.aiResponses} AI responses a month, free. ${P.pro?.aiResponses?.toLocaleString('en-US')} on Premium.`],
    ['upload', 'Back up and sync', 'Profiles, résumés, answers and history, on every computer you sign in on.'],
    ['lock', 'Still private', 'Job-site passwords never leave this browser.']];
  return <section className="grid max-w-[640px] gap-6 rounded-[26px] bg-white p-8 shadow-card max-sm:p-5">
    <div className="grid gap-2"><h2 className="m-0 text-[22px] font-bold tracking-[-.015em]">Sign in to JobFiller</h2>
      <p className="m-0 text-sm text-ink-3">Optional. JobFiller fills applications without an account; signing in adds these.</p></div>
    <ul className="m-0 grid list-none gap-4 p-0">{perks.map(([icon, title, sub]) => <li key={title} className="flex gap-3.5"><Tile icon={icon} tone="blue" size={34} />
      <div><b className="block text-[14.5px] font-semibold">{title}</b><span className="text-[13px] text-ink-3">{sub}</span></div></li>)}</ul>
    <GoogleButton onClick={signIn} busy={busy} className="justify-self-start" />
    <p className="m-0 text-[12px] text-ink-4">By continuing you agree to the <a className="text-accent" href={`${CFG().siteUrl}/terms.html`} target="_blank" rel="noopener">Terms</a> and <a className="text-accent" href={`${CFG().siteUrl}/privacy.html`} target="_blank" rel="noopener">Privacy Policy</a>.</p>
  </section>;
}

// The plan card: what this plan includes, its JobFiller AI allowance (AI responses a month), the switch for JobFiller
// AI, and the way up: Premium. Autofill and submission are free on every plan.
const PL = () => globalThis.ApplyKitPlans;
export const entOf = S => PL()?.entitlements(S.account, accountsOn()) || { id: 'local', profiles: Infinity, aiResume: false };
const n = v => Number(v).toLocaleString('en-US');
function Offer({ busy, bill }) {
  const P = PL().PLANS;
  return <div className="grid gap-3 rounded-2xl bg-accent-wash p-4">
    <div className="min-w-0"><b className="block text-[15px]">Premium</b>
      <span className="text-[12.5px] text-ink-2">{P.pro.price.month} a month · cancel anytime</span></div>
    <ul className="m-0 grid list-none gap-1.5 p-0 text-[13px] text-ink-2">{[`${n(P.pro.aiResponses)} AI responses a month`, 'Unlimited profiles'].map(x =>
      <li key={x} className="flex items-center gap-2"><Icon name="check" size={13} className="text-accent" />{x}</li>)}</ul>
    <Button icon="zap" className="justify-self-start" disabled={!!busy} onClick={() => bill('checkout', { plan: 'pro', interval: 'month' })}>{busy === 'pro' ? 'Opening…' : 'Upgrade to Premium'}</Button></div>;
}
function Plan({ S, toast }) {
  const a = S.account, ent = entOf(S), paid = ent.id === 'pro', limit = ent.aiResponses, used = Math.min(a.aiUsed || 0, limit), ai = S.aiSettings || {};
  const [busy, setBusy] = useState('');
  const bill = async (action, opts = {}) => { setBusy(opts.plan || action); try { await ask({ type: 'account:billing', action, ...opts }); } catch (e) { toast(e.message); } finally { setBusy(''); } };
  const hosted = v => chrome.storage.local.set({ aiSettings: { ...ai, hosted: v } }).then(() => toast(v ? 'JobFiller AI is on' : 'JobFiller AI is off'));
  const status = paid ? <Chip tone="good" icon="check">{a.plan === 'pass' && a.passEnds ? `Until ${prettyDay(a.passEnds)}` : a.renews ? `Renews ${prettyDay(a.renews)}` : 'Active'}</Chip> : null;
  return <Card tone={paid ? 'green' : 'blue'} icon="spark" title={paid ? 'JobFiller Premium' : 'Free plan'} action={status}>
    <div className="grid gap-4">
      <div className="grid gap-2"><div className="flex items-baseline justify-between text-sm"><span className="text-ink-2">AI responses this month</span><b className="tabular-nums">{n(used)} / {n(limit)}</b></div>
        <div className="h-2 overflow-hidden rounded-full bg-[#ECEDEF]"><div className={cx('h-2 rounded-full transition-all', used >= limit ? 'bg-bad' : used >= limit * .8 ? 'bg-warn-dot' : 'bg-accent')} style={{ width: `${limit ? Math.max(2, used / limit * 100) : 0}%` }} /></div>
        <span className="text-[12.5px] text-ink-3">Each answer JobFiller AI writes for a page, or each résumé it reads, is one response. Resets on the 1st.</span></div>
      <ul className="m-0 grid list-none gap-1.5 p-0 text-[13px]">
        {[['Autofill and submission', 'Free and unlimited, on every plan'], ['Profiles', Number.isFinite(ent.profiles) ? `Up to ${ent.profiles} (${S.profiles.length} used)` : 'Unlimited'],
          ['Continues pages and submits for you', 'Every plan, and you can always stop it'],
          ['Backup, sync and history', 'Every plan']].map(([t, d]) =>
          <li key={t} className="flex items-start gap-2"><Icon name="check" size={13} className="mt-1 text-good" /><span><b className="font-medium">{t}</b> <span className="text-ink-3">· {d}</span></span></li>)}</ul>
      <div className="flex items-center gap-3 border-t border-[#F1F2F4] pt-3"><div className="min-w-0 flex-1"><b className="block text-sm font-medium">Answer with JobFiller AI</b><span className="text-[12.5px] text-ink-3">Writes answers your profile doesn’t cover</span></div>
        <Switch checked={ai.hosted !== false} label="Answer with JobFiller AI" onChange={hosted} /></div>
      {a.plan === 'pro' ? <Button variant="tint" icon="settings" className="justify-self-start" disabled={!!busy} onClick={() => bill('portal')}>{busy ? 'Opening…' : 'Manage billing'}</Button>
        : paid ? null : <Offer busy={busy} bill={bill} />}
    </div></Card>;
}

function Sync({ S, toast }) {
  const on = S.accountPrefs?.sync !== false, m = S.syncMeta || {}, [busy, setBusy] = useState(false), [wipe, setWipe] = useState(false);
  const toggle = async v => { await chrome.storage.local.set({ accountPrefs: { ...S.accountPrefs, sync: v } }); toast(v ? 'Sync is on' : 'Sync is off. Your cloud copy stays until you delete it.'); if (v) ask({ type: 'account:sync' }).catch(e => toast(e.message)); };
  const now = async () => { setBusy(true); try { await ask({ type: 'account:sync' }); toast('Synced'); } catch (e) { toast(e.message); } finally { setBusy(false); } };
  const doWipe = async () => { setWipe(false); try { await ask({ type: 'account:wipe-sync' }); toast('Your synced data was deleted from JobFiller’s servers. This computer keeps its copy.'); } catch (e) { toast(e.message); } };
  return <Card tone="blue" icon="upload" title="Backup & sync" action={<Switch checked={on} label="Sync" onChange={toggle} />}>
    <div className="grid gap-3 text-sm">
      <p className="m-0 text-ink-2">Profiles, résumés, Q&A answers, preferences and application history.</p>
      <p className="m-0 flex items-center gap-2 text-[12.5px] text-ink-3"><Icon name="lock" size={13} />Job-site passwords stay on this computer.</p>
      {on ? <div className={cx('flex items-center gap-2 rounded-xl px-3 py-2 text-[13px]', m.error ? 'bg-bad-wash text-bad' : 'bg-tint text-ink-2')}>
        <Icon name={m.error ? 'help' : 'check'} size={14} /><span className="flex-1">{m.error ? `Last sync failed: ${m.error}` : `Last synced: ${ago(m.lastSync)}`}</span>
        <Button variant="quiet" size="sm" disabled={busy} onClick={now}>{busy ? 'Syncing…' : 'Sync now'}</Button></div> : null}
      <Button variant="quiet" size="sm" className="justify-self-start" onClick={() => setWipe(true)}>Delete synced data…</Button>
    </div>
    <Dialog open={wipe} onClose={() => setWipe(false)} title="Delete synced data?">
      <p className="m-0 text-sm text-ink-2">Removes your profiles, résumés and answers from JobFiller’s servers and turns sync off. This computer keeps its copy.</p>
      <div className="flex justify-end gap-2"><Button variant="tint" onClick={() => setWipe(false)}>Cancel</Button><Button variant="danger" onClick={doWipe}>Delete</Button></div></Dialog>
  </Card>;
}

export function Account({ S, toast }) {
  const a = S.account, [del, setDel] = useState(false);
  // Fresh plan usage and a sync round whenever this page opens.
  useEffect(() => { if (a && accountsOn()) ask({ type: 'account:refresh' }).catch(() => {}); }, [Boolean(a)]);
  const out = async () => { await ask({ type: 'account:sign-out' }); toast('Signed out. Everything on this computer stays.'); };
  const remove = async () => { setDel(false); try { await ask({ type: 'account:delete' }); toast('Your JobFiller account and its cloud data were deleted.'); } catch (e) { toast(e.message); } };
  return <div className="grid gap-5">
    <PageTitle title="JobFiller account" />
    {!accountsOn() ? <p className="m-0 max-w-[640px] rounded-2xl bg-white p-5 text-sm text-ink-3 shadow-card">This copy of JobFiller runs without accounts. Everything stays on this computer.</p>
      : !a ? <SignedOut toast={toast} />
      : <>
        <section className="flex flex-wrap items-center gap-4 rounded-[22px] bg-white p-[18px] shadow-card">
          {a.avatar ? <img src={a.avatar} alt="" referrerPolicy="no-referrer" className="h-12 w-12 rounded-full" /> : <Tile icon="user" tone="blue" size={48} round />}
          <div className="min-w-0 flex-1"><b className="block truncate text-[16px] font-semibold">{a.name || a.email}</b><span className="block truncate text-[13px] text-ink-3">{a.email} · Google</span></div>
          <Button variant="tint" onClick={out}>Sign out</Button></section>
        <div className="grid items-start gap-[18px] lg:grid-cols-2"><Plan S={S} toast={toast} /><Sync S={S} toast={toast} /></div>
        <button type="button" onClick={() => setDel(true)} className="justify-self-start text-[13px] text-bad hover:underline">Delete my JobFiller account…</button>
        <Dialog open={del} onClose={() => setDel(false)} title="Delete your JobFiller account?">
          <p className="m-0 text-sm text-ink-2">Cancels any subscription and permanently deletes your account and everything synced to it. Profiles on this computer stay.</p>
          <div className="flex justify-end gap-2"><Button variant="tint" onClick={() => setDel(false)}>Cancel</Button><Button variant="danger" onClick={remove}>Delete account</Button></div></Dialog>
      </>}
  </div>;
}
