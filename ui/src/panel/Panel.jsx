// The side panel: filling progress only. Everything you do on an application (profile, Fill, questions, Submit) happens in
// the dock on the page; this panel shows how far filling got and every field with where its value came from.
// With no application open it offers your details to copy, other application tabs, and follow-ups due.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Chip, Empty, Icon, IconButton, List, Row, SearchField, Tile, useToast } from '../components/index.js';
import { cx } from '../lib/cx.js';

const P = globalThis.ApplyKitPipeline, F = globalThis.ApplyKitFillModel;
const send = (tabId, message) => chrome.tabs.sendMessage(tabId, message).catch(() => null);
async function openWindow(hash) {
  const base = chrome.runtime.getURL('app/window.html'), url = base + (hash ? '#' + hash : '');
  const [existing] = await chrome.tabs.query({ url: base + '*' }).catch(() => []);
  if (existing) { await chrome.tabs.update(existing.id, { url, active: true }); await chrome.windows.update(existing.windowId, { focused: true }).catch(() => {}); } else await chrome.tabs.create({ url });
}
const KEYS = ['profiles', 'selectedProfile', 'applications', 'applicationPreferences', 'account'];
const accountsOn = () => Boolean(globalThis.ApplyKitConfig?.supabaseUrl && globalThis.ApplyKitConfig?.supabaseAnonKey);

function useApplyKit() {
  const [data, setData] = useState({ profiles: [], selectedProfile: '', applications: [], applicationPreferences: {} });
  const [tab, setTab] = useState(null), [status, setStatus] = useState(null), [others, setOthers] = useState([]), [loaded, setLoaded] = useState(false);
  const scanned = useRef(0);
  const load = useCallback(async () => { const g = await chrome.storage.local.get(KEYS); setData({ profiles: g.profiles || [], selectedProfile: g.selectedProfile || '', applications: g.applications || [], applicationPreferences: g.applicationPreferences || {}, account: g.account || null, ready: true }); }, []);
  const refresh = useCallback(async () => {
    const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
    let s = t?.id && /^https?:/.test(t.url || '') ? await send(t.id, { type: 'applykit:auto-status' }) : null;
    if (s && !s.kind && !s.filled && !s.profile) s = null;
    setTab(t || null); setStatus(prev => JSON.stringify(prev) === JSON.stringify(s) ? prev : s);
    if (Date.now() - scanned.current > 6000) {
      scanned.current = Date.now();
      const all = (await chrome.tabs.query({}).catch(() => [])).filter(x => /^https?:/.test(x.url || '') && x.id !== t?.id).slice(0, 30);
      setOthers((await Promise.all(all.map(async x => ({ tabId: x.id, windowId: x.windowId, url: x.url, favIconUrl: x.favIconUrl, status: await send(x.id, { type: 'applykit:auto-status' }) })))).filter(x => x.status && (x.status.kind || x.status.filled)));
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    load(); refresh();
    const onStore = (c, area) => { if (area === 'local' && KEYS.some(k => c[k])) load(); };
    const onAct = () => { scanned.current = 0; refresh(); };
    const onUpd = (id, ch) => { if (ch.status === 'complete' || ch.url) refresh(); };
    const onMsg = m => { if (m?.type === 'applykit:changed') refresh(); };
    chrome.storage.onChanged.addListener(onStore); chrome.tabs.onActivated.addListener(onAct); chrome.tabs.onUpdated.addListener(onUpd); chrome.runtime.onMessage?.addListener(onMsg);
    const poll = setInterval(() => { if (!document.hidden) refresh(); }, 4000);
    return () => { chrome.storage.onChanged.removeListener(onStore); chrome.tabs.onActivated.removeListener(onAct); chrome.tabs.onUpdated.removeListener(onUpd); chrome.runtime.onMessage?.removeListener(onMsg); clearInterval(poll); };
  }, [load, refresh]);
  return { data, tab, status, others, loaded, refresh };
}

function Favicon({ url, company, size = 34 }) {
  const [ok, setOk] = useState(false);
  return <span className="relative grid flex-none place-items-center overflow-hidden rounded-[10px] bg-tint font-bold text-ink-2" style={{ width: size, height: size, fontSize: size * .4 }} aria-hidden="true">
    {(String(company || '?').trim()[0] || '?').toUpperCase()}
    {url && /^(https?:|data:image)/.test(url) ? <img src={url} alt="" onLoad={() => setOk(true)} className={cx('absolute inset-0 m-auto h-5 w-5 bg-tint', !ok && 'hidden')} /> : null}</span>;
}
function Meter({ parts }) {
  const total = Math.max(1, parts.reduce((n, p) => n + p.n, 0));
  return <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[#ECEDEF]" aria-hidden="true">{parts.map(p => <i key={p.color} className="block transition-[width] duration-300" style={{ width: `${100 * p.n / total}%`, background: p.color }} />)}</div>;
}
function FieldRow({ state, label, value, sub, onClick }) {
  const glyph = state === 'needs' ? <span className="grid h-[18px] w-[18px] flex-none place-items-center rounded-full bg-[#FFF1E2]"><span className="h-2 w-2 rounded-full bg-warn-dot" /></span>
    : state === 'check' ? <span className="h-[18px] w-[18px] flex-none rounded-full bg-warn-wash shadow-[inset_0_0_0_1.5px_#F2B46B]" />
    : <span className={cx('grid h-[18px] w-[18px] flex-none place-items-center rounded-full', state === 'you' ? 'bg-[#EDF2FE] text-accent' : 'bg-good-wash text-good')}><Icon name="check" size={11} strokeWidth={2.4} /></span>;
  return <button type="button" onClick={onClick} title="Show on the page" className="flex w-full items-center gap-2.5 border-b border-[#F2F3F5] px-3.5 py-2 text-left last:border-b-0 hover:bg-[#F7F8FA]">
    {glyph}<span className="w-[42%] flex-none truncate text-[13px] text-ink-3">{label}</span>
    <span className="flex min-w-0 flex-1 flex-col"><span className={cx('truncate text-[13px] font-medium', state === 'needs' ? 'text-[#9A4204]' : state === 'check' ? 'text-[#8F4A08]' : 'text-ink')}>{value}</span>{sub ? <span className="truncate text-[11.5px] text-ink-4">{sub}</span> : null}</span></button>;
}

export function Panel() {
  const { data, tab, status: s, others, loaded, refresh } = useApplyKit();
  const toast = useToast(), [query, setQuery] = useState(''), [searching, setSearching] = useState(false);
  const web = /^https?:/.test(tab?.url || ''), company = s?.company || (web ? P.host(tab.url) : '');
  const profile = data.profiles.find(p => p.id === data.selectedProfile) || data.profiles[0] || null;
  const copy = async (value, label) => { try { await navigator.clipboard.writeText(String(value)); toast(`Copied ${label}`); } catch { toast(`Couldn't copy ${label}`); } };
  const due = data.applications.filter(a => P.followUpDue(a)).length;
  const results = useMemo(() => !query.trim() ? [] : P.search(P.index({ profile, answers: [...(data.applicationPreferences?.answers || []), ...(profile?.applicationPreferences?.answers || [])].filter(a => a?.question && a?.answer), apps: data.applications }), query), [query, data, profile]);
  useEffect(() => { const k = e => { const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || ''); if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); setSearching(true); } if (e.key === 'Escape') { setSearching(false); setQuery(''); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);

  const head = searching
    ? <div className="flex items-center gap-2 p-3"><SearchField size="sm" autoFocus value={query} onChange={setQuery} placeholder="Copy a detail, answer or link…" className="flex-1" /><Button variant="quiet" size="sm" onClick={() => { setSearching(false); setQuery(''); }}>Cancel</Button></div>
    : <div className="flex items-center gap-2.5 px-4 py-3">
      {s && web ? <Favicon url={tab?.favIconUrl} company={company} /> : <Tile tone="blue" size={34}>J</Tile>}
      <div className="flex min-w-0 flex-1 flex-col"><b className="truncate text-sm font-semibold">{s && web ? company : 'JobFiller'}</b>
        <span className="truncate text-xs text-ink-3">{s && web ? [s.jobTitle, s.platform && s.platform !== 'Standard form' ? s.platform : ''].filter(Boolean).join(' · ') || P.host(tab.url) : 'Filling progress'}</span></div>
      <IconButton icon="search" label="Search details and answers" onClick={() => setSearching(true)} />
      <IconButton icon="panel" label="Open JobFiller" onClick={() => openWindow('')} /></div>;

  let body;
  // JobFiller needs a signed-in account: signed out, the panel only offers Google sign-in.
  if (data.ready && accountsOn() && !data.account) return <div className="flex min-h-screen min-w-[320px] flex-col items-center justify-center gap-4 bg-canvas p-6 text-center text-ink">
    <Tile tone="blue" size={40}>J</Tile><div className="grid gap-1.5"><b className="text-[17px]">Sign in to JobFiller</b><span className="text-[13px] text-ink-3">A free account is needed to fill applications.</span></div>
    <Button onClick={async () => { const r = await chrome.runtime.sendMessage({ type: 'account:sign-in' }).catch(e => ({ error: e.message })); if (!r?.ok && r?.error && !/cancel/i.test(r.error)) toast(r.error); }}>Continue with Google</Button></div>;
  if (searching) body = query.trim() ? (results.length ? <List>{results.map((r, i) => <Row key={i} title={r.label} desc={String(r.value).slice(0, 140)} onClick={() => r.open ? openWindow('applications') : copy(r.value, r.label)}>
      <span className="text-xs font-semibold text-accent">{r.open ? 'Open' : 'Copy'}</span></Row>)}</List> : <Empty>Nothing matches “{query}”.</Empty>)
    : <Empty>Type to find your email, a link, a saved answer or an application. Click copies it.</Empty>;
  else if (!loaded || !data.ready) body = <div className="grid gap-3"><div className="h-6 w-2/3 animate-pulse rounded bg-tint" /><div className="h-24 animate-pulse rounded-2xl bg-tint" /></div>;
  else if (!web || !s) {
    const strip = u => String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    const list = profile ? [[profile.email, 'Email', 'mail'], [profile.phone, 'Phone', 'phone'], [profile.linkedin && strip(profile.linkedin), 'LinkedIn', 'link', profile.linkedin], [profile.github && strip(profile.github), 'GitHub', 'code', profile.github], [profile.portfolio && strip(profile.portfolio), 'Website', 'globe', profile.portfolio]].filter(([v]) => v) : [];
    body = <div className="grid gap-4">
      <p className="m-0 text-sm text-ink-3">{web ? 'This page isn’t an application form.' : 'No web page is open.'}{web && profile ? <> <button type="button" className="font-semibold text-accent" onClick={async () => { const r = await send(tab.id, { type: 'applykit:auto-fill' }); toast(r?.ok ? 'Filling' : 'Reload the page once, then try again'); setTimeout(refresh, 500); }}>Fill it anyway</button></> : null}</p>
      {!profile ? <Button icon="upload" onClick={() => openWindow('resumes/add')}>Add a résumé</Button> : null}
      {list.length ? <section className="grid gap-2"><h2 className="m-0 px-1 text-xs font-semibold uppercase tracking-[.06em] text-ink-4">Copy</h2><List>{list.map(([v, l, icon, full]) => <Row key={l} icon={icon} tone="blue" title={l} desc={v} onClick={() => copy(full || v, l)}><span className="text-xs font-semibold text-accent">Copy</span></Row>)}</List></section> : null}
    </div>;
  } else {
    const L = F.ledger(s), { filled, needs, check } = L.counts;
    const pct = s.kind === 'filling' && s.total ? Math.round(100 * (s.done || 0) / s.total) : null;
    body = <div className="grid gap-4">
      {s.step && s.step.total > 1 ? <div className="grid gap-1.5"><div className="flex gap-1">{Array.from({ length: s.step.total }, (_, i) => <span key={i} className={cx('h-1 flex-1 rounded-full', i <= s.step.index ? 'bg-accent' : 'bg-[#DADCE1]')} />)}</div>
        <span className="text-xs text-ink-2"><b>Step {s.step.index + 1} of {s.step.total}</b>{s.step.name ? ' · ' + s.step.name : ''}</span></div> : null}
      {s.kind === 'offer' ? <p className="m-0 text-sm leading-relaxed text-ink-3">Not filled yet. Press <b className="text-ink">Fill</b> in the dock at the bottom of the page and watch each field fill here.</p>
        : s.kind === 'paused' ? <p className="m-0 text-sm text-ink-3">Paused on this site. Resume from the dock on the page.</p>
        : ['submitted', 'saved', 'learn'].includes(s.kind) ? <div className="flex items-center gap-3 rounded-2xl bg-good-wash p-3.5"><Tile icon="check" tone="green" size={34} round /><div><b className="text-sm">Submitted to {s.company || 'the employer'}</b><div className="text-xs text-good-deep">Saved to History</div></div></div>
        : <>
          <div role="status" className="grid gap-2 rounded-2xl bg-white p-3.5 shadow-card">
            <div className="flex items-baseline justify-between text-[13px]"><span><b className="text-[15px]">{pct !== null ? `${pct}%` : `${filled} filled`}</b>{pct !== null ? <span className="text-ink-3"> · {s.phase || 'Filling'}</span> : null}</span>
              {needs || check ? <span className="font-semibold text-warn">{[needs ? `${needs} for you` : '', check ? `${check} to check` : ''].filter(Boolean).join(' · ')}</span> : pct === null ? <span className="font-semibold text-good">Nothing left</span> : null}</div>
            <Meter parts={pct !== null ? [{ n: s.done || 0, color: '#3366F0' }, { n: Math.max(0, s.total - (s.done || 0)), color: '#ECEDEF' }] : [{ n: filled, color: '#5FB98D' }, { n: check, color: '#F2B46B' }, { n: needs, color: '#F08A2B' }]} /></div>
          {L.needs.length + L.check.length + L.groups.length ? <section className="grid gap-2"><h2 className="m-0 px-1 text-xs font-semibold uppercase tracking-[.06em] text-ink-4">Every field</h2>
            <div className="overflow-hidden rounded-2xl bg-white shadow-card">
              {L.needs.map(r => <FieldRow key={'n' + (r.id || r.index)} state="needs" label={r.label} value="Left for you" onClick={() => r.review ? send(tab.id, { type: 'applykit:focus-review', index: r.index }) : send(tab.id, { type: 'applykit:focus-item', id: r.id })} />)}
              {L.check.map(r => <FieldRow key={'c' + r.id} state="check" label={r.label} value={r.value} onClick={() => send(tab.id, { type: 'applykit:focus-item', id: r.id })} />)}
              {L.groups.flatMap(g => g.rows.map(r => <FieldRow key={'g' + r.index} state={r.chip?.kind === 'you' ? 'you' : 'ok'} label={r.label} value={r.value} sub={String(r.source || '').replace(/^From /, 'from ')} onClick={() => send(tab.id, { type: 'applykit:focus-answer', index: r.index })} />))}
            </div></section> : null}
          {s.kind === 'best-effort' ? <p className="m-0 rounded-xl bg-warn-wash px-3 py-2 text-xs font-medium text-warn">This page isn’t a known application form. Check every field before you submit.</p> : null}
        </>}
    </div>;
  }
  const otherRows = others.filter(t => t.status?.kind && t.status.kind !== 'offer' || t.status?.filled).slice(0, 6);
  return <div className="flex min-h-screen min-w-[320px] flex-col bg-canvas text-ink">
    <header className="sticky top-0 z-10 border-b border-line-2 bg-white/95 backdrop-blur">{head}</header>
    <main className="grid flex-1 content-start gap-5 p-4">{body}
      {!searching && otherRows.length ? <section className="grid gap-2"><h2 className="m-0 px-1 text-xs font-semibold uppercase tracking-[.06em] text-ink-4">Also open</h2><List>{otherRows.map(t => { const st = t.status, n = (st.items || []).filter(i => i.level === 'needs').length;
        return <Row key={t.tabId} lead={<Favicon url={t.favIconUrl} company={st.company || P.host(t.url)} size={30} />} title={st.company || P.host(t.url)} desc={st.jobTitle} onClick={() => { chrome.tabs.update(t.tabId, { active: true }); chrome.windows.update(t.windowId, { focused: true }).catch(() => {}); }}>
          <Chip tone={n ? 'warn' : ['submitted', 'saved', 'learn'].includes(st.kind) ? 'good' : undefined}>{['submitted', 'saved', 'learn'].includes(st.kind) ? 'Submitted' : n ? `${n} for you` : st.kind === 'ready' ? 'Ready' : `${st.filled || 0} filled`}</Chip></Row>; })}</List></section> : null}
      {!searching && due ? <List><Row icon="bell" tone="orange" title={`${due} follow-up${due === 1 ? '' : 's'} due`} desc="No reply for a week" onClick={() => openWindow('applications')} /></List> : null}
    </main></div>;
}
