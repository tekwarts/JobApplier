// The JobFiller window: a quiet sidebar — Profiles (each one listed), Common Q&A, Learned Q&A, Accounts, LLM API,
// and, set apart below, Application history. There are no settings: every job site is supported by default.
// Routes: #profiles[/<id>|/new] #common #learned #accounts #llm #history[/<stage>] #application/<id>. Older links
// (#about #resumes #resume/<id> #answers #applications #settings #sites …) land on the matching section.
import { useEffect, useState } from 'react';
import { Avatar, Icon, IconButton, Tile, useToast } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { actions, role, useData } from './data.js';
import { AddProfile, Profiles } from './Profiles.jsx';
import { Common } from './Common.jsx';
import { Learned } from './Learned.jsx';
import { Accounts } from './Accounts.jsx';
import { History } from './History.jsx';
import { LLM } from './LLM.jsx';
import { Account, accountsOn } from './Account.jsx';

const PANE_OF = { profiles: 'profiles', about: 'profiles', resumes: 'profiles', home: 'profiles', overview: 'profiles', story: 'profiles', compare: 'profiles',
  common: 'common', work: 'common', looking: 'common', private: 'common', facts: 'common',
  learned: 'learned', answers: 'learned', accounts: 'accounts', settings: 'accounts', sites: 'accounts', data: 'accounts',
  history: 'history', applications: 'history', llm: 'llm', ai: 'llm', account: 'account', me: 'account', billing: 'account', sync: 'account' };
function parse(hash) {
  const h = hash.replace(/^#/, ''), [head, a] = h.split('/').map(x => x && decodeURIComponent(x));
  if ((head === 'profiles' || head === 'resumes') && (a === 'new' || a === 'add')) return { pane: 'profiles', add: true };
  if ((head === 'profiles' || head === 'resume') && a) return { pane: 'profiles', profile: a };
  if (head === 'application' && a) return { pane: 'history', app: a };
  if ((head === 'history' || head === 'applications') && a) return { pane: 'history', stage: a };
  return { pane: PANE_OF[head] || 'profiles' };
}
export const go = hash => { if (location.hash.slice(1) === hash) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };
const TITLES = { profiles: 'Profiles', common: 'Common Q&A', learned: 'Learned Q&A', accounts: 'Job-site logins', llm: 'LLM API', history: 'Application history', account: 'JobFiller account' };

export function App() {
  const { S, files } = useData(), toast = useToast(), act = actions(toast);
  const [route, setRoute] = useState(() => parse(location.hash)), [adding, setAdding] = useState(false), [menu, setMenu] = useState(false);
  // On a phone the sidebar is a drawer: any navigation closes it, and so does Escape.
  useEffect(() => { setMenu(false); }, [route]);
  useEffect(() => { if (!menu) return; const k = e => { if (e.key === 'Escape') setMenu(false); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [menu]);
  useEffect(() => { const on = () => { const r = parse(location.hash); setRoute(r); if (r.add) { setAdding(true); history.replaceState(null, '', '#profiles'); } }; on(); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  useEffect(() => { document.title = TITLES[route.pane] + ' · JobFiller'; }, [route.pane]);
  if (!S) return <div className="min-h-screen bg-canvas" />;
  const curProfile = S.profiles.find(p => p.id === route.profile) || S.profiles.find(p => p.id === S.selectedProfile) || S.profiles[0];
  const link = (pane, label, icon, count, attn) => <a href={'#' + pane} aria-current={route.pane === pane ? 'page' : undefined}
    className={cx('flex h-[38px] items-center gap-2.5 rounded-[10px] px-2.5 text-sm no-underline transition', route.pane === pane ? 'bg-white font-semibold text-ink shadow-[0_0_0_1px_#E8E8E5,0_1px_3px_rgba(16,24,40,.05)]' : 'text-[#2A2E36] hover:bg-[#EFEFEC]')}>
    <Icon name={icon} size={16} className={route.pane === pane ? 'text-accent' : 'text-ink-3'} /><span className="flex-1">{label}</span>
    {count ? <span className={cx('grid h-[18px] min-w-[18px] place-items-center rounded-full px-1.5 text-[11px]', attn ? 'bg-warn-dot font-semibold text-white' : 'text-ink-4')}>{count}</span> : null}</a>;
  const ctx = { S, files, act, toast, route, go };
  const full = route.pane === 'profiles';
  return <div className="grid h-screen grid-cols-[232px_minmax(0,1fr)] bg-canvas text-ink max-md:grid-cols-[minmax(0,1fr)] max-md:grid-rows-[auto_minmax(0,1fr)]">
    <header className="flex h-14 items-center gap-2 border-b border-[#ECECE9] bg-side px-2 md:hidden">
      <IconButton icon="menu" label="Menu" size={40} aria-expanded={menu} onClick={() => setMenu(true)} />
      <span className="flex min-w-0 flex-1 items-center gap-2 text-[15px] font-semibold"><Tile tone="blue" size={24}>J</Tile><span className="truncate">{TITLES[route.pane]}</span></span></header>
    {menu ? <div aria-hidden="true" className="fixed inset-0 z-40 bg-[rgba(20,24,32,.25)] md:hidden" onClick={() => setMenu(false)} /> : null}
    <nav aria-label="JobFiller" className={cx('flex h-screen flex-col gap-0.5 overflow-auto border-r border-[#ECECE9] bg-side px-3 py-[18px] max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:w-[272px] max-md:max-w-[85vw] max-md:shadow-pop max-md:transition-transform', !menu && 'max-md:-translate-x-full max-md:invisible')}>
      <div className="flex items-center gap-2.5 px-2.5 pb-[18px] pt-1 text-[15px] font-bold"><Tile tone="blue" size={26}>J</Tile><span className="flex-1">JobFiller</span><IconButton icon="x" label="Close menu" className="md:hidden" onClick={() => setMenu(false)} /></div>
      {accountsOn() ? <a href="#account" aria-current={route.pane === 'account' ? 'page' : undefined}
        className={cx('mb-3 flex h-12 items-center gap-2.5 rounded-xl px-2.5 text-sm no-underline transition', route.pane === 'account' ? 'bg-white shadow-[0_0_0_1px_#E8E8E5,0_1px_3px_rgba(16,24,40,.05)]' : 'hover:bg-[#EFEFEC]')}>
        {S.account?.avatar ? <img src={S.account.avatar} alt="" referrerPolicy="no-referrer" className="h-7 w-7 rounded-full" /> : <Tile icon="user" tone="blue" size={28} round />}
        <span className="min-w-0 flex-1"><b className="block truncate text-[13.5px] font-semibold text-ink">{S.account ? S.account.name || S.account.email : 'Sign in'}</b>
          <span className="block truncate text-[11.5px] text-ink-3">{S.account ? ({ pro: 'Pro', pass: 'Sprint Pass' }[globalThis.ApplyKitPlans?.planOf(S.account)] || 'Free plan') : 'Sync and AI answers'}</span></span></a> : null}
      {link('profiles', 'Profiles', 'user', S.profiles.length)}
      <div className="flex flex-col gap-px pb-2 pl-3.5 pt-1">
        {S.profiles.map(p => { const on = route.pane === 'profiles' && curProfile?.id === p.id;
          return <a key={p.id} href={'#profiles/' + encodeURIComponent(p.id)} aria-current={on ? 'page' : undefined}
            className={cx('flex h-9 items-center gap-2.5 rounded-[9px] pl-2.5 pr-2 text-[13.5px] no-underline transition', on ? 'bg-accent-wash font-semibold text-accent-deep' : 'text-[#2A2E36] hover:bg-[#EFEFEC]')}>
            <Avatar person={p} size={24} /><span className="min-w-0 flex-1 truncate">{role(p)}</span>{p.id === S.selectedProfile ? <Icon name="star" size={12} className="fill-[#F5B83D] text-[#F5B83D]" /> : null}</a>; })}
        <button type="button" onClick={() => { setMenu(false); setAdding(true); }} className="flex h-9 items-center gap-2.5 rounded-[9px] pl-2.5 text-left text-[13.5px] text-accent hover:bg-[#EFEFEC]">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-accent-wash"><Icon name="plus" size={12} strokeWidth={2.2} /></span>New profile</button></div>
      {link('common', 'Common Q&A', 'list')}
      {link('learned', 'Learned Q&A', 'spark', S.pendingAnswers.length, true)}
      {link('accounts', 'Job-site logins', 'key')}
      {link('llm', 'LLM API', 'zap', null)}
      <div role="separator" className="mx-2.5 mb-3.5 mt-4 h-px bg-[#E4E4E0]" />
      {link('history', 'Application history', 'clock', S.applications.length)}
      <div className="min-h-3 flex-1" />
      <p className="m-0 px-2.5 text-[11.5px] leading-normal text-ink-4">Works on every job site: Greenhouse, Ashby, Lever, Workday and more.</p>
    </nav>
    {full ? <div className="h-screen min-w-0 overflow-hidden max-md:h-full"><Profiles {...ctx} /></div>
      : <main className="h-screen min-w-0 overflow-y-auto px-10 pb-40 pt-8 max-lg:px-6 max-md:h-full max-md:px-4 max-md:pt-5"><div className="mx-auto max-w-[1180px]">
        {route.pane === 'common' ? <Common {...ctx} /> : route.pane === 'learned' ? <Learned {...ctx} /> : route.pane === 'accounts' ? <Accounts {...ctx} /> : route.pane === 'llm' ? <LLM {...ctx} /> : route.pane === 'account' ? <Account {...ctx} /> : <History {...ctx} />}</div></main>}
    <AddProfile open={adding} onClose={() => setAdding(false)} S={S} act={act} go={go} toast={toast} />
  </div>;
}
