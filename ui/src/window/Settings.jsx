// Settings: how filling behaves, which sites ApplyKit works on, the job-site login, your data and shortcuts. Every change
// applies right away (with Undo where it can be undone). The search box keeps only the rows that mention what you type.
import { useEffect, useState } from 'react';
import { Button, Chip, Grid, Icon, List, Row, SearchField, Segmented, Switch, TextField, Tile, span } from '../components/index.js';
import { prefsOf, todayKey } from './data.js';
import { PageTitle } from './bits.jsx';

const KEEP = ['profiles', 'applications', 'applicationPreferences', 'weeklyGoal', 'selectedProfile', 'fillTrust', 'pendingAnswers'];
const siteTone = key => ['green', 'blue', 'amber', 'pink', 'violet', 'teal'][[...String(key)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 3) % 6];
const initials = key => String(key).replace(/[^A-Za-z ]/g, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '·';
const trustReq = async (key, auto) => globalThis.ApplyKitClient.request({ type: 'application:fill-trust', key, auto });

export function Settings({ S, act, toast }) {
  const P = prefsOf(S), auto = P.automatic || {}, [q, setQ] = useState(''), [others, setOthers] = useState(false), [addSite, setAddSite] = useState(''), [confirmClear, setConfirmClear] = useState(false);
  const [access, setAccess] = useState('checking');
  useEffect(() => { chrome.permissions?.getAll?.().then(({ origins = [] }) => setAccess(origins.includes('https://*/*') || origins.includes('<all_urls>') ? 'all' : origins.length ? 'some' : 'none')).catch(() => setAccess('none')); }, []);
  const mode = auto.enabled === false ? 'never' : auto.mode === 'always' ? 'always' : 'ask';
  const trusted = Object.entries(S.fillTrust || {}).filter(([, t]) => t.auto || t.accepts).sort((a, b) => (b[1].accepts || 0) - (a[1].accepts || 0));
  const platforms = trusted.filter(([k]) => !k.includes('.')), companySites = trusted.filter(([k]) => k.includes('.')), paused = auto.disabledSites || [], acct = S.workdayAccount || {};
  const persistAcct = async (patch, msg) => { const cur = (await chrome.storage.local.get('workdayAccount')).workdayAccount || {}; await chrome.storage.local.set({ workdayAccount: { ...cur, ...patch, updatedAt: Date.now() } }); toast(msg); };
  const pause = raw => {
    let host = String(raw || '').trim().toLowerCase(); try { if (/^https?:/.test(host)) host = new URL(host).hostname; } catch {}
    host = host.replace(/^www\./, '').replace(/\/.*$/, '');
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) return 'Enter a website address, e.g. example.myworkdayjobs.com';
    if (paused.includes(host)) return `${host} is already off`;
    act.saveShared({ 'automatic.disabledSites': [...paused, host] }, `Turned off on ${host}`); setAddSite(''); return '';
  };
  const exportAll = async () => { const state = await chrome.storage.local.get(KEEP), d = new Date(); const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'ApplyKit', version: chrome.runtime.getManifest?.().version || '', exportedAt: d.toISOString(), ...state }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `applykit-${todayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); toast('Exported'); };
  const restore = async file => { if (!file) return; try { const data = JSON.parse(await file.text()); if (data?.app !== 'ApplyKit' || !Array.isArray(data.profiles)) throw new Error('This is not an ApplyKit export.');
      const before = await chrome.storage.local.get(KEEP); await chrome.storage.local.set(Object.fromEntries(KEEP.filter(k => k in data).map(k => [k, data[k]])));
      toast(`Restored ${data.profiles.length} résumé${data.profiles.length === 1 ? '' : 's'} and ${(data.applications || []).length} applications`, () => chrome.storage.local.set(before));
    } catch (e) { toast(e.message.startsWith('This') ? e.message : 'That file could not be read as an ApplyKit export.'); } };
  const sections = [
    ['Filling', 'zap', 'blue', [
      ['Fill automatically on trusted sites every site only when I tap', <Row key="mode" icon="zap" tone="blue" title="Fill automatically on" desc={mode === 'ask' ? 'New sites ask first. After three fills on a platform, ApplyKit offers to fill it automatically.' : mode === 'always' ? 'Every application fills as soon as it opens.' : 'Every application waits for you to press Fill in the dock.'}>
        <Segmented label="Filling" value={mode} onChange={m => act.saveShared(m === 'always' ? { 'automatic.enabled': true, 'automatic.mode': 'always' } : m === 'never' ? { 'automatic.enabled': false, 'automatic.mode': 'ask' } : { 'automatic.enabled': true, 'automatic.mode': 'ask' }, m === 'always' ? 'Fills automatically on every site' : m === 'never' ? 'Always waits for you' : 'Asks first on new sites')}
          options={[{ value: 'ask', label: 'Trusted sites' }, { value: 'always', label: 'Every site' }, { value: 'never', label: 'Only when I tap' }]} /></Row>],
      ...platforms.map(([key, t]) => [key + ' platform', <Row key={key} lead={<Tile tone={siteTone(key)} size={34}>{initials(key)}</Tile>} title={key} desc={`Filled ${t.accepts || 0} time${t.accepts === 1 ? '' : 's'}`}>
        <Switch checked={Boolean(t.auto)} label={`Fill ${key} automatically`} onChange={async v => { await trustReq(key, v); toast(v ? `${key} fills automatically` : `${key} asks first`); }} /></Row>]),
      ['Tick consent boxes for me agree terms', <Row key="consent" icon="check" tone="green" title="Tick consent boxes for me" desc="“I have read and agree” boxes. Signatures and Submit always stay with you.">
        <Switch checked={auto.autoConsent !== false} label="Tick consent boxes for me" onChange={v => act.saveShared({ 'automatic.autoConsent': v }, v ? 'Consent boxes are ticked for you' : 'Consent boxes stay with you')} /></Row>],
    ]],
    ['Sites', 'globe', 'teal', [
      ...(companySites.length ? [['Other sites company career', <div key="others"><Row icon="building" tone="gray" title={`Other sites · ${companySites.length}`} desc="Company career sites. Remove any that were never job applications." onClick={() => setOthers(!others)}>
        <Icon name="chevron" size={14} className={'text-ink-4 transition-transform ' + (others ? 'rotate-180' : '')} /></Row>
        {others ? companySites.map(([key, t]) => <Row key={key} lead={<Tile tone={siteTone(key)} size={30}>{initials(key)}</Tile>} title={key} desc={`Filled ${t.accepts || 0} time${t.accepts === 1 ? '' : 's'}`}>
          <Button variant="danger" size="sm" onClick={async () => { const { fillTrust = {} } = await chrome.storage.local.get('fillTrust'), before = { ...fillTrust }; delete fillTrust[key]; await chrome.storage.local.set({ fillTrust }); toast(`Removed ${key}`, () => chrome.storage.local.set({ fillTrust: before })); }}>Remove</Button>
          <Switch checked={Boolean(t.auto)} label={`Fill ${key} automatically`} onChange={async v => { await trustReq(key, v); toast(v ? `${key} fills automatically` : `${key} asks first`); }} /></Row>) : null}</div>]] : []),
      ...paused.map(site => [site + ' paused turned off', <Row key={site} lead={<Tile tone="gray" size={34}>{initials(site)}</Tile>} title={site} desc="Turned off. ApplyKit does nothing here until you resume.">
        <Button variant="tint" size="sm" onClick={() => act.saveShared({ 'automatic.disabledSites': paused.filter(s => s !== site) }, `Resumed on ${site}`)}>Resume</Button></Row>]),
      ['Turn off a site pause', <div key="add" className="p-3"><TextField label="Turn off a site (e.g. example.myworkdayjobs.com)" icon="x" value={addSite} onChange={setAddSite} onCommit={v => { if (!v) return; const err = pause(v); if (err) toast(err); }} /></div>],
      ['Site access permission allow', <Row key="access" icon="key" tone="violet" title="Site access" desc={access === 'all' ? 'ApplyKit can open every job application site.' : access === 'some' ? 'Only some sites are allowed. Allow all so new employers work right away.' : access === 'none' ? 'Not allowed yet. ApplyKit can’t fill anything until you allow job sites.' : 'Checking…'}>
        {access === 'all' ? <Tile icon="check" tone="green" size={28} round /> : <Button size="sm" onClick={async () => { try { const ok = await chrome.permissions.request({ origins: ['https://*/*', 'http://*/*'] }); setAccess(ok ? 'all' : access); toast(ok ? 'Job sites allowed' : 'Access was not granted'); } catch (e) { toast(e.message); } }}>Allow job sites</Button>}</Row>],
    ]],
    ['Job-site account', 'user', 'violet', [
      ['Workday SuccessFactors login email password sign in create account', <div key="acct" className="grid gap-3 p-4">
        <div className="flex items-start gap-3"><Tile icon="key" tone="violet" size={34} /><div className="flex-1"><b className="text-[14.5px] font-medium">Workday & SuccessFactors login</b><p className="m-0 mt-0.5 text-[13px] text-ink-3">Each company’s career site has its own login. ApplyKit signs in once per site and never retries a wrong password.</p></div>
          <Chip tone={acct.password ? 'good' : undefined}>{acct.password ? 'Saved' : 'Not set'}</Chip></div>
        <Grid cols={6}><TextField label="Email (same as your profile if empty)" icon="mail" type="email" style={span(3)} value={acct.email || ''} validate={v => v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email, or leave it empty' : ''} onCommit={v => persistAcct({ email: v }, 'Email saved')} />
          <TextField label={acct.password ? 'Password (saved)' : 'Password'} icon="lock" type="password" style={span(3)} value="" onCommit={v => v && persistAcct({ password: v }, 'Password saved')} /></Grid>
        <div className="flex flex-wrap items-center gap-5"><label className="flex items-center gap-2.5 text-sm"><Switch checked={acct.enabled !== false} label="Sign in for me" onChange={v => persistAcct({ enabled: v }, v ? 'Signs in for you' : 'You sign in yourself')} />Sign in for me</label>
          <label className="flex items-center gap-2.5 text-sm"><Switch checked={acct.autoCreate !== false} label="Create the account when needed" onChange={v => persistAcct({ autoCreate: v }, v ? 'Creates accounts when needed' : 'You create accounts yourself')} />Create the account when needed</label>
          <span className="flex-1" />{acct.password ? <Button variant="danger" size="sm" onClick={async () => { const before = acct; await chrome.storage.local.set({ workdayAccount: null }); toast('Login removed', () => chrome.storage.local.set({ workdayAccount: before })); }}>Remove</Button> : null}</div>
        <p className="m-0 text-xs text-ink-3">Kept only in this browser and not encrypted. It is sent only to Workday and SuccessFactors pages, never with your profile.</p></div>],
    ]],
    ['Your data', 'doc', 'gray', [
      ['Export everything backup', <Row key="exp" icon="upload" tone="blue" title="Export everything" desc="Profiles, answers, settings and applications as one file. Passwords, API keys and résumé files are left out."><Button variant="tint" size="sm" onClick={exportAll}>Export</Button></Row>],
      ['Restore from an export import', <Row key="res" icon="copy" tone="teal" title="Restore from an export" desc="Replaces your résumés, answers, settings and applications with the file’s contents. You can undo right after.">
        <label className="inline-flex h-[34px] cursor-pointer items-center rounded-[10px] bg-tint px-3 text-[13px] font-semibold hover:bg-tint-2">Choose file…<input type="file" accept="application/json,.json" className="sr-only" onChange={e => { const f = e.target.files[0]; e.target.value = ''; restore(f); }} /></label></Row>],
      ['Clear application history delete', <Row key="clr" icon="trash" tone="red" title={confirmClear ? `Remove all ${S.applications.length} applications?` : 'Clear application history'} desc="Removes every entry from History. Résumés and answers stay.">
        {confirmClear ? <><Button variant="tint" size="sm" onClick={() => setConfirmClear(false)}>Cancel</Button><Button variant="danger" size="sm" onClick={async () => { const before = S.applications; setConfirmClear(false); await chrome.storage.local.set({ applications: [] }); toast('Application history cleared', () => chrome.storage.local.set({ applications: before })); }}>Remove</Button></>
          : <Button variant="danger" size="sm" disabled={!S.applications.length} onClick={() => setConfirmClear(true)}>Clear…</Button>}</Row>],
      ['Show answer details troubleshooting debug', <Row key="dbg" icon="list" tone="gray" title="Show answer details" desc="For troubleshooting: logs how each answer was chosen to the page console.">
        <Switch checked={P.automatic?.debug === true} label="Show answer details" onChange={v => act.saveShared({ 'automatic.debug': v }, v ? 'Answer details on' : 'Answer details off')} /></Row>],
      ['Stored only on this device sync privacy', <Row key="dev" icon="shield" tone="green" title="Stored only on this device" desc="Nothing is synced. Nothing is sent until you press Submit in the dock." />],
    ]],
    ['Keyboard', 'code', 'blue', [['Open ApplyKit', '⌥⇧A'], ['Fill this page', '⌥⇧F'], ['Next thing that needs you', '⌥↓'], ['Continue, or Submit on the last step', '⌘↩']].map(([t, k]) => [t + ' shortcut keyboard', <Row key={t} title={t}><kbd className="rounded-lg bg-tint px-2 py-1 text-xs font-semibold text-ink-2">{k}</kbd></Row>])
      .concat([['Change shortcuts keyboard', <Row key="chg" icon="settings" tone="gray" title="Change shortcuts" desc="Chrome keeps these in its own settings" onClick={() => chrome.tabs?.create({ url: 'chrome://extensions/shortcuts' })} />]])],
  ];
  const query = q.trim().toLowerCase();
  const visible = sections.map(([title, icon, tone, rows]) => [title, icon, tone, rows.filter(([text]) => !query || `${title} ${text}`.toLowerCase().includes(query))]).filter(([, , , rows]) => rows.length);
  return <div className="grid gap-5"><PageTitle title="Settings" />
    <SearchField value={q} onChange={setQ} placeholder="Search settings, like “salary” or “Workday”" />
    {visible.map(([title, icon, tone, rows]) => <section key={title} className="grid gap-2.5"><div className="flex items-center gap-3 px-0.5 pt-1"><Tile icon={icon} tone={tone} size={32} /><h2 className="m-0 text-[17px] font-semibold">{title}</h2></div>
      <List>{rows.map(([, node]) => node)}</List></section>)}
    {!visible.length ? <p className="m-0 p-8 text-center text-sm text-ink-3">No settings match “{q}”.</p> : null}</div>;
}
