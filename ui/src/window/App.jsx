// The ApplyKit window: a quiet sidebar (your profile first, an icon on every place, Settings at the bottom) and one page
// at a time. Old links keep working: #about #work #looking #resumes #resume/<id>[/work-2] #compare/<a>/<b> #answers
// #applications #application/<id> #settings #sites #data.
import { useEffect, useState } from 'react';
import { Avatar, Icon, SearchField, Tile, useToast } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { actions, profileOf, useData } from './data.js';
import { Profile } from './Profile.jsx';
import { Resumes, Compare } from './Resumes.jsx';
import { ResumeEditor } from './ResumeEditor.jsx';
import { Answers } from './Answers.jsx';
import { History } from './History.jsx';
import { Settings } from './Settings.jsx';

const PANE_OF = { home: 'resumes', overview: 'resumes', history: 'applications', applications: 'applications', resumes: 'resumes', story: 'about', about: 'about', work: 'about', looking: 'about', private: 'about', facts: 'about', answers: 'answers', settings: 'settings', sites: 'settings', data: 'settings' };
function parse(hash) {
  const h = hash.replace(/^#/, ''), [head, a, b] = h.split('/').map(x => x && decodeURIComponent(x));
  if (head === 'resume' && a) return { pane: 'resumes', resume: a, focus: b || '' };
  if (head === 'compare' && a && b) return { pane: 'resumes', compare: [a, b] };
  if (head === 'application' && a) return { pane: 'applications', app: a };
  if (head === 'applications' && a) return { pane: 'applications', stage: a };
  if (head === 'resumes' && a === 'add') return { pane: 'resumes', add: true };
  return { pane: PANE_OF[head] || 'resumes', section: head };
}
export const go = hash => { if (location.hash.slice(1) === hash) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };
const NAV = [['resumes', 'Résumés', 'doc'], ['answers', 'Answers', 'chat'], ['applications', 'History', 'clock']];

export function App() {
  const { S, files } = useData(), toast = useToast(), act = actions(toast);
  const [route, setRoute] = useState(() => parse(location.hash)), [q, setQ] = useState('');
  useEffect(() => { const on = () => { setRoute(parse(location.hash)); window.scrollTo(0, 0); }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  useEffect(() => { document.title = { about: 'Profile', resumes: 'Résumés', answers: 'Answers', applications: 'History', settings: 'Settings' }[route.pane] + ' · ApplyKit'; }, [route.pane]);
  if (!S) return <div className="min-h-screen bg-canvas" />;
  const p = profileOf(S), pending = S.pendingAnswers.length;
  const match = (label, keys) => !q || `${label} ${keys}`.toLowerCase().includes(q.toLowerCase());
  const link = (pane, label, icon, keys, count, attn) => match(label, keys) ? <a key={pane} href={'#' + pane} aria-current={route.pane === pane ? 'page' : undefined}
    className={cx('flex h-[38px] items-center gap-2.5 rounded-[10px] px-2.5 text-sm no-underline transition', route.pane === pane ? 'bg-white font-semibold text-ink shadow-[0_0_0_1px_#E8E8E5,0_1px_3px_rgba(16,24,40,.05)]' : 'text-[#2A2E36] hover:bg-[#EFEFEC]')}>
    <Icon name={icon} size={16} className={route.pane === pane ? 'text-accent' : 'text-ink-3'} /><span className="flex-1">{label}</span>
    {count ? <span className={cx('grid h-[18px] min-w-[18px] place-items-center rounded-full px-1.5 text-[11px]', attn ? 'bg-warn-dot font-semibold text-white' : 'text-ink-4')}>{count}</span> : null}</a> : null;
  const ctx = { S, files, act, toast, route, go };
  return <div className="grid min-h-screen grid-cols-[232px_minmax(0,1fr)] bg-canvas text-ink max-md:grid-cols-1">
    <nav aria-label="ApplyKit" className="sticky top-0 flex h-screen flex-col gap-0.5 overflow-auto border-r border-[#ECECE9] bg-side px-3 py-[18px] max-md:hidden">
      <div className="flex items-center gap-2.5 px-2.5 pb-3.5 pt-1 text-[15px] font-bold"><Tile tone="blue" size={26}>A</Tile>ApplyKit</div>
      <SearchField size="sm" value={q} onChange={setQ} placeholder="Search" label="Search ApplyKit" className="mb-3" />
      {match('Profile you', 'about name email phone country visa sponsorship salary remote notice private facts story skills') ? <a href="#about" aria-current={route.pane === 'about' ? 'page' : undefined}
        className={cx('mb-1.5 flex items-center gap-2.5 rounded-xl px-2 py-[7px] no-underline transition', route.pane === 'about' ? 'bg-white shadow-[0_0_0_1px_#E8E8E5,0_1px_3px_rgba(16,24,40,.05)]' : 'hover:bg-[#EFEFEC]')}>
        <Avatar person={p} size={34} /><span className="flex min-w-0 flex-col"><b className="truncate text-sm font-semibold text-ink">{p ? [p.preferredName || p.firstName, p.lastName].filter(Boolean).join(' ') || 'You' : 'Set up ApplyKit'}</b><small className="text-[11.5px] text-ink-3">Profile</small></span></a> : null}
      {link('resumes', 'Résumés', 'doc', 'resume cv pdf file default compare fits', S.profiles.length)}
      {link('answers', 'Answers', 'chat', 'questions saved learned review', pending, true)}
      {link('applications', 'History', 'clock', 'applications applied interview offer status export follow up', S.applications.length)}
      <div className="min-h-3 flex-1" />
      {link('settings', 'Settings', 'settings', 'sites accounts workday password automatic trust pause data export import delete keyboard shortcuts')}
    </nav>
    <main className="min-w-0 px-10 pb-40 pt-8 max-md:px-4">
      <div className="mx-auto max-w-[1040px]">
        {route.pane === 'about' ? <Profile {...ctx} />
          : route.pane === 'resumes' ? (route.resume ? <ResumeEditor key={route.resume} {...ctx} id={route.resume} focus={route.focus} /> : route.compare ? <Compare {...ctx} ids={route.compare} /> : <Resumes {...ctx} />)
          : route.pane === 'answers' ? <Answers {...ctx} />
          : route.pane === 'applications' ? <History {...ctx} />
          : <Settings {...ctx} />}
      </div></main></div>;
}
